'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { evaluatePositionWithStockfish } from '@/lib/stockfish-engine';
import {
  getCachedEvalBar,
  getTerminalEvalFromFen,
  setCachedEvalBar,
  type EvalBarSnapshot,
} from '@/lib/eval-bar';

const PENDING_SNAPSHOT: EvalBarSnapshot = {
  scoreCpWhite: 0,
  isPending: true,
};

export interface UsePositionEvalBarOptions {
  /** Whether live Stockfish evaluation should run for this FEN. */
  enabled: boolean;
  /** Target search depth (snappy default for live play). */
  depth?: number;
  /** Max movetime per position in milliseconds. */
  movetimeMs?: number;
  /** Small debounce so rapid move sequences abort superseded searches cleanly. */
  debounceMs?: number;
}

/**
 * Evaluates a single FEN with Stockfish 19 strictly in White-positive convention.
 * - Immediately returns terminal mate/draw evaluations (0ms).
 * - Immediately hits the FEN cache when browsing history (0ms).
 * - Never leaks a stale evaluation belonging to a previous FEN.
 * - Cancels in-flight searches with AbortController + request sequence tokens.
 * - Purely client-side: requires no account or Firebase.
 */
export function usePositionEvalBar(
  fen: string,
  options: UsePositionEvalBarOptions
): EvalBarSnapshot {
  const { enabled, depth = 11, movetimeMs = 300, debounceMs = 110 } = options;
  const [asyncResult, setAsyncResult] = useState<{
    fen: string;
    snapshot: EvalBarSnapshot;
  } | null>(null);
  const requestSeqRef = useRef(0);

  const immediateSnapshot = useMemo<EvalBarSnapshot | null>(() => {
    if (!enabled || !fen) return null;
    const terminal = getTerminalEvalFromFen(fen);
    if (terminal) return terminal;
    return getCachedEvalBar(fen);
  }, [enabled, fen]);

  useEffect(() => {
    if (!enabled || !fen) return;
    if (getTerminalEvalFromFen(fen) || getCachedEvalBar(fen)) return;

    const reqId = ++requestSeqRef.current;
    const controller = new AbortController();
    const targetFen = fen;

    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await evaluatePositionWithStockfish(targetFen, {
            depth,
            movetimeMs,
            multiPv: 1,
            signal: controller.signal,
          });
          if (controller.signal.aborted || requestSeqRef.current !== reqId || !res) {
            return;
          }
          const snapshot: EvalBarSnapshot = {
            scoreCpWhite: res.scoreCpWhite,
            mateIn: res.mateIn,
            engineSource: res.engineSource,
            depth: res.reachedDepth,
            isPending: false,
          };
          setCachedEvalBar(targetFen, snapshot);
          setAsyncResult({ fen: targetFen, snapshot });
        } catch {
          // Non-fatal: keep discreet pending state if engine search was interrupted
        }
      })();
    }, debounceMs);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [debounceMs, depth, enabled, fen, movetimeMs]);

  if (!enabled || !fen) {
    return PENDING_SNAPSHOT;
  }
  if (immediateSnapshot) {
    return immediateSnapshot;
  }
  if (asyncResult && asyncResult.fen === fen) {
    return asyncResult.snapshot;
  }
  return PENDING_SNAPSHOT;
}
