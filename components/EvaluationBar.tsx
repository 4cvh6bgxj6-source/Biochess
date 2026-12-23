'use client';

import React from 'react';
import {
  evalToWhiteBarPct,
  formatEvalBarAriaText,
  formatEvalBarLabel,
  type EvalBarSnapshot,
} from '@/lib/eval-bar';

export interface EvaluationBarProps {
  /** Current position evaluation from White's perspective (+ White, - Black). */
  snapshot: EvalBarSnapshot;
  /** Optional language code for tooltip and accessibility text. */
  lang?: string;
  /** Optional extra wrapper class. */
  className?: string;
}

/**
 * Chess.com-inspired vertical evaluation bar.
 * Convention is strictly fixed:
 *  - White fill on the BOTTOM
 *  - Black fill on the TOP
 *  - Proportion reflects Stockfish 19 White-perspective advantage (+ White, - Black).
 */
export function EvaluationBar({ snapshot, lang, className = '' }: EvaluationBarProps) {
  const isPending = Boolean(snapshot.isPending);
  const whitePct = isPending
    ? 50
    : evalToWhiteBarPct(snapshot.scoreCpWhite, snapshot.mateIn, snapshot.terminalLabel);
  const blackPct = Math.max(0, Math.min(100, 100 - whitePct));
  const label = isPending
    ? '…'
    : formatEvalBarLabel(snapshot.scoreCpWhite, snapshot.mateIn, snapshot.terminalLabel);
  const ariaText = formatEvalBarAriaText(snapshot, lang);

  // Anchor label inside the leading side (or White bottom on equality).
  const anchorBottom = isPending ? true : whitePct >= 50;
  // On 100% / 0% checkmate, ensure text contrast matches the full dominant fill.
  const textColorClass = isPending
    ? 'text-[#6B6862]'
    : anchorBottom
      ? 'text-[#22201D]'
      : 'text-[#F0EDE8]';

  return (
    <div
      role="meter"
      aria-label={ariaText}
      aria-valuemin={-1000}
      aria-valuemax={1000}
      aria-valuenow={
        isPending ? 0 : Math.max(-1000, Math.min(1000, Math.round(snapshot.scoreCpWhite)))
      }
      aria-valuetext={ariaText}
      title={ariaText}
      className={`relative w-[26px] sm:w-[32px] shrink-0 rounded-[4px] overflow-hidden border border-[#3C3A36] bg-[#2B2926] select-none flex flex-col ${className}`}
    >
      {/* Top: Black advantage region */}
      <div
        data-eval-side="black"
        className="w-full bg-[#2B2926] transition-[height] duration-300 ease-out motion-reduce:transition-none"
        style={{ height: `${blackPct}%` }}
      />

      {/* Bottom: White advantage region */}
      <div
        data-eval-side="white"
        className="w-full flex-1 bg-[#F0EDE8] transition-[height] duration-300 ease-out motion-reduce:transition-none"
      />

      {/* Subtle 50/50 equilibrium tick */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 h-px bg-[#81B64C]/45"
      />

      {/* Crisp horizontal numeric readout anchored on the leading side */}
      <span
        aria-live="polite"
        className={`pointer-events-none absolute inset-x-0 text-center font-mono-tabular tabular-nums font-bold tracking-tight leading-none text-[8.5px] sm:text-[9.5px] px-[1px] ${
          anchorBottom ? 'bottom-1.5' : 'top-1.5'
        } ${textColorClass} ${isPending ? 'opacity-70' : ''}`}
      >
        {label}
      </span>
    </div>
  );
}
