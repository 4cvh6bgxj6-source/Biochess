import { Chess } from 'chess.js';

export interface EvalBarSnapshot {
  /** Centipawn score from White's perspective (> 0 White advantage, < 0 Black advantage). */
  scoreCpWhite: number;
  /** Forced mate distance from White's perspective (> 0 White mates, < 0 Black mates). */
  mateIn?: number | null;
  /** True when the board position itself is terminal (checkmate, stalemate, draw). */
  isTerminal?: boolean;
  /** Terminal outcome label displayed when the game is over on the board. */
  terminalLabel?: '1-0' | '0-1' | '½-½' | null;
  /** True when Stockfish is still evaluating this exact FEN and no cached value exists. */
  isPending?: boolean;
  /** Engine source producing the score. */
  engineSource?: 'stockfish' | 'fallback';
  /** Reached search depth if available. */
  depth?: number;
}

const EVAL_BAR_CACHE_MAX = 256;
const evalBarCache = new Map<string, EvalBarSnapshot>();

function normalizeFenKey(fen: string): string {
  return fen.trim().replace(/\s+/g, ' ');
}

export function getCachedEvalBar(fen: string): EvalBarSnapshot | null {
  if (!fen) return null;
  const key = normalizeFenKey(fen);
  const hit = evalBarCache.get(key);
  if (!hit) return null;
  // Refresh insertion order for lightweight LRU eviction
  evalBarCache.delete(key);
  evalBarCache.set(key, hit);
  return hit;
}

export function setCachedEvalBar(fen: string, value: EvalBarSnapshot): void {
  if (!fen || value.isPending) return;
  const key = normalizeFenKey(fen);
  // Do not overwrite an exact Stockfish evaluation with a shallower fallback result
  const existing = evalBarCache.get(key);
  if (
    existing &&
    existing.engineSource === 'stockfish' &&
    value.engineSource === 'fallback'
  ) {
    return;
  }
  if (
    existing &&
    existing.engineSource === value.engineSource &&
    typeof existing.depth === 'number' &&
    typeof value.depth === 'number' &&
    existing.depth > value.depth
  ) {
    return;
  }
  if (evalBarCache.has(key)) {
    evalBarCache.delete(key);
  } else if (evalBarCache.size >= EVAL_BAR_CACHE_MAX) {
    const oldestKey = evalBarCache.keys().next().value;
    if (oldestKey) evalBarCache.delete(oldestKey);
  }
  evalBarCache.set(key, value);
}

/**
 * Instantly resolves terminal board positions (checkmate, stalemate, draws)
 * using chess.js so the evaluation bar never waits for Stockfish or guesses.
 */
export function getTerminalEvalFromFen(fen: string): EvalBarSnapshot | null {
  if (!fen) return null;
  try {
    const chess = new Chess(fen);
    if (chess.isCheckmate()) {
      // Side to move is checkmated -> the opposite side delivered mate
      const whiteWon = chess.turn() === 'b';
      return {
        scoreCpWhite: whiteWon ? 30000 : -30000,
        mateIn: 0,
        isTerminal: true,
        terminalLabel: whiteWon ? '1-0' : '0-1',
        engineSource: 'stockfish',
        depth: 1,
      };
    }
    if (
      chess.isStalemate() ||
      chess.isInsufficientMaterial() ||
      chess.isThreefoldRepetition() ||
      chess.isDrawByFiftyMoves()
    ) {
      return {
        scoreCpWhite: 0,
        mateIn: undefined,
        isTerminal: true,
        terminalLabel: '½-½',
        engineSource: 'stockfish',
        depth: 1,
      };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Converts a White-perspective centipawn/mate evaluation to the bottom White
 * portion percentage (0..100). Balanced 0 cp always maps to exact 50%.
 */
export function evalToWhiteBarPct(
  cpWhite: number,
  mateIn?: number | null,
  terminalLabel?: '1-0' | '0-1' | '½-½' | null
): number {
  if (terminalLabel === '1-0') return 100;
  if (terminalLabel === '0-1') return 0;
  if (terminalLabel === '½-½') return 50;

  if (typeof mateIn === 'number' && mateIn !== 0) {
    return mateIn > 0 ? 96 : 4;
  }
  if (cpWhite >= 29000) return 100;
  if (cpWhite <= -29000) return 0;
  if (Math.abs(cpWhite) < 5) return 50;

  const clamped = Math.max(-1000, Math.min(1000, cpWhite));
  const sigmoid = 1 / (1 + Math.exp(-clamped / 260));
  return Math.max(5, Math.min(95, Math.round(sigmoid * 1000) / 10));
}

/**
 * Formats a White-perspective score for compact vertical eval bar display.
 * Uses Chess.com-style compact rounding so strings never clip horizontally.
 */
export function formatEvalBarLabel(
  cpWhite: number,
  mateIn?: number | null,
  terminalLabel?: '1-0' | '0-1' | '½-½' | null
): string {
  if (terminalLabel) return terminalLabel;

  if (typeof mateIn === 'number' && mateIn !== 0) {
    return mateIn > 0 ? `M${mateIn}` : `-M${Math.abs(mateIn)}`;
  }
  if (cpWhite >= 29000) return '1-0';
  if (cpWhite <= -29000) return '0-1';
  if (Math.abs(cpWhite) < 5) return '0.0';

  const pawns = cpWhite / 100;
  if (Math.abs(pawns) >= 10) {
    const rounded = Math.round(pawns);
    return rounded > 0 ? `+${rounded}` : `${rounded}`;
  }
  return pawns > 0 ? `+${pawns.toFixed(1)}` : pawns.toFixed(1);
}

/**
 * Accessible human-readable tooltip / aria text for the evaluation bar.
 */
export function formatEvalBarAriaText(
  snapshot: EvalBarSnapshot,
  lang?: string
): string {
  const isIt = (lang || 'it').toLowerCase().startsWith('it');
  if (snapshot.isPending) {
    return isIt ? 'Valutazione Stockfish 19 in corso' : 'Stockfish 19 evaluating';
  }
  if (snapshot.terminalLabel === '1-0') {
    return isIt ? 'Scacco matto: vince il Bianco (1-0)' : 'Checkmate: White wins (1-0)';
  }
  if (snapshot.terminalLabel === '0-1') {
    return isIt ? 'Scacco matto: vince il Nero (0-1)' : 'Checkmate: Black wins (0-1)';
  }
  if (snapshot.terminalLabel === '½-½') {
    return isIt ? 'Partita patta (½-½)' : 'Draw (½-½)';
  }
  if (typeof snapshot.mateIn === 'number' && snapshot.mateIn !== 0) {
    const n = Math.abs(snapshot.mateIn);
    if (snapshot.mateIn > 0) {
      return isIt ? `Bianco ha matto in ${n}` : `White has mate in ${n}`;
    }
    return isIt ? `Nero ha matto in ${n}` : `Black has mate in ${n}`;
  }
  const label = formatEvalBarLabel(snapshot.scoreCpWhite, snapshot.mateIn, snapshot.terminalLabel);
  const src =
    snapshot.engineSource === 'fallback'
      ? isIt
        ? 'Motore locale'
        : 'Local engine'
      : 'Stockfish 19';
  const depthSuffix = snapshot.depth ? ` (d${snapshot.depth})` : '';
  return `${src}${depthSuffix}: ${label}`;
}
