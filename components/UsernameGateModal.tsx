'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Bot, LogIn, UserCheck } from 'lucide-react';
import { BIOCHESS_ICON } from '@/lib/brand';
import type { UiDictionary } from '@/lib/i18n';
import { getOfflineUiCopy } from '@/lib/local-chess';
import type { WorldLocaleOption } from '@/lib/world-languages';
import { LanguagePicker } from './LanguagePicker';

interface UsernameGateModalProps {
  step: 'google' | 'choose_username';
  lang: string;
  country: string;
  dict: UiDictionary;
  error: string | null;
  connecting: boolean;
  onLocaleChange: (option: WorldLocaleOption) => void;
  onGoogleSignIn: () => void;
  onPlayOffline?: () => void;
  onCreateProfile: (username: string) => void;
  onSwitchGoogleAccount: () => void;
  onClearError: () => void;
}

export function UsernameGateModal({
  step,
  lang,
  country,
  dict,
  error,
  connecting,
  onLocaleChange,
  onGoogleSignIn,
  onPlayOffline,
  onCreateProfile,
  onSwitchGoogleAccount,
  onClearError,
}: UsernameGateModalProps) {
  const [username, setUsername] = useState('');
  const offlineCopy = getOfflineUiCopy(lang);

  function handleSubmitUsername(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = username.trim();
    if (trimmed.length < 2 || connecting) return;
    onCreateProfile(trimmed);
  }

  return (
    <div className="min-h-[calc(100vh-56px)] flex items-center justify-center px-3 sm:px-4 py-6 sm:py-8 bg-[#302E2B]">
      <div className="w-full max-w-md bg-[#262421] border border-[#3C3A36] rounded-lg p-5 sm:p-8 shadow-2xl flex flex-col items-center">
        {/* Large Official BioChess Logo */}
        <div className="relative w-32 h-32 sm:w-52 sm:h-52 rounded-xl overflow-hidden border border-[#3C3A36] bg-black shadow-lg mb-4 sm:mb-5">
          <Image
            src={BIOCHESS_ICON}
            alt="BioChess"
            fill
            priority
            unoptimized
            sizes="(max-width: 640px) 128px, 208px"
            className="object-contain"
            referrerPolicy="no-referrer"
          />
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white text-center">
          BioChess
        </h1>

        <div className="w-full mt-4">
          <LanguagePicker
            lang={lang}
            country={country}
            onChange={onLocaleChange}
            label={dict.chooseLanguage}
            searchPlaceholder={dict.searchLanguage}
            variant="full"
          />
        </div>

        {step === 'google' ? (
          <>
            <p className="text-sm text-[#BABABA] text-center mt-4 leading-relaxed">
              {dict.tagline}
            </p>

            {error && (
              <p className="w-full mt-4 text-xs text-red-200 bg-red-950/60 border border-red-500/40 rounded px-3 py-2 text-center">
                {error}
              </p>
            )}

            <button
              type="button"
              disabled={connecting}
              onClick={onGoogleSignIn}
              className="w-full mt-5 py-3 px-4 rounded-md bg-[#81B64C] hover:bg-[#95C85E] active:translate-y-0.5 disabled:opacity-45 disabled:pointer-events-none text-white text-base font-bold border-b-4 border-[#5D8A32] transition-colors inline-flex items-center justify-center gap-2.5"
            >
              <LogIn className="w-5 h-5" />
              <span>{connecting ? dict.connecting : dict.signInWithGoogle}</span>
            </button>

            {onPlayOffline && (
              <button
                type="button"
                onClick={onPlayOffline}
                className="w-full mt-2.5 py-2.5 px-4 rounded-md bg-[#302E2B] hover:bg-[#3C3A36] border border-[#45433E] text-[#E5E4E2] text-sm font-bold transition-colors inline-flex items-center justify-center gap-2"
              >
                <Bot className="w-4 h-4 text-[#81B64C] shrink-0" />
                <span>{offlineCopy.playOfflineBtn}</span>
              </button>
            )}
          </>
        ) : (
          <>
            <p className="text-sm text-[#BABABA] text-center mt-4">
              {dict.chooseUsernameDesc}
            </p>

            <form onSubmit={handleSubmitUsername} className="w-full mt-4 space-y-4">
              <div>
                <label
                  htmlFor="auth-username"
                  className="block text-xs font-semibold text-[#C3C2C0] mb-1.5"
                >
                  {dict.usernameLabel}
                </label>
                <input
                  id="auth-username"
                  type="text"
                  autoFocus
                  autoComplete="username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (error) onClearError();
                  }}
                  placeholder={dict.usernamePlaceholder}
                  maxLength={20}
                  className="w-full bg-[#302E2B] border border-[#45433E] rounded px-3.5 py-2.5 text-sm text-white placeholder:text-[#7E7D7A] focus:outline-none focus:border-[#81B64C]"
                />
              </div>

              {error && (
                <p className="text-xs text-red-200 bg-red-950/60 border border-red-500/40 rounded px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={connecting || username.trim().length < 2}
                className="w-full py-3 px-4 rounded-md bg-[#81B64C] hover:bg-[#95C85E] active:translate-y-0.5 disabled:opacity-45 disabled:pointer-events-none text-white text-base font-bold border-b-4 border-[#5D8A32] transition-colors inline-flex items-center justify-center gap-2"
              >
                <UserCheck className="w-5 h-5" />
                <span>{connecting ? dict.connecting : dict.startPlaying}</span>
              </button>

              <button
                type="button"
                onClick={onSwitchGoogleAccount}
                className="w-full py-2 text-xs text-[#9E9D9A] hover:text-white transition-colors"
              >
                {dict.switchGoogleAccount}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
