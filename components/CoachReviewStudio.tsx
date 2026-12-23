'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Eye,
  EyeOff,
  FileUp,
  GraduationCap,
  HelpCircle,
  LayoutGrid,
  Loader2,
  MessageSquare,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
  Upload,
} from 'lucide-react';
import type { GameMove, GameState, MoveQuality, PieceColor, SavedGameReview } from '@/lib/types';
import {
  analysisToSavedReview,
  analyzeFullGameWithEngine,
  analyzeSinglePositionWithStockfish,
  answerPositionCoachQuestion,
  evaluateStudentMoveWithStockfish,
  extractFenCandidate,
  gameStateToParsedInput,
  generatePositionCoachSummary,
  getMoveVariationOnDemand,
  getMoveVariationWithStockfish,
  isLikelyFen,
  parsePgnForAnalysis,
  translateOpeningName,
  validateAndNormalizeFen,
  type AnalyzedMove,
  type CoachMoveClass,
  type FullGameAnalysis,
  type ParsedGameInput,
  type PositionAnalysisResult,
  type StudentAttemptEvaluation,
} from '@/lib/game-analyzer';
import {
  evaluatePositionWithStockfish,
  STOCKFISH_PRESETS,
  type StockfishDepthPreset,
} from '@/lib/stockfish-engine';
import {
  generateOpeningDebrief,
  generateStudentMoveFeedback,
  handleDeterministicCoachQuestion,
  type CoachNarrativeResponse,
  type LivePositionEvalContext,
} from '@/lib/coach-engine';
import { getUiDict, normalizeUiLang, translateEndReason, type UiDictionary } from '@/lib/i18n';
import { soundFX } from '@/lib/sound';
import { ChessBoard, type BoardArrow, type BoardHighlight } from './ChessBoard';
import { EvaluationBar } from './EvaluationBar';
import { getQualityMeta, MoveQualityBadge } from './MoveQualityBadge';
import { PositionBuilder } from './PositionBuilder';
import { CustomPositionPlay } from './CustomPositionPlay';
import { getTerminalEvalFromFen, type EvalBarSnapshot } from '@/lib/eval-bar';
import { usePositionEvalBar } from '@/hooks/usePositionEvalBar';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

function buildSamplePgn(dict: UiDictionary): string {
  return `[Event "BioChess"]
[White "${dict.colorWhite}"]
[Black "${dict.colorBlack}"]
[Result "0-1"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 Nxe4 8. O-O Nxc3 9. bxc3 Bxc3 10. Qb3 Bxa1 11. Bxf7+ Kf8 12. Bg5 Ne7 13. Ne5 d5 14. Qf3 Bf5 15. Bxe7+ Qxe7 16. Qxf5 Qf6 17. Nd7+ Kxf7 18. Nxf6 gxf6 19. Qxd5+ Kg6 20. Rxa1 c6 0-1`;
}

interface CoachChatEntry {
  id: string;
  role: 'coach' | 'student';
  text: string;
  suggestedReplies?: string[];
  focusPly?: number;
  streaming?: boolean;
}

interface VariationPreviewState {
  basePly: number;
  label: string;
  sans: string[];
  fens: string[];
  movesMeta: Array<{ from: string; to: string }>;
  stepIndex: number;
}

export interface CoachReviewStudioProps {
  myUsername: string;
  myElo: number;
  lang: string;
  initialGame?: GameState | null;
  initialPgn?: { pgn: string; playerColor: PieceColor; id?: string } | null;
  savedReviews: SavedGameReview[];
  onSaveReview: (review: SavedGameReview) => void;
  onBackToLobby: () => void;
  onBackToGame?: () => void;
  onRequestOpenStats: () => void;
}

function formatEvalStr(cpWhite: number, mateIn?: number): string {
  if (typeof mateIn === 'number' && mateIn !== 0) {
    return mateIn > 0 ? `M${mateIn}` : `-M${Math.abs(mateIn)}`;
  }
  const pawns = cpWhite / 100;
  return pawns >= 0 ? `+${pawns.toFixed(1)}` : pawns.toFixed(1);
}

function mapClassToBoardQuality(cls: CoachMoveClass): MoveQuality {
  if (cls === 'inaccuracy' || cls === 'tricky') return 'neutral';
  if (cls === 'missed_win') return 'mistake';
  if (cls === 'best' || cls === 'excellent' || cls === 'forced') return 'good';
  return cls;
}

