'use client';

import { useEffect, useSyncExternalStore } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let sharedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let sharedInstalledOverride = false;
let initializedGlobalListeners = false;
const storeListeners = new Set<() => void>();

function notifyStore() {
  storeListeners.forEach((cb) => cb());
}

function subscribeStore(callback: () => void): () => void {
  storeListeners.add(callback);
  return () => {
    storeListeners.delete(callback);
  };
}

function ensureGlobalPWAListeners() {
  if (typeof window === 'undefined' || initializedGlobalListeners) return;
  initializedGlobalListeners = true;

  const handleBeforeInstallPrompt = (e: Event) => {
    e.preventDefault();
    sharedDeferredPrompt = e as BeforeInstallPromptEvent;
    notifyStore();
  };

  const handleAppInstalled = () => {
    sharedInstalledOverride = true;
    sharedDeferredPrompt = null;
    notifyStore();
  };

  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  window.addEventListener('appinstalled', handleAppInstalled);

  if ('serviceWorker' in navigator) {
    void navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch(() => {
        // Ignore registration errors in restricted preview contexts
      });
  }
}

const subscribeNoop = () => () => {};

function subscribeDisplayMode(callback: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mq = window.matchMedia('(display-mode: standalone)');
  mq.addEventListener?.('change', callback);
  return () => {
    mq.removeEventListener?.('change', callback);
  };
}

function getIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function getIsIOS(): boolean {
  if (typeof window === 'undefined') return false;
  const userAgent = window.navigator.userAgent.toLowerCase();
  return (
    /iphone|ipad|ipod/.test(userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function getIsInIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function getSnapshotHasPrompt(): boolean {
  return Boolean(sharedDeferredPrompt);
}

function getSnapshotInstalledOverride(): boolean {
  return sharedInstalledOverride;
}

if (typeof window !== 'undefined') {
  ensureGlobalPWAListeners();
}

export type PWAInstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

export function usePWAInstall() {
  useEffect(() => {
    ensureGlobalPWAListeners();
  }, []);

  const hasPrompt = useSyncExternalStore(subscribeStore, getSnapshotHasPrompt, () => false);
  const installedOverride = useSyncExternalStore(
    subscribeStore,
    getSnapshotInstalledOverride,
    () => false
  );
  const isStandalone = useSyncExternalStore(subscribeDisplayMode, getIsStandalone, () => false);
  const isIOS = useSyncExternalStore(subscribeNoop, getIsIOS, () => false);
  const isInIframe = useSyncExternalStore(subscribeNoop, getIsInIframe, () => false);

  const install = async (): Promise<PWAInstallOutcome> => {
    ensureGlobalPWAListeners();
    const promptEvent = sharedDeferredPrompt;
    if (!promptEvent) {
      return 'unavailable';
    }
    try {
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      sharedDeferredPrompt = null;
      if (outcome === 'accepted') {
        sharedInstalledOverride = true;
        notifyStore();
        return 'accepted';
      }
      notifyStore();
      return 'dismissed';
    } catch {
      return 'unavailable';
    }
  };

  return {
    isInstallable: hasPrompt,
    isInstalled: isStandalone || installedOverride,
    isIOS,
    isInIframe,
    install,
  };
}
