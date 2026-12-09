'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  GraduationCap,
  Lightbulb,
  RotateCcw,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ACADEMY_LEVELS,
  loadAcademyProgress,
  saveAcademyProgress,
  type AcademyLesson,
  type AcademyLevelId,
  type AcademyProgressState,
  type AcademyStep,
} from '@/lib/academy-types';
import {
  ACADEMY_LESSONS,
  getLessonById,
  getLessonsByLevel,
  getNextLesson,
} from '@/lib/academy-curriculum';
import type { PieceColor } from '@/lib/types';
import { soundFX } from '@/lib/sound';
import { ChessBoard, type BoardArrow, type BoardHighlight } from './ChessBoard';

interface AcademyViewProps {
  uid?: string | null;
  lang?: string;
  muted: boolean;
  onToggleMute: () => void;
  onBackToLobby?: () => void;
}

type FeedbackState =
  | { kind: 'neutral'; message: string }
  | { kind: 'success'; message: string }
  | { kind: 'error'; message: string; solutionText?: string; solutionDetail?: string };

const STEP_KIND_LABEL: Record<AcademyStep['kind'], string> = {
  concept: 'Concetto',
  practice: 'Pratica',
  final_exam: 'Esercizio finale',
};

function playMoveSound(flags: {
  captured?: string;
  san: string;
  promotion?: string;
  isCheck: boolean;
  isSolved: boolean;
  isOpponent?: boolean;
}) {
  if (flags.isSolved) {
    soundFX.playGameOver(true);
    return;
  }
  if (flags.isCheck) {
    soundFX.playCheck(Boolean(flags.captured));
    return;
  }
  if (flags.san === 'O-O' || flags.san === 'O-O-O') {
    soundFX.playCastle();
    return;
  }
  if (flags.promotion) {
    soundFX.playPromote();
    return;
  }
  if (flags.captured) {
    soundFX.playCapture();
    return;
  }
  if (flags.isOpponent) {
    soundFX.playOpponentMove();
  } else {
    soundFX.playMove();
  }
}

function buildSolutionText(step: AcademyStep, fromSubIdx: number, currentFen: string): string {
  if (step.interaction === 'select_square') {
    const squares = step.expectedSquares || [];
    if (squares.length === 0) return '';
    return squares.length === 1 ? `Casa ${squares[0]}` : `Case ${squares.join(' oppure ')}`;
  }

  const remaining = (step.expectedMoves || []).slice(fromSubIdx);
  if (remaining.length === 0) return '';

  const sim = new Chess(currentFen || step.fen);
  const parts: string[] = [];

  for (const spec of remaining) {
    try {
      const playerRes = sim.move({
        from: spec.from,
        to: spec.to,
        promotion: spec.promotion,
      });
      parts.push(`${playerRes.san} (${spec.from}→${spec.to})`);
      if (spec.reply) {
        try {
          const replyRes = sim.move({
            from: spec.reply.from,
            to: spec.reply.to,
            promotion: spec.reply.promotion,
          });
          parts.push(`...${replyRes.san}`);
        } catch {
          parts.push(`...${spec.reply.from}→${spec.reply.to}`);
        }
      }
    } catch {
      parts.push(`${spec.from}→${spec.to}`);
      break;
    }
  }

  return parts.join(' · ');
}