function extractMoveTokenTarget(
  rawToken: string,
  moves: AnalyzedMove[]
): { ply: number; mode: 'before_move' | 'after_move' } | null {
  const clean = rawToken.trim();
  // Match "14. Qf3" or "14... Qf6"
  const numSanMatch = clean.match(/^(\d{1,3})\s*(\.{1,3})\s*([^\s]+)$/);
  if (numSanMatch) {
    const moveNum = Number(numSanMatch[1]);
    const isBlack = numSanMatch[2] === '...';
    const sanClean = numSanMatch[3].replace(/[+#?!]+$/g, '');
    const found = moves.find(
      (m) =>
        m.moveNumber === moveNum &&
        m.color === (isBlack ? 'b' : 'w') &&
        m.san.replace(/[+#]/g, '') === sanClean
    );
    if (found) return { ply: found.ply, mode: 'after_move' };
  }

  // Match standalone SAN like "Nf3" or "Bxf7+"
  if (
    /^(?:O-O(?:-O)?|[KQRBN][a-h1-8]?[a-h1-8]?x?[a-h][1-8]|(?:[a-h]x)?[a-h][1-8](?:=[QRBN])?)[+#]?$/.test(
      clean
    )
  ) {
    const sanClean = clean.replace(/[+#]/g, '');
    const found = moves.find((m) => m.san.replace(/[+#]/g, '') === sanClean);
    if (found) return { ply: found.ply, mode: 'after_move' };
  }
  return null;
}

function playSoundForSan(san: string, captured?: string) {
  if (san.includes('#')) {
    soundFX.playGameOver(true);
  } else if (san.includes('+')) {
    soundFX.playCheck(Boolean(captured));
  } else if (san === 'O-O' || san === 'O-O-O') {
    soundFX.playCastle();
  } else if (san.includes('=')) {
    soundFX.playPromote();
  } else if (captured) {
    soundFX.playCapture();
  } else {
    soundFX.playMove();
  }
}

function uciLineToSanList(fen: string, uciLine: string[]): string[] {
  try {
    const ch = new Chess(fen);
    const out: string[] = [];
    for (const uci of uciLine.slice(0, 6)) {
      if (uci.length < 4) break;
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promo = uci.length >= 5 ? (uci[4] as 'q' | 'r' | 'b' | 'n') : undefined;
      const m = ch.move({ from, to, promotion: promo });
      if (!m) break;
      out.push(m.san);
    }
    return out;
  } catch {
    return [];
  }
}

const LIVE_COACH_EVAL_CACHE_MAX = 64;
const liveCoachEvalCache = new Map<string, LivePositionEvalContext>();

function setLiveCoachEvalCache(fen: string, value: LivePositionEvalContext): void {
  if (liveCoachEvalCache.size >= LIVE_COACH_EVAL_CACHE_MAX) {
    const oldest = liveCoachEvalCache.keys().next().value;
    if (oldest) liveCoachEvalCache.delete(oldest);
  }
  liveCoachEvalCache.set(fen, value);
}

interface KnownCoachEvalSources {
  focusedMove?: AnalyzedMove | null;
  boardState?: 'before_move' | 'after_move';
  positionAnalysis?: {
    fen: string;
    bestMoveSan: string;
    evalWhiteCp: number;
    mateIn?: number;
    engineSource?: 'stockfish' | 'fallback';
    reachedDepth?: number;
    lines: Array<{
      san: string;
      evalWhiteCp: number;
      mateIn?: number;
      pvSan: string[];
    }>;
  } | null;
}

function getKnownEvalForFen(
  targetFen: string,
  known?: KnownCoachEvalSources
): LivePositionEvalContext | null {
  const cached = liveCoachEvalCache.get(targetFen);
  if (cached) return cached;

  const pos = known?.positionAnalysis;
  if (pos && pos.fen === targetFen && pos.bestMoveSan) {
    const ctx: LivePositionEvalContext = {
      fen: pos.fen,
      bestMoveSan: pos.bestMoveSan,
      pvSan: pos.lines[0]?.pvSan || [],
      evalWhiteCp: pos.evalWhiteCp,
      mateIn: pos.mateIn,
      engineSource: pos.engineSource,
      reachedDepth: pos.reachedDepth,
      alternatives: pos.lines.slice(0, 3).map((l) => ({
        san: l.san,
        evalWhiteCp: l.evalWhiteCp,
        mateIn: l.mateIn,
        pvSan: l.pvSan,
      })),
    };
    setLiveCoachEvalCache(targetFen, ctx);
    return ctx;
  }

  const fm = known?.focusedMove;
  if (fm && fm.fenBefore === targetFen && fm.bestMoveSan) {
    const ctx: LivePositionEvalContext = {
      fen: fm.fenBefore,
      bestMoveSan: fm.bestMoveSan,
      pvSan: fm.bestPvSan.slice(0, 6),
      evalWhiteCp: fm.evalBeforeWhiteCp,
      mateIn: fm.mateBefore,
      engineSource: 'stockfish',
    };
    setLiveCoachEvalCache(targetFen, ctx);
    return ctx;
  }

  if (fm && fm.fenAfter === targetFen && fm.playedPvSan && fm.playedPvSan.length > 0) {
    const ctx: LivePositionEvalContext = {
      fen: fm.fenAfter,
      bestMoveSan: fm.playedPvSan[0],
      pvSan: fm.playedPvSan.slice(0, 6),
      evalWhiteCp: fm.evalAfterWhiteCp,
      mateIn: fm.mateAfter,
      engineSource: 'stockfish',
    };
    setLiveCoachEvalCache(targetFen, ctx);
    return ctx;
  }

  return null;
}

function isSimpleConceptualQuestion(qLower: string, hasCandidateInQ: boolean): boolean {
  if (hasCandidateInQ) return false;
  return (
    /(?:^|\s)(?:cos['’]è|cos e|cosa è|cosa sono|che cos['’]è|che cosa è|differenza tra|come funzion\w*|regol[ae]|what is|what are|difference between|how does|define|significa|vuol dire)(?=\s|$|[?!.,;:])/i.test(
      qLower
    ) && !/(?:^|\s)(?:qui|questa|questo|here|this position|this move|in questa)(?=\s|$|[?!.,;:])/i.test(qLower)
  );
}

async function computeLiveCoachStockfishEval(
  fen: string,
  question: string,
  history: CoachChatEntry[],
  known?: KnownCoachEvalSources
): Promise<LivePositionEvalContext | null> {
  const qLower = question.toLowerCase();

  const extractTokens = (txt: string) =>
    txt.match(
      /\b(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8](?:=[QRBN])?[+#]?)\b/g
    ) || [];

  const qTokens = extractTokens(question);
  // Skip Stockfish entirely for general conceptual chess questions
  if (isSimpleConceptualQuestion(qLower, qTokens.length > 0)) {
    return null;
  }

  const needsLiveEval =
    qTokens.length > 0 ||
    /\b(rispost|miglior|alternativ|altra mossa|mossa diversa|cosa succede|e se|stockfish|scacc|best|reply|what if|improve|minacci|tattic|piano)\b/i.test(
      qLower
    );

  // Always check already-available Stockfish data first (0ms wait)
  const directKnown = getKnownEvalForFen(fen, known);
  if (!needsLiveEval) {
    return directKnown;
  }

  try {
    let targetFen = fen;
    const ch = new Chess(fen);
    const legal = ch.moves({ verbose: true });

    const recentCoachTokens = history
      .filter((h) => h.role === 'coach')
      .slice(-2)
      .flatMap((h) => extractTokens(h.text));

    const findLegal = (tokens: string[]) => {
      for (const tok of tokens) {
        const base = tok.replace(/[+#?!]+$/g, '').toLowerCase();
        const found = legal.find((m) => m.san.replace(/[+#]+$/g, '').toLowerCase() === base);
        if (found) return found;
      }
      return null;
    };

    const candidateFromQ = findLegal(qTokens);
    const candidateFromCoach = findLegal(recentCoachTokens);
    const candidate = candidateFromQ || candidateFromCoach;

    if (
      candidate &&
      (candidateFromQ ||
        /\b(rispost|scacc|reply|check)\b/i.test(qLower))
    ) {
      const sim = new Chess(fen);
      sim.move({ from: candidate.from, to: candidate.to, promotion: candidate.promotion });
      targetFen = sim.fen();
    }

    // Reuse cached/known Stockfish evaluation if targetFen matches (0ms wait)
    const knownTarget = getKnownEvalForFen(targetFen, known);
    if (knownTarget) {
      return knownTarget;
    }

    const evalRes = await Promise.race([
      evaluatePositionWithStockfish(targetFen, {
        depth: 9,
        movetimeMs: 420,
        multiPv: 2,
      }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 700)),
    ]);

    if (!evalRes || !evalRes.bestFrom || !evalRes.bestTo) return directKnown;
    const bestPv = uciLineToSanList(targetFen, evalRes.pv);
    const bestMoveSan =
      bestPv[0] ||
      uciLineToSanList(targetFen, [
        `${evalRes.bestFrom}${evalRes.bestTo}${evalRes.bestPromo || ''}`,
      ])[0] ||
      '';
    if (!bestMoveSan) return directKnown;

    const alternatives = evalRes.lines
      .slice(0, 2)
      .map((line) => {
        const linePv = uciLineToSanList(targetFen, line.pv);
        const san =
          linePv[0] ||
          uciLineToSanList(targetFen, [
            `${line.bestFrom}${line.bestTo}${line.bestPromo || ''}`,
          ])[0] ||
          '';
        return san
          ? {
              san,
              evalWhiteCp: line.scoreCpWhite,
              mateIn: line.mateIn,
              pvSan: linePv,
            }
          : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    const result: LivePositionEvalContext = {
      fen: targetFen,
      bestMoveSan,
      pvSan: bestPv,
      evalWhiteCp: evalRes.scoreCpWhite,
      mateIn: evalRes.mateIn,
      engineSource: evalRes.engineSource,
      reachedDepth: evalRes.reachedDepth,
      alternatives,
    };
    setLiveCoachEvalCache(targetFen, result);
    return result;
  } catch {
    return directKnown;
  }
}

async function streamCoachChatRequest(params: {
  payload: Record<string, unknown>;
  signal: AbortSignal;
  onDelta: (accumulatedText: string) => void;
}): Promise<{ ok: boolean; text: string }> {
  const res = await fetch('/api/coach-chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    signal: params.signal,
    body: JSON.stringify({ ...params.payload, stream: true }),
  });

  if (!res.ok) {
    return { ok: false, text: '' };
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('text/event-stream') || !res.body) {
    const data = (await res.json()) as { ok?: boolean; message?: string };
    if (data.ok && typeof data.message === 'string' && data.message.trim()) {
      const text = data.message.trim();
      params.onDelta(text);
      return { ok: true, text };
    }
    return { ok: false, text: '' };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';

  const parseChunk = (chunk: string): { done?: boolean; ok?: boolean; text?: string } | null => {
    for (const rawLine of chunk.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line.startsWith('data:')) continue;
      const rawJson = line.slice(5).trim();
      if (!rawJson) continue;
      let parsed: { type?: string; text?: string };
      try {
        parsed = JSON.parse(rawJson) as { type?: string; text?: string };
      } catch {
        continue;
      }
      if (parsed.type === 'delta' && typeof parsed.text === 'string' && parsed.text) {
        accumulated += parsed.text;
        params.onDelta(accumulated);
      } else if (parsed.type === 'done' && typeof parsed.text === 'string' && parsed.text.trim()) {
        accumulated = parsed.text.trim();
        params.onDelta(accumulated);
        return { done: true, ok: true, text: accumulated };
      } else if (parsed.type === 'fallback') {
        return { done: true, ok: false, text: '' };
      }
    }
    return null;
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split(/\r?\n\r?\n/);
    buffer = chunks.pop() || '';
    for (const chunk of chunks) {
      const outcome = parseChunk(chunk);
      if (outcome?.done) {
        return { ok: Boolean(outcome.ok), text: outcome.text || '' };
      }
    }
  }

  if (buffer.trim()) {
    const outcome = parseChunk(buffer);
    if (outcome?.done) {
      return { ok: Boolean(outcome.ok), text: outcome.text || '' };
    }
  }

  const trimmed = accumulated.trim();
  return trimmed ? { ok: true, text: trimmed } : { ok: false, text: '' };
}

export function CoachReviewStudio({
  myUsername,
  myElo,
  lang,
  initialGame,
  initialPgn,
  savedReviews,
  onSaveReview,
  onBackToLobby,
  onBackToGame,
  onRequestOpenStats,
}: CoachReviewStudioProps) {
  const dict = useMemo(() => getUiDict(lang), [lang]);
  const normLang = normalizeUiLang(lang);
  const isIt = normLang === 'it';

  const depthLabels = useMemo<Record<StockfishDepthPreset, { label: string; short: string }>>(
    () => ({
      fast: {
        label: isIt ? 'Veloce (Prof. 9)' : 'Fast (Depth 9)',
        short: isIt ? 'Veloce' : 'Fast',
      },
      balanced: {
        label: isIt ? 'Bilanciata (Prof. 12)' : 'Balanced (Depth 12)',
        short: isIt ? 'Standard' : 'Balanced',
      },
      deep: {
        label: isIt ? 'Profonda (Prof. 15)' : 'Deep (Depth 15)',
        short: isIt ? 'Profonda' : 'Deep',
      },
    }),
    [isIt]
  );

  const [depthPreset, setDepthPreset] = useState<StockfishDepthPreset>('balanced');
  const [pgnDraft, setPgnDraft] = useState('');
  const [pgnColor, setPgnColor] = useState<PieceColor>('w');
  const [pgnError, setPgnError] = useState<string | null>(null);
  const [showImportPanel, setShowImportPanel] = useState<boolean>(
    !initialGame && !initialPgn
  );
  const [showPositionBuilder, setShowPositionBuilder] = useState<boolean>(false);
  const [builderInitialFen, setBuilderInitialFen] = useState<string>(START_FEN);
  const [playPositionFen, setPlayPositionFen] = useState<string | null>(null);
  const [positionAnalysis, setPositionAnalysis] = useState<PositionAnalysisResult | null>(null);
  const [positionVariation, setPositionVariation] = useState<{ lineIndex: number; stepIndex: number } | null>(null);
  const [positionTab, setPositionTab] = useState<'coach' | 'lines'>('coach');
  const [analyzingMode, setAnalyzingMode] = useState<'pgn' | 'fen'>('pgn');

  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number }>({ done: 0, total: 0 });
  const [analysis, setAnalysis] = useState<FullGameAnalysis | null>(null);

  const [focusedPly, setFocusedPly] = useState<number>(0);
  const [boardState, setBoardState] = useState<'before_move' | 'after_move'>('after_move');
  const [showBestArrow, setShowBestArrow] = useState<boolean>(true);
  const [arrowMode, setArrowMode] = useState<boolean>(false);
  const [userArrows, setUserArrows] = useState<BoardArrow[]>([]);
  const [userHighlights, setUserHighlights] = useState<BoardHighlight[]>([]);
  const [quizTargetPly, setQuizTargetPly] = useState<number>(-1);
  const [lastStudentAttempt, setLastStudentAttempt] = useState<StudentAttemptEvaluation | null>(null);
  const [isEvaluatingQuizMove, setIsEvaluatingQuizMove] = useState<boolean>(false);
  const [flipped, setFlipped] = useState(false);

  const [variation, setVariation] = useState<VariationPreviewState | null>(null);
  const [rightTab, setRightTab] = useState<'coach' | 'moves' | 'summary'>('coach');

  const [chatEntries, setChatEntries] = useState<CoachChatEntry[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [isCoachThinking, setIsCoachThinking] = useState(false);
  const [streamingEntryId, setStreamingEntryId] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const activeRunIdRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const chatFetchAbortRef = useRef<AbortController | null>(null);
  const lastParsedInputRef = useRef<ParsedGameInput | null>(null);
  const lastPositionFenRef = useRef<string | null>(null);
  const autoLaunchedKeyRef = useRef<string>('');
  const onSaveReviewRef = useRef(onSaveReview);

  useEffect(() => {
    onSaveReviewRef.current = onSaveReview;
  }, [onSaveReview]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      chatFetchAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatEntries, isCoachThinking]);

  const playerProfileStats = useMemo(() => {
    if (!savedReviews || savedReviews.length === 0) return null;
    const recentSlice = savedReviews.slice(0, Math.min(3, savedReviews.length));
    const olderSlice = savedReviews.slice(Math.min(3, savedReviews.length));
    const avgAccuracy = Math.round(
      savedReviews.reduce((s, r) => s + r.accuracyPct, 0) / savedReviews.length
    );
    const recentAccuracy = Math.round(
      recentSlice.reduce((s, r) => s + r.accuracyPct, 0) / recentSlice.length
    );
    const olderAccuracy =
      olderSlice.length > 0
        ? Math.round(olderSlice.reduce((s, r) => s + r.accuracyPct, 0) / olderSlice.length)
        : undefined;
    const wins = savedReviews.filter((r) => r.result === 'win').length;
    const winRatePct = Math.round((wins / savedReviews.length) * 100);
    const avgBlunders = Number(
      (savedReviews.reduce((s, r) => s + r.blunderCount, 0) / savedReviews.length).toFixed(1)
    );
    const avgMistakes = Number(
      (savedReviews.reduce((s, r) => s + r.mistakeCount, 0) / savedReviews.length).toFixed(1)
    );

    const openingMap = new Map<string, number>();
    for (const r of savedReviews) {
      const name = translateOpeningName(r.openingName, lang);
      openingMap.set(name, (openingMap.get(name) || 0) + 1);
    }
    const topOpenings = Array.from(openingMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name]) => name);

    return {
      gamesAnalyzed: savedReviews.length,
      avgAccuracy,
      recentAccuracy,
      olderAccuracy,
      winRatePct,
      topOpenings,
      avgBlunders,
      avgMistakes,
    };
  }, [savedReviews, lang]);

  const applyCoachResponse = useCallback(
    (
      targetAnalysis: FullGameAnalysis,
      data: CoachNarrativeResponse,
      options?: { preserveAttempt?: boolean }
    ) => {
      const nextEntry: CoachChatEntry = {
        id: `coach_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        role: 'coach',
        text: data.message,
        suggestedReplies: data.suggestedReplies,
        focusPly: data.focusPly >= 0 ? data.focusPly : undefined,
      };
      setChatEntries((prev) => [...prev, nextEntry]);

      if (
        typeof data.focusPly === 'number' &&
        data.focusPly >= 0 &&
        data.focusPly < targetAnalysis.moves.length
      ) {
        setVariation(null);
        if (!options?.preserveAttempt) {
          setLastStudentAttempt(null);
        }
        setFocusedPly(data.focusPly);
        setBoardState(data.boardState === 'before_move' ? 'before_move' : 'after_move');
      }
      if (
        typeof data.quizTargetPly === 'number' &&
        data.quizTargetPly >= 0 &&
        data.quizTargetPly < targetAnalysis.moves.length
      ) {
        setQuizTargetPly(data.quizTargetPly);
        setBoardState('before_move');
      } else {
        setQuizTargetPly(-1);
      }
    },
    []
  );

  const runAnalysisPipeline = useCallback(
    async (parsed: ParsedGameInput, overridePreset?: StockfishDepthPreset) => {
      const presetToUse = overridePreset || depthPreset;
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      lastParsedInputRef.current = parsed;

      const runId = ++activeRunIdRef.current;
      setShowImportPanel(false);
      setShowPositionBuilder(false);
      setPlayPositionFen(null);
      setAnalyzingMode('pgn');
      setPositionAnalysis(null);
      setPositionVariation(null);
      lastPositionFenRef.current = null;
      setAnalyzing(true);
      setProgress({ done: 0, total: parsed.rawMoves.length });
      setAnalysis(null);
      setChatEntries([]);
      setIsCoachThinking(false);
      setIsEvaluatingQuizMove(false);
      setVariation(null);
      setLastStudentAttempt(null);
      setQuizTargetPly(-1);
      setUserArrows([]);
      setUserHighlights([]);
      setShowBestArrow(true);
      setRightTab('coach');

      try {
        const result = await analyzeFullGameWithEngine(
          parsed,
          (done, total) => {
            if (activeRunIdRef.current !== runId) return;
            setProgress({ done, total });
          },
          lang,
          { depthPreset: presetToUse, signal: controller.signal }
        );
        if (activeRunIdRef.current !== runId || controller.signal.aborted) return;

        setAnalysis(result);
        setAnalyzing(false);

        if (!result.initialFen || result.initialFen === START_FEN) {
          onSaveReviewRef.current(analysisToSavedReview(result));
        }

        const debrief = generateOpeningDebrief(result, myElo, lang);
        applyCoachResponse(result, debrief);
      } catch (err: unknown) {
        if (activeRunIdRef.current !== runId || controller.signal.aborted) return;
        setAnalyzing(false);
        setPgnError(err instanceof Error ? err.message : dict.coachAnalysisError);
        setShowImportPanel(true);
      }
    },
    [applyCoachResponse, myElo, lang, dict.coachAnalysisError, depthPreset]
  );

  const runPositionAnalysisPipeline = useCallback(
    async (rawFen: string, overridePreset?: StockfishDepthPreset) => {
      const check = validateAndNormalizeFen(rawFen, lang);
      if (!check.ok) {
        setPgnError(check.error);
        setShowPositionBuilder(false);
        setShowImportPanel(true);
        return;
      }

      const presetToUse = overridePreset || depthPreset;
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      lastPositionFenRef.current = check.fen;
      lastParsedInputRef.current = null;

      const runId = ++activeRunIdRef.current;
      setPgnError(null);
      setShowImportPanel(false);
      setShowPositionBuilder(false);
      setPlayPositionFen(null);
      setAnalyzingMode('fen');
      setAnalysis(null);
      setPositionAnalysis(null);
      setPositionVariation(null);
      setAnalyzing(true);
      setProgress({ done: 0, total: 1 });
      setChatEntries([]);
      setIsCoachThinking(false);
      setIsEvaluatingQuizMove(false);
      setVariation(null);
      setLastStudentAttempt(null);
      setQuizTargetPly(-1);
      setUserArrows([]);
      setUserHighlights([]);
      setShowBestArrow(true);
      setFlipped(check.turn === 'b');
      setPositionTab('coach');

      try {
        const res = await analyzeSinglePositionWithStockfish(check.fen, {
          preset: presetToUse,
          signal: controller.signal,
          lang,
        });
        if (activeRunIdRef.current !== runId || controller.signal.aborted) return;

        if (!res.ok) {
          setAnalyzing(false);
          setPgnError(res.error);
          setShowImportPanel(true);
          return;
        }

        setPositionAnalysis(res.analysis);
        setProgress({ done: 1, total: 1 });
        setAnalyzing(false);

        const opening = generatePositionCoachSummary(res.analysis, lang);
        setChatEntries([
          {
            id: `coach_${Date.now()}_init`,
            role: 'coach',
            text: opening.message,
            suggestedReplies: opening.suggestedReplies,
          },
        ]);
      } catch (err: unknown) {
        if (activeRunIdRef.current !== runId || controller.signal.aborted) return;
        setAnalyzing(false);
        setPgnError(err instanceof Error ? err.message : dict.coachAnalysisError);
        setShowImportPanel(true);
      }
    },
    [depthPreset, dict.coachAnalysisError, lang]
  );

  useEffect(() => {
    if (initialGame && initialGame.moves.length > 0) {
      const key = `game:${initialGame.id}:${initialGame.moves.length}`;
      if (autoLaunchedKeyRef.current === key) return;
      try {
        const parsed = gameStateToParsedInput(initialGame, myUsername, lang);
        if (parsed.rawMoves.length === 0) {
          throw new Error(dict.coachReadGameError);
        }
        const timer = setTimeout(() => {
          if (autoLaunchedKeyRef.current === key) return;
          autoLaunchedKeyRef.current = key;
          void runAnalysisPipeline(parsed);
        }, 0);
        return () => clearTimeout(timer);
      } catch (err) {
        console.error('[BioChess][Coach] Failed preparing game for analysis:', err);
        setPgnError(err instanceof Error ? err.message : dict.coachReadGameError);
        setShowImportPanel(true);
        return;
      }
    }

    if (initialPgn && initialPgn.pgn.trim()) {
      const key = `pgn:${initialPgn.id || initialPgn.pgn.slice(0, 48)}:${initialPgn.playerColor}`;
      if (autoLaunchedKeyRef.current === key) return;

      if (isLikelyFen(initialPgn.pgn)) {
        const timer = setTimeout(() => {
          if (autoLaunchedKeyRef.current === key) return;
          autoLaunchedKeyRef.current = key;
          void runPositionAnalysisPipeline(initialPgn.pgn);
        }, 0);
        return () => clearTimeout(timer);
      }

      let res: ReturnType<typeof parsePgnForAnalysis>;
      try {
        res = parsePgnForAnalysis(initialPgn.pgn, initialPgn.playerColor, myUsername, lang);
      } catch (err) {
        console.error('[BioChess][Coach] Failed parsing PGN in CoachReviewStudio:', err);
        res = {
          ok: false,
          error: dict.coachInvalidPgnError,
        };
      }
      const timer = setTimeout(() => {
        if (autoLaunchedKeyRef.current === key) return;
        autoLaunchedKeyRef.current = key;
        if (res.ok) {
          void runAnalysisPipeline(res.parsed);
        } else {
          setPgnError(res.error);
          setShowImportPanel(true);
        }
      }, 0);
      return () => clearTimeout(timer);
    }

    if (initialGame && initialGame.moves.length === 0) {
      const timer = setTimeout(() => {
        setShowImportPanel(true);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [
    initialGame,
    initialPgn,
    myUsername,
    lang,
    dict.coachInvalidPgnError,
    dict.coachReadGameError,
    runAnalysisPipeline,
    runPositionAnalysisPipeline,
  ]);

  function handleAnalyzePgnSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setPgnError(null);
    const trimmed = pgnDraft.trim();
    if (isLikelyFen(trimmed)) {
      const fenCheck = validateAndNormalizeFen(trimmed, lang);
      if (!fenCheck.ok) {
        setPgnError(fenCheck.error);
        return;
      }
      void runPositionAnalysisPipeline(fenCheck.fen);
      return;
    }

    const res = parsePgnForAnalysis(pgnDraft, pgnColor, myUsername, lang);
    if (!res.ok) {
      setPgnError(res.error);
      return;
    }
    void runAnalysisPipeline(res.parsed);
  }

  function handleUploadPgnFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPgnDraft(reader.result);
        setPgnError(null);
      }
    };
    reader.readAsText(file);
  }

  function handleReopenSavedReview(rev: SavedGameReview) {
    setPgnError(null);
    const res = parsePgnForAnalysis(rev.pgn, rev.playerColor, myUsername, lang);
    if (!res.ok) {
      setPgnError(res.error);
      return;
    }
    res.parsed.id = rev.id;
    void runAnalysisPipeline(res.parsed);
  }

  function handleSelectDepthPreset(nextPreset: StockfishDepthPreset) {
    setDepthPreset(nextPreset);
    if (positionAnalysis && !analyzing && lastPositionFenRef.current) {
      void runPositionAnalysisPipeline(lastPositionFenRef.current, nextPreset);
      return;
    }
    if (analysis && !analyzing && lastParsedInputRef.current) {
      void runAnalysisPipeline(lastParsedInputRef.current, nextPreset);
    }
  }

  function handleOpenPositionBuilder(preloadFen?: string) {
    setPgnError(null);
    const extracted = preloadFen ? extractFenCandidate(preloadFen) || preloadFen : undefined;
    setBuilderInitialFen(extracted || positionAnalysis?.fen || START_FEN);
    setPlayPositionFen(null);
    setShowImportPanel(false);
    setShowPositionBuilder(true);
  }

  async function handleSendPositionChat(rawText: string) {
    if (!positionAnalysis) return;
    const clean = rawText.trim();
    if (!clean) return;
    setChatInput('');
    chatFetchAbortRef.current?.abort();

    const studentEntry: CoachChatEntry = {
      id: `student_${Date.now()}`,
      role: 'student',
      text: clean,
    };
    const nextHistory = [...chatEntries.filter((e) => !e.streaming || e.text.trim()), studentEntry];
    setChatEntries(nextHistory);

    const historySlice = nextHistory.slice(-10).map((h) => ({
      role: h.role,
      text: h.text,
    }));

    const activeVarLine =
      positionVariation && positionAnalysis.lines[positionVariation.lineIndex]
        ? positionAnalysis.lines[positionVariation.lineIndex]
        : null;
    const activeFen = activeVarLine
      ? activeVarLine.fens[positionVariation!.stepIndex] || positionAnalysis.fen
      : positionAnalysis.fen;
    const variationCtx = activeVarLine
      ? {
          label: `${isIt ? 'Linea' : 'Line'} #${activeVarLine.multipv}: ${activeVarLine.san}`,
          sans: activeVarLine.pvSan,
          stepIndex: positionVariation!.stepIndex,
        }
      : null;

    const runIdAtSend = activeRunIdRef.current;
    const coachEntryId = `coach_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const fetchController = new AbortController();
    chatFetchAbortRef.current = fetchController;
    const fetchTimer = window.setTimeout(() => fetchController.abort(), 24000);
    setIsCoachThinking(true);
    setStreamingEntryId(null);

    let livePositionEval: LivePositionEvalContext | null = null;
    let streamedAny = false;
    try {
      livePositionEval = await computeLiveCoachStockfishEval(
        activeFen,
        clean,
        chatEntries,
        { positionAnalysis }
      );
      if (activeRunIdRef.current !== runIdAtSend || fetchController.signal.aborted) return;

      const streamRes = await streamCoachChatRequest({
        signal: fetchController.signal,
        payload: {
          question: clean,
          lang,
          playerElo: myElo,
          boardState: 'after_move',
          currentFen: activeFen,
          isQuizActive: false,
          engineInfo: {
            engineSource: positionAnalysis.engineSource,
            analysisDepth: positionAnalysis.reachedDepth || STOCKFISH_PRESETS[depthPreset].depth,
          },
          playerProfileStats,
          analysisSummary: {
            whiteUsername: isIt ? 'Bianco' : 'White',
            blackUsername: isIt ? 'Nero' : 'Black',
            playerColor: positionAnalysis.turn,
            openingEco: 'FEN',
            openingName: isIt ? 'Analisi posizione (FEN)' : 'Position analysis (FEN)',
            resultLabel: positionAnalysis.status.endReason || '*',
            whiteAccuracy: 0,
            blackAccuracy: 0,
            whiteMistakes: 0,
            whiteBlunders: 0,
            blackMistakes: 0,
            blackBlunders: 0,
          },
          focusedMove: null,
          recentMoves: [],
          allMovesCompact: '',
          keyMoments: [],
          chatHistory: historySlice,
          livePositionEval,
          variationContext: variationCtx,
        },
        onDelta: (text) => {
          if (activeRunIdRef.current !== runIdAtSend || fetchController.signal.aborted) return;
          if (!streamedAny) {
            streamedAny = true;
            setStreamingEntryId(coachEntryId);
            setChatEntries((prev) => [
              ...prev,
              {
                id: coachEntryId,
                role: 'coach',
                text,
                streaming: true,
              },
            ]);
          } else {
            setChatEntries((prev) =>
              prev.map((entry) => (entry.id === coachEntryId ? { ...entry, text } : entry))
            );
          }
        },
      });

      if (activeRunIdRef.current !== runIdAtSend || fetchController.signal.aborted) return;

      if (streamRes.ok && streamRes.text) {
        setChatEntries((prev) =>
          prev.map((entry) =>
            entry.id === coachEntryId
              ? {
                  ...entry,
                  text: streamRes.text,
                  streaming: false,
                  suggestedReplies: isIt
                    ? ['Quali sono le alternative?', 'Quali sono le minacce e le tattiche?']
                    : ['What are the alternatives?', 'What are the threats and tactics?'],
                }
              : entry
          )
        );
        return;
      }
    } catch {
      if (fetchController.signal.aborted && chatFetchAbortRef.current !== fetchController) {
        return;
      }
      // Deterministic grounded fallback below
    } finally {
      window.clearTimeout(fetchTimer);
      if (streamedAny) {
        setChatEntries((prev) =>
          prev.map((entry) =>
            entry.id === coachEntryId && entry.streaming ? { ...entry, streaming: false } : entry
          )
        );
      }
      if (chatFetchAbortRef.current === fetchController) {
        chatFetchAbortRef.current = null;
        if (activeRunIdRef.current === runIdAtSend) {
          setIsCoachThinking(false);
          setStreamingEntryId(null);
        }
      }
    }

    if (activeRunIdRef.current !== runIdAtSend || streamedAny) return;
    const reply = answerPositionCoachQuestion({
      question: clean,
      position: positionAnalysis,
      lang,
      chatHistory: historySlice,
      liveEval: livePositionEval,
    });
    setChatEntries((prev) => [
      ...prev,
      {
        id: coachEntryId,
        role: 'coach',
        text: reply.message,
        suggestedReplies: reply.suggestedReplies,
      },
    ]);
  }

  const focusedMove: AnalyzedMove | null = useMemo(() => {
    if (!analysis || focusedPly < 0 || focusedPly >= analysis.moves.length) return null;
    return analysis.moves[focusedPly];
  }, [analysis, focusedPly]);

  const allMovesCompact = useMemo(() => {
    if (!analysis || analysis.moves.length === 0) return '';
    const tokens: string[] = [];
    for (let i = 0; i < analysis.moves.length; i++) {
      const m = analysis.moves[i];
      const tag = m.cpLoss >= 80 ? `[${m.classification}]` : '';
      if (m.color === 'w') {
        const next = analysis.moves[i + 1];
        if (next && next.color === 'b' && next.moveNumber === m.moveNumber) {
          const bTag = next.cpLoss >= 80 ? `[${next.classification}]` : '';
          tokens.push(`${m.moveNumber}. ${m.san}${tag} ${next.san}${bTag}`);
          i += 1;
        } else {
          tokens.push(`${m.moveNumber}. ${m.san}${tag}`);
        }
      } else {
        tokens.push(`${m.moveNumber}... ${m.san}${tag}`);
      }
    }
    return tokens.join(' ').slice(0, 1400);
  }, [analysis]);

  const gameMovesForBoard: GameMove[] | undefined = useMemo(() => {
    if (!analysis || variation || lastStudentAttempt) return undefined;
    if (analysis.initialFen && analysis.initialFen !== START_FEN) return undefined;
    return analysis.moves.map((m) => ({
      san: m.san,
      from: m.from,
      to: m.to,
      fen: m.fenAfter,
      color: m.color,
      captured: m.captured,
      promotion: m.promotion,
      quality: mapClassToBoardQuality(m.classification),
      classification: m.classification,
      cpLoss: m.cpLoss,
      timestamp: analysis.analyzedAtMs,
    }));
  }, [analysis, variation, lastStudentAttempt]);

  const boardView = useMemo(() => {
    if (variation) {
      const fen = variation.fens[variation.stepIndex] || variation.fens[0];
      const meta =
        variation.stepIndex > 0 ? variation.movesMeta[variation.stepIndex - 1] : null;
      const arrows: BoardArrow[] = [];
      if (showBestArrow) {
        const currentVarArrow =
          variation.stepIndex > 0
            ? variation.movesMeta[variation.stepIndex - 1]
            : variation.movesMeta[0];
        if (currentVarArrow) {
          arrows.push({
            from: currentVarArrow.from,
            to: currentVarArrow.to,
            color: 'green',
          });
        }
        const nextVarArrow =
          variation.stepIndex > 0 && variation.stepIndex < variation.movesMeta.length
            ? variation.movesMeta[variation.stepIndex]
            : null;
        if (
          nextVarArrow &&
          (!currentVarArrow ||
            nextVarArrow.from !== currentVarArrow.from ||
            nextVarArrow.to !== currentVarArrow.to)
        ) {
          arrows.push({
            from: nextVarArrow.from,
            to: nextVarArrow.to,
            color: 'blue',
          });
        }
      }
      return {
        fen,
        activeMoveCount: undefined as number | undefined,
        lastMove: meta ? { from: meta.from, to: meta.to } : null,
        arrows,
      };
    }

    if (lastStudentAttempt && focusedMove) {
      let attemptFen = focusedMove.fenBefore;
      try {
        const ch = new Chess(focusedMove.fenBefore);
        ch.move({
          from: lastStudentAttempt.from,
          to: lastStudentAttempt.to,
          promotion: 'q',
        });
        attemptFen = ch.fen();
      } catch {
        // fallback handled below
      }
      const arrows: BoardArrow[] = [];
      if (
        showBestArrow &&
        (focusedMove.bestMoveFrom !== lastStudentAttempt.from ||
          focusedMove.bestMoveTo !== lastStudentAttempt.to)
      ) {
        arrows.push({
          from: focusedMove.bestMoveFrom,
          to: focusedMove.bestMoveTo,
          color: 'green',
        });
      }
      if (!lastStudentAttempt.isBest && lastStudentAttempt.verdict !== 'strong_alternative') {
        arrows.push({
          from: lastStudentAttempt.from,
          to: lastStudentAttempt.to,
          color: 'red',
        });
      }
      return {
        fen: attemptFen,
        activeMoveCount: undefined,
        lastMove: {
          from: lastStudentAttempt.from,
          to: lastStudentAttempt.to,
          quality:
            lastStudentAttempt.verdict === 'exact_best'
              ? ('best' as const)
              : lastStudentAttempt.verdict === 'strong_alternative'
                ? ('excellent' as const)
                : lastStudentAttempt.verdict === 'blunder'
                  ? ('blunder' as const)
                  : ('mistake' as const),
        },
        arrows,
      };
    }

    if (!analysis || !focusedMove) {
      return {
        fen: analysis?.initialFen || START_FEN,
        activeMoveCount: 0,
        lastMove: null,
        arrows: [] as BoardArrow[],
      };
    }

    const isQuizHere = quizTargetPly === focusedMove.ply;
    const effectiveState = isQuizHere ? 'before_move' : boardState;

    const pushFollowUpArrow = (
      arrows: BoardArrow[],
      startFen: string,
      firstSan: string,
      secondSan?: string
    ) => {
      if (!secondSan) return;
      try {
        const ch = new Chess(startFen);
        const first = ch.move(firstSan);
        if (!first) return;
        const second = ch.move(secondSan);
        if (!second) return;
        if (!arrows.some((a) => a.from === second.from && a.to === second.to)) {
          arrows.push({ from: second.from, to: second.to, color: 'blue' });
        }
      } catch {
        // ignore invalid follow-up PV SAN
      }
    };

    if (effectiveState === 'before_move') {
      const prevMove = focusedMove.ply > 0 ? analysis.moves[focusedMove.ply - 1] : null;
      const arrows: BoardArrow[] = [];
      if (!isQuizHere && showBestArrow) {
        if (focusedMove.bestMoveFrom && focusedMove.bestMoveTo) {
          arrows.push({
            from: focusedMove.bestMoveFrom,
            to: focusedMove.bestMoveTo,
            color: 'green',
          });
        }
        if (
          focusedMove.bestMoveSan !== focusedMove.san &&
          (focusedMove.classification === 'mistake' ||
            focusedMove.classification === 'blunder' ||
            focusedMove.classification === 'missed_win')
        ) {
          arrows.push({
            from: focusedMove.from,
            to: focusedMove.to,
            color: 'red',
          });
        } else if (focusedMove.bestPvSan.length >= 2) {
          pushFollowUpArrow(
            arrows,
            focusedMove.fenBefore,
            focusedMove.bestMoveSan,
            focusedMove.bestPvSan[1]
          );
        }
      }
      return {
        fen: focusedMove.fenBefore,
        activeMoveCount: focusedMove.ply,
        lastMove: prevMove ? { from: prevMove.from, to: prevMove.to } : null,
        arrows,
      };
    }

    const arrows: BoardArrow[] = [];
    if (!isQuizHere && showBestArrow) {
      if (
        focusedMove.bestMoveSan !== focusedMove.san &&
        focusedMove.bestMoveFrom &&
        focusedMove.bestMoveTo
      ) {
        arrows.push({
          from: focusedMove.bestMoveFrom,
          to: focusedMove.bestMoveTo,
          color: 'green',
        });
        if (
          focusedMove.classification === 'mistake' ||
          focusedMove.classification === 'blunder' ||
          focusedMove.classification === 'missed_win'
        ) {
          arrows.push({
            from: focusedMove.from,
            to: focusedMove.to,
            color: 'orange',
          });
        }
      } else if (focusedMove.bestMoveFrom && focusedMove.bestMoveTo) {
        arrows.push({
          from: focusedMove.bestMoveFrom,
          to: focusedMove.bestMoveTo,
          color: 'green',
        });
        if (focusedMove.bestPvSan.length >= 2) {
          pushFollowUpArrow(
            arrows,
            focusedMove.fenBefore,
            focusedMove.bestMoveSan,
            focusedMove.bestPvSan[1]
          );
        }
      }
    }

    return {
      fen: focusedMove.fenAfter,
      activeMoveCount: focusedMove.ply + 1,
      lastMove: {
        from: focusedMove.from,
        to: focusedMove.to,
        quality: focusedMove.classification,
      },
      arrows,
    };
  }, [analysis, focusedMove, boardState, showBestArrow, quizTargetPly, variation, lastStudentAttempt]);

  const mergedBoardArrows = useMemo<BoardArrow[]>(() => {
    const out: BoardArrow[] = [...boardView.arrows];
    for (const ua of userArrows) {
      if (!out.some((a) => a.from === ua.from && a.to === ua.to && a.color === ua.color)) {
        out.push(ua);
      }
    }
    return out;
  }, [boardView.arrows, userArrows]);

  const handleBoardArrowsChange = useCallback(
    (nextArrows: BoardArrow[]) => {
      if (nextArrows.length === 0 && boardView.arrows.length > 0 && !arrowMode) {
        return;
      }
      const nextUser = nextArrows.filter(
        (na) => !boardView.arrows.some((ea) => ea.from === na.from && ea.to === na.to && ea.color === na.color)
      );
      setUserArrows(nextUser);
    },
    [boardView.arrows, arrowMode]
  );

  const activePosVariationFen = useMemo(() => {
    if (!positionAnalysis || !positionVariation) return '';
    const line = positionAnalysis.lines[positionVariation.lineIndex];
    if (!line) return '';
    return line.fens[positionVariation.stepIndex] || '';
  }, [positionAnalysis, positionVariation]);

  const variationLiveFen = variation ? boardView.fen : activePosVariationFen;
  const variationEvalSnapshot = usePositionEvalBar(variationLiveFen, {
    enabled: Boolean(variationLiveFen),
    depth: 11,
    movetimeMs: 300,
    debounceMs: 90,
  });

  const evalSnapshot = useMemo<EvalBarSnapshot>(() => {
    // 1. Live variation preview always reflects the stepped board FEN
    if (variation) {
      return variationEvalSnapshot;
    }

    // 2. Instant terminal checkmate / draw detection for the displayed FEN
    const terminal = getTerminalEvalFromFen(boardView.fen);
    if (terminal) {
      return terminal;
    }

    // 3. Quiz student move attempt
    if (lastStudentAttempt) {
      return {
        scoreCpWhite: lastStudentAttempt.evalWhiteCp,
        mateIn: lastStudentAttempt.mateIn,
        engineSource: 'stockfish',
        depth: analysis?.analysisDepth,
      };
    }

    // 4. Starting position / no focused move
    if (!focusedMove) {
      return {
        scoreCpWhite: 0,
        engineSource: analysis?.engineSource,
        depth: analysis?.analysisDepth,
      };
    }

    // 5. Main game review move (strictly synchronized with before_move vs after_move)
    const isBefore = boardState === 'before_move' || quizTargetPly === focusedMove.ply;
    const cp = isBefore ? focusedMove.evalBeforeWhiteCp : focusedMove.evalAfterWhiteCp;
    const mate = isBefore ? focusedMove.mateBefore : focusedMove.mateAfter;
    return {
      scoreCpWhite: cp,
      mateIn: mate,
      engineSource: analysis?.engineSource,
      depth: analysis?.analysisDepth,
    };
  }, [
    analysis?.analysisDepth,
    analysis?.engineSource,
    boardState,
    boardView.fen,
    focusedMove,
    lastStudentAttempt,
    quizTargetPly,
    variation,
    variationEvalSnapshot,
  ]);

  const isQuizActive = Boolean(
    analysis &&
      focusedMove &&
      quizTargetPly === focusedMove.ply &&
      !variation &&
      !isEvaluatingQuizMove
  );

  function jumpToPly(ply: number, mode: 'before_move' | 'after_move' = 'after_move') {
    if (!analysis || analysis.moves.length === 0) return;
    const clamped = Math.max(0, Math.min(analysis.moves.length - 1, ply));
    setVariation(null);
    setLastStudentAttempt(null);
    setQuizTargetPly(-1);
    setFocusedPly(clamped);
    setBoardState(mode);
    const m = analysis.moves[clamped];
    if (m && mode === 'after_move') {
      playSoundForSan(m.san, m.captured);
    }
  }

  async function startBestVariationPreview(move: AnalyzedMove): Promise<string[]> {
    let ch: Chess;
    try {
      ch = new Chess(move.fenBefore);
    } catch {
      return move.bestPvSan;
    }

    const runIdAtStart = activeRunIdRef.current;
    const computed =
      move.bestPvSan.length > 2
        ? move.bestPvSan
        : await getMoveVariationWithStockfish(move).catch(() => getMoveVariationOnDemand(move));
    if (activeRunIdRef.current !== runIdAtStart) return [];

    const fens: string[] = [move.fenBefore];
    const sans: string[] = [];
    const movesMeta: Array<{ from: string; to: string }> = [];

    const line = computed.length > 0 ? computed : [move.bestMoveSan];
    for (const san of line.slice(0, 6)) {
      try {
        const res = ch.move(san);
        if (!res) break;
        sans.push(res.san);
        fens.push(ch.fen());
        movesMeta.push({ from: res.from, to: res.to });
      } catch {
        break;
      }
    }

    if (sans.length === 0) return line;
    setQuizTargetPly(-1);
    setLastStudentAttempt(null);
    setVariation({
      basePly: move.ply,
      label: `${dict.coachBestVariationFrom} ${move.moveNumber}${move.color === 'w' ? '.' : '...'}`,
      sans,
      fens,
      movesMeta,
      stepIndex: 1,
    });
    playSoundForSan(sans[0]);
    return sans;
  }

  function stepVariation(delta: number) {
    if (!variation) return;
    const next = Math.max(0, Math.min(variation.sans.length, variation.stepIndex + delta));
    setVariation({ ...variation, stepIndex: next });
    if (next > 0 && delta > 0) {
      playSoundForSan(variation.sans[next - 1]);
    }
  }

  async function handleStudentQuizMove(
    from: string,
    to: string,
    promotion?: 'q' | 'r' | 'b' | 'n'
  ) {
    if (!analysis || !focusedMove || !isQuizActive) return;
    const runIdAtStart = activeRunIdRef.current;
    setIsEvaluatingQuizMove(true);

    try {
      const evaluation = await evaluateStudentMoveWithStockfish(
        focusedMove.fenBefore,
        from,
        to,
        promotion,
        focusedMove.bestMoveSan,
        focusedMove.evalBeforeWhiteCp,
        STOCKFISH_PRESETS[depthPreset].depth
      );
      if (!evaluation || activeRunIdRef.current !== runIdAtStart) return;

      playSoundForSan(evaluation.san);
      setLastStudentAttempt(evaluation);

      const userMsg: CoachChatEntry = {
        id: `student_${Date.now()}`,
        role: 'student',
        text: `${dict.coachTryPrefix} ${focusedMove.moveNumber}${focusedMove.color === 'w' ? '.' : '...'} ${evaluation.san}`,
      };
      setChatEntries((prev) => [...prev, userMsg]);

      const feedback = generateStudentMoveFeedback(focusedMove, evaluation, analysis, myElo, lang);
      applyCoachResponse(analysis, feedback, { preserveAttempt: true });
    } finally {
      if (activeRunIdRef.current === runIdAtStart) {
        setIsEvaluatingQuizMove(false);
      }
    }
  }

  async function handleSendChat(rawText: string) {
    if (!analysis) return;
    const clean = rawText.trim();
    if (!clean) return;
    setChatInput('');
    chatFetchAbortRef.current?.abort();

    const studentEntry: CoachChatEntry = {
      id: `student_${Date.now()}`,
      role: 'student',
      text: clean,
    };
    const nextHistory = [...chatEntries.filter((e) => !e.streaming || e.text.trim()), studentEntry];
    setChatEntries(nextHistory);

    const historySlice = nextHistory.slice(-10).map((h) => ({
      role: h.role,
      text: h.text,
    }));
    const variationCtx = variation
      ? { label: variation.label, sans: variation.sans, stepIndex: variation.stepIndex }
      : null;

    const lower = clean.toLowerCase();
    const isVariationAsk =
      lower.startsWith(dict.coachShowVariationAsk.toLowerCase()) ||
      lower.startsWith('mostra variante') ||
      lower.startsWith('show line') ||
      lower.startsWith('mostrar variante') ||
      lower.startsWith('voir variante') ||
      lower.startsWith('variante ') ||
      lower.startsWith('показать вариант') ||
      lower.startsWith('显示变化') ||
      lower.startsWith('変化を表示') ||
      lower.startsWith('변화수') ||
      lower.startsWith('عرض التفريع') ||
      lower.includes('show variation');

    if (isVariationAsk && focusedMove) {
      const line = await startBestVariationPreview(focusedMove);
      const pvText = line.length > 0 ? line.join(' ') : focusedMove.bestMoveSan;
      const moveRef = `${focusedMove.moveNumber}${focusedMove.color === 'w' ? '.' : '...'}`;
      setChatEntries((prev) => [
        ...prev,
        {
          id: `coach_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          role: 'coach',
          text: dict.coachBestVariationReady
            .replace('{move}', moveRef)
            .replace('{pv}', pvText),
          suggestedReplies: [dict.coachNextDecisiveChip, dict.coachStrengthsWeaknessesChip],
          focusPly: focusedMove.ply,
        },
      ]);
      return;
    }

    const isDirectUiAction =
      lower === dict.coachShowSolutionAsk.toLowerCase() ||
      lower === dict.coachNextDecisiveChip.toLowerCase() ||
      lower === dict.coachStrengthsWeaknessesChip.toLowerCase() ||
      lower.startsWith('mostrami la soluzione') ||
      lower.startsWith('show me the best solution') ||
      lower.startsWith('prossimo momento decisivo') ||
      lower.startsWith('next key moment') ||
      lower.startsWith('passa al prossimo momento') ||
      lower.startsWith('riprovare') ||
      lower.startsWith('retry');

    if (isDirectUiAction) {
      const reply = handleDeterministicCoachQuestion({
        question: clean,
        analysis,
        focusedPly,
        quizTargetPly,
        playerElo: myElo,
        lang,
        boardState,
        savedReviews,
        currentFen: boardView.fen,
        chatHistory: historySlice,
        variationContext: variationCtx,
      });
      applyCoachResponse(analysis, reply);
      return;
    }

    const runIdAtSend = activeRunIdRef.current;
    const coachEntryId = `coach_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const fetchController = new AbortController();
    chatFetchAbortRef.current = fetchController;
    const fetchTimer = window.setTimeout(() => fetchController.abort(), 24000);
    setIsCoachThinking(true);
    setStreamingEntryId(null);

    let livePositionEval: LivePositionEvalContext | null = null;
    let streamedAny = false;
    try {
      livePositionEval = await computeLiveCoachStockfishEval(
        boardView.fen,
        clean,
        chatEntries,
        { focusedMove, boardState }
      );
      if (activeRunIdRef.current !== runIdAtSend || fetchController.signal.aborted) return;

      const windowStart = Math.max(0, focusedPly - 8);
      const windowEnd = Math.min(analysis.moves.length, focusedPly + 5);
      const recentMoves = analysis.moves.slice(windowStart, windowEnd).map((m) => ({
        moveNumber: m.moveNumber,
        color: m.color,
        san: m.san,
        classification: m.classification,
        bestMoveSan: m.bestMoveSan,
        cpLoss: m.cpLoss,
      }));
      const myStats = analysis.playerColor === 'w' ? analysis.whiteStats : analysis.blackStats;
      const oppStats = analysis.playerColor === 'w' ? analysis.blackStats : analysis.whiteStats;

      const streamRes = await streamCoachChatRequest({
        signal: fetchController.signal,
        payload: {
          question: clean,
          lang,
          playerElo: myElo,
          boardState,
          currentFen: boardView.fen,
          pgn: analysis.pgn ? analysis.pgn.slice(0, 1200) : undefined,
          isQuizActive,
          engineInfo: {
            engineSource: analysis.engineSource || 'stockfish',
            analysisDepth: analysis.analysisDepth || STOCKFISH_PRESETS[depthPreset].depth,
          },
          playerProfileStats,
          analysisSummary: {
            whiteUsername: analysis.whiteUsername,
            blackUsername: analysis.blackUsername,
            playerColor: analysis.playerColor,
            openingEco: analysis.openingEco,
            openingName: translateOpeningName(analysis.openingName, lang),
            resultLabel: analysis.resultLabel,
            whiteAccuracy: analysis.whiteStats.accuracyPct,
            blackAccuracy: analysis.blackStats.accuracyPct,
            whiteMistakes: analysis.playerColor === 'w' ? myStats.mistake : oppStats.mistake,
            whiteBlunders: analysis.playerColor === 'w' ? myStats.blunder : oppStats.blunder,
            blackMistakes: analysis.playerColor === 'b' ? myStats.mistake : oppStats.mistake,
            blackBlunders: analysis.playerColor === 'b' ? myStats.blunder : oppStats.blunder,
            playerOpeningAcc: myStats.openingAcc,
            playerMiddlegameAcc: myStats.middlegameAcc,
            playerEndgameAcc: myStats.endgameAcc,
          },
          focusedMove: focusedMove
            ? {
                ply: focusedMove.ply,
                moveNumber: focusedMove.moveNumber,
                color: focusedMove.color,
                san: focusedMove.san,
                bestMoveSan: focusedMove.bestMoveSan,
                classification: focusedMove.classification,
                cpLoss: focusedMove.cpLoss,
                evalBeforeWhiteCp: focusedMove.evalBeforeWhiteCp,
                evalAfterWhiteCp: focusedMove.evalAfterWhiteCp,
                mateBefore: focusedMove.mateBefore,
                mateAfter: focusedMove.mateAfter,
                bestPvSan: focusedMove.bestPvSan.slice(0, 6),
                playedPvSan: focusedMove.playedPvSan.slice(0, 5),
                tacticalNote: focusedMove.tacticalNote,
              }
            : null,
          recentMoves,
          allMovesCompact,
          keyMoments: analysis.decisiveMoments.slice(0, 10).map((m) => ({
            ply: m.ply,
            moveNumber: m.moveNumber,
            color: m.color,
            san: m.san,
            bestMoveSan: m.bestMoveSan,
            classification: m.classification,
            cpLoss: m.cpLoss,
          })),
          chatHistory: historySlice,
          livePositionEval,
          variationContext: variationCtx,
        },
        onDelta: (text) => {
          if (activeRunIdRef.current !== runIdAtSend || fetchController.signal.aborted) return;
          if (!streamedAny) {
            streamedAny = true;
            setStreamingEntryId(coachEntryId);
            setChatEntries((prev) => [
              ...prev,
              {
                id: coachEntryId,
                role: 'coach',
                text,
                focusPly: focusedMove?.ply,
                streaming: true,
              },
            ]);
          } else {
            setChatEntries((prev) =>
              prev.map((entry) => (entry.id === coachEntryId ? { ...entry, text } : entry))
            );
          }
        },
      });

      if (activeRunIdRef.current !== runIdAtSend || fetchController.signal.aborted) return;

      if (streamRes.ok && streamRes.text) {
        setChatEntries((prev) =>
          prev.map((entry) =>
            entry.id === coachEntryId
              ? {
                  ...entry,
                  text: streamRes.text,
                  streaming: false,
                  suggestedReplies: [
                    dict.coachNextDecisiveChip,
                    dict.coachStrengthsWeaknessesChip,
                  ],
                  focusPly: focusedMove?.ply,
                }
              : entry
          )
        );
        return;
      }
    } catch {
      if (fetchController.signal.aborted && chatFetchAbortRef.current !== fetchController) {
        return;
      }
      // Fallback handled cleanly below
    } finally {
      window.clearTimeout(fetchTimer);
      if (streamedAny) {
        setChatEntries((prev) =>
          prev.map((entry) =>
            entry.id === coachEntryId && entry.streaming ? { ...entry, streaming: false } : entry
          )
        );
      }
      if (chatFetchAbortRef.current === fetchController) {
        chatFetchAbortRef.current = null;
        if (activeRunIdRef.current === runIdAtSend) {
          setIsCoachThinking(false);
          setStreamingEntryId(null);
        }
      }
    }

    if (activeRunIdRef.current !== runIdAtSend || streamedAny) return;
    const reply = handleDeterministicCoachQuestion({
      question: clean,
      analysis,
      focusedPly,
      quizTargetPly,
      playerElo: myElo,
      lang,
      boardState,
      savedReviews,
      currentFen: boardView.fen,
      chatHistory: historySlice,
      livePositionEval,
      variationContext: variationCtx,
    });
    applyCoachResponse(analysis, reply);
  }

  function handleAskCoachAboutFocusedMove() {
    if (!analysis || !focusedMove) return;
    setRightTab('coach');
    void handleSendChat(
      `${dict.coachExplainMoveAsk} ${focusedMove.moveNumber}${focusedMove.color === 'w' ? '.' : '...'} ${focusedMove.san}`
    );
  }

  function renderFormattedCoachText(text: string): React.ReactNode {
    const parts = text.split(/(\*\*[^*]+\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        const inner = part.slice(2, -2);
        const tokenTarget = analysis ? extractMoveTokenTarget(inner, analysis.moves) : null;
        if (tokenTarget) {
          return (
            <button
              key={idx}
              type="button"
              onClick={() => jumpToPly(tokenTarget.ply, tokenTarget.mode)}
              className="inline-flex items-center px-1 py-0.2 rounded bg-[#2F3A26] hover:bg-[#3F4E32] text-[#A9DC76] font-mono-tabular font-bold transition-colors duration-150 underline decoration-[#81B64C]/50 underline-offset-2"
            >
              {inner}
            </button>
          );
        }
        return (
          <strong key={idx} className="font-bold text-white">
            {inner}
          </strong>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  }

  const movePairs = useMemo(() => {
    if (!analysis) return [];
    const byNum = new Map<
      number,
      { moveNumber: number; white?: AnalyzedMove; black?: AnalyzedMove }
    >();
    for (const m of analysis.moves) {
      let row = byNum.get(m.moveNumber);
      if (!row) {
        row = { moveNumber: m.moveNumber };
        byNum.set(m.moveNumber, row);
      }
      if (m.color === 'w') row.white = m;
      else row.black = m;
    }
    return Array.from(byNum.values()).sort((a, b) => a.moveNumber - b.moveNumber);
  }, [analysis]);

  const orientation: PieceColor = analysis
    ? flipped
      ? analysis.playerColor === 'w'
        ? 'b'
        : 'w'
      : analysis.playerColor
    : flipped
      ? 'b'
      : 'w';

  const topColor: PieceColor = orientation === 'w' ? 'b' : 'w';
  const bottomColor: PieceColor = orientation;

  // Render Interactive Position Builder
  if (showPositionBuilder && !analyzing) {
    return (
      <PositionBuilder
        initialFen={builderInitialFen}
        lang={lang}
        isAnalyzing={analyzing}
        onAnalyzeFen={(fen) => void runPositionAnalysisPipeline(fen)}
        onPlayFen={(fen) => {
          setPgnError(null);
          setShowImportPanel(false);
          setShowPositionBuilder(false);
          setPlayPositionFen(fen);
        }}
        onCancel={() => {
          setShowPositionBuilder(false);
          if (!positionAnalysis && !analysis) {
            setShowImportPanel(true);
          }
        }}
      />
    );
  }

  // Render Real Interactive Play Mode from a Built/Imported FEN
  if (playPositionFen && !analyzing && !showPositionBuilder && !showImportPanel) {
    return (
      <CustomPositionPlay
        key={playPositionFen}
        initialFen={playPositionFen}
        lang={lang}
        onFinishAndReview={(parsed) => void runAnalysisPipeline(parsed)}
        onAnalyzeInitialFen={(fen) => void runPositionAnalysisPipeline(fen)}
        onEditPosition={(fen) => handleOpenPositionBuilder(fen)}
        onBackToLobby={() => {
          setPlayPositionFen(null);
          onBackToLobby();
        }}
      />
    );
  }

  // Render Import / PGN & FEN Launcher View
  if (showImportPanel && !analyzing) {
    const draftTrimmed = pgnDraft.trim();
    const detectedDraftFen = draftTrimmed.length > 0 && isLikelyFen(draftTrimmed);

    return (
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={
                analysis || positionAnalysis ? () => setShowImportPanel(false) : onBackToLobby
              }
              className="px-3.5 py-2 min-h-[40px] rounded bg-[#262421] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#DAD9D7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{analysis || positionAnalysis ? dict.coachBackToReview : dict.lobby}</span>
            </button>
            <div>
              <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-[#81B64C]" />
                <span>{dict.coachTitle}</span>
              </h1>
              <p className="text-xs text-[#9E9D9A]">
                {dict.coachSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleOpenPositionBuilder(detectedDraftFen ? draftTrimmed : undefined)}
              className="px-4 py-2 min-h-[40px] rounded bg-[#3A4A2B] hover:bg-[#465A33] border border-[#81B64C]/70 text-xs font-extrabold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#A9DC76]" />
              <span>{isIt ? 'COSTRUISCI POSIZIONE' : 'BUILD POSITION'}</span>
            </button>
            <button
              type="button"
              onClick={onRequestOpenStats}
              className="px-4 py-2 min-h-[40px] rounded bg-[#262421] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#DAD9D7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <TrendingUp className="w-3.5 h-3.5 text-[#81B64C]" />
              <span>{dict.coachPersonalStats}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: PGN / FEN Import Form */}
          <form
            onSubmit={handleAnalyzePgnSubmit}
            className="lg:col-span-7 bg-[#262421] border border-[#3C3A36] rounded-md p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-extrabold text-white">
                  {isIt ? 'Importa PGN o FEN' : dict.coachImportPgnTitle}
                </h2>
                {draftTrimmed.length > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                      detectedDraftFen
                        ? 'bg-[#2C3A47] border-[#5C8BB0]/60 text-[#A8D1F0]'
                        : 'bg-[#2F3A26] border-[#81B64C]/50 text-[#A9DC76]'
                    }`}
                  >
                    {detectedDraftFen
                      ? isIt
                        ? 'FEN · singola posizione'
                        : 'FEN · single position'
                      : isIt
                        ? 'PGN · partita completa'
                        : 'PGN · full game'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPgnDraft(buildSamplePgn(dict));
                    setPgnColor('w');
                    setPgnError(null);
                  }}
                  className="px-3 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] text-[11px] font-bold text-[#DAD9D7] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3 h-3 text-[#81B64C]" />
                  <span>{dict.coachLoadExample}</span>
                </button>
                <label className="cursor-pointer px-3 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] text-[11px] font-bold text-[#DAD9D7] inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                  <FileUp className="w-3 h-3 text-[#81B64C]" />
                  <span>{dict.coachFilePgn}</span>
                  <input
                    type="file"
                    accept=".pgn,.txt,.fen"
                    onChange={handleUploadPgnFile}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <p className="text-[11px] text-[#9E9D9A]">
              {isIt
                ? 'Incolla un PGN completo per analizzare tutte le mosse della partita, oppure una FEN per analizzare una singola posizione con Stockfish 19.'
                : 'Paste a full PGN to analyze every move of a game, or paste a FEN string to analyze a single position with Stockfish 19.'}
            </p>

            <textarea
              value={pgnDraft}
              onChange={(e) => {
                setPgnDraft(e.target.value);
                if (pgnError) setPgnError(null);
              }}
              rows={9}
              placeholder={
                isIt
                  ? 'Incolla un PGN completo (es. 1. e4 e5 2. Nf3 Nc6...) oppure una FEN (es. r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3)'
                  : dict.coachPgnPlaceholder
              }
              className="w-full rounded bg-[#21201D] border border-[#3C3A36] focus:border-[#81B64C] outline-none p-3 text-xs font-mono-tabular text-[#F3F3F2] placeholder:text-[#787672]"
            />

            {pgnError && (
              <p className="text-xs text-red-200 bg-red-950/60 border border-red-500/40 rounded px-3 py-2">
                {pgnError}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-[#9E9D9A] font-semibold">{dict.coachAnalyzeSide}</span>
                  <button
                    type="button"
                    onClick={() => setPgnColor('w')}
                    className={`px-3 py-1.5 rounded font-bold border whitespace-nowrap ${
                      pgnColor === 'w'
                        ? 'bg-[#F3F3F2] text-[#21201D] border-[#F3F3F2]'
                        : 'bg-[#21201D] text-[#BABABA] border-[#3C3A36]'
                    }`}
                  >
                    {dict.colorWhite}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPgnColor('b')}
                    className={`px-3 py-1.5 rounded font-bold border whitespace-nowrap ${
                      pgnColor === 'b'
                        ? 'bg-[#1B1917] text-white border-[#81B64C]'
                        : 'bg-[#21201D] text-[#BABABA] border-[#3C3A36]'
                    }`}
                  >
                    {dict.colorBlack}
                  </button>
                </div>

                {/* Stockfish Depth Selector */}
                <div className="flex items-center gap-1 bg-[#21201D] p-1 rounded border border-[#3C3A36]">
                  <Cpu className="w-3.5 h-3.5 text-[#81B64C] ml-1.5 mr-0.5 shrink-0" />
                  {(['fast', 'balanced', 'deep'] as StockfishDepthPreset[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setDepthPreset(preset)}
                      title={depthLabels[preset].label}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap ${
                        depthPreset === preset
                          ? 'bg-[#81B64C] text-[#17210D]'
                          : 'text-[#BABABA] hover:text-white'
                      }`}
                    >
                      {depthLabels[preset].short}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="px-5 py-2.5 min-h-[42px] rounded bg-[#81B64C] hover:bg-[#95C85E] text-[#142009] text-xs font-extrabold border-b-2 border-[#5D8A32] inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <GraduationCap className="w-4 h-4" />
                <span>
                  {detectedDraftFen
                    ? isIt
                      ? 'Analizza Posizione'
                      : 'Analyze Position'
                    : dict.coachStartReviewBtn}
                </span>
              </button>
            </div>
          </form>

          {/* Right: Recent Saved Analyses */}
          <div className="lg:col-span-5 bg-[#262421] border border-[#3C3A36] rounded-md overflow-hidden">
            <div className="px-4 py-3 bg-[#21201D] border-b border-[#3C3A36] flex items-center justify-between">
              <h2 className="text-xs font-extrabold tracking-wide text-[#DAD9D7]">
                {dict.coachRecentTitle}
              </h2>
              <span className="text-xs font-mono-tabular tabular-nums text-[#9E9D9A]">
                {savedReviews.length}
              </span>
            </div>

            <div className="divide-y divide-[#33302C] max-h-[380px] overflow-y-auto">
              {savedReviews.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#8B8987] space-y-2">
                  <p>{dict.coachNoSavedReviews}</p>
                  <p>{dict.coachNoSavedReviewsHint}</p>
                </div>
              ) : (
                savedReviews.map((rev) => (
                  <button
                    key={rev.id}
                    type="button"
                    onClick={() => handleReopenSavedReview(rev)}
                    className="w-full text-left px-4 py-3 hover:bg-[#2F2C28] transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        {rev.whiteUsername} vs {rev.blackUsername}
                      </p>
                      <p className="text-[11px] text-[#9E9D9A] truncate mt-0.5">
                        {translateOpeningName(rev.openingName, lang)} · {rev.movesCount} {dict.movesWord}
                      </p>
                    </div>
                    <div className="text-right shrink-0 font-mono-tabular tabular-nums">
                      <p className="text-xs font-extrabold text-[#81B64C]">{rev.accuracyPct}%</p>
                      <p className="text-[10px] text-[#9E9D9A]">
                        {rev.result === 'win'
                          ? dict.statsWonLabel
                          : rev.result === 'loss'
                            ? dict.statsLostLabel
                            : dict.statsDrawnLabel}
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Single-Position (FEN) Coach Studio View
  if (!analyzing && positionAnalysis && !analysis) {
    const activeLine =
      positionVariation && positionAnalysis.lines[positionVariation.lineIndex]
        ? positionAnalysis.lines[positionVariation.lineIndex]
        : null;
    const displayFen = activeLine
      ? activeLine.fens[positionVariation!.stepIndex] || positionAnalysis.fen
      : positionAnalysis.fen;
    const lastMeta =
      activeLine && positionVariation && positionVariation.stepIndex > 0
        ? activeLine.movesMeta[positionVariation.stepIndex - 1]
        : null;

    const posArrows: BoardArrow[] = [];
    if (showBestArrow) {
      if (activeLine && positionVariation) {
        const cur =
          positionVariation.stepIndex > 0
            ? activeLine.movesMeta[positionVariation.stepIndex - 1]
            : activeLine.movesMeta[0];
        if (cur) posArrows.push({ from: cur.from, to: cur.to, color: 'green' });
        const nxt =
          positionVariation.stepIndex > 0 && positionVariation.stepIndex < activeLine.movesMeta.length
            ? activeLine.movesMeta[positionVariation.stepIndex]
            : null;
        if (nxt && (!cur || nxt.from !== cur.from || nxt.to !== cur.to)) {
          posArrows.push({ from: nxt.from, to: nxt.to, color: 'blue' });
        }
      } else if (positionAnalysis.bestFrom && positionAnalysis.bestTo) {
        posArrows.push({
          from: positionAnalysis.bestFrom,
          to: positionAnalysis.bestTo,
          color: 'green',
        });
        const firstLineReply = positionAnalysis.lines[0]?.movesMeta[1];
        if (
          firstLineReply &&
          (firstLineReply.from !== positionAnalysis.bestFrom ||
            firstLineReply.to !== positionAnalysis.bestTo)
        ) {
          posArrows.push({
            from: firstLineReply.from,
            to: firstLineReply.to,
            color: 'blue',
          });
        }
      }
    }

    const posTerminalSnapshot = getTerminalEvalFromFen(displayFen);
    const posEvalSnapshot: EvalBarSnapshot = activeLine && positionVariation && positionVariation.stepIndex > 0
      ? variationEvalSnapshot
      : posTerminalSnapshot
        ? posTerminalSnapshot
        : positionAnalysis.status.isTerminal
          ? {
              scoreCpWhite: positionAnalysis.status.isDraw
                ? 0
                : positionAnalysis.status.winnerColor === 'w'
                  ? 30000
                  : -30000,
              isTerminal: true,
              terminalLabel: positionAnalysis.status.isDraw
                ? '½-½'
                : positionAnalysis.status.winnerColor === 'w'
                  ? '1-0'
                  : '0-1',
              engineSource: positionAnalysis.engineSource,
              depth: positionAnalysis.reachedDepth,
            }
          : {
              scoreCpWhite: positionAnalysis.evalWhiteCp,
              mateIn: positionAnalysis.mateIn,
              engineSource: positionAnalysis.engineSource,
              depth: positionAnalysis.reachedDepth,
            };
    const posOrientation: PieceColor = flipped ? 'b' : 'w';
    const turnLabel =
      positionAnalysis.turn === 'w'
        ? isIt
          ? 'Bianco'
          : 'White'
        : isIt
          ? 'Nero'
          : 'Black';

    return (
      <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-4 sm:py-5">
        {/* Top Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToLobby}
              className="px-3 py-1.5 min-h-[36px] rounded bg-[#262421] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#DAD9D7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{dict.lobby}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPgnError(null);
                setShowImportPanel(false);
                setShowPositionBuilder(false);
                setPlayPositionFen(positionAnalysis.fen);
              }}
              className="px-3 py-1.5 min-h-[36px] rounded bg-[#81B64C] hover:bg-[#95C85E] text-[#142009] text-xs font-extrabold border-b-2 border-[#5D8A32] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{isIt ? 'GIOCA' : 'PLAY'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenPositionBuilder(positionAnalysis.fen)}
              className="px-3 py-1.5 min-h-[36px] rounded bg-[#3A4A2B] hover:bg-[#465A33] border border-[#81B64C]/70 text-xs font-extrabold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-[#A9DC76]" />
              <span>{isIt ? 'COSTRUISCI POSIZIONE' : 'EDIT POSITION'}</span>
            </button>
            <span className="text-xs text-[#9E9D9A] font-medium pl-1 truncate">
              {isIt ? `FEN · Muove il ${turnLabel}` : `FEN · ${turnLabel} to move`}
              {positionAnalysis.status.endReason
                ? ` · ${positionAnalysis.status.endReason}`
                : ''}
              {' · '}
              <span className="text-[#BABABA] tabular-nums">
                {positionAnalysis.engineSource === 'stockfish'
                  ? `Stockfish 19 d${positionAnalysis.reachedDepth || STOCKFISH_PRESETS[depthPreset].depth}`
                  : `Search d${positionAnalysis.reachedDepth || 4}`}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-0.5 bg-[#21201D] p-0.5 rounded border border-[#3C3A36]">
              <Cpu className="w-3.5 h-3.5 text-[#81B64C] ml-1.5 mr-1 shrink-0" />
              {(['fast', 'balanced', 'deep'] as StockfishDepthPreset[]).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleSelectDepthPreset(preset)}
                  title={depthLabels[preset].label}
                  className={`px-2 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap ${
                    depthPreset === preset
                      ? 'bg-[#81B64C] text-[#17210D]'
                      : 'text-[#BABABA] hover:text-white'
                  }`}
                >
                  {depthLabels[preset].short}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowImportPanel(true)}
              className="px-3 py-1.5 min-h-[36px] rounded bg-[#262421] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#DAD9D7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-[#81B64C]" />
              <span>{isIt ? 'Importa PGN / FEN' : dict.coachImportPgnBtn}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: Eval Bar + Board + Controls */}
          <div className="lg:col-span-7 flex flex-col items-center">
            <div className="w-full max-w-[640px] flex flex-col">
              {/* Top Player Row aligned over board */}
              <div className="pl-[32px] sm:pl-[40px] flex items-center justify-between py-1.5 pr-1 text-xs">
                <span className="font-bold text-[#DAD9D7]">
                  {posOrientation === 'w'
                    ? isIt
                      ? 'Nero'
                      : 'Black'
                    : isIt
                      ? 'Bianco'
                      : 'White'}
                </span>
                <span className="text-[11px] font-mono-tabular text-[#9E9D9A]">
                  {positionAnalysis.castling !== '-'
                    ? `${isIt ? 'Arrocco' : 'Castling'}: ${positionAnalysis.castling}`
                    : ''}
                  {positionAnalysis.enPassant !== '-'
                    ? ` · EP: ${positionAnalysis.enPassant}`
                    : ''}
                </span>
              </div>

              {/* Flush Eval Bar + Board Row */}
              <div className="flex items-stretch gap-1.5 sm:gap-2">
                <EvaluationBar snapshot={posEvalSnapshot} lang={lang} />
                <div className="flex-1 min-w-0">
                  <ChessBoard
                    fen={displayFen}
                    orientation={posOrientation}
                    canInteract={false}
                    playerColor={null}
                    lastMove={lastMeta ? { from: lastMeta.from, to: lastMeta.to } : null}
                    arrows={[...posArrows, ...userArrows]}
                    highlights={userHighlights}
                    arrowMode={arrowMode}
                    onArrowsChange={handleBoardArrowsChange}
                    onHighlightsChange={setUserHighlights}
                    lang={lang}
                    onMove={() => {}}
                  />
                </div>
              </div>

              {/* Bottom Player Row aligned under board */}
              <div className="pl-[32px] sm:pl-[40px] flex items-center justify-between py-1.5 pr-1 text-xs">
                <span className="font-bold text-white inline-flex items-center gap-2">
                  <span>
                    {posOrientation === 'w'
                      ? isIt
                        ? 'Bianco'
                        : 'White'
                      : isIt
                        ? 'Nero'
                        : 'Black'}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-[#2F3A26] border border-[#81B64C]/50 text-[10px] font-bold text-[#A9DC76]">
                    {isIt ? `Muove: ${turnLabel}` : `Turn: ${turnLabel}`}
                  </span>
                </span>
                <span className="text-[11px] font-mono-tabular text-[#9E9D9A]">
                  {isIt
                    ? `Mossa ${positionAnalysis.fullmove} · 50m: ${positionAnalysis.halfmove}`
                    : `Move ${positionAnalysis.fullmove} · 50m: ${positionAnalysis.halfmove}`}
                </span>
              </div>
            </div>

            {/* Playback & Controls Bar */}
            <div className="w-full max-w-[632px] mt-2 flex flex-wrap items-center justify-between gap-2 bg-[#262421] border border-[#3C3A36] rounded px-3 py-2">
              {activeLine && positionVariation ? (
                <>
                  <div className="flex flex-wrap items-center gap-1 text-xs text-[#DAD9D7] min-w-0">
                    <span className="font-bold text-[#A9DC76] mr-1">
                      #{activeLine.multipv}
                    </span>
                    {activeLine.pvSan.slice(0, 7).map((s, idx) => (
                      <button
                        key={`${s}-${idx}`}
                        type="button"
                        onClick={() =>
                          setPositionVariation({
                            lineIndex: positionVariation.lineIndex,
                            stepIndex: idx + 1,
                          })
                        }
                        className={`px-1.5 py-0.5 rounded font-mono-tabular ${
                          positionVariation.stepIndex === idx + 1
                            ? 'bg-[#81B64C] text-[#142009] font-bold'
                            : 'hover:bg-[#3C3A36]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setPositionVariation((prev) =>
                          prev ? { ...prev, stepIndex: Math.max(0, prev.stepIndex - 1) } : null
                        )
                      }
                      disabled={positionVariation.stepIndex === 0}
                      className="p-1.5 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36] disabled:opacity-30"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPositionVariation((prev) =>
                          prev
                            ? {
                                ...prev,
                                stepIndex: Math.min(activeLine.pvSan.length, prev.stepIndex + 1),
                              }
                            : null
                        )
                      }
                      disabled={positionVariation.stepIndex >= activeLine.pvSan.length}
                      className="p-1.5 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36] disabled:opacity-30"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPositionVariation(null)}
                      className="px-2 py-1 rounded bg-[#3C3A36] hover:bg-[#4B4843] text-[11px] font-bold text-white"
                    >
                      {dict.coachExitVariation}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFlipped((f) => !f)}
                      aria-label={dict.flipBoard}
                      className="p-2 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36]"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowBestArrow((s) => !s)}
                      className={`px-2.5 py-1.5 rounded text-[11px] font-bold border inline-flex items-center gap-1 ${
                        showBestArrow
                          ? 'bg-[#2F3A26] border-[#81B64C]/60 text-[#A9DC76]'
                          : 'bg-[#21201D] border-[#3C3A36] text-[#BABABA]'
                      }`}
                    >
                      {showBestArrow ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{dict.coachEngineArrowsBtn}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setArrowMode((a) => !a)}
                      className={`px-2.5 py-1.5 rounded text-[11px] font-bold border inline-flex items-center gap-1 ${
                        arrowMode
                          ? 'bg-[#3A4A2B] border-[#81B64C] text-white'
                          : 'bg-[#21201D] border-[#3C3A36] text-[#BABABA]'
                      }`}
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      <span>{isIt ? 'Frecce' : 'Arrows'}</span>
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOpenPositionBuilder(positionAnalysis.fen)}
                    className="px-2.5 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] text-[11px] font-bold text-[#DAD9D7]"
                  >
                    {isIt ? 'Modifica posizione' : 'Edit position'}
                  </button>
                </>
              )}
            </div>

            {/* Read-only FEN strip */}
            <div className="w-full max-w-[632px] mt-2 bg-[#21201D] border border-[#3C3A36] rounded px-3 py-2 text-[11px] font-mono-tabular text-[#BABABA] break-all">
              <span className="text-[#81B64C] font-bold mr-2">FEN</span>
              {displayFen}
            </div>
          </div>

          {/* RIGHT: Coach AI Chat & Top 3 Stockfish Lines */}
          <div className="lg:col-span-5 bg-[#262421] border border-[#3C3A36] rounded-md flex flex-col h-[640px] lg:h-[680px] overflow-hidden">
            <div className="grid grid-cols-2 bg-[#21201D] border-b border-[#3C3A36] text-xs font-extrabold">
              <button
                type="button"
                onClick={() => setPositionTab('coach')}
                className={`py-3 px-2 inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                  positionTab === 'coach'
                    ? 'border-[#81B64C] text-white bg-[#262421]'
                    : 'border-transparent text-[#9E9D9A] hover:text-white'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Coach AI</span>
              </button>
              <button
                type="button"
                onClick={() => setPositionTab('lines')}
                className={`py-3 px-2 inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
                  positionTab === 'lines'
                    ? 'border-[#81B64C] text-white bg-[#262421]'
                    : 'border-transparent text-[#9E9D9A] hover:text-white'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>
                  {isIt ? `Linee Stockfish (${positionAnalysis.lines.length})` : `Stockfish Lines (${positionAnalysis.lines.length})`}
                </span>
              </button>
            </div>

            {positionTab === 'coach' ? (
              <div className="flex-1 flex flex-col min-h-0">
                <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
                  {chatEntries.map((entry) => (
                    <motion.div
                      key={entry.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.14 }}
                      className={`flex flex-col ${
                        entry.role === 'student' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`max-w-[92%] rounded-lg px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line ${
                          entry.role === 'student'
                            ? 'bg-[#364D22] border border-[#81B64C]/45 text-[#F4F9EE] font-semibold'
                            : 'bg-[#21201D] border border-[#3C3A36] text-[#EAE9E7]'
                        }`}
                      >
                        {entry.role === 'coach' && (
                          <div className="flex items-center gap-1.5 mb-1.5 text-[11px] font-bold text-[#9FD668]">
                            <GraduationCap className="w-3.5 h-3.5" />
                            <span>Coach</span>
                          </div>
                        )}
                        {entry.role === 'coach'
                          ? renderFormattedCoachText(entry.text)
                          : entry.text}
                        {entry.streaming && (
                          <span
                            aria-hidden="true"
                            className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-[#81B64C]/80 animate-pulse motion-reduce:animate-none"
                          />
                        )}
                      </div>

                      {entry.role === 'coach' &&
                        entry.suggestedReplies &&
                        entry.suggestedReplies.length > 0 &&
                        entry.id === chatEntries[chatEntries.length - 1]?.id &&
                        !isCoachThinking && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {entry.suggestedReplies.map((reply) => (
                              <button
                                key={reply}
                                type="button"
                                onClick={() => void handleSendPositionChat(reply)}
                                className="px-3 py-1.5 rounded-md bg-[#302E2B] hover:bg-[#3C3A36] border border-[#45433E] text-[11px] font-semibold text-[#E2E1DF] text-left"
                              >
                                {reply}
                              </button>
                            ))}
                          </div>
                        )}
                    </motion.div>
                  ))}
                  {isCoachThinking && !streamingEntryId && (
                    <div className="flex items-start">
                      <div className="rounded-lg px-3.5 py-2.5 text-xs bg-[#21201D] border border-[#3C3A36] text-[#BABABA] inline-flex items-center gap-2.5">
                        <Loader2 className="w-3.5 h-3.5 text-[#81B64C] animate-spin" />
                        <span>{dict.coachThinking}</span>
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSendPositionChat(chatInput);
                  }}
                  className="p-2.5 bg-[#21201D] border-t border-[#3C3A36] flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={
                      isIt
                        ? 'Fai una domanda su questa posizione...'
                        : 'Ask a question about this position...'
                    }
                    className="flex-1 min-h-[44px] bg-[#302E2B] border border-[#3C3A36] focus:border-[#81B64C] outline-none rounded-md px-3.5 py-2 text-xs text-white placeholder:text-[#888580]"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim()}
                    className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-md bg-[#81B64C] hover:bg-[#95C85E] disabled:opacity-40 text-[#142009] inline-flex items-center justify-center transition-colors"
                    aria-label={dict.coachSendAria}
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                {positionAnalysis.status.isTerminal ? (
                  <div className="p-4 rounded bg-[#21201D] border border-[#3C3A36] text-xs text-[#DAD9D7]">
                    {positionAnalysis.status.endReason}
                  </div>
                ) : positionAnalysis.lines.length === 0 ? (
                  <div className="p-4 rounded bg-[#21201D] border border-[#3C3A36] text-xs text-[#9E9D9A]">
                    {isIt ? 'Nessuna variante disponibile.' : 'No variations available.'}
                  </div>
                ) : (
                  positionAnalysis.lines.map((line, lIdx) => (
                    <div
                      key={`${line.san}-${lIdx}`}
                      className={`p-3 rounded border space-y-2 ${
                        positionVariation?.lineIndex === lIdx
                          ? 'bg-[#2F3A26]/60 border-[#81B64C]/70'
                          : 'bg-[#21201D] border-[#3C3A36]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-white">
                          #{line.multipv} · {line.san}
                        </span>
                        <span className="text-xs font-mono-tabular font-extrabold text-[#A9DC76]">
                          {formatEvalStr(line.evalWhiteCp, line.mateIn)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {line.pvSan.map((s, stepIdx) => (
                          <button
                            key={`${s}-${stepIdx}`}
                            type="button"
                            onClick={() =>
                              setPositionVariation({ lineIndex: lIdx, stepIndex: stepIdx + 1 })
                            }
                            className={`px-1.5 py-0.5 rounded text-[11px] font-mono-tabular ${
                              positionVariation?.lineIndex === lIdx &&
                              positionVariation.stepIndex === stepIdx + 1
                                ? 'bg-[#81B64C] text-[#142009] font-bold'
                                : 'bg-[#302E2B] hover:bg-[#3C3A36] text-[#DAD9D7]'
                            }`}
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setPositionVariation({ lineIndex: lIdx, stepIndex: 1 })}
                          className="px-2.5 py-1 rounded bg-[#302E2B] hover:bg-[#3C3A36] text-[11px] font-bold text-[#DAD9D7] inline-flex items-center gap-1"
                        >
                          <Play className="w-3 h-3 text-[#81B64C]" />
                          <span>{isIt ? 'Esplora' : 'Explore'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPositionTab('coach');
                            void handleSendPositionChat(
                              isIt
                                ? `Spiegami la linea ${line.san} (${line.pvSan.slice(0, 5).join(' ')})`
                                : `Explain the line ${line.san} (${line.pvSan.slice(0, 5).join(' ')})`
                            );
                          }}
                          className="px-2.5 py-1 rounded bg-[#302E2B] hover:bg-[#3C3A36] text-[11px] font-bold text-[#A9DC76]"
                        >
                          {isIt ? 'Chiedi al Coach' : 'Ask Coach'}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Analyzing Splash
  if (analyzing || !analysis) {
    const pct =
      progress.total > 0 ? Math.min(100, Math.round((progress.done / progress.total) * 100)) : 8;
    return (
      <div className="max-w-[720px] mx-auto px-4 py-14">
        <div className="bg-[#262421] border border-[#3C3A36] rounded-md p-6 space-y-4 text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-md bg-[#21201D] border border-[#81B64C]/50 mx-auto">
            <Loader2 className="w-6 h-6 text-[#81B64C] animate-spin" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-white">
              {analyzingMode === 'fen'
                ? isIt
                  ? 'Analisi della posizione in corso...'
                  : 'Analyzing position...'
                : dict.coachAnalyzingTitle}
            </h2>
            <p className="text-xs text-[#9E9D9A] mt-1">
              {analyzingMode === 'fen'
                ? isIt
                  ? `Stockfish 19 · ${depthLabels[depthPreset].label}`
                  : `Stockfish 19 · ${depthLabels[depthPreset].label}`
                : `${dict.coachAnalyzingDesc} · Stockfish ${depthLabels[depthPreset].label}`}
            </p>
          </div>
          <div className="w-full h-2.5 bg-[#21201D] rounded overflow-hidden border border-[#3C3A36]">
            <div
              className="h-full bg-[#81B64C] transition-all duration-150"
              style={{ width: `${analyzingMode === 'fen' ? 60 : pct}%` }}
            />
          </div>
          {analyzingMode === 'pgn' && (
            <p className="text-xs font-mono-tabular tabular-nums text-[#BABABA]">
              {dict.coachMoveProgress
                .replace('{done}', String(progress.done))
                .replace('{total}', String(progress.total || '?'))
                .replace('{pct}', String(pct))}
            </p>
          )}
          <button
            type="button"
            onClick={() => {
              abortControllerRef.current?.abort();
              activeRunIdRef.current += 1;
              setAnalyzing(false);
              setShowImportPanel(true);
            }}
            className="px-4 py-2 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-[11px] font-bold text-[#DAD9D7]"
          >
            {dict.coachCancelImport}
          </button>
        </div>
      </div>
    );
  }

  const topUsername = topColor === 'w' ? analysis.whiteUsername : analysis.blackUsername;
  const bottomUsername = bottomColor === 'w' ? analysis.whiteUsername : analysis.blackUsername;
  const topStats = topColor === 'w' ? analysis.whiteStats : analysis.blackStats;
  const bottomStats = bottomColor === 'w' ? analysis.whiteStats : analysis.blackStats;
  const mySideStats =
    analysis.playerColor === 'w' ? analysis.whiteStats : analysis.blackStats;
  const oppSideStats =
    analysis.playerColor === 'w' ? analysis.blackStats : analysis.whiteStats;
  const focusedMeta = focusedMove ? getQualityMeta(focusedMove.classification, lang) : null;

  const summaryRows: Array<{
    cls: CoachMoveClass;
    wVal: number;
    bVal: number;
  }> = [
    { cls: 'brilliant', wVal: analysis.whiteStats.brilliant, bVal: analysis.blackStats.brilliant },
    { cls: 'great', wVal: analysis.whiteStats.great, bVal: analysis.blackStats.great },
    { cls: 'best', wVal: analysis.whiteStats.best, bVal: analysis.blackStats.best },
    { cls: 'excellent', wVal: analysis.whiteStats.excellent, bVal: analysis.blackStats.excellent },
    { cls: 'good', wVal: analysis.whiteStats.good, bVal: analysis.blackStats.good },
    { cls: 'tricky', wVal: analysis.whiteStats.tricky, bVal: analysis.blackStats.tricky },
    { cls: 'book', wVal: analysis.whiteStats.book, bVal: analysis.blackStats.book },
    ...(analysis.whiteStats.forced > 0 || analysis.blackStats.forced > 0
      ? [{ cls: 'forced' as CoachMoveClass, wVal: analysis.whiteStats.forced, bVal: analysis.blackStats.forced }]
      : []),
    { cls: 'inaccuracy', wVal: analysis.whiteStats.inaccuracy, bVal: analysis.blackStats.inaccuracy },
    { cls: 'mistake', wVal: analysis.whiteStats.mistake, bVal: analysis.blackStats.mistake },
    ...(analysis.whiteStats.missedWin > 0 || analysis.blackStats.missedWin > 0
      ? [{ cls: 'missed_win' as CoachMoveClass, wVal: analysis.whiteStats.missedWin, bVal: analysis.blackStats.missedWin }]
      : []),
    { cls: 'blunder', wVal: analysis.whiteStats.blunder, bVal: analysis.blackStats.blunder },
  ];

  return (
    <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-4 sm:py-5">
      {/* Studio Top Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToLobby}
            className="px-3 py-1.5 min-h-[36px] rounded bg-[#262421] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#DAD9D7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{dict.lobby}</span>
          </button>
          {onBackToGame && (
            <button
              type="button"
              onClick={onBackToGame}
              className="px-3 py-1.5 min-h-[36px] rounded bg-[#262421] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#DAD9D7] whitespace-nowrap shrink-0"
            >
              {dict.coachBackToGame}
            </button>
          )}
          <span className="text-xs text-[#9E9D9A] font-medium pl-1 truncate">
            {analysis.openingEco} · {translateOpeningName(analysis.openingName, lang)} · {analysis.resultLabel}
            {analysis.endReason ? ` (${translateEndReason(analysis.endReason, lang)})` : ''}
            {' · '}
            <span className="text-[#BABABA] tabular-nums">
              {analysis.engineSource === 'stockfish'
                ? `Stockfish d${analysis.analysisDepth || STOCKFISH_PRESETS[depthPreset].depth}`
                : `Search d${analysis.analysisDepth || 4}`}
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Interactive Stockfish Analysis Depth Switcher */}
          <div className="flex items-center gap-0.5 bg-[#21201D] p-0.5 rounded border border-[#3C3A36]">
            <Cpu className="w-3.5 h-3.5 text-[#81B64C] ml-1.5 mr-1 shrink-0" />
            {(['fast', 'balanced', 'deep'] as StockfishDepthPreset[]).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleSelectDepthPreset(preset)}
                title={depthLabels[preset].label}
                className={`px-2 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap ${
                  depthPreset === preset
                    ? 'bg-[#81B64C] text-[#17210D]'
                    : 'text-[#BABABA] hover:text-white'
                }`}
              >
                {depthLabels[preset].short}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleOpenPositionBuilder(focusedMove?.fenAfter || focusedMove?.fenBefore || START_FEN)}
            className="px-3 py-1.5 min-h-[36px] rounded bg-[#3A4A2B] hover:bg-[#465A33] border border-[#81B64C]/70 text-xs font-extrabold text-white inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#A9DC76]" />
            <span>{isIt ? 'COSTRUISCI POSIZIONE' : 'BUILD POSITION'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowImportPanel(true)}
            className="px-3 py-1.5 min-h-[36px] rounded bg-[#262421] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#DAD9D7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5 text-[#81B64C]" />
            <span>{isIt ? 'Importa PGN / FEN' : dict.coachImportPgnBtn}</span>
          </button>
          <button
            type="button"
            onClick={onRequestOpenStats}
            className="px-3 py-1.5 min-h-[36px] rounded bg-[#262421] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#DAD9D7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <TrendingUp className="w-3.5 h-3.5 text-[#81B64C]" />
            <span>{dict.coachStatsBtn}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN: Eval Bar + Board + Controls */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="w-full max-w-[640px] flex flex-col">
            {/* Top Player Row aligned over board */}
            <div className="pl-[32px] sm:pl-[40px] flex items-center justify-between py-1.5 pr-1 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-3.5 h-3.5 rounded-sm border border-[#4A4742] shrink-0 ${
                    topColor === 'w' ? 'bg-[#F3F3F2]' : 'bg-[#1B1917]'
                  }`}
                />
                <span className="font-bold text-white truncate">{topUsername}</span>
                {topColor === analysis.playerColor && (
                  <span className="text-[10px] font-bold text-[#81B64C]">({dict.youTag})</span>
                )}
              </div>
              <span className="font-mono-tabular tabular-nums text-xs font-extrabold text-[#DAD9D7]">
                {dict.accuracyLabel} {topStats.accuracyPct}%
              </span>
            </div>

            {/* Flush Eval Bar + Board Row */}
            <div className="flex items-stretch gap-1.5 sm:gap-2">
              <EvaluationBar snapshot={evalSnapshot} lang={lang} />
              <div className="flex-1 min-w-0">
                <ChessBoard
                  fen={boardView.fen}
                  moves={gameMovesForBoard}
                  activeMoveCount={boardView.activeMoveCount}
                  orientation={orientation}
                  canInteract={isQuizActive}
                  playerColor={isQuizActive && focusedMove ? focusedMove.color : null}
                  lastMove={boardView.lastMove}
                  arrowMode={arrowMode}
                  arrows={mergedBoardArrows}
                  highlights={userHighlights}
                  onArrowsChange={handleBoardArrowsChange}
                  onHighlightsChange={setUserHighlights}
                  lang={lang}
                  onMove={handleStudentQuizMove}
                />
              </div>
            </div>

            {/* Bottom Player Row aligned under board */}
            <div className="pl-[32px] sm:pl-[40px] flex items-center justify-between py-1.5 pr-1 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-3.5 h-3.5 rounded-sm border border-[#4A4742] shrink-0 ${
                    bottomColor === 'w' ? 'bg-[#F3F3F2]' : 'bg-[#1B1917]'
                  }`}
                />
                <span className="font-bold text-white truncate">{bottomUsername}</span>
                {bottomColor === analysis.playerColor && (
                  <span className="text-[10px] font-bold text-[#81B64C]">({dict.youTag})</span>
                )}
              </div>
              <span className="font-mono-tabular tabular-nums text-xs font-extrabold text-[#81B64C]">
                {dict.accuracyLabel} {bottomStats.accuracyPct}%
              </span>
            </div>
          </div>

          {/* Variation Stepper OR Standard Move Navigation Controls */}
          <div className="w-full max-w-[632px] mt-2 bg-[#262421] border border-[#3C3A36] rounded px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            {variation ? (
              <>
                <div className="flex items-center gap-2 text-xs min-w-0">
                  <span className="font-bold text-[#81B64C] shrink-0">{variation.label}</span>
                  <span className="font-mono-tabular text-[#DAD9D7] truncate">
                    {variation.sans.map((s, idx) => (
                      <button
                        key={`${s}-${idx}`}
                        type="button"
                        onClick={() => {
                          setVariation({ ...variation, stepIndex: idx + 1 });
                          playSoundForSan(s);
                        }}
                        className={`px-1.5 py-0.5 rounded mr-1 ${
                          variation.stepIndex === idx + 1
                            ? 'bg-[#81B64C] text-[#142009] font-bold'
                            : 'hover:bg-[#3C3A36]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => stepVariation(-1)}
                    disabled={variation.stepIndex === 0}
                    className="p-2 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36] disabled:opacity-30"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => stepVariation(1)}
                    disabled={variation.stepIndex >= variation.sans.length}
                    className="p-2 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36] disabled:opacity-30"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setVariation(null)}
                    className="px-2.5 py-1.5 rounded bg-[#3C3A36] hover:bg-[#4B4843] text-[11px] font-bold text-white"
                  >
                    {dict.coachExitVariation}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => jumpToPly(0, 'before_move')}
                    aria-label={dict.navFirst}
                    className="p-2 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36]"
                  >
                    <ChevronFirst className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (boardState === 'after_move') {
                        jumpToPly(focusedPly, 'before_move');
                      } else {
                        jumpToPly(focusedPly - 1, 'after_move');
                      }
                    }}
                    disabled={focusedPly === 0 && boardState === 'before_move'}
                    aria-label={dict.navPrev}
                    className="p-2 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36] disabled:opacity-30"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (boardState === 'before_move') {
                        jumpToPly(focusedPly, 'after_move');
                      } else {
                        jumpToPly(focusedPly + 1, 'after_move');
                      }
                    }}
                    disabled={
                      focusedPly >= analysis.moves.length - 1 && boardState === 'after_move'
                    }
                    aria-label={dict.navNext}
                    className="p-2 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36] disabled:opacity-30"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => jumpToPly(analysis.moves.length - 1, 'after_move')}
                    aria-label={dict.navLast}
                    className="p-2 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36]"
                  >
                    <ChevronLast className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlipped((f) => !f)}
                    aria-label={dict.flipBoard}
                    className="p-2 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36]"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowBestArrow((s) => !s)}
                    title={dict.coachEngineArrowsBtn}
                    className={`px-2.5 py-1.5 rounded text-[11px] font-bold border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                      showBestArrow
                        ? 'bg-[#2B3424] border-[#81B64C]/70 text-[#81B64C]'
                        : 'bg-[#302E2B] border-[#3C3A36] text-[#9E9D9A] hover:text-white'
                    }`}
                  >
                    {showBestArrow ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    <span className="hidden sm:inline">{dict.coachEngineArrowsBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setArrowMode((a) => !a)}
                    title={dict.arrowsTooltip}
                    className={`px-2.5 py-1.5 rounded text-[11px] font-bold border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                      arrowMode
                        ? 'bg-[#3C3A36] border-[#F5A84B] text-[#F5A84B]'
                        : 'bg-[#302E2B] border-[#3C3A36] text-[#BABABA] hover:text-white'
                    }`}
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{dict.coachDrawArrowsBtn}</span>
                  </button>
                  {(userArrows.length > 0 || userHighlights.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserArrows([]);
                        setUserHighlights([]);
                      }}
                      title={dict.clearArrowsLabel}
                      aria-label={dict.clearArrowsLabel}
                      className="p-2 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-[#BABABA] hover:text-white"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {focusedMove && focusedMove.bestMoveSan !== focusedMove.san && !isQuizActive && (
                    <button
                      type="button"
                      onClick={() => void startBestVariationPreview(focusedMove)}
                      className="px-2.5 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#81B64C]/50 text-[11px] font-bold text-[#81B64C] inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <Play className="w-3 h-3" />
                      <span>{dict.coachShowVariation} ({focusedMove.bestMoveSan})</span>
                    </button>
                  )}
                  {focusedMove && (
                    <button
                      type="button"
                      onClick={handleAskCoachAboutFocusedMove}
                      className="px-3 py-1.5 rounded bg-[#81B64C] hover:bg-[#95C85E] text-[11px] font-extrabold text-[#142009] inline-flex items-center gap-1 whitespace-nowrap"
                    >
                      <MessageSquare className="w-3 h-3" />
                      <span>{dict.coachAskCoach}</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Tabbed Interactive Coach + Move List + Summary */}
        <div className="lg:col-span-5 bg-[#262421] border border-[#3C3A36] rounded-md overflow-hidden flex flex-col h-[580px] sm:h-[620px] lg:h-[680px]">
          {/* Studio Tab Selector */}
          <div className="grid grid-cols-3 bg-[#21201D] border-b border-[#3C3A36] text-xs font-extrabold">
            <button
              type="button"
              onClick={() => setRightTab('coach')}
              className={`py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                rightTab === 'coach'
                  ? 'border-[#81B64C] text-white bg-[#262421]'
                  : 'border-transparent text-[#9E9D9A] hover:text-white'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 text-[#81B64C] shrink-0" />
              <span>{dict.coachTabCoach}</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('moves')}
              className={`py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                rightTab === 'moves'
                  ? 'border-[#81B64C] text-white bg-[#262421]'
                  : 'border-transparent text-[#9E9D9A] hover:text-white'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 text-[#D2B088] shrink-0" />
              <span className="tabular-nums">{dict.coachTabMoves} ({analysis.moves.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('summary')}
              className={`py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                rightTab === 'summary'
                  ? 'border-[#81B64C] text-white bg-[#262421]'
                  : 'border-transparent text-[#9E9D9A] hover:text-white'
              }`}
            >
              <Target className="w-3.5 h-3.5 text-[#E6912C] shrink-0" />
              <span>{dict.coachTabSummary}</span>
            </button>
          </div>

          {/* TAB 1: CONVERSATIONAL AI COACH */}
          {rightTab === 'coach' && (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Focused Move Engine Banner */}
              {focusedMove && focusedMeta && (
                <div className="px-3.5 py-2.5 bg-[#21201D] border-b border-[#3C3A36] flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MoveQualityBadge
                      quality={focusedMove.classification}
                      size="md"
                      lang={lang}
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">
                        <span className="font-mono-tabular tabular-nums mr-1.5">
                          {focusedMove.moveNumber}
                          {focusedMove.color === 'w' ? '.' : '...'} {focusedMove.san}
                        </span>
                        <span className={focusedMeta.textClass}>
                          {focusedMeta.title}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#A8A6A3] truncate">
                        {isQuizActive
                          ? dict.coachFindBestMove
                          : focusedMove.bestMoveSan !== focusedMove.san
                            ? `${dict.coachBestPrefix} ${focusedMove.bestMoveSan} (${focusedMove.bestPvSan.slice(0, 3).join(' ')})`
                            : focusedMove.tacticalNote}
                      </p>
                    </div>
                  </div>
                  {!isQuizActive && focusedMove.cpLoss > 0 && (
                    <span className="text-[11px] font-mono-tabular tabular-nums text-[#BABABA] shrink-0">
                      -{(focusedMove.cpLoss / 100).toFixed(1)}
                    </span>
                  )}
                </div>
              )}

              {/* Interactive Quiz Guidance Strip */}
              {isQuizActive && focusedMove && (
                <div className="px-3.5 py-2 bg-[#2B3424] border-b border-[#81B64C]/50 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-[#E8F3DC] font-semibold">
                    <HelpCircle className="w-4 h-4 text-[#81B64C] shrink-0" />
                    <span>{dict.coachQuizPrompt}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleSendChat(dict.coachShowSolutionAsk)}
                    className="px-2.5 py-1 rounded bg-[#21201D] hover:bg-[#3C3A36] text-[11px] font-bold text-[#9FD668] shrink-0 whitespace-nowrap"
                  >
                    {dict.coachShowSolution}
                  </button>
                </div>
              )}

              {isEvaluatingQuizMove && (
                <div className="px-3.5 py-2 bg-[#21201D] border-b border-[#3C3A36] flex items-center gap-2 text-xs text-[#BABABA]">
                  <Loader2 className="w-3.5 h-3.5 text-[#81B64C] animate-spin" />
                  <span>{isIt ? 'Stockfish sta verificando la tua mossa...' : 'Stockfish is evaluating your move...'}</span>
                </div>
              )}

              {/* Chat Conversation Stream */}
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
                {chatEntries.map((entry) => (
                  <motion.div
                    key={entry.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.14 }}
                    className={`flex flex-col ${
                      entry.role === 'student' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`max-w-[92%] rounded-lg px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line ${
                        entry.role === 'student'
                          ? 'bg-[#364D22] border border-[#81B64C]/45 text-[#F4F9EE] font-semibold'
                          : 'bg-[#21201D] border border-[#3C3A36] text-[#EAE9E7]'
                      }`}
                    >
                      {entry.role === 'coach' && (
                        <div className="flex items-center justify-between gap-2 mb-1.5 text-[11px] font-bold text-[#9FD668]">
                          <span className="inline-flex items-center gap-1.5">
                            <GraduationCap className="w-3.5 h-3.5" />
                            <span>Coach</span>
                          </span>
                          {typeof entry.focusPly === 'number' &&
                            analysis.moves[entry.focusPly] && (
                              <button
                                type="button"
                                onClick={() =>
                                  jumpToPly(entry.focusPly!, 'before_move')
                                }
                                className="text-[11px] font-mono-tabular tabular-nums text-[#BABABA] hover:text-white underline underline-offset-2"
                              >
                                {dict.coachPositionWord} {analysis.moves[entry.focusPly].moveNumber}
                                {analysis.moves[entry.focusPly].color === 'w' ? '.' : '...'}
                              </button>
                            )}
                        </div>
                      )}
                      {entry.role === 'coach'
                        ? renderFormattedCoachText(entry.text)
                        : entry.text}
                      {entry.streaming && (
                        <span
                          aria-hidden="true"
                          className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-[#81B64C]/80 animate-pulse motion-reduce:animate-none"
                        />
                      )}
                    </div>

                    {entry.role === 'coach' &&
                      entry.suggestedReplies &&
                      entry.suggestedReplies.length > 0 &&
                      entry.id === chatEntries[chatEntries.length - 1]?.id &&
                      !isCoachThinking && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {entry.suggestedReplies.map((reply) => (
                            <button
                              key={reply}
                              type="button"
                              onClick={() => void handleSendChat(reply)}
                              className="px-3 py-1.5 rounded-md bg-[#302E2B] hover:bg-[#3C3A36] border border-[#45433E] text-[11px] font-semibold text-[#E2E1DF] text-left transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 motion-reduce:transition-none"
                            >
                              {reply}
                            </button>
                          ))}
                        </div>
                      )}
                  </motion.div>
                ))}
                {isCoachThinking && !streamingEntryId && (
                  <div className="flex items-start">
                    <div className="rounded-lg px-3.5 py-2.5 text-xs bg-[#21201D] border border-[#3C3A36] text-[#BABABA] inline-flex items-center gap-2.5">
                      <span className="inline-flex items-center gap-1" aria-hidden="true">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#81B64C] animate-bounce motion-reduce:animate-none" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#81B64C] animate-bounce [animation-delay:120ms] motion-reduce:animate-none" />
                        <span className="w-1.5 h-1.5 rounded-full bg-[#81B64C] animate-bounce [animation-delay:240ms] motion-reduce:animate-none" />
                      </span>
                      <span>{dict.coachThinking}</span>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Chat Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendChat(chatInput);
                }}
                className="p-2.5 bg-[#21201D] border-t border-[#3C3A36] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={dict.coachChatPlaceholder}
                  className="flex-1 min-h-[44px] bg-[#302E2B] border border-[#3C3A36] focus:border-[#81B64C] outline-none rounded-md px-3.5 py-2 text-xs text-white placeholder:text-[#888580]"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="min-h-[44px] min-w-[44px] px-3.5 py-2 rounded-md bg-[#81B64C] hover:bg-[#95C85E] disabled:opacity-40 text-[#142009] inline-flex items-center justify-center transition-colors"
                  aria-label={dict.coachSendAria}
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: MOVE-BY-MOVE ANALYSIS & DECISIVE MOMENTS */}
          {rightTab === 'moves' && (
            <div className="flex-1 overflow-y-auto flex flex-col">
              {/* Decisive Moments Strip */}
              {analysis.decisiveMoments.length > 0 && (
                <div className="p-3 bg-[#21201D] border-b border-[#3C3A36] space-y-2">
                  <h3 className="text-[11px] font-extrabold tracking-wide text-[#A8A6A3]">
                    {dict.coachDecisiveMoments} ({analysis.decisiveMoments.length})
                  </h3>
                  <div className="space-y-1.5">
                    {analysis.decisiveMoments.map((m) => {
                      const meta = getQualityMeta(m.classification, lang);
                      return (
                        <button
                          key={m.ply}
                          type="button"
                          onClick={() => jumpToPly(m.ply, 'after_move')}
                          className={`w-full text-left px-2.5 py-2 rounded border transition-colors flex items-start justify-between gap-2.5 ${
                            focusedPly === m.ply
                              ? 'bg-[#34312C] border-[#81B64C]/60'
                              : 'bg-[#262421] border-[#3C3A36] hover:bg-[#2F2C28]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <div className="mt-0.5 shrink-0">
                              <MoveQualityBadge quality={m.classification} size="md" lang={lang} />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white">
                                <span className="font-mono-tabular tabular-nums mr-1.5">
                                  {m.moveNumber}
                                  {m.color === 'w' ? '.' : '...'} {m.san}
                                </span>
                                <span className={meta.textClass}>{meta.title}</span>
                              </p>
                              <p className="text-[11px] text-[#A8A6A3] line-clamp-2 mt-0.5">
                                {m.tacticalNote}
                              </p>
                            </div>
                          </div>
                          {m.cpLoss > 0 && (
                            <span className="text-[11px] font-mono-tabular tabular-nums text-[#9E9D9A] shrink-0">
                              -{(m.cpLoss / 100).toFixed(1)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Dual-Player Full Move List */}
              <div className="divide-y divide-[#2F2D29] font-mono-tabular tabular-nums text-xs">
                {movePairs.map((pair, rIdx) => (
                  <div
                    key={pair.moveNumber}
                    className={`grid grid-cols-12 items-center px-3 py-1 ${
                      rIdx % 2 === 0 ? 'bg-[#262421]' : 'bg-[#2A2825]'
                    }`}
                  >
                    <span className="col-span-2 text-[#8B8987]">{pair.moveNumber}.</span>
                    {pair.white ? (
                      <button
                        type="button"
                        onClick={() => jumpToPly(pair.white!.ply, 'after_move')}
                        className={`col-span-5 text-left px-2 py-1.5 rounded flex items-center justify-between gap-1.5 ${
                          focusedPly === pair.white.ply
                            ? 'bg-[#48453F] text-white font-bold'
                            : 'text-[#DAD9D7] hover:bg-[#383530]'
                        }`}
                      >
                        <span className="truncate">{pair.white.san}</span>
                        <MoveQualityBadge quality={pair.white.classification} size="sm" lang={lang} />
                      </button>
                    ) : (
                      <span className="col-span-5 px-2 py-1.5 text-[#6E6B66]">...</span>
                    )}
                    {pair.black && (
                      <button
                        type="button"
                        onClick={() => jumpToPly(pair.black!.ply, 'after_move')}
                        className={`col-span-5 text-left px-2 py-1.5 rounded flex items-center justify-between gap-1.5 ${
                          focusedPly === pair.black.ply
                            ? 'bg-[#48453F] text-white font-bold'
                            : 'text-[#DAD9D7] hover:bg-[#383530]'
                        }`}
                      >
                        <span className="truncate">{pair.black.san}</span>
                        <MoveQualityBadge quality={pair.black.classification} size="sm" lang={lang} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: DUAL ACCURACY & PHASE SUMMARY */}
          {rightTab === 'summary' && (
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* Dual Accuracy Comparison */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-[#21201D] border border-[#81B64C]/50 rounded p-3.5 text-center">
                  <p className="text-[11px] font-bold text-[#9E9D9A] truncate">
                    {dict.youTag} ({analysis.playerColor === 'w' ? analysis.whiteUsername : analysis.blackUsername})
                  </p>
                  <p className="text-2xl font-extrabold text-[#81B64C] font-mono-tabular tabular-nums mt-1">
                    {mySideStats.accuracyPct}%
                  </p>
                </div>
                <div className="bg-[#21201D] border border-[#3C3A36] rounded p-3.5 text-center">
                  <p className="text-[11px] font-bold text-[#9E9D9A] truncate">
                    {analysis.playerColor === 'w' ? analysis.blackUsername : analysis.whiteUsername}
                  </p>
                  <p className="text-2xl font-extrabold text-[#F3F3F2] font-mono-tabular tabular-nums mt-1">
                    {oppSideStats.accuracyPct}%
                  </p>
                </div>
              </div>

              {/* Phase Breakdown */}
              <div className="bg-[#21201D] border border-[#3C3A36] rounded p-3.5 space-y-2.5">
                <h3 className="text-xs font-extrabold tracking-wide text-[#BABABA]">
                  {dict.coachPhaseAccuracyTitle}
                </h3>
                {(
                  [
                    [dict.phaseOpening, mySideStats.openingAcc],
                    [dict.phaseMiddlegame, mySideStats.middlegameAcc],
                    [dict.phaseEndgame, mySideStats.endgameAcc],
                  ] as const
                ).map(([label, val]) => (
                  <div key={label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#DAD9D7] font-semibold">{label}</span>
                      <span className="font-mono-tabular tabular-nums font-bold text-white">{val}%</span>
                    </div>
                    <div className="h-1.5 bg-[#302E2B] rounded overflow-hidden">
                      <div
                        className="h-full bg-[#81B64C]"
                        style={{ width: `${val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {/* Classification Breakdown Both Sides */}
              <div className="bg-[#21201D] border border-[#3C3A36] rounded overflow-hidden">
                <div className="grid grid-cols-3 px-3.5 py-2 border-b border-[#3C3A36] text-[11px] font-extrabold text-[#9E9D9A]">
                  <span>{dict.coachCategoryCol}</span>
                  <span className="text-center">{dict.colorWhite}</span>
                  <span className="text-center">{dict.colorBlack}</span>
                </div>
                <div className="divide-y divide-[#2E2C28] text-xs font-mono-tabular tabular-nums">
                  {summaryRows.map(({ cls, wVal, bVal }) => {
                    const meta = getQualityMeta(cls, lang);
                    return (
                      <div key={cls} className="grid grid-cols-3 px-3.5 py-2 items-center">
                        <span className={`font-sans font-semibold inline-flex items-center gap-2 ${meta.textClass}`}>
                          <MoveQualityBadge quality={cls} size="sm" lang={lang} />
                          <span>{meta.title}</span>
                        </span>
                        <span className="text-center font-bold text-white">{wVal}</span>
                        <span className="text-center font-bold text-white">{bVal}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={onRequestOpenStats}
                className="w-full py-2.5 min-h-[42px] rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-white inline-flex items-center justify-center gap-2"
              >
                <TrendingUp className="w-4 h-4 text-[#81B64C]" />
                <span>{dict.coachOpenFullStatsBtn}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
