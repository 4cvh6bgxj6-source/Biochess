'use client';

import React from 'react';
import { getLocalizedMoveQualityText } from '@/lib/i18n';
import type { VisualMoveQuality } from '@/lib/types';

export interface QualityMetaEntry {
  symbol: string;
  title: string;
  subtitle: string;
  bgClass: string;
  gradientClass: string;
  textClass: string;
  borderClass: string;
  chipBgClass: string;
}

export const QUALITY_META: Record<VisualMoveQuality, QualityMetaEntry> = {
  brilliant: {
    symbol: '!!',
    title: 'Brilliant',
    subtitle: 'Sound sacrifice or deep tactical combination verified by Stockfish',
    bgClass: 'bg-[#1BACA6]',
    gradientClass: 'bg-gradient-to-b from-[#23D1CA] to-[#148E89]',
    textClass: 'text-[#28DDD6]',
    borderClass: 'border-[#1BACA6]/50',
    chipBgClass: 'bg-[#1BACA6]/14',
  },
  great: {
    symbol: '!',
    title: 'Great',
    subtitle: 'Only accurate move in a critical position',
    bgClass: 'bg-[#5C8BB0]',
    gradientClass: 'bg-gradient-to-b from-[#72A5CE] to-[#467194]',
    textClass: 'text-[#84BBE8]',
    borderClass: 'border-[#5C8BB0]/50',
    chipBgClass: 'bg-[#5C8BB0]/14',
  },
  best: {
    symbol: '★',
    title: 'Best',
    subtitle: "Stockfish's top choice in this position",
    bgClass: 'bg-[#81B64C]',
    gradientClass: 'bg-gradient-to-b from-[#94C95E] to-[#689A37]',
    textClass: 'text-[#9FD668]',
    borderClass: 'border-[#81B64C]/55',
    chipBgClass: 'bg-[#81B64C]/16',
  },
  excellent: {
    symbol: '✓✓',
    title: 'Excellent',
    subtitle: 'Very strong move, almost equal to the best choice',
    bgClass: 'bg-[#96BC4B]',
    gradientClass: 'bg-gradient-to-b from-[#A5CD56] to-[#749B2E]',
    textClass: 'text-[#B2DB63]',
    borderClass: 'border-[#96BC4B]/50',
    chipBgClass: 'bg-[#96BC4B]/14',
  },
  good: {
    symbol: '✓',
    title: 'Good',
    subtitle: 'Solid move aligned with the engine',
    bgClass: 'bg-[#789B54]',
    gradientClass: 'bg-gradient-to-b from-[#89AE63] to-[#5E7E3E]',
    textClass: 'text-[#A0C47B]',
    borderClass: 'border-[#789B54]/45',
    chipBgClass: 'bg-[#789B54]/14',
  },
  tricky: {
    symbol: '!?',
    title: 'Tricky',
    subtitle: 'Tactical move posing practical problems that require a precise reply',
    bgClass: 'bg-[#9B59B6]',
    gradientClass: 'bg-gradient-to-b from-[#B36FD6] to-[#7D3C98]',
    textClass: 'text-[#D49DF0]',
    borderClass: 'border-[#9B59B6]/55',
    chipBgClass: 'bg-[#9B59B6]/16',
  },
  book: {
    symbol: 'B',
    title: 'Book',
    subtitle: 'Opening theory move',
    bgClass: 'bg-[#A88865]',
    gradientClass: 'bg-gradient-to-b from-[#BA9A76] to-[#886948]',
    textClass: 'text-[#D6B590]',
    borderClass: 'border-[#A88865]/50',
    chipBgClass: 'bg-[#A88865]/15',
  },
  forced: {
    symbol: '→',
    title: 'Forced',
    subtitle: 'Only legal move available on the board',
    bgClass: 'bg-[#5E81AC]',
    gradientClass: 'bg-gradient-to-b from-[#7296C2] to-[#476891]',
    textClass: 'text-[#8CB0DC]',
    borderClass: 'border-[#5E81AC]/50',
    chipBgClass: 'bg-[#5E81AC]/14',
  },
  neutral: {
    symbol: '?!',
    title: 'Inaccuracy',
    subtitle: 'Slightly weaker than the best move',
    bgClass: 'bg-[#D9A426]',
    gradientClass: 'bg-gradient-to-b from-[#E8B535] to-[#B68514]',
    textClass: 'text-[#F2CB57]',
    borderClass: 'border-[#D9A426]/50',
    chipBgClass: 'bg-[#D9A426]/14',
  },
  inaccuracy: {
    symbol: '?!',
    title: 'Inaccuracy',
    subtitle: 'Slightly weaker than the best move',
    bgClass: 'bg-[#D9A426]',
    gradientClass: 'bg-gradient-to-b from-[#E8B535] to-[#B68514]',
    textClass: 'text-[#F2CB57]',
    borderClass: 'border-[#D9A426]/50',
    chipBgClass: 'bg-[#D9A426]/14',
  },
  mistake: {
    symbol: '?',
    title: 'Mistake',
    subtitle: 'This gives away a noticeable advantage',
    bgClass: 'bg-[#E6912C]',
    gradientClass: 'bg-gradient-to-b from-[#F3A03B] to-[#C47418]',
    textClass: 'text-[#FFB357]',
    borderClass: 'border-[#E6912C]/50',
    chipBgClass: 'bg-[#E6912C]/14',
  },
  missed_win: {
    symbol: '✕',
    title: 'Missed Win',
    subtitle: 'Missed a clear winning opportunity',
    bgClass: 'bg-[#E06D3B]',
    gradientClass: 'bg-gradient-to-b from-[#ED7D4C] to-[#BC5123]',
    textClass: 'text-[#FA9062]',
    borderClass: 'border-[#E06D3B]/50',
    chipBgClass: 'bg-[#E06D3B]/14',
  },
  blunder: {
    symbol: '??',
    title: 'Blunder',
    subtitle: 'Critical mistake that changes the game',
    bgClass: 'bg-[#CA3431]',
    gradientClass: 'bg-gradient-to-b from-[#E14542] to-[#A4221F]',
    textClass: 'text-[#F66D6A]',
    borderClass: 'border-[#CA3431]/55',
    chipBgClass: 'bg-[#CA3431]/16',
  },
};