export function AcademyView({
  uid,
  lang,
  muted,
  onToggleMute,
  onBackToLobby,
}: AcademyViewProps) {
  const scopeKey = uid || '__guest__';
  const [progressByScope, setProgressByScope] = useState<Record<string, AcademyProgressState>>(
    () => ({
      [scopeKey]: loadAcademyProgress(uid),
    })
  );
  const [activeLevelTab, setActiveLevelTab] = useState<AcademyLevelId>('principiante');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);

  // Interactive lesson stage state
  const [stepIdx, setStepIdx] = useState(0);
  const [boardFen, setBoardFen] = useState('');
  const [moveSubIdx, setMoveSubIdx] = useState(0);
  const [playedSans, setPlayedSans] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [boardOrientation, setBoardOrientation] = useState<PieceColor>('w');
  const [showHint, setShowHint] = useState(false);
  const [showDidacticArrows, setShowDidacticArrows] = useState(true);
  const [stepSolved, setStepSolved] = useState(false);
  const [isReplying, setIsReplying] = useState(false);
  const [wrongHighlightSquares, setWrongHighlightSquares] = useState<string[]>([]);
  const [selectedGoodSquares, setSelectedGoodSquares] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [solvedStepsInSession, setSolvedStepsInSession] = useState<Record<string, boolean>>({});

  const replyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearReplyTimer = useCallback(() => {
    if (replyTimerRef.current) {
      clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearReplyTimer();
  }, [clearReplyTimer]);

  const progress = useMemo<AcademyProgressState>(
    () => progressByScope[scopeKey] ?? loadAcademyProgress(uid),
    [progressByScope, scopeKey, uid]
  );

  const completedSet = useMemo(
    () => new Set(progress.completedLessonIds),
    [progress.completedLessonIds]
  );

  const selectedLesson = useMemo(
    () => getLessonById(selectedLessonId),
    [selectedLessonId]
  );

  const currentStep: AcademyStep | null = useMemo(() => {
    if (!selectedLesson) return null;
    return selectedLesson.steps[stepIdx] || selectedLesson.steps[0] || null;
  }, [selectedLesson, stepIdx]);

  const initStep = useCallback(
    (step: AcademyStep) => {
      clearReplyTimer();
      setBoardFen(step.fen);
      setMoveSubIdx(0);
      setPlayedSans([]);
      setLastMove(null);
      setBoardOrientation(step.orientation);
      setShowHint(false);
      setStepSolved(false);
      setIsReplying(false);
      setWrongHighlightSquares([]);
      setSelectedGoodSquares([]);
      setFeedback(null);
    },
    [clearReplyTimer]
  );

  const openLesson = useCallback(
    (lesson: AcademyLesson, initialStep = 0) => {
      clearReplyTimer();
      const targetStep = lesson.steps[initialStep] || lesson.steps[0];
      setSelectedLessonId(lesson.id);
      setActiveLevelTab(lesson.levelId);
      setStepIdx(initialStep);
      setSolvedStepsInSession({});
      if (targetStep) {
        initStep(targetStep);
      }
      setProgressByScope((prev) => {
        const current = prev[scopeKey] ?? loadAcademyProgress(uid);
        return {
          ...prev,
          [scopeKey]: saveAcademyProgress(
            {
              completedLessonIds: current.completedLessonIds,
              lastVisitedLessonId: lesson.id,
            },
            uid
          ),
        };
      });
    },
    [clearReplyTimer, initStep, scopeKey, uid]
  );

  const goToStep = useCallback(
    (nextIndex: number) => {
      if (!selectedLesson) return;
      const clamped = Math.max(0, Math.min(selectedLesson.steps.length - 1, nextIndex));
      const nextStep = selectedLesson.steps[clamped];
      if (!nextStep) return;
      setStepIdx(clamped);
      initStep(nextStep);
    },
    [initStep, selectedLesson]
  );

  const markLessonCompleted = useCallback(
    (lessonId: string) => {
      setProgressByScope((prev) => {
        const current = prev[scopeKey] ?? loadAcademyProgress(uid);
        if (current.completedLessonIds.includes(lessonId)) return prev;
        return {
          ...prev,
          [scopeKey]: saveAcademyProgress(
            {
              completedLessonIds: [...current.completedLessonIds, lessonId],
              lastVisitedLessonId: lessonId,
            },
            uid
          ),
        };
      });
    },
    [scopeKey, uid]
  );

  const markStepAsSolved = useCallback(
    (lesson: AcademyLesson, step: AcademyStep) => {
      setStepSolved(true);
      setSolvedStepsInSession((prev) => ({ ...prev, [step.id]: true }));
      setFeedback({ kind: 'success', message: step.successFeedback });
      if (step.kind === 'final_exam' || stepIdx === lesson.steps.length - 1) {
        markLessonCompleted(lesson.id);
      }
    },
    [markLessonCompleted, stepIdx]
  );

  const handleBoardMove = useCallback(
    (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => {
      if (!selectedLesson || !currentStep) return;
      if (currentStep.interaction !== 'move' || stepSolved || isReplying) return;

      const workingFen = boardFen || currentStep.fen;
      const chess = new Chess(workingFen);
      let moveResult: ReturnType<Chess['move']> | null = null;
      try {
        moveResult = chess.move({ from, to, promotion });
      } catch {
        moveResult = null;
      }
      if (!moveResult) return;

      const expectedList = currentStep.expectedMoves || [];
      const expected = expectedList[moveSubIdx];
      const key = `${from}-${to}`;
      const isCheck = moveResult.san.includes('+') || moveResult.san.includes('#');

      // Case 1: allowAnyCheckmate on move 0
      if (moveSubIdx === 0 && currentStep.allowAnyCheckmate && chess.isCheckmate()) {
        setBoardFen(chess.fen());
        setLastMove({ from, to });
        setPlayedSans((prev) => [...prev, moveResult.san]);
        setWrongHighlightSquares([]);
        playMoveSound({
          captured: moveResult.captured,
          san: moveResult.san,
          promotion: moveResult.promotion,
          isCheck: true,
          isSolved: true,
        });
        markStepAsSolved(selectedLesson, currentStep);
        return;
      }

      // Case 2: alternativeFirstMoves on move 0
      const matchedAlternative =
        moveSubIdx === 0 &&
        currentStep.alternativeFirstMoves?.some(
          (alt) =>
            alt.from === from &&
            alt.to === to &&
            (!alt.promotion || alt.promotion === promotion)
        );

      if (matchedAlternative) {
        setBoardFen(chess.fen());
        setLastMove({ from, to });
        setPlayedSans((prev) => [...prev, moveResult.san]);
        setWrongHighlightSquares([]);
        playMoveSound({
          captured: moveResult.captured,
          san: moveResult.san,
          promotion: moveResult.promotion,
          isCheck,
          isSolved: true,
        });
        markStepAsSolved(selectedLesson, currentStep);
        return;
      }

      // Case 3: exact match against expectedMoves[moveSubIdx]
      const matchesExpected = Boolean(
        expected &&
          expected.from === from &&
          expected.to === to &&
          (!expected.promotion || expected.promotion === promotion)
      );

      if (!matchesExpected) {
        setWrongHighlightSquares([from, to]);
        const specificMsg = currentStep.specificWrongFeedback?.[key];
        const solutionText = buildSolutionText(currentStep, moveSubIdx, workingFen);
        setFeedback({
          kind: 'error',
          message: specificMsg || `${moveResult.san}: ${currentStep.wrongFeedback}`,
          solutionText,
          solutionDetail: currentStep.solutionExplanation,
        });
        return;
      }

      // Valid expected move!
      const nextSubIdx = moveSubIdx + 1;
      const isFinalExpectedMove = nextSubIdx >= expectedList.length && !expected.reply;

      setBoardFen(chess.fen());
      setLastMove({ from, to });
      setPlayedSans((prev) => [...prev, moveResult.san]);
      setWrongHighlightSquares([]);

      playMoveSound({
        captured: moveResult.captured,
        san: moveResult.san,
        promotion: moveResult.promotion,
        isCheck,
        isSolved: isFinalExpectedMove,
      });

      if (expected.reply) {
        setIsReplying(true);
        setFeedback({
          kind: 'neutral',
          message: `Ottima mossa (${moveResult.san})! Osserva la risposta avversaria...`,
        });
        const replySpec = expected.reply;
        const fenAfterPlayer = chess.fen();
        clearReplyTimer();
        replyTimerRef.current = setTimeout(() => {
          const replyChess = new Chess(fenAfterPlayer);
          let replyRes: ReturnType<Chess['move']> | null = null;
          try {
            replyRes = replyChess.move({
              from: replySpec.from,
              to: replySpec.to,
              promotion: replySpec.promotion,
            });
          } catch {
            replyRes = null;
          }
          setIsReplying(false);
          if (!replyRes) {
            if (nextSubIdx >= expectedList.length) {
              markStepAsSolved(selectedLesson, currentStep);
            } else {
              setMoveSubIdx(nextSubIdx);
            }
            return;
          }

          const finishedAfterReply = nextSubIdx >= expectedList.length;
          setBoardFen(replyChess.fen());
          setLastMove({ from: replySpec.from, to: replySpec.to });
          setPlayedSans((prev) => [...prev, replyRes.san]);

          playMoveSound({
            captured: replyRes.captured,
            san: replyRes.san,
            promotion: replyRes.promotion,
            isCheck: replyRes.san.includes('+') || replyRes.san.includes('#'),
            isSolved: finishedAfterReply,
            isOpponent: true,
          });

          if (finishedAfterReply) {
            markStepAsSolved(selectedLesson, currentStep);
          } else {
            setMoveSubIdx(nextSubIdx);
            setFeedback({
              kind: 'neutral',
              message: `Risposta ${replyRes.san}: trova ora la mossa successiva della sequenza!`,
            });
          }
        }, 360);
        return;
      }

      if (nextSubIdx >= expectedList.length) {
        markStepAsSolved(selectedLesson, currentStep);
      } else {
        setMoveSubIdx(nextSubIdx);
        setFeedback({
          kind: 'neutral',
          message: `Corretto (${moveResult.san})! Prosegui con la mossa successiva.`,
        });
      }
    },
    [
      boardFen,
      clearReplyTimer,
      currentStep,
      isReplying,
      markStepAsSolved,
      moveSubIdx,
      selectedLesson,
      stepSolved,
    ]
  );

  const handleSquareSelect = useCallback(
    (square: string) => {
      if (!selectedLesson || !currentStep) return;
      if (currentStep.interaction !== 'select_square' || stepSolved) return;

      const expected = currentStep.expectedSquares || [];
      if (expected.includes(square)) {
        soundFX.playGameOver(true);
        setSelectedGoodSquares([square]);
        setWrongHighlightSquares([]);
        markStepAsSolved(selectedLesson, currentStep);
      } else {
        soundFX.playMove();
        setWrongHighlightSquares([square]);
        const solutionText = buildSolutionText(currentStep, 0, currentStep.fen);
        setFeedback({
          kind: 'error',
          message: `Hai selezionato ${square}: ${currentStep.wrongFeedback}`,
          solutionText,
          solutionDetail: currentStep.solutionExplanation,
        });
      }
    },
    [currentStep, markStepAsSolved, selectedLesson, stepSolved]
  );

  const visibleArrows = useMemo<BoardArrow[]>(() => {
    if (!currentStep) return [];
    const out: BoardArrow[] = [];
    if (showDidacticArrows && currentStep.arrows && !stepSolved) {
      out.push(...currentStep.arrows);
    }
    if (showHint && currentStep.hintArrow) {
      out.push(currentStep.hintArrow);
    }
    return out;
  }, [currentStep, showDidacticArrows, showHint, stepSolved]);

  const visibleHighlights = useMemo<BoardHighlight[]>(() => {
    if (!currentStep) return [];
    const out: BoardHighlight[] = [];
    if (showDidacticArrows && currentStep.highlights) {
      out.push(...currentStep.highlights);
    }
    for (const sq of selectedGoodSquares) {
      out.push({ square: sq, color: 'green' });
    }
    for (const sq of wrongHighlightSquares) {
      out.push({ square: sq, color: 'red' });
    }
    return out;
  }, [currentStep, selectedGoodSquares, showDidacticArrows, wrongHighlightSquares]);

  const totalCompleted = completedSet.size;
  const totalLessons = ACADEMY_LESSONS.length;
  const totalPct = totalLessons > 0 ? Math.round((totalCompleted / totalLessons) * 100) : 0;
  const lastVisitedLesson = useMemo(
    () => getLessonById(progress.lastVisitedLessonId),
    [progress.lastVisitedLessonId]
  );

  // =========================================================================
  // INTERACTIVE LESSON STAGE VIEW
  // =========================================================================
  if (selectedLesson && currentStep) {
    const levelMeta =
      ACADEMY_LEVELS.find((lvl) => lvl.id === selectedLesson.levelId) || ACADEMY_LEVELS[0];
    const nextLesson = getNextLesson(selectedLesson.id);
    const isLastStep = stepIdx >= selectedLesson.steps.length - 1;
    const isLessonCompleted = completedSet.has(selectedLesson.id);
    const expectedMoveCount = currentStep.expectedMoves?.length ?? 0;

    return (
      <div className="max-w-[1160px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-4">
        {/* Top Breadcrumb & Step Switcher */}
        <div className="bg-[#262421] border border-[#3C3A36] rounded-lg px-3.5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                clearReplyTimer();
                setSelectedLessonId(null);
              }}
              className="px-2.5 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#E5E4E2] inline-flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Indice lezioni</span>
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#9E9D9A]">
                <span
                  className="inline-block w-2 h-2 rounded-[2px] shrink-0"
                  style={{ backgroundColor: levelMeta.accentHex }}
                />
                <span className="truncate">{levelMeta.title}</span>
                <span>·</span>
                <span className="font-mono-tabular">Lezione {selectedLesson.order}</span>
                {isLessonCompleted && (
                  <span className="inline-flex items-center gap-1 text-[#81B64C]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Completata</span>
                  </span>
                )}
              </div>
              <h1 className="text-base sm:text-lg font-extrabold text-white truncate">
                {selectedLesson.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {selectedLesson.steps.map((s, idx) => {
              const active = idx === stepIdx;
              const solved = Boolean(solvedStepsInSession[s.id]);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => goToStep(idx)}
                  className={`px-2.5 py-1.5 rounded text-xs font-bold border transition-colors inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#81B64C] border-[#5D8A32] text-white'
                      : solved
                        ? 'bg-[#302E2B] border-[#81B64C]/50 text-[#95C85E] hover:bg-[#3C3A36]'
                        : 'bg-[#302E2B] border-[#3C3A36] text-[#BABABA] hover:text-white hover:bg-[#3C3A36]'
                  }`}
                >
                  <span className="font-mono-tabular">{idx + 1}.</span>
                  <span>{STEP_KIND_LABEL[s.kind]}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? 'Attiva audio' : 'Disattiva audio'}
              aria-label={muted ? 'Attiva audio' : 'Disattiva audio'}
              className="p-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-[#DAD9D7] ml-1"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Two-Zone Didactic Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left / Center: Interactive ChessBoard + Step Controls */}
          <div className="lg:col-span-7 flex flex-col items-center gap-3">
            <div className="w-full max-w-[560px]">
              <ChessBoard
                key={`${currentStep.id}-${boardFen === currentStep.fen ? 'init' : 'live'}`}
                fen={boardFen || currentStep.fen}
                orientation={boardOrientation}
                canInteract={currentStep.interaction === 'move' && !stepSolved && !isReplying}
                playerColor={currentStep.orientation}
                lastMove={lastMove}
                arrows={visibleArrows}
                highlights={visibleHighlights}
                onMove={handleBoardMove}
                onSquareSelect={currentStep.interaction === 'select_square' ? handleSquareSelect : undefined}
                lang={lang}
              />
            </div>

            {/* Interactive Controls Strip */}
            <div className="w-full max-w-[560px] bg-[#262421] border border-[#3C3A36] rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={stepIdx === 0}
                  onClick={() => goToStep(stepIdx - 1)}
                  className="px-2.5 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] disabled:opacity-40 disabled:pointer-events-none border border-[#3C3A36] text-xs font-bold text-[#E5E4E2] inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Passo prec.</span>
                </button>
                <button
                  type="button"
                  onClick={() => initStep(currentStep)}
                  className="px-2.5 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#E5E4E2] inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Ripeti posizione</span>
                </button>
                <button
                  type="button"
                  onClick={() => openLesson(selectedLesson, 0)}
                  className="px-2.5 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#BABABA] hover:text-white inline-flex items-center gap-1.5"
                >
                  <span>Ricomincia lezione</span>
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className={`px-2.5 py-1.5 rounded border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    showHint
                      ? 'bg-[#E6912C]/20 border-[#E6912C] text-[#F5B056]'
                      : 'bg-[#302E2B] hover:bg-[#3C3A36] border-[#3C3A36] text-[#E5E4E2]'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  <span>Suggerimento</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDidacticArrows((v) => !v)}
                  title={showDidacticArrows ? 'Nascondi frecce didattiche' : 'Mostra frecce didattiche'}
                  className={`px-2.5 py-1.5 rounded border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                    showDidacticArrows
                      ? 'bg-[#302E2B] border-[#5C8BB0]/60 text-[#7AB3E0]'
                      : 'bg-[#302E2B] border-[#3C3A36] text-[#9E9D9A]'
                  }`}
                >
                  {showDidacticArrows ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">Guide</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBoardOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                  title="Capovolgi scacchiera"
                  aria-label="Capovolgi scacchiera"
                  className="p-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-[#E5E4E2]"
                >
                  <ArrowUpDown className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right: Didactic Explanation, Task & Contextual Feedback */}
          <div className="lg:col-span-5 space-y-4">
            {/* Objective & Step Progress */}
            <section className="bg-[#262421] border border-[#3C3A36] rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold uppercase tracking-wider text-[#9E9D9A]">
                  Passo <span className="font-mono-tabular text-white">{stepIdx + 1}</span> di{' '}
                  <span className="font-mono-tabular text-white">{selectedLesson.steps.length}</span> ·{' '}
                  <span style={{ color: levelMeta.accentHex }}>
                    {STEP_KIND_LABEL[currentStep.kind]}
                  </span>
                </span>
                <span className="text-[11px] font-semibold text-[#BABABA] bg-[#302E2B] border border-[#3C3A36] rounded px-2 py-0.5">
                  {selectedLesson.themeTag}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
                {selectedLesson.steps.map((s, idx) => {
                  const done = Boolean(solvedStepsInSession[s.id]);
                  const active = idx === stepIdx;
                  return (
                    <div
                      key={s.id}
                      className={`h-1.5 rounded-sm transition-colors ${
                        done
                          ? 'bg-[#81B64C]'
                          : active
                            ? 'bg-[#E6912C]'
                            : 'bg-[#3C3A36]'
                      }`}
                    />
                  );
                })}
              </div>

              <p className="text-xs text-[#BABABA] leading-relaxed">
                <strong className="text-[#E5E4E2]">Obiettivo:</strong> {selectedLesson.objective}
              </p>
            </section>

            {/* Step Content & Prompt */}
            <section className="bg-[#262421] border border-[#3C3A36] rounded-lg p-4 space-y-3.5">
              <h2 className="text-base sm:text-lg font-extrabold text-white leading-snug">
                {currentStep.title}
              </h2>
              <p className="text-sm text-[#DAD9D7] leading-relaxed">{currentStep.explanation}</p>

              {(currentStep.commentedSequence || currentStep.commonMistake) && (
                <div className="space-y-2">
                  {currentStep.commentedSequence && (
                    <div className="bg-[#21201D] border border-[#3C3A36] rounded-md p-3 text-xs text-[#D5D4D2] leading-relaxed">
                      <span className="font-bold uppercase tracking-wider text-[#7AB3E0] block mb-1">
                        Esempio pratico e sequenza commentata
                      </span>
                      <span>{currentStep.commentedSequence}</span>
                    </div>
                  )}
                  {currentStep.commonMistake && (
                    <div className="bg-[#21201D] border border-[#CA3431]/35 rounded-md p-3 text-xs text-[#EAC7C6] leading-relaxed">
                      <span className="font-bold uppercase tracking-wider text-[#F16562] block mb-1">
                        Errore comune da evitare
                      </span>
                      <span>{currentStep.commonMistake}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="bg-[#302E2B] border border-[#45423D] rounded-md p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#81B64C]">
                    <Target className="w-3.5 h-3.5" />
                    <span>
                      {currentStep.interaction === 'select_square'
                        ? 'Tocca la casa corretta'
                        : 'Esegui sulla scacchiera'}
                    </span>
                  </span>
                  {currentStep.interaction === 'move' && expectedMoveCount > 1 && (
                    <span className="text-[11px] font-mono-tabular font-bold text-[#9E9D9A]">
                      Sequenza {Math.min(moveSubIdx + (stepSolved ? 1 : 0), expectedMoveCount)}/{expectedMoveCount}
                    </span>
                  )}
                </div>
                <p className="text-sm font-semibold text-white leading-snug">
                  {currentStep.prompt}
                </p>

                {playedSans.length > 0 && (
                  <div className="pt-1.5 border-t border-[#3C3A36] flex flex-wrap items-center gap-1.5 text-xs font-mono-tabular text-[#DAD9D7]">
                    <span className="text-[#9E9D9A] font-sans font-semibold">Mosse:</span>
                    {playedSans.map((san, idx) => (
                      <span
                        key={`${san}-${idx}`}
                        className="px-1.5 py-0.5 rounded bg-[#262421] border border-[#3C3A36]"
                      >
                        {san}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Contextual Feedback */}
              {feedback && (
                <div
                  className={`rounded-md p-3.5 border text-sm leading-relaxed ${
                    feedback.kind === 'success'
                      ? 'bg-[#81B64C]/12 border-[#81B64C]/55 text-[#DFF2CB]'
                      : feedback.kind === 'error'
                        ? 'bg-[#CA3431]/12 border-[#CA3431]/55 text-[#FAD2D1]'
                        : 'bg-[#302E2B] border-[#5C8BB0]/45 text-[#D8E7F4]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {feedback.kind === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 text-[#81B64C] shrink-0 mt-0.5" />
                    ) : feedback.kind === 'error' ? (
                      <Compass className="w-4 h-4 text-[#F16562] shrink-0 mt-0.5" />
                    ) : (
                      <BookOpen className="w-4 h-4 text-[#7AB3E0] shrink-0 mt-0.5" />
                    )}
                    <div className="space-y-2 flex-1 min-w-0">
                      <p className="font-semibold">{feedback.message}</p>
                      {feedback.kind === 'error' && feedback.solutionText && (
                        <div className="rounded bg-[#21201D] border border-[#81B64C]/45 p-2.5 text-xs space-y-1 text-[#E5E4E2]">
                          <div className="font-bold text-[#81B64C]">
                            Soluzione corretta:{' '}
                            <span className="font-mono-tabular text-white">
                              {feedback.solutionText}
                            </span>
                          </div>
                          {feedback.solutionDetail && (
                            <p className="text-[#CFCED0] leading-relaxed">
                              {feedback.solutionDetail}
                            </p>
                          )}
                        </div>
                      )}
                      {feedback.kind === 'error' && (
                        <p className="text-xs opacity-85">
                          Esegui la soluzione sulla scacchiera per completare il passaggio o attiva il Suggerimento per vedere la freccia guida.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Hint Box */}
              {showHint && (
                <div className="rounded-md p-3 border border-[#E6912C]/50 bg-[#E6912C]/12 text-xs sm:text-sm text-[#F8DAB2] flex items-start gap-2">
                  <Lightbulb className="w-4 h-4 text-[#E6912C] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{currentStep.hintText}</p>
                </div>
              )}

              {/* Key Takeaway after solving final exam */}
              {stepSolved && isLastStep && (
                <div className="rounded-md p-3.5 border border-[#81B64C]/45 bg-[#21201D] space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#81B64C]">
                    <Award className="w-4 h-4" />
                    <span>Concetto chiave della lezione</span>
                  </div>
                  <p className="text-sm text-[#E5E4E2] leading-relaxed">
                    {selectedLesson.keyTakeaway}
                  </p>
                </div>
              )}
            </section>

            {/* Step / Lesson Navigation Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {!isLastStep ? (
                <>
                  <button
                    type="button"
                    onClick={() => goToStep(stepIdx + 1)}
                    className={`w-full py-2.5 px-4 rounded font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors ${
                      stepSolved
                        ? 'bg-[#81B64C] hover:bg-[#95C85E] text-white border-b-2 border-[#5D8A32]'
                        : 'bg-[#302E2B] hover:bg-[#3C3A36] text-[#DAD9D7] border border-[#3C3A36]'
                    }`}
                  >
                    <span>
                      {stepSolved ? 'Passo successivo' : 'Vai al passo successivo'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <div className="w-full flex flex-col sm:flex-row gap-2">
                  {nextLesson && (
                    <button
                      type="button"
                      onClick={() => openLesson(nextLesson, 0)}
                      className={`flex-1 py-2.5 px-4 rounded font-extrabold text-sm inline-flex items-center justify-center gap-2 transition-colors ${
                        stepSolved
                          ? 'bg-[#81B64C] hover:bg-[#95C85E] text-white border-b-2 border-[#5D8A32]'
                          : 'bg-[#302E2B] hover:bg-[#3C3A36] text-[#E5E4E2] border border-[#3C3A36]'
                      }`}
                    >
                      <span className="truncate">Prossima: {nextLesson.title}</span>
                      <ArrowRight className="w-4 h-4 shrink-0" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      clearReplyTimer();
                      setSelectedLessonId(null);
                    }}
                    className="py-2.5 px-4 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-sm font-bold text-[#E5E4E2]"
                  >
                    Tutte le lezioni
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // CURRICULUM OVERVIEW (4 LEVELS · 50 INTERACTIVE LESSONS)
  // =========================================================================
  const activeLevelMeta =
    ACADEMY_LEVELS.find((lvl) => lvl.id === activeLevelTab) || ACADEMY_LEVELS[0];
  const levelLessons = getLessonsByLevel(activeLevelTab);
  const levelCompletedCount = levelLessons.filter((l) => completedSet.has(l.id)).length;

  return (
    <div className="max-w-[1160px] mx-auto px-3 sm:px-6 py-5 sm:py-6 space-y-6">
      {/* Academy Header & Global Mastery */}
      <section className="bg-[#262421] border border-[#3C3A36] rounded-lg p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#81B64C]">
            <GraduationCap className="w-4 h-4" />
            <span>Scuola Completa di Scacchi</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            BioChess Academy
          </h1>
          <p className="text-sm text-[#BABABA] leading-relaxed">
            Percorso didattico interattivo in 4 livelli e 50 lezioni pratiche: dalle regole di base alle combinazioni tattiche, alla strategia avanzata e alla tecnica agonistica su scacchiera reale.
          </p>
        </div>

        <div className="bg-[#21201D] border border-[#3C3A36] rounded-lg p-4 min-w-[260px] space-y-2.5 shrink-0">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-xs font-bold uppercase tracking-wider text-[#9E9D9A]">
              Progresso globale
            </span>
            <span className="text-lg font-extrabold font-mono-tabular text-white">
              {totalCompleted}/{totalLessons}{' '}
              <span className="text-xs font-bold text-[#81B64C]">({totalPct}%)</span>
            </span>
          </div>
          <div className="h-2 rounded-sm bg-[#302E2B] overflow-hidden">
            <div
              className="h-full bg-[#81B64C] transition-all duration-300"
              style={{ width: `${totalPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between gap-2 pt-1">
            {lastVisitedLesson ? (
              <button
                type="button"
                onClick={() => openLesson(lastVisitedLesson, 0)}
                className="w-full px-3 py-1.5 rounded bg-[#81B64C] hover:bg-[#95C85E] text-white text-xs font-extrabold border-b-2 border-[#5D8A32] inline-flex items-center justify-center gap-1.5"
              >
                <span className="truncate">Riprendi: {lastVisitedLesson.title}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const first = ACADEMY_LESSONS[0];
                  if (first) openLesson(first, 0);
                }}
                className="w-full px-3 py-1.5 rounded bg-[#81B64C] hover:bg-[#95C85E] text-white text-xs font-extrabold border-b-2 border-[#5D8A32] inline-flex items-center justify-center gap-1.5"
              >
                <span>Inizia da Lezione 1</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>
            )}
            {onBackToLobby && (
              <button
                type="button"
                onClick={onBackToLobby}
                className="px-2.5 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#DAD9D7] shrink-0"
              >
                Lobby
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Level Selector Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {ACADEMY_LEVELS.map((lvl) => {
          const lessonsInLevel = getLessonsByLevel(lvl.id);
          const doneInLevel = lessonsInLevel.filter((l) => completedSet.has(l.id)).length;
          const active = activeLevelTab === lvl.id;

          return (
            <button
              key={lvl.id}
              type="button"
              onClick={() => setActiveLevelTab(lvl.id)}
              className={`text-left p-4 rounded-lg border transition-colors ${
                active
                  ? 'bg-[#302E2B] border-[#81B64C]'
                  : 'bg-[#262421] border-[#3C3A36] hover:bg-[#2C2A27]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#BABABA]">
                  <span
                    className="w-2.5 h-2.5 rounded-[2px] shrink-0"
                    style={{ backgroundColor: lvl.accentHex }}
                  />
                  <span>{lvl.eloRange}</span>
                </span>
                <span className="text-xs font-extrabold font-mono-tabular text-white">
                  {doneInLevel}/{lessonsInLevel.length}
                </span>
              </div>
              <div className="text-sm sm:text-base font-extrabold text-white">{lvl.title}</div>
              <p className="text-xs text-[#9E9D9A] mt-1 line-clamp-2 leading-relaxed">
                {lvl.subtitle}
              </p>
            </button>
          );
        })}
      </div>

      {/* Selected Level Lessons Grid */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3C3A36] pb-2.5">
          <div>
            <h2 className="text-lg font-extrabold text-white">{activeLevelMeta.title}</h2>
            <p className="text-xs text-[#9E9D9A]">{activeLevelMeta.subtitle}</p>
          </div>
          <div className="text-xs font-bold text-[#BABABA] font-mono-tabular">
            Completate: <span className="text-[#81B64C]">{levelCompletedCount}</span> / {levelLessons.length} lezioni
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {levelLessons.map((lesson) => {
            const done = completedSet.has(lesson.id);
            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => openLesson(lesson, 0)}
                className={`text-left bg-[#262421] hover:bg-[#2D2B27] border rounded-lg p-4 transition-colors flex flex-col justify-between gap-3 ${
                  done ? 'border-[#81B64C]/55' : 'border-[#3C3A36] hover:border-[#81B64C]/60'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold font-mono-tabular text-[#9E9D9A]">
                      LEZIONE {String(lesson.order).padStart(2, '0')}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-[#BABABA] bg-[#302E2B] border border-[#3C3A36] rounded px-1.5 py-0.5">
                        {lesson.themeTag}
                      </span>
                      {done && <CheckCircle2 className="w-4 h-4 text-[#81B64C] shrink-0" />}
                    </div>
                  </div>
                  <h3 className="text-base font-extrabold text-white leading-snug">
                    {lesson.title}
                  </h3>
                  <p className="text-xs text-[#BABABA] leading-relaxed line-clamp-2">
                    {lesson.objective}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#33302C] flex items-center justify-between text-xs font-bold">
                  <span className="text-[#9E9D9A] font-mono-tabular">
                    {lesson.steps.length} passaggi interattivi
                  </span>
                  <span className="inline-flex items-center gap-1 text-[#81B64C]">
                    <span>{done ? 'Rivedi' : 'Inizia'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
