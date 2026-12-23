'use client';

import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';
import { isSafeAvatarUrl, isSafeRenderableAvatarSrc } from '@/lib/avatar';
import { fetchUserAvatarDataUrl } from '@/lib/firestore-chess';

export type PlayerAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface PlayerAvatarProps {
  uid?: string;
  username?: string;
  photoUrl?: string;
  avatarVersion?: number;
  size?: PlayerAvatarSize;
  className?: string;
  alt?: string;
}

const SIZE_CLASSES: Record<PlayerAvatarSize, { box: string; text: string; icon: string }> = {
  xs: { box: 'w-6 h-6 rounded', text: 'text-[10px]', icon: 'w-3.5 h-3.5' },
  sm: { box: 'w-8 h-8 rounded', text: 'text-xs', icon: 'w-4 h-4' },
  md: { box: 'w-10 h-10 rounded-md', text: 'text-sm', icon: 'w-5 h-5' },
  lg: { box: 'w-14 h-14 rounded-lg', text: 'text-lg', icon: 'w-7 h-7' },
  xl: { box: 'w-24 h-24 sm:w-28 sm:h-28 rounded-xl', text: 'text-3xl', icon: 'w-11 h-11' },
};

const fallbackAvatarCache = new Map<string, string | null>();
const inflightAvatarFetches = new Map<string, Promise<string | null>>();

export function primePlayerAvatarCache(uid: string, avatarVersion: number, dataUrl: string | null) {
  if (!uid) return;
  fallbackAvatarCache.set(`${uid}:${avatarVersion}`, dataUrl);
}

export function clearPlayerAvatarCache(uid: string) {
  const prefix = `${uid}:`;
  for (const key of fallbackAvatarCache.keys()) {
    if (key.startsWith(prefix)) {
      fallbackAvatarCache.delete(key);
    }
  }
}

export function PlayerAvatar({
  uid,
  username,
  photoUrl,
  avatarVersion = 0,
  size = 'md',
  className = '',
  alt,
}: PlayerAvatarProps) {
  const safeDirectUrl = isSafeAvatarUrl(photoUrl) ? photoUrl : '';
  const shouldFetchFallback = Boolean(
    !safeDirectUrl && uid && typeof avatarVersion === 'number' && avatarVersion > 0
  );
  const cacheKey = shouldFetchFallback ? `${uid}:${avatarVersion}` : '';

  const [fetchedEntry, setFetchedEntry] = useState<{ key: string; src: string | null } | null>(null);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!shouldFetchFallback || !uid || !cacheKey) return;
    if (fallbackAvatarCache.has(cacheKey)) return;

    let cancelled = false;
    let promise = inflightAvatarFetches.get(cacheKey);
    if (!promise) {
      promise = fetchUserAvatarDataUrl(uid)
        .then((res) => {
          fallbackAvatarCache.set(cacheKey, res);
          return res;
        })
        .catch(() => {
          fallbackAvatarCache.set(cacheKey, null);
          return null;
        })
        .finally(() => {
          inflightAvatarFetches.delete(cacheKey);
        });
      inflightAvatarFetches.set(cacheKey, promise);
    }

    promise.then((res) => {
      if (!cancelled) {
        setFetchedEntry({ key: cacheKey, src: res });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [shouldFetchFallback, uid, cacheKey]);

  const fallbackSrc = !cacheKey
    ? ''
    : fallbackAvatarCache.has(cacheKey)
      ? fallbackAvatarCache.get(cacheKey) || ''
      : fetchedEntry?.key === cacheKey
        ? fetchedEntry.src || ''
        : '';

  const rawCandidate = safeDirectUrl || fallbackSrc;
  const src = rawCandidate && failedSrc !== rawCandidate && isSafeRenderableAvatarSrc(rawCandidate)
    ? rawCandidate
    : '';
  const dims = SIZE_CLASSES[size];
  const initial = username?.trim()?.[0]?.toUpperCase() || '';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden bg-[#21201D] border border-[#3C3A36] select-none ${dims.box} ${className}`}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={alt || username || 'Avatar'}
          className="w-full h-full object-cover"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailedSrc(src)}
        />
      ) : initial ? (
        <span className={`font-black text-[#81B64C] leading-none ${dims.text}`} aria-hidden="true">
          {initial}
        </span>
      ) : (
        <User className={`${dims.icon} text-[#9E9D9A]`} aria-hidden="true" />
      )}
    </div>
  );
}
