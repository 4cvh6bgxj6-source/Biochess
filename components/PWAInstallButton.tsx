'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import type { UiDictionary } from '@/lib/i18n';

interface PWAInstallButtonProps {
  dict: UiDictionary;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ dict }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        title={dict.installAppBtn}
        aria-label={dict.installAppBtn}
        className="px-2 sm:px-2.5 py-1 sm:py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-[#E5E4E2] text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
      >
        <Download className="w-3.5 h-3.5 text-[#81B64C] shrink-0" />
        <span className="hidden lg:inline">{dict.installAppBtn}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          title={dict.installAppBtn}
          aria-label={dict.installAppBtn}
          className="px-2 sm:px-2.5 py-1 sm:py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-[#E5E4E2] text-[11px] sm:text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Download className="w-3.5 h-3.5 text-[#81B64C] shrink-0" />
          <span className="hidden sm:inline">{dict.installAppBtn}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-ios-install-title"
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
                  <h3 id="pwa-ios-install-title" className="text-base font-bold text-white">
                    {dict.installIosTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={dict.installIosClose}
                  className="p-1 rounded hover:bg-[#3C3A36] text-[#9E9D9A] hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-4 space-y-2 text-sm text-[#BABABA]">
                <p className="flex items-center gap-2">
                  <Share className="w-4 h-4 text-[#81B64C] shrink-0" />
                  <span>{dict.installIosStep1}</span>
                </p>
                <p className="pl-6">{dict.installIosStep2}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-[#81B64C] hover:bg-[#95C85E] border-b-2 border-[#5D8A32] py-2 text-sm font-bold text-white transition-colors"
              >
                {dict.installIosClose}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
