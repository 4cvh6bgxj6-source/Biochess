'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Eye,
  Flag,
  GraduationCap,
  Handshake,
  Lightbulb,
  Loader2,
  Puzzle,
  RotateCcw,
  RefreshCw,
  Target,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  DailyPuzzle,
  GameMove,
  GameState,
  MoveQuality,
  PieceColor,
} from '@/lib/types';
import { computePostGameReview } from '@/lib/chess-bot';
import { soundFX } from '@/lib/sound';
import {
  getLocalizedPuzzleDifficulty,
  getLocalizedPuzzleTheme,
  getLocalizedTimeControl,
  translateEndReason,
  type UiDictionary,
} from '@/lib/i18n';
import { getLocalizedPuzzleHint, getLocalizedPuzzleTitle } from '@/lib/puzzles';
import { ChessBoard, type BoardArrow, type BoardHighlight, type PremoveItem } from './ChessBoard';
import { PlayerBar } from './PlayerBar';
import { MatchChat } from './MatchChat';
import { getQualityMeta, MoveQualityBadge } from './MoveQualityBadge';

export interface GameWorkspaceProps {
  mode?: 'match' | 'puzzle';
  // Match mode props
  game?: GameState | null;
  myUid?: string;
  myUsername?: string;
  whiteTimeMs?: number;
  blackTimeMs?: number;
  isBoardSynced?: boolean;
  confirmedCheckmate?: { gameId: string; loserColor: PieceColor } | null;
  onMove?: (
    from: string,
    to: string,
    promotion?: 'q' | 'r' | 'b' | 'n',
    branchFromPly?: number
  ) => void;
  onSendChat?: (text: string) => void;
  onResign?: () => void;
  resignPending?: boolean;
  onOfferDraw?: () => void;
  onRespondDraw?: (accept: boolean) => void;
  onRematch?: () => void;
  rematchPending?: boolean;
  onBackToLobby?: () => void;
  onFinishAndReview?: () => void;
  onOpenCoachStudio?: () => void;
  // Puzzle mode props
  puzzle?: DailyPuzzle | null;
  isPuzzleSolved?: boolean;
  onBackToPuzzles?: () => void;
  onNextPuzzle?: () => void;
  onPuzzleSolved?: (puzzleId: string, attempts: number) => void;
  // Shared props
  dict: UiDictionary;
  lang?: string;
  muted: boolean;
  onToggleMute: () => void;
}

const PIECE_SCORE: Record<'p' | 'n' | 'b' | 'r' | 'q', number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
};

function computeCaptured(moves: GameState['moves']) {
  const capturedByWhite: Array<'p' | 'n' | 'b' | 'r' | 'q'> = [];
  const capturedByBlack: Array<'p' | 'n' | 'b' | 'r' | 'q'> = [];
  let whitePts = 0;
  let blackPts = 0;

  for (const m of moves) {
    if (!m.captured) continue;
    const cap = m.captured as 'p' | 'n' | 'b' | 'r' | 'q';
    if (!PIECE_SCORE[cap]) continue;
    if (m.color === 'w') {
      capturedByWhite.push(cap);
      whitePts += PIECE_SCORE[cap];
    } else {
      capturedByBlack.push(cap);
      blackPts += PIECE_SCORE[cap];
    }
  }

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdv: Math.max(0, whitePts - blackPts),
    blackAdv: Math.max(0, blackPts - whitePts),
  };
}

export function GameWorkspace(props: GameWorkspaceProps) {
  if (props.mode === 'puzzle' && props.puzzle) {
    return (
      <PuzzleGameWorkspace
        puzzle={props.puzzle}
        myUsername={props.myUsername || 'Player'}
        dict={props.dict}
        lang={props.lang}
        muted={props.muted}
        onToggleMute={props.onToggleMute}
        isAlreadySolved={Boolean(props.isPuzzleSolved)}
        onBackToPuzzles={props.onBackToPuzzles || props.onBackToLobby || (() => {})}
        onNextPuzzle={props.onNextPuzzle}
        onPuzzleSolved={props.onPuzzleSolved}
      />
    );
  }

  if (!props.game) return null;

  return (
    <MatchGameWorkspace
      game={props.game}
      myUid={props.myUid}
      myUsername={props.myUsername || 'Player'}
      dict={props.dict}
      lang={props.lang}
      whiteTimeMs={props.whiteTimeMs ?? 0}
      blackTimeMs={props.blackTimeMs ?? 0}
      isBoardSynced={props.isBoardSynced}
      confirmedCheckmate={props.confirmedCheckmate}
      muted={props.muted}
      onToggleMute={props.onToggleMute}
      onMove={props.onMove || (() => {})}
      onSendChat={props.onSendChat || (() => {})}
      onResign={props.onResign || (() => {})}
      resignPending={props.resignPending}
      onOfferDraw={props.onOfferDraw || (() => {})}
      onRespondDraw={props.onRespondDraw || (() => {})}
      onRematch={props.onRematch || (() => {})}
      rematchPending={props.rematchPending}
      onBackToLobby={props.onBackToLobby || (() => {})}
      onFinishAndReview={props.onFinishAndReview}
      onOpenCoachStudio={props.onOpenCoachStudio}
    />
  );
}

const PUZZLE_DIFFICULTY_COLOR: Record<DailyPuzzle['difficulty'], string> = {
  easy: 'text-[#81B64C]',
  intermediate: 'text-[#7AB3E0]',
  hard: 'text-[#E6912C]',
  master: 'text-[#F16562]',
};

interface PuzzlePlayedMove {
  san: string;
  color: PieceColor;
  from: string;
  to: string;
}

