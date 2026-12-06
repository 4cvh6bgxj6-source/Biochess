'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Download, ExternalLink, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import type { UiDictionary } from '@/lib/i18n';

interface PWAInstallButtonProps {
  dict: UiDictionary;
  variant?: 'desktop' | 'mobile-top' | 'mobile-dock';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  dict,
  variant = 'desktop',
}) => {
  const { isInstallable, isInstalled, isIOS, isInIframe, install } = usePWAInstall();
  const [fallbackModalMode, setFallbackModalMode] = useState<'ios' | 'iframe' | 'browser' | null>(
    null
  );
  const [installing, setInstalling] = useState(false);

  if (isInstalled) {
    return null;
  }

  async function handleInstallClick() {
    if (installing) return;
    setInstalling(true);
    try {
      if (isInstallable) {
        const outcome = await install();
        if (outcome === 'accepted' || outcome === 'dismissed') {
          return;
        }
      }

      if (isInIframe) {
        setFallbackModalMode('iframe');
      } else if (isIOS) {
        setFallbackModalMode('ios');
      } else {
        setFallbackModalMode('browser');
      }
    } finally {
      setInstalling(false);
    }
  }

  const buttonClasses =
    variant === 'mobile-top'
      ? 'px-2 py-1 rounded bg-[#81B64C] hover:bg-[#95C85E] border-b-2 border-[#5D8A32] text-white text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors'
      : variant === 'mobile-dock'
        ? 'px-2.5 py-1 rounded bg-[#81B64C] hover:bg-[#95C85E] border-b-2 border-[#5D8A32] text-white text-[11px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors'
        : 'px-2.5 py-1.5 rounded bg-[#81B64C] hover:bg-[#95C85E] border-b-2 border-[#5D8A32] text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors';

  const labelText =
    variant === 'mobile-top' ? (
      <span className="max-[370px]:hidden">{dict.installAppBtn}</span>
    ) : (
      <span>{dict.installAppBtn}</span>
    );

  const currentHref = typeof window !== 'undefined' ? window.location.href : '/';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        disabled={installing}
        title={dict.installAppBtn}
        aria-label={dict.installAppBtn}
        className={buttonClasses}
      >
        <Download className="w-3.5 h-3.5 text-white shrink-0" />
        {labelText}
      </button>

      {fallbackModalMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-dialog-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-[#3C3A36] bg-[#262421] p-5 shadow-2xl text-[#F3F3F2]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <Image
                  src="/apple-touch-icon.png"
                  alt="BioChess"
                  width={44}
                  height={44}
                  className="rounded-xl border border-[#3C3A36] shrink-0"
                />
                <h3 id="pwa-install-dialog-title" className="text-base font-bold text-white">
                  {fallbackModalMode === 'ios'
                    ? dict.installIosTitle
                    : fallbackModalMode === 'iframe'
                      ? dict.installIframeTitle
                      : dict.installBrowserTitle}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFallbackModalMode(null)}
                aria-label={dict.installIosClose}
                className="p-1 rounded hover:bg-[#3C3A36] text-[#9E9D9A] hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {fallbackModalMode === 'ios' ? (
              <div className="mt-4 space-y-2 text-sm text-[#BABABA]">
                <p className="flex items-center gap-2">
                  <Share className="w-4 h-4 text-[#81B64C] shrink-0" />
                  <span>{dict.installIosStep1}</span>
                </p>
                <p className="pl-6">{dict.installIosStep2}</p>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm text-[#BABABA]">
                <p className="flex items-start gap-2 leading-relaxed">
                  <Smartphone className="w-4 h-4 text-[#81B64C] shrink-0 mt-0.5" />
                  <span>
                    {fallbackModalMode === 'iframe'
                      ? dict.installIframeDesc
                      : dict.installBrowserDesc}
                  </span>
                </p>
              </div>
            )}

            <div className="mt-5 flex items-center gap-2">
              {fallbackModalMode === 'iframe' && (
                <a
                  href={currentHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setFallbackModalMode(null)}
                  className="flex-1 rounded-lg bg-[#81B64C] hover:bg-[#95C85E] border-b-2 border-[#5D8A32] py-2 px-3 text-center text-sm font-bold text-white inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  <span>{dict.installOpenBrowserBtn}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setFallbackModalMode(null)}
                className={`${
                  fallbackModalMode === 'iframe'
                    ? 'px-4 bg-[#3C3A36] hover:bg-[#4B4843]'
                    : 'w-full bg-[#81B64C] hover:bg-[#95C85E] border-b-2 border-[#5D8A32]'
                } rounded-lg py-2 text-sm font-bold text-white transition-colors`}
              >
                {dict.installIosClose}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