export function getQualityMeta(quality: VisualMoveQuality, lang?: string): QualityMetaEntry {
  const base = QUALITY_META[quality] || QUALITY_META.good;
  const loc = getLocalizedMoveQualityText(quality, lang);
  return {
    ...base,
    title: loc.title,
    subtitle: loc.subtitle,
  };
}

function QualityGlyphSvg({ quality }: { quality: VisualMoveQuality }) {
  switch (quality) {
    case 'brilliant':
      return (
        <svg viewBox="0 0 24 24" className="w-[72%] h-[72%]" fill="none" aria-hidden="true">
          <path
            d="M7.6 5.2H10.4L9.7 13.8H8.3L7.6 5.2ZM13.6 5.2H16.4L15.7 13.8H14.3L13.6 5.2Z"
            fill="white"
          />
          <circle cx="9" cy="17.5" r="1.55" fill="white" />
          <circle cx="15" cy="17.5" r="1.55" fill="white" />
          <path
            d="M19.2 3.2L19.7 4.7L21.2 5.2L19.7 5.7L19.2 7.2L18.7 5.7L17.2 5.2L18.7 4.7L19.2 3.2Z"
            fill="white"
            fillOpacity="0.9"
          />
        </svg>
      );
    case 'great':
      return (
        <svg viewBox="0 0 24 24" className="w-[70%] h-[70%]" fill="none" aria-hidden="true">
          <path d="M10.4 4.8H13.6L12.9 14.2H11.1L10.4 4.8Z" fill="white" />
          <circle cx="12" cy="18" r="1.75" fill="white" />
        </svg>
      );
    case 'best':
      return (
        <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill="none" aria-hidden="true">
          <path
            d="M12 3.4L14.55 8.58L20.26 9.41L16.13 13.43L17.1 19.12L12 16.43L6.9 19.12L7.87 13.43L3.74 9.41L9.45 8.58L12 3.4Z"
            fill="white"
          />
        </svg>
      );
    case 'excellent':
      return (
        <svg viewBox="0 0 24 24" className="w-[70%] h-[70%]" fill="none" aria-hidden="true">
          <path
            d="M5 13.2L8.4 16.6L14.8 9.2"
            stroke="white"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M11.6 16.4L13.3 18L19.4 10.8"
            stroke="white"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.92"
          />
        </svg>
      );
    case 'good':
      return (
        <svg viewBox="0 0 24 24" className="w-[66%] h-[66%]" fill="none" aria-hidden="true">
          <path
            d="M6.2 12.6L10.2 16.6L17.8 8.2"
            stroke="white"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'tricky':
      return (
        <svg viewBox="0 0 24 24" className="w-[74%] h-[74%]" fill="none" aria-hidden="true">
          <path d="M6.3 5.2H8.9L8.3 13.8H6.9L6.3 5.2Z" fill="white" />
          <circle cx="7.6" cy="17.2" r="1.45" fill="white" />
          <path
            d="M11.4 8.2C11.4 6.2 12.9 5 15.1 5C17.2 5 18.6 6.2 18.6 8C18.6 9.4 17.8 10.2 16.6 11C15.8 11.5 15.6 12 15.6 13.1V13.6H13.6V12.9C13.6 11.3 14.1 10.4 15.2 9.6C16.1 9 16.4 8.6 16.4 8C16.4 7.2 15.8 6.8 15 6.8C14.1 6.8 13.5 7.3 13.5 8.3H11.4V8.2Z"
            fill="white"
          />
          <circle cx="14.6" cy="17.2" r="1.45" fill="white" />
        </svg>
      );
    case 'book':
      return (
        <svg viewBox="0 0 24 24" className="w-[66%] h-[66%]" fill="none" aria-hidden="true">
          <path
            d="M4.8 6.4C4.8 5.6 5.4 5 6.2 5H10.2C11.1 5 11.7 5.6 12 6.4C12.3 5.6 12.9 5 13.8 5H17.8C18.6 5 19.2 5.6 19.2 6.4V17.4C19.2 18.1 18.6 18.7 17.9 18.7H13.6C12.8 18.7 12.2 19.1 12 19.6C11.8 19.1 11.2 18.7 10.4 18.7H6.1C5.4 18.7 4.8 18.1 4.8 17.4V6.4Z"
            fill="white"
            fillOpacity="0.96"
          />
          <path d="M12 6.6V19" stroke="#886948" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'forced':
      return (
        <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill="none" aria-hidden="true">
          <path
            d="M5.5 12H16.5M16.5 12L12.2 7.7M16.5 12L12.2 16.3"
            stroke="white"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18.8 7V17"
            stroke="white"
            strokeWidth="2.3"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'inaccuracy':
    case 'neutral':
      return (
        <svg viewBox="0 0 24 24" className="w-[74%] h-[74%]" fill="none" aria-hidden="true">
          <path
            d="M5.4 8.2C5.4 6.2 6.9 5 9.1 5C11.2 5 12.6 6.2 12.6 8C12.6 9.4 11.8 10.2 10.6 11C9.8 11.5 9.6 12 9.6 13.1V13.6H7.6V12.9C7.6 11.3 8.1 10.4 9.2 9.6C10.1 9 10.4 8.6 10.4 8C10.4 7.2 9.8 6.8 9 6.8C8.1 6.8 7.5 7.3 7.5 8.3H5.4V8.2Z"
            fill="white"
          />
          <circle cx="8.6" cy="17.2" r="1.45" fill="white" />
          <path d="M15.1 5.2H17.7L17.1 13.8H15.7L15.1 5.2Z" fill="white" />
          <circle cx="16.4" cy="17.2" r="1.45" fill="white" />
        </svg>
      );
    case 'mistake':
      return (
        <svg viewBox="0 0 24 24" className="w-[70%] h-[70%]" fill="none" aria-hidden="true">
          <path
            d="M7.9 8.4C7.9 6.1 9.7 4.6 12.2 4.6C14.7 4.6 16.4 6 16.4 8.2C16.4 9.8 15.5 10.8 14 11.7C13 12.3 12.8 12.8 12.8 14.1V14.5H10.4V13.8C10.4 12 11 10.9 12.4 10C13.4 9.4 13.8 8.9 13.8 8.2C13.8 7.3 13.1 6.7 12.1 6.7C11 6.7 10.3 7.4 10.3 8.5H7.9V8.4Z"
            fill="white"
          />
          <circle cx="11.6" cy="18.1" r="1.65" fill="white" />
        </svg>
      );
    case 'missed_win':
      return (
        <svg viewBox="0 0 24 24" className="w-[62%] h-[62%]" fill="none" aria-hidden="true">
          <path
            d="M6.8 6.8L17.2 17.2M17.2 6.8L6.8 17.2"
            stroke="white"
            strokeWidth="2.9"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'blunder':
      return (
        <svg viewBox="0 0 24 24" className="w-[76%] h-[76%]" fill="none" aria-hidden="true">
          <path
            d="M4.2 8.2C4.2 6.3 5.6 5.1 7.6 5.1C9.5 5.1 10.8 6.2 10.8 7.9C10.8 9.2 10.1 10 9 10.7C8.3 11.2 8.1 11.6 8.1 12.6V13.2H6.3V12.4C6.3 10.9 6.8 10 7.8 9.4C8.5 8.9 8.8 8.5 8.8 7.9C8.8 7.2 8.2 6.8 7.5 6.8C6.7 6.8 6.2 7.3 6.2 8.2H4.2Z"
            fill="white"
          />
          <circle cx="7.2" cy="17.1" r="1.4" fill="white" />
          <path
            d="M12.9 8.2C12.9 6.3 14.3 5.1 16.3 5.1C18.2 5.1 19.5 6.2 19.5 7.9C19.5 9.2 18.8 10 17.7 10.7C17 11.2 16.8 11.6 16.8 12.6V13.2H15V12.4C15 10.9 15.5 10 16.5 9.4C17.2 8.9 17.5 8.5 17.5 7.9C17.5 7.2 16.9 6.8 16.2 6.8C15.4 6.8 14.9 7.3 14.9 8.2H12.9Z"
            fill="white"
          />
          <circle cx="15.9" cy="17.1" r="1.4" fill="white" />
        </svg>
      );
  }
}

interface MoveQualityBadgeProps {
  quality?: VisualMoveQuality;
  size?: 'sm' | 'md' | 'board';
  lang?: string;
}

export function MoveQualityBadge({ quality, size = 'sm', lang }: MoveQualityBadgeProps) {
  if (!quality || !(quality in QUALITY_META)) return null;
  const meta = getQualityMeta(quality, lang);

  const sizeClasses =
    size === 'board'
      ? 'w-[22px] h-[22px] shadow-[0_2px_6px_rgba(0,0,0,0.55)] ring-2 ring-[#262421]'
      : size === 'md'
        ? 'w-6 h-6 shadow-sm ring-1 ring-inset ring-white/20'
        : 'w-[18px] h-[18px] ring-1 ring-inset ring-white/15';

  return (
    <span
      title={`${meta.title}: ${meta.subtitle}`}
      aria-label={meta.title}
      className={`inline-flex items-center justify-center rounded-full shrink-0 select-none transition-transform duration-150 ease-out hover:scale-110 motion-reduce:transition-none motion-reduce:hover:scale-100 ${meta.gradientClass} ${sizeClasses}`}
    >
      <QualityGlyphSvg quality={quality} />
    </span>
  );
}