function PuzzleGameWorkspace({
  puzzle,
  myUsername,
  dict,
  lang,
  muted,
  onToggleMute,
  isAlreadySolved,
  onBackToPuzzles,
  onNextPuzzle,
  onPuzzleSolved,
}: {
  puzzle: DailyPuzzle;
  myUsername: string;
  dict: UiDictionary;
  lang?: string;
  muted: boolean;
  onToggleMute: () => void;
  isAlreadySolved: boolean;
  onBackToPuzzles: () => void;
  onNextPuzzle?: () => void;
  onPuzzleSolved?: (puzzleId: string, attempts: number) => void;
}) {
  const [boardFen, setBoardFen] = useState(puzzle.fen);
  const [stepIdx, setStepIdx] = useState(0);
  const [playedMoves, setPlayedMoves] = useState<PuzzlePlayedMove[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [status, setStatus] = useState<
    'playing' | 'replying' | 'wrong' | 'solved' | 'solution_shown'
  >('playing');
  const [attempts, setAttempts] = useState(0);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [wrongSquares, setWrongSquares] = useState<string[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [arrowMode, setArrowMode] = useState(false);
  const [arrows, setArrows] = useState<BoardArrow[]>([]);
  const [highlights, setHighlights] = useState<BoardHighlight[]>([]);

  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const onPuzzleSolvedRef = useRef(onPuzzleSolved);
  useEffect(() => {
    onPuzzleSolvedRef.current = onPuzzleSolved;
  }, [onPuzzleSolved]);

  function clearAllTimers() {
    for (const t of timersRef.current) {
      clearTimeout(t);
    }
    timersRef.current = [];
  }

  useEffect(() => {
    clearAllTimers();
    return () => clearAllTimers();
  }, [puzzle.id]);

  function handleRetry() {
    clearAllTimers();
    setBoardFen(puzzle.fen);
    setStepIdx(0);
    setPlayedMoves([]);
    setLastMove(null);
    setStatus('playing');
    setAttempts(0);
    setHintLevel(0);
    setWrongSquares([]);
    setArrows([]);
    setHighlights([]);
  }

  function playSoundForSan(san: string, captured?: string, promotion?: string, isPlayer = true) {
    if (san.includes('+') || san.includes('#')) {
      soundFX.playCheck(Boolean(captured));
    } else if (san === 'O-O' || san === 'O-O-O') {
      soundFX.playCastle();
    } else if (promotion) {
      soundFX.playPromote();
    } else if (captured) {
      soundFX.playCapture();
    } else if (isPlayer) {
      soundFX.playMove();
    } else {
      soundFX.playOpponentMove();
    }
  }

  function handlePlayerMove(
    from: string,
    to: string,
    promotion?: 'q' | 'r' | 'b' | 'n'
  ) {
    if (status !== 'playing' && status !== 'wrong') return;
    const expected = puzzle.solution[stepIdx];
    if (!expected) return;

    let mvResult: ReturnType<Chess['move']> | null = null;
    let nextFen = boardFen;
    let deliversCheckmate = false;
    try {
      const testChess = new Chess(boardFen);
      mvResult = testChess.move({ from, to, promotion });
      nextFen = testChess.fen();
      deliversCheckmate = testChess.isCheckmate();
    } catch {
      return;
    }
    if (!mvResult) return;

    const normalizedPromo = promotion || undefined;
    const expectedPromo = expected.promotion || undefined;
    const isExactMatch =
      from === expected.from &&
      to === expected.to &&
      normalizedPromo === expectedPromo;
    const isFinalAltMate =
      stepIdx === puzzle.solution.length - 1 && deliversCheckmate;

    if (!isExactMatch && !isFinalAltMate) {
      setAttempts((a) => a + 1);
      setStatus('wrong');
      setWrongSquares([from, to]);
      soundFX.playPremove();
      const t = setTimeout(() => {
        setWrongSquares([]);
      }, 650);
      timersRef.current.push(t);
      return;
    }

    const nextAttempts = attempts + 1;
    setWrongSquares([]);
    setHintLevel(0);
    setBoardFen(nextFen);
    setLastMove({ from, to });
    setPlayedMoves((prev) => [
      ...prev,
      { san: mvResult!.san, color: mvResult!.color, from, to },
    ]);

    const afterPlayerStepIdx = stepIdx + 1;

    if (isFinalAltMate || afterPlayerStepIdx >= puzzle.solution.length) {
      soundFX.playGameOver(true);
      setStepIdx(puzzle.solution.length);
      setStatus('solved');
      onPuzzleSolvedRef.current?.(puzzle.id, nextAttempts);
      return;
    }

    playSoundForSan(mvResult.san, mvResult.captured, mvResult.promotion, true);
    setStepIdx(afterPlayerStepIdx);
    setStatus('replying');

    const oppStep = puzzle.solution[afterPlayerStepIdx];
    const replyTimer = setTimeout(() => {
      try {
        const replyChess = new Chess(nextFen);
        const oppMove = replyChess.move({
          from: oppStep.from,
          to: oppStep.to,
          promotion: oppStep.promotion,
        });
        if (!oppMove) {
          setStatus('playing');
          return;
        }
        setBoardFen(replyChess.fen());
        setLastMove({ from: oppStep.from, to: oppStep.to });
        setPlayedMoves((prev) => [
          ...prev,
          {
            san: oppMove.san,
            color: oppMove.color,
            from: oppStep.from,
            to: oppStep.to,
          },
        ]);
        const nextIdx = afterPlayerStepIdx + 1;
        setStepIdx(nextIdx);
        if (nextIdx >= puzzle.solution.length) {
          soundFX.playGameOver(true);
          setStatus('solved');
          onPuzzleSolvedRef.current?.(puzzle.id, nextAttempts);
        } else {
          playSoundForSan(oppMove.san, oppMove.captured, oppMove.promotion, false);
          setStatus('playing');
        }
      } catch {
        setStatus('playing');
      }
    }, 420);
    timersRef.current.push(replyTimer);
  }

  function handleShowSolution() {
    clearAllTimers();
    try {
      const chess = new Chess(boardFen);
      const addedMoves: PuzzlePlayedMove[] = [];
      let latestMove = lastMove;
      for (let i = stepIdx; i < puzzle.solution.length; i++) {
        const st = puzzle.solution[i];
        const mv = chess.move({
          from: st.from,
          to: st.to,
          promotion: st.promotion,
        });
        if (!mv) break;
        addedMoves.push({
          san: mv.san,
          color: mv.color,
          from: st.from,
          to: st.to,
        });
        latestMove = { from: st.from, to: st.to };
      }
      setBoardFen(chess.fen());
      if (addedMoves.length > 0) {
        setPlayedMoves((prev) => [...prev, ...addedMoves]);
      }
      if (latestMove) {
        setLastMove(latestMove);
      }
      setStepIdx(puzzle.solution.length);
      setHintLevel(0);
      setWrongSquares([]);
      setStatus('solution_shown');
    } catch {
      setStatus('solution_shown');
    }
  }

  function handleShowHint() {
    if (status !== 'playing' && status !== 'wrong') return;
    setHintLevel((lvl) => (lvl === 0 ? 1 : 2));
  }

  const orientation: PieceColor = flipped
    ? puzzle.playerColor === 'w'
      ? 'b'
      : 'w'
    : puzzle.playerColor;

  const expectedCurrentStep =
    (status === 'playing' || status === 'wrong') && stepIdx < puzzle.solution.length
      ? puzzle.solution[stepIdx]
      : null;

  const activeHighlights = useMemo<BoardHighlight[]>(() => {
    const out = [...highlights];
    if (hintLevel >= 1 && expectedCurrentStep) {
      out.push({ square: expectedCurrentStep.from, color: 'green' });
    }
    for (const sq of wrongSquares) {
      out.push({ square: sq, color: 'red' });
    }
    return out;
  }, [highlights, hintLevel, expectedCurrentStep, wrongSquares]);

  const activeArrows = useMemo<BoardArrow[]>(() => {
    const out = [...arrows];
    if (hintLevel >= 2 && expectedCurrentStep) {
      out.push({
        from: expectedCurrentStep.from,
        to: expectedCurrentStep.to,
        color: 'green',
      });
    }
    return out;
  }, [arrows, hintLevel, expectedCurrentStep]);

  const totalPlayerSteps = Math.ceil(puzzle.solution.length / 2);
  const completedPlayerSteps = Math.min(
    totalPlayerSteps,
    Math.floor((stepIdx + 1) / 2)
  );
  const currentPlayerStepDisplay =
    status === 'solved' || status === 'solution_shown'
      ? totalPlayerSteps
      : Math.min(totalPlayerSteps, completedPlayerSteps + 1);

  const canInteractBoard = status === 'playing' || status === 'wrong';
  const topColor: PieceColor = orientation === 'w' ? 'b' : 'w';
  const bottomColor: PieceColor = orientation;

  const renderSideHeader = (color: PieceColor, isPlayerRow: boolean, activeNow: boolean) => (
    <div
      className={`flex items-center justify-between px-3 py-2 rounded bg-[#262421] border ${
        activeNow ? 'border-[#81B64C]' : 'border-[#3C3A36]'
      } my-1.5`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          className={`w-3.5 h-3.5 rounded-[3px] border shrink-0 ${
            color === 'w'
              ? 'bg-[#F3F3F2] border-[#9E9D9A]'
              : 'bg-[#1D1B18] border-[#6B6760]'
          }`}
          aria-hidden="true"
        />
        <span className="text-xs sm:text-sm font-bold text-white truncate">
          {isPlayerRow ? myUsername : `${dict.puzzleModeBadge} #${puzzle.dayNumber}`}
        </span>
        <span className="text-xs text-[#9E9D9A] font-mono-tabular shrink-0">
          ({isPlayerRow ? (color === 'w' ? dict.colorWhite : dict.colorBlack) : `${puzzle.rating} ELO`})
        </span>
      </div>
      {activeNow && (
        <span className="text-[11px] font-bold text-[#81B64C] shrink-0">
          {dict.puzzleYourTurnToMove}
        </span>
      )}
    </div>
  );

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-4 sm:py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Puzzle Board + Side Indicators */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="w-full max-w-[600px]">
            {renderSideHeader(
              topColor,
              topColor === puzzle.playerColor,
              canInteractBoard && topColor === puzzle.playerColor
            )}

            <ChessBoard
              key={puzzle.id}
              fen={boardFen}
              orientation={orientation}
              canInteract={canInteractBoard}
              canPremove={false}
              playerColor={puzzle.playerColor}
              lastMove={lastMove}
              arrowMode={arrowMode}
              arrows={activeArrows}
              highlights={activeHighlights}
              onArrowsChange={setArrows}
              onHighlightsChange={setHighlights}
              lang={lang}
              onMove={handlePlayerMove}
            />

            {renderSideHeader(
              bottomColor,
              bottomColor === puzzle.playerColor,
              canInteractBoard && bottomColor === puzzle.playerColor
            )}
          </div>
        </div>

        {/* Right: Puzzle Panel */}
        <div className="lg:col-span-5 bg-[#262421] border border-[#3C3A36] rounded-md overflow-hidden flex flex-col">
          {/* Top Bar */}
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#21201D] border-b border-[#3C3A36]">
            <button
              type="button"
              onClick={onBackToPuzzles}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#BABABA] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{dict.puzzleBackToPuzzles}</span>
            </button>
            <span className="text-xs font-semibold text-[#9E9D9A] font-mono-tabular inline-flex items-center gap-1.5">
              <Puzzle className="w-3.5 h-3.5 text-[#81B64C]" />
              <span>
                {dict.puzzleModeBadge} #{puzzle.dayNumber} · {puzzle.rating} ELO
              </span>
            </span>
          </div>

          {/* Puzzle Info & Live Status */}
          <div className="p-4 bg-[#2E2B27] border-b border-[#3C3A36] space-y-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#9E9D9A] uppercase tracking-wider">
                  {dict.puzzleStepProgress
                    .replace('{current}', String(currentPlayerStepDisplay))
                    .replace('{total}', String(totalPlayerSteps))}
                </span>
                {(isAlreadySolved || status === 'solved') && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#81B64C]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{dict.puzzleSolvedTag}</span>
                  </span>
                )}
              </div>

              <h2 className="text-lg font-extrabold text-white leading-snug">
                {getLocalizedPuzzleTitle(puzzle, lang)}
              </h2>

              <p className="text-xs text-[#C3C2C0] flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={`font-bold ${PUZZLE_DIFFICULTY_COLOR[puzzle.difficulty]}`}>
                  {getLocalizedPuzzleDifficulty(puzzle.difficulty, lang)}
                </span>
                <span className="text-[#6B6760]">·</span>
                <span>{getLocalizedPuzzleTheme(puzzle.theme, lang)}</span>
                <span className="text-[#6B6760]">·</span>
                <span>
                  {puzzle.playerColor === 'w'
                    ? dict.puzzleWhiteToMove
                    : dict.puzzleBlackToMove}
                </span>
              </p>
            </div>

            {/* Interactive Tactical Status Box */}
            {status === 'solved' ? (
              <div className="p-3 rounded bg-[#21201D] border border-[#81B64C]/60 space-y-2.5">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#81B64C] shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-white">
                      {dict.puzzleSolvedHeadline}
                    </p>
                    <p className="text-xs text-[#C3C2C0] mt-0.5">
                      {dict.puzzleSolvedDesc}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {onNextPuzzle && (
                    <button
                      type="button"
                      onClick={onNextPuzzle}
                      className="px-4 py-2 rounded bg-[#81B64C] hover:bg-[#95C85E] text-white text-xs font-extrabold border-b-2 border-[#5D8A32] inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>{dict.puzzleNextPuzzleBtn}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="px-3 py-2 rounded bg-[#3C3A36] hover:bg-[#4B4843] text-[#E5E4E2] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{dict.puzzleRetryBtn}</span>
                  </button>
                </div>
              </div>
            ) : status === 'solution_shown' ? (
              <div className="p-3 rounded bg-[#21201D] border border-[#5C5852] space-y-2.5">
                <div>
                  <p className="text-sm font-extrabold text-white">
                    {dict.puzzleSolutionShownHeadline}
                  </p>
                  <p className="text-xs text-[#C3C2C0] mt-0.5">
                    {dict.puzzleSolutionShownDesc}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="px-4 py-2 rounded bg-[#81B64C] hover:bg-[#95C85E] text-white text-xs font-extrabold border-b-2 border-[#5D8A32] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{dict.puzzleRetryBtn}</span>
                  </button>
                  {onNextPuzzle && (
                    <button
                      type="button"
                      onClick={onNextPuzzle}
                      className="px-3 py-2 rounded bg-[#3C3A36] hover:bg-[#4B4843] text-[#E5E4E2] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <span>{dict.puzzleNextPuzzleBtn}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ) : status === 'wrong' ? (
              <div className="p-3 rounded bg-[#382321] border border-[#EB6150]/55 flex items-center gap-2 text-xs font-bold text-[#F8B4AC]">
                <X className="w-4 h-4 text-[#EB6150] shrink-0" />
                <span>{dict.puzzleWrongMove}</span>
              </div>
            ) : status === 'replying' ? (
              <div className="p-3 rounded bg-[#21201D] border border-[#3C3A36] flex items-center gap-2 text-xs font-semibold text-[#DAD9D7]">
                <Loader2 className="w-4 h-4 animate-spin text-[#81B64C] shrink-0" />
                <span>{dict.puzzleOpponentReplying}</span>
              </div>
            ) : (
              <div className="p-3 rounded bg-[#21201D] border border-[#3C3A36] space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Target className="w-4 h-4 text-[#81B64C] shrink-0" />
                  <span>
                    {stepIdx > 0 ? dict.puzzleCorrectKeepGoing : dict.puzzleFindBestSeq}
                  </span>
                </div>
                {hintLevel >= 2 && (
                  <p className="text-xs text-[#E7C666] leading-relaxed pl-6">
                    {getLocalizedPuzzleHint(puzzle, lang)}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Played Solution Moves List */}
          <div className="px-3.5 py-2 bg-[#21201D] border-b border-[#3C3A36] text-[11px] font-bold text-[#9E9D9A] uppercase tracking-wider">
            {dict.puzzleMovesHistoryTitle}
          </div>
          <div className="h-[160px] overflow-y-auto font-mono-tabular text-xs bg-[#262421]">
            {playedMoves.length === 0 ? (
              <p className="text-[#8B8987] text-center py-10 font-sans px-4">
                {dict.puzzleMovesHistoryEmpty}
              </p>
            ) : (
              <div>
                {playedMoves.map((mv, idx) => (
                  <div
                    key={`${idx}-${mv.san}`}
                    className={`flex items-center justify-between px-3.5 py-1.5 ${
                      idx % 2 === 0 ? 'bg-[#262421]' : 'bg-[#2B2926]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[#8B8987] w-6">{idx + 1}.</span>
                      <span
                        className={`inline-block w-2 h-2 rounded-[2px] border ${
                          mv.color === 'w'
                            ? 'bg-[#F3F3F2] border-[#9E9D9A]'
                            : 'bg-[#1D1B18] border-[#6B6760]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="font-bold text-white">{mv.san}</span>
                    </div>
                    <span className="text-[11px] text-[#8B8987]">
                      {mv.from}→{mv.to}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Controls & Tactical Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-[#21201D] border-t border-[#3C3A36]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleRetry}
                title={dict.puzzleRetryBtn}
                aria-label={dict.puzzleRetryBtn}
                className="p-1.5 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36]"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                title={dict.flipBoard}
                aria-label={dict.flipBoard}
                className="p-1.5 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36]"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? dict.audioUnmute : dict.audioMute}
                className="p-1.5 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36]"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setArrowMode((m) => !m)}
                title={dict.arrowsTooltip}
                className={`px-2 py-1 rounded text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                  arrowMode
                    ? 'bg-[#FFAA00] text-[#21201D]'
                    : 'text-[#BABABA] hover:text-white hover:bg-[#3C3A36]'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>{dict.arrowsBtn}</span>
              </button>
              {(arrows.length > 0 || highlights.length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setArrows([]);
                    setHighlights([]);
                  }}
                  aria-label={dict.clearArrowsLabel}
                  title={dict.clearArrowsLabel}
                  className="p-1.5 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36]"
                >
                  <Eraser className="w-4 h-4" />
                </button>
              )}
            </div>

            {status !== 'solved' && status !== 'solution_shown' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleShowHint}
                  disabled={status === 'replying'}
                  className="px-2.5 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] disabled:opacity-40 text-xs text-[#E7C666] font-bold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>{dict.puzzleHintBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShowSolution}
                  disabled={status === 'replying'}
                  className="px-2.5 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] disabled:opacity-40 text-xs text-[#DAD9D7] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{dict.puzzleShowSolutionBtn}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MatchGameWorkspace({
  game,
  myUid,
  myUsername,
  dict,
  lang,
  whiteTimeMs,
  blackTimeMs,
  isBoardSynced = true,
  confirmedCheckmate = null,
  muted,
  onToggleMute,
  onMove,
  onSendChat,
  onResign,
  resignPending = false,
  onOfferDraw,
  onRespondDraw,
  onRematch,
  rematchPending = false,
  onBackToLobby,
  onFinishAndReview,
  onOpenCoachStudio,
}: {
  game: GameState;
  myUid?: string;
  myUsername: string;
  dict: UiDictionary;
  lang?: string;
  whiteTimeMs: number;
  blackTimeMs: number;
  isBoardSynced?: boolean;
  confirmedCheckmate?: { gameId: string; loserColor: PieceColor } | null;
  muted: boolean;
  onToggleMute: () => void;
  onMove: (
    from: string,
    to: string,
    promotion?: 'q' | 'r' | 'b' | 'n',
    branchFromPly?: number
  ) => void;
  onSendChat: (text: string) => void;
  onResign: () => void;
  resignPending?: boolean;
  onOfferDraw: () => void;
  onRespondDraw: (accept: boolean) => void;
  onRematch: () => void;
  rematchPending?: boolean;
  onBackToLobby: () => void;
  onFinishAndReview?: () => void;
  onOpenCoachStudio?: () => void;
}) {
  const myColor: PieceColor = (() => {
    if (myUid) {
      if (!game.white.isBot && game.white.uid === myUid) return 'w';
      if (!game.black.isBot && game.black.uid === myUid) return 'b';
    }
    if (!game.white.isBot && game.white.username.toLowerCase() === myUsername.toLowerCase()) {
      return 'w';
    }
    return 'b';
  })();

  const [flipped, setFlipped] = useState(false);
  const [viewMoveIndex, setViewMoveIndex] = useState<number | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [arrowMode, setArrowMode] = useState(false);
  const [arrows, setArrows] = useState<BoardArrow[]>([]);
  const [highlights, setHighlights] = useState<BoardHighlight[]>([]);
  const [premoves, setPremoves] = useState<PremoveItem[]>([]);
  const executingPremoveKeyRef = useRef<string>('');
  const onMoveRef = useRef(onMove);
  useEffect(() => {
    onMoveRef.current = onMove;
  }, [onMove]);

  const orientation: PieceColor = flipped ? (myColor === 'w' ? 'b' : 'w') : myColor;
  const isActive = game.status === 'active';

  // Bot matches: live move analysis immediately during the game + at game end.
  // Online PvP matches: NO live hints/badges during play; full review unlocks at the end.
  const showMoveAnalysis = Boolean(game.isBotGame) || !isActive;

  const isInspectingHistory =
    viewMoveIndex !== null && viewMoveIndex < game.moves.length - 1;

  const displayFen = useMemo(() => {
    if (viewMoveIndex === null) return game.fen;
    if (viewMoveIndex < 0) {
      return 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    }
    return game.moves[viewMoveIndex]?.fen || game.fen;
  }, [game.fen, game.moves, viewMoveIndex]);

  const activeMoveIndex =
    viewMoveIndex === null
      ? game.moves.length - 1
      : Math.min(viewMoveIndex, game.moves.length - 1);
  const inspectedMove: GameMove | null =
    activeMoveIndex >= 0 && game.moves[activeMoveIndex] ? game.moves[activeMoveIndex] : null;

  const lastMoveHighlight = useMemo(() => {
    if (!inspectedMove) return null;
    return {
      from: inspectedMove.from,
      to: inspectedMove.to,
      quality: showMoveAnalysis ? inspectedMove.quality : undefined,
    };
  }, [inspectedMove, showMoveAnalysis]);

  const material = useMemo(() => computeCaptured(game.moves), [game.moves]);

  const moveListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (viewMoveIndex === null && moveListRef.current) {
      moveListRef.current.scrollTop = moveListRef.current.scrollHeight;
    }
  }, [game.moves.length, viewMoveIndex]);

  const myQualityCounts = useMemo(() => {
    const counts: Record<MoveQuality, number> = {
      book: 0,
      brilliant: 0,
      great: 0,
      good: 0,
      neutral: 0,
      mistake: 0,
      blunder: 0,
    };
    if (!showMoveAnalysis) return counts;
    for (const m of game.moves) {
      if (m.color !== myColor) continue;
      if (m.quality && m.quality in counts) {
        counts[m.quality] += 1;
      }
    }
    return counts;
  }, [game.moves, myColor, showMoveAnalysis]);

  const reviewData = useMemo(() => {
    if (!showMoveAnalysis) return null;
    return computePostGameReview(game.moves, myColor);
  }, [showMoveAnalysis, game.moves, myColor]);

  const errorMoveIndices = useMemo(() => {
    if (!showMoveAnalysis) return [] as number[];
    const idxs: number[] = [];
    for (let i = 0; i < game.moves.length; i++) {
      const m = game.moves[i];
      if (m.color === myColor && (m.quality === 'mistake' || m.quality === 'blunder')) {
        idxs.push(i);
      }
    }
    return idxs;
  }, [game.moves, myColor, showMoveAnalysis]);

  function playMoveHistorySound(idx: number) {
    const move = game.moves[idx];
    if (!move) return;
    if (move.san.includes('+') || move.san.includes('#')) {
      soundFX.playCheck(Boolean(move.captured));
    } else if (move.san === 'O-O' || move.san === 'O-O-O') {
      soundFX.playCastle();
    } else if (move.promotion) {
      soundFX.playPromote();
    } else if (move.captured) {
      soundFX.playCapture();
    } else {
      soundFX.playMove();
    }
  }

  function handleSelectMoveIndex(targetIdx: number) {
    playMoveHistorySound(targetIdx);
    setViewMoveIndex(targetIdx === game.moves.length - 1 ? null : targetIdx);
  }

  function handleJumpToNextError() {
    if (errorMoveIndices.length === 0) return;
    const nextIdx = errorMoveIndices.find((idx) => idx > activeMoveIndex);
    const target = nextIdx !== undefined ? nextIdx : errorMoveIndices[0];
    handleSelectMoveIndex(target);
  }

  const topColor: PieceColor = orientation === 'w' ? 'b' : 'w';
  const bottomColor: PieceColor = orientation;

  const topPlayer = topColor === 'w' ? game.white : game.black;
  const bottomPlayer = bottomColor === 'w' ? game.white : game.black;

  const opponent = myColor === 'w' ? game.black : game.white;
  const isDummyTraining = Boolean(game.isBotGame && game.botId === 'dummy');
  const isDummyEditable = Boolean(
    isDummyTraining &&
      (isActive ||
        (isInspectingHistory &&
          (game.status === 'checkmate' || game.status === 'stalemate' || game.status === 'draw')))
  );
  const canMoveNow =
    isDummyEditable || (isActive && !isInspectingHistory && game.turn === myColor);
  const canPremoveNow =
    isActive && !isInspectingHistory && !isDummyTraining && game.turn !== myColor;
  const incomingDrawOffer = isActive && game.drawOfferBy !== null && game.drawOfferBy !== myColor;

  // Clear queued premoves if match ends, switches, or user opens move history
  useEffect(() => {
    if (premoves.length === 0) return;
    if (!isActive || isInspectingHistory || isDummyTraining) {
      const t = setTimeout(() => setPremoves([]), 0);
      return () => clearTimeout(t);
    }
  }, [game.id, isActive, isInspectingHistory, isDummyTraining, premoves.length]);

  // Execute queued premove as soon as it becomes player's turn and Firestore state is synced
  useEffect(() => {
    if (!isActive || isInspectingHistory || isDummyTraining) {
      executingPremoveKeyRef.current = '';
      return;
    }
    if (!isBoardSynced || game.turn !== myColor || premoves.length === 0) {
      if (game.turn !== myColor || premoves.length === 0) {
        executingPremoveKeyRef.current = '';
      }
      return;
    }

    const nextMove = premoves[0];
    const execKey = `${game.id}:${game.moves.length}:${nextMove.from}:${nextMove.to}:${nextMove.promotion || ''}`;
    if (executingPremoveKeyRef.current === execKey) return;

    const timer = setTimeout(() => {
      executingPremoveKeyRef.current = execKey;
      const rest = premoves.slice(1);
      try {
        const chess = new Chess(game.fen);
        const legal = chess.moves({ square: nextMove.from as Square, verbose: true });
        const match = legal.find(
          (m) =>
            m.to === nextMove.to &&
            (!m.promotion || m.promotion === (nextMove.promotion || 'q'))
        );
        if (!match) {
          setPremoves([]);
          return;
        }
        setPremoves(rest);
        setViewMoveIndex(null);
        onMoveRef.current(
          nextMove.from,
          nextMove.to,
          match.promotion as 'q' | 'r' | 'b' | 'n' | undefined
        );
      } catch {
        setPremoves([]);
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [
    isActive,
    isInspectingHistory,
    isDummyTraining,
    isBoardSynced,
    game.id,
    game.moves.length,
    game.turn,
    game.fen,
    myColor,
    premoves,
  ]);

  const movePairs = useMemo(() => {
    const pairs: Array<{
      moveNumber: number;
      white?: { move: GameMove; idx: number };
      black?: { move: GameMove; idx: number };
    }> = [];
    for (let i = 0; i < game.moves.length; i += 2) {
      pairs.push({
        moveNumber: Math.floor(i / 2) + 1,
        white: { move: game.moves[i], idx: i },
        black: game.moves[i + 1] ? { move: game.moves[i + 1], idx: i + 1 } : undefined,
      });
    }
    return pairs;
  }, [game.moves]);

  const winnerLabel = useMemo(() => {
    if (game.status === 'active') return '';
    if (isDummyTraining && game.status === 'resigned') return dict.trainingComplete;
    if (game.winner === 'draw') return dict.drawResult;
    if (game.winner === myColor) return dict.youWon;
    return dict.defeat;
  }, [game.status, game.winner, myColor, dict, isDummyTraining]);

  const eloDeltaBadge = useMemo(() => {
    if (game.status === 'active') return null;
    if (game.isBotGame) return null;
    if (game.winner === 'draw' || game.winner === null) {
      return { text: '0 ELO', className: 'text-[#9E9D9A]' };
    }
    const isTimeout = game.status === 'timeout';
    if (game.winner === myColor) {
      return {
        text: isTimeout ? '+20 ELO' : '+50 ELO',
        className: 'text-[#81B64C]',
      };
    }
    return {
      text: isTimeout ? '-5 ELO' : '-76 ELO',
      className: 'text-[#F16562]',
    };
  }, [game.status, game.isBotGame, game.winner, myColor]);

  function handleStartReview() {
    if (game.moves.length === 0) return;
    if (errorMoveIndices.length > 0) {
      const firstErr = errorMoveIndices[0];
      handleSelectMoveIndex(firstErr);
      return;
    }
    const firstMyMove = game.moves.findIndex((m) => m.color === myColor);
    const target = firstMyMove >= 0 ? firstMyMove : 0;
    handleSelectMoveIndex(target);
  }

  let latestMyMoveEntry: { move: GameMove; idx: number } | null = null;
  for (let i = game.moves.length - 1; i >= 0; i--) {
    if (game.moves[i].color === myColor) {
      latestMyMoveEntry = { move: game.moves[i], idx: i };
      break;
    }
  }

  const showingPlayerFocusAfterBot = Boolean(
    showMoveAnalysis &&
      isActive &&
      game.isBotGame &&
      viewMoveIndex === null &&
      inspectedMove &&
      inspectedMove.color !== myColor &&
      latestMyMoveEntry
  );

  const evalMove = showingPlayerFocusAfterBot ? latestMyMoveEntry!.move : inspectedMove;
  const evalMoveIdx = showingPlayerFocusAfterBot ? latestMyMoveEntry!.idx : activeMoveIndex;
  const botReplyMove = showingPlayerFocusAfterBot ? inspectedMove : null;

  const evalMeta =
    showMoveAnalysis && evalMove?.quality
      ? getQualityMeta(evalMove.quality, lang)
      : null;

  const bestMoveHint =
    showMoveAnalysis && reviewData && evalMoveIdx >= 0
      ? reviewData.bestMoveByPly[evalMoveIdx]
      : undefined;

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-4 sm:py-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Board + Player Bars */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="w-full max-w-[600px]">
            <PlayerBar
              player={topPlayer}
              color={topColor}
              timeMs={topColor === 'w' ? whiteTimeMs : blackTimeMs}
              timeControl={game.timeControl}
              isTurn={game.turn === topColor}
              isGameActive={isActive}
              isSelf={topColor === myColor}
              capturedPieces={topColor === 'w' ? material.capturedByWhite : material.capturedByBlack}
              materialAdvantage={topColor === 'w' ? material.whiteAdv : material.blackAdv}
              dict={dict}
            />

            <ChessBoard
              key={game.id}
              fen={displayFen}
              moves={game.moves}
              activeMoveCount={activeMoveIndex + 1}
              orientation={orientation}
              canInteract={canMoveNow}
              canPremove={canPremoveNow}
              playerColor={isDummyTraining ? null : myColor}
              premoves={premoves}
              onPremovesChange={setPremoves}
              lastMove={lastMoveHighlight}
              confirmedCheckmate={confirmedCheckmate}
              arrowMode={arrowMode}
              arrows={arrows}
              highlights={highlights}
              onArrowsChange={setArrows}
              onHighlightsChange={setHighlights}
              lang={lang}
              onMove={(from, to, promo) => {
                const branchFromPly =
                  isDummyTraining && isInspectingHistory
                    ? Math.max(0, activeMoveIndex + 1)
                    : undefined;
                setViewMoveIndex(null);
                onMove(from, to, promo, branchFromPly);
              }}
            />

            <PlayerBar
              player={bottomPlayer}
              color={bottomColor}
              timeMs={bottomColor === 'w' ? whiteTimeMs : blackTimeMs}
              timeControl={game.timeControl}
              isTurn={game.turn === bottomColor}
              isGameActive={isActive}
              isSelf={bottomColor === myColor}
              capturedPieces={
                bottomColor === 'w' ? material.capturedByWhite : material.capturedByBlack
              }
              materialAdvantage={bottomColor === 'w' ? material.whiteAdv : material.blackAdv}
              dict={dict}
            />
          </div>
        </div>

        {/* Right: Unified Chess.com Game Panel */}
        <div className="lg:col-span-5 bg-[#262421] border border-[#3C3A36] rounded-md overflow-hidden flex flex-col">
          {/* Top Bar inside panel */}
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#21201D] border-b border-[#3C3A36]">
            <button
              type="button"
              onClick={onBackToLobby}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#BABABA] hover:text-white transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{dict.lobby}</span>
            </button>
            <span className="text-xs font-semibold text-[#9E9D9A]">
              {getLocalizedTimeControl(game.timeControl, lang).label} · {game.moves.length} {dict.movesWord}
            </span>
          </div>

          {/* Game Over Summary */}
          {!isActive && (
            <div className="p-4 bg-[#2E2B27] border-b border-[#3C3A36]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-2 min-w-0">
                  <h2 className="text-lg font-extrabold text-white">{winnerLabel}</h2>
                  {eloDeltaBadge && (
                    <span className={`text-xs font-extrabold font-mono-tabular ${eloDeltaBadge.className}`}>
                      {eloDeltaBadge.text}
                    </span>
                  )}
                </div>
                {reviewData && (
                  <span className="px-2.5 py-1 rounded bg-[#21201D] border border-[#81B64C]/50 text-xs font-bold text-[#81B64C] font-mono-tabular shrink-0">
                    {dict.accuracyLabel}: {reviewData.accuracyPct}%
                  </span>
                )}
              </div>
              <p className="text-xs text-[#C3C2C0] mt-0.5">{translateEndReason(game.endReason, lang)}</p>

              {/* Post-Game Review Summary (Bot & Online PvP matches) */}
              <div className="mt-3 p-3 rounded bg-[#21201D] border border-[#81B64C]/55 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-white inline-flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-[#81B64C]" />
                    <span>{dict.reviewTitle}</span>
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {game.moves.length > 0 && onOpenCoachStudio && (
                      <button
                        type="button"
                        onClick={onOpenCoachStudio}
                        className="px-2.5 py-1 rounded bg-[#81B64C] hover:bg-[#95C85E] text-[11px] font-extrabold text-white inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <GraduationCap className="w-3 h-3" />
                        <span>{dict.analyzeWithCoach}</span>
                      </button>
                    )}
                    {game.moves.length > 0 && (
                      <button
                        type="button"
                        onClick={handleStartReview}
                        className="px-2.5 py-1 rounded bg-[#3C3A36] hover:bg-[#4B4843] text-[11px] font-bold text-[#DAD9D7] inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <GraduationCap className="w-3 h-3" />
                        <span>{dict.startReviewBtn}</span>
                      </button>
                    )}
                    {errorMoveIndices.length > 0 && (
                      <button
                        type="button"
                        onClick={handleJumpToNextError}
                        className="px-2.5 py-1 rounded bg-[#3C3A36] hover:bg-[#4B4843] text-[11px] font-bold text-[#F5A84B] inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Target className="w-3 h-3" />
                        <span>{dict.nextErrorBtn}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs font-mono-tabular">
                  <span className="text-[#D2B088] inline-flex items-center gap-1">
                    <BookOpen className="w-3 h-3" />
                    {myQualityCounts.book}
                  </span>
                  <span className="text-[#26D0C9]">!! {myQualityCounts.brilliant}</span>
                  <span className="text-[#7AB3E0]">! {myQualityCounts.great}</span>
                  <span className="text-[#9ED16A]">{dict.mqGood} {myQualityCounts.good}</span>
                  <span className="text-[#E7C666]">?! {myQualityCounts.neutral}</span>
                  <span className="text-[#F5A84B]">? {myQualityCounts.mistake}</span>
                  <span className="text-[#F16562]">?? {myQualityCounts.blunder}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-3.5">
                <button
                  type="button"
                  onClick={onRematch}
                  disabled={rematchPending || game.rematchRequestedBy === myColor}
                  className="px-4 py-2 rounded bg-[#81B64C] hover:bg-[#95C85E] disabled:opacity-50 text-white text-xs font-bold border-b-2 border-[#5D8A32] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${rematchPending ? 'animate-spin' : ''}`} />
                  <span>
                    {game.rematchRequestedBy === myColor
                      ? dict.waitingRematch
                      : game.rematchRequestedBy
                        ? dict.acceptRematch
                        : dict.rematch}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onBackToLobby}
                  className="px-3.5 py-2 rounded bg-[#3C3A36] hover:bg-[#4B4843] text-[#E5E4E2] text-xs font-bold whitespace-nowrap"
                >
                  {dict.newGame}
                </button>
              </div>
            </div>
          )}

          {/* Incoming Draw Offer */}
          {incomingDrawOffer && (
            <div className="px-3.5 py-2.5 bg-[#2E2B27] border-b border-[#3C3A36] flex items-center justify-between gap-2">
              <span className="text-xs text-white font-semibold">
                {opponent.username} {dict.drawOfferText}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onRespondDraw(true)}
                  className="px-2.5 py-1 rounded bg-[#81B64C] text-white text-xs font-bold"
                >
                  {dict.accept}
                </button>
                <button
                  type="button"
                  onClick={() => onRespondDraw(false)}
                  className="px-2.5 py-1 rounded bg-[#3C3A36] text-[#DAD9D7] text-xs font-semibold"
                >
                  {dict.no}
                </button>
              </div>
            </div>
          )}

          {/* Move Evaluation Bar: Live during Bot matches, Post-Game only during Online PvP */}
          {showMoveAnalysis && evalMove && (
            <div className="px-3.5 py-2 bg-[#21201D] border-b border-[#3C3A36] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {evalMove.quality && (
                  <MoveQualityBadge quality={evalMove.quality} size="board" lang={lang} />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white truncate">
                    {isActive && game.isBotGame && evalMove.color === myColor && (
                      <span className="text-[10px] uppercase tracking-wide text-[#9E9D9A] mr-1.5">
                        {dict.youTag}:
                      </span>
                    )}
                    <span className="font-mono-tabular mr-1.5">{evalMove.san}</span>
                    {evalMeta ? (
                      <span className={evalMeta.textClass}>{evalMeta.title}</span>
                    ) : (
                      <span className="text-[#9E9D9A]">{dict.evaluatedLabel}</span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#9E9D9A] truncate">
                    {bestMoveHint ? (
                      <span className="text-[#81B64C] font-semibold">
                        {dict.reviewHintPrefix}{' '}
                        <span className="font-mono-tabular">{bestMoveHint}</span>
                      </span>
                    ) : evalMeta ? (
                      evalMeta.subtitle
                    ) : (
                      dict.analyzedMoveFallback
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {botReplyMove && (
                  <span className="px-1.5 py-0.5 rounded bg-[#2B2926] border border-[#3C3A36] text-[10px] font-mono-tabular text-[#C3C2C0] inline-flex items-center gap-1">
                    <span>Bot: {botReplyMove.san}</span>
                    <MoveQualityBadge quality={botReplyMove.quality} size="sm" lang={lang} />
                  </span>
                )}
                {isActive && game.isBotGame && reviewData && (
                  <span className="px-2 py-0.5 rounded bg-[#262421] border border-[#81B64C]/40 text-[10px] font-bold text-[#81B64C] font-mono-tabular">
                    {reviewData.accuracyPct}%
                  </span>
                )}
                {evalMove.quality !== 'book' &&
                  typeof evalMove.cpLoss === 'number' &&
                  evalMove.cpLoss > 0 && (
                    <span className="text-[11px] font-mono-tabular text-[#9E9D9A]">
                      -{(evalMove.cpLoss / 100).toFixed(1)}
                    </span>
                  )}
              </div>
            </div>
          )}

          {/* Active Premove Queue Banner */}
          {canPremoveNow && premoves.length > 0 && (
            <div className="px-3.5 py-2 bg-[#382321] border-b border-[#EB6150]/45 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 text-xs">
                <span className="inline-block w-2 h-2 rounded-full bg-[#EB6150] shrink-0" />
                <span className="font-bold text-[#F8B4AC] shrink-0">{dict.premoveLabel}:</span>
                <span className="font-mono-tabular text-white truncate">
                  {premoves.map((pm) => `${pm.from}→${pm.to}`).join(' · ')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPremoves([])}
                className="px-2 py-0.5 rounded bg-[#21201D] hover:bg-[#302E2B] border border-[#EB6150]/40 text-[11px] font-semibold text-[#F8B4AC] inline-flex items-center gap-1 shrink-0"
              >
                <X className="w-3 h-3" />
                <span>{dict.cancel}</span>
              </button>
            </div>
          )}

          {/* Dummy Free-Training Clarification */}
          {isActive && isDummyTraining && (
            <div className="px-3.5 py-1.5 bg-[#21201D] border-b border-[#3C3A36] text-[11px] text-[#9E9D9A]">
              {dict.dummyTrainingHint}
            </div>
          )}

          {/* Chess.com 2-Column Alternating Move List */}
          <div ref={moveListRef} className="h-[170px] overflow-y-auto font-mono-tabular text-xs">
            {movePairs.length === 0 ? (
              <p className="text-[#8B8987] text-center py-10 font-sans">
                {dict.makeFirstMove}
              </p>
            ) : (
              <div>
                {movePairs.map((pair, rIdx) => (
                  <div
                    key={pair.moveNumber}
                    className={`grid grid-cols-12 items-center px-3 py-1 ${
                      rIdx % 2 === 0 ? 'bg-[#262421]' : 'bg-[#2B2926]'
                    }`}
                  >
                    <span className="col-span-2 text-[#8B8987]">{pair.moveNumber}.</span>
                    {pair.white && (
                      <button
                        type="button"
                        onClick={() => handleSelectMoveIndex(pair.white!.idx)}
                        className={`col-span-5 text-left px-2 py-0.5 rounded inline-flex items-center justify-between gap-1 ${
                          (viewMoveIndex === null && pair.white.idx === game.moves.length - 1) ||
                          viewMoveIndex === pair.white.idx
                            ? 'bg-[#48453F] text-white font-bold'
                            : 'text-[#DAD9D7] hover:bg-[#383530]'
                        }`}
                      >
                        <span className="truncate">{pair.white.move.san}</span>
                        {showMoveAnalysis && (
                          <MoveQualityBadge quality={pair.white.move.quality} size="sm" lang={lang} />
                        )}
                      </button>
                    )}
                    {pair.black && (
                      <button
                        type="button"
                        onClick={() => handleSelectMoveIndex(pair.black!.idx)}
                        className={`col-span-5 text-left px-2 py-0.5 rounded inline-flex items-center justify-between gap-1 ${
                          (viewMoveIndex === null && pair.black.idx === game.moves.length - 1) ||
                          viewMoveIndex === pair.black.idx
                            ? 'bg-[#48453F] text-white font-bold'
                            : 'text-[#DAD9D7] hover:bg-[#383530]'
                        }`}
                      >
                        <span className="truncate">{pair.black.move.san}</span>
                        {showMoveAnalysis && (
                          <MoveQualityBadge quality={pair.black.move.quality} size="sm" lang={lang} />
                        )}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {isInspectingHistory && (
            <div className="px-3 py-1.5 bg-[#383530] border-t border-[#45433E] flex items-center justify-between gap-2 text-xs text-[#F5F682]">
              <span className="truncate">
                {isDummyEditable ? dict.dummyEditHistoryHint : '...'}
              </span>
              <button
                type="button"
                onClick={() => setViewMoveIndex(null)}
                className="underline font-bold shrink-0"
              >
                Live
              </button>
            </div>
          )}

          {/* Controls + History Nav */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#21201D] border-t border-[#3C3A36]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setViewMoveIndex(-1)}
                disabled={game.moves.length === 0}
                aria-label={dict.navFirst}
                className="p-1.5 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36] disabled:opacity-30"
              >
                <ChevronFirst className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const curr = viewMoveIndex === null ? game.moves.length - 1 : viewMoveIndex;
                  const target = Math.max(-1, curr - 1);
                  if (target >= 0) playMoveHistorySound(target);
                  setViewMoveIndex(target);
                }}
                disabled={game.moves.length === 0 || viewMoveIndex === -1}
                aria-label={dict.navPrev}
                className="p-1.5 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36] disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (viewMoveIndex === null) return;
                  const next = viewMoveIndex + 1;
                  if (next >= 0 && next < game.moves.length) {
                    playMoveHistorySound(next);
                  }
                  setViewMoveIndex(next >= game.moves.length - 1 ? null : next);
                }}
                disabled={viewMoveIndex === null}
                aria-label={dict.navNext}
                className="p-1.5 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36] disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (game.moves.length > 0) {
                    playMoveHistorySound(game.moves.length - 1);
                  }
                  setViewMoveIndex(null);
                }}
                disabled={viewMoveIndex === null}
                aria-label={dict.navLast}
                className="p-1.5 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36] disabled:opacity-30"
              >
                <ChevronLast className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                aria-label={dict.flipBoard}
                className="p-1.5 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36]"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={muted ? dict.audioUnmute : dict.audioMute}
                className="p-1.5 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36]"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setArrowMode((m) => !m)}
                title={dict.arrowsTooltip}
                className={`px-2 py-1 rounded text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                  arrowMode
                    ? 'bg-[#FFAA00] text-[#21201D]'
                    : 'text-[#BABABA] hover:text-white hover:bg-[#3C3A36]'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>{dict.arrowsBtn}</span>
              </button>
              {(arrows.length > 0 || highlights.length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setArrows([]);
                    setHighlights([]);
                  }}
                  aria-label={dict.clearArrowsLabel}
                  title={dict.clearArrowsLabel}
                  className="p-1.5 rounded text-[#BABABA] hover:text-white hover:bg-[#3C3A36]"
                >
                  <Eraser className="w-4 h-4" />
                </button>
              )}
            </div>

            {isActive && (
              <div className="flex items-center gap-1.5">
                {isDummyTraining ? (
                  <button
                    type="button"
                    disabled={resignPending}
                    onClick={onFinishAndReview || onResign}
                    className="px-3 py-1.5 rounded bg-[#81B64C] hover:bg-[#95C85E] disabled:opacity-60 text-xs text-white font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    {resignPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <GraduationCap className="w-3.5 h-3.5" />
                    )}
                    <span>{dict.finishAndReviewBtn}</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onOfferDraw}
                      disabled={resignPending || game.drawOfferBy === myColor}
                      className="px-2.5 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] disabled:opacity-40 text-xs text-[#DAD9D7] font-semibold inline-flex items-center gap-1"
                    >
                      <Handshake className="w-3.5 h-3.5" />
                      <span>{dict.drawBtn}</span>
                    </button>

                    {!confirmResign ? (
                      <button
                        type="button"
                        disabled={resignPending}
                        onClick={() => setConfirmResign(true)}
                        className="px-2.5 py-1.5 rounded bg-[#302E2B] hover:bg-[#CA3431] disabled:opacity-50 text-xs text-[#DAD9D7] hover:text-white font-semibold inline-flex items-center gap-1 transition-colors"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>{dict.resign}</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={resignPending}
                          onClick={() => {
                            setConfirmResign(false);
                            onResign();
                          }}
                          className="px-2.5 py-1.5 rounded bg-[#CA3431] disabled:opacity-50 text-xs text-white font-bold"
                        >
                          {dict.confirm}
                        </button>
                        <button
                          type="button"
                          disabled={resignPending}
                          onClick={() => setConfirmResign(false)}
                          className="px-2 py-1.5 rounded bg-[#3C3A36] disabled:opacity-50 text-xs text-[#DAD9D7]"
                        >
                          {dict.no}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Integrated Match Chat */}
          <MatchChat
            messages={game.chat}
            myUsername={myUsername}
            opponentUsername={opponent.username}
            isBotGame={game.isBotGame}
            dict={dict}
            onSend={onSendChat}
          />
        </div>
      </div>
    </div>
  );
}
