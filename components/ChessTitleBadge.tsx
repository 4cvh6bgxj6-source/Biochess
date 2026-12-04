'use client';

import React from 'react';

export type ChessTitle = 'GM' | 'IM';

export function getChessTitle(elo?: number | null): ChessTitle | null {
  if (typeof elo !== 'number' || !Number.isFinite(elo)) return null;
  if (elo >= 2800) return 'GM';
  if (elo >= 2000) return 'IM';
  return null;
}

interface ChessTitleBadgeProps {
  elo?: number | null;
  size?: 'xs' | 'sm';
}

export function ChessTitleBadge({ elo, size = 'sm' }: ChessTitleBadgeProps) {
  const title = getChessTitle(elo);
  if (!title) return null;

  const fullTitle = title === 'GM' ? 'Grand Master (GM)' : 'International Master (IM)';
  const sizeClass =
    size === 'xs'
      ? 'px-1 py-[1px] text-[9px] leading-none'
      : 'px-1.5 py-[2px] text-[10px] leading-none';

  return (
    <span
      title={fullTitle}
      aria-label={fullTitle}
      className={`inline-flex items-center justify-center rounded-[3px] bg-[#C62828] border border-[#F87171]/45 text-white font-black tracking-wide uppercase shrink-0 select-none ${sizeClass}`}
    >
      {title}
    </span>
  );
}
