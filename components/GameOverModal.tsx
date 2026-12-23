'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Bot,
  Flag,
  GraduationCap,
  Handshake,
  Loader2,
  MessageSquareText,
  RefreshCw,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import type { GameState, PieceColor } from '@/lib/types';
import {
  getLocalizedTimeControl,
  normalizeUiLang,
  translateEndReason,
  type UiDictionary,
} from '@/lib/i18n';

export interface GameOverQualityCounts {
  book: number;
  brilliant: number;
  great: number;
  best: number;
  excellent: number;
  good: number;
  tricky: number;
  neutral: number;
  mistake: number;
  blunder: number;
}

export type GameOverMode = 'online' | 'bot' | 'dummy';

export interface GameOverModalProps {
  open: boolean;
  game: GameState;
  myColor: PieceColor;
  opponentName: string;
  mode: GameOverMode;
  counts: GameOverQualityCounts;
  accuracyPct?: number | null;
  eloDelta?: { text: string; className: string } | null;
  isAnalyzing: boolean;
  analysisProgress?: { completed: number; total: number } | null;
  rematchPending?: boolean;
  dict: UiDictionary;
  lang?: string;
  onClose: () => void;
  onReview?: () => void;
  onRematch: () => void;
  onNewBot?: () => void;
  onNewOnlineGame?: () => void;
  onNewDummyGame?: () => void;
}

type OutcomeKind = 'win' | 'loss' | 'draw' | 'training';

type StatQualityKey =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'tricky'
  | 'neutral'
  | 'mistake'
  | 'blunder';

function resolveOutcome(game: GameState, myColor: PieceColor, mode: GameOverMode): OutcomeKind {
  if (mode === 'dummy' && game.status === 'resigned') return 'training';
  if (game.winner === 'draw' || game.status === 'stalemate' || game.status === 'draw') return 'draw';
  if (game.winner === myColor) return 'win';
  return 'loss';
}

function getConclusionReasonLabel(game: GameState, langCode: string): string {
  const isIt = langCode === 'it';
  const raw = (game.endReason || '').trim();
  const translated = translateEndReason(raw, langCode);

  switch (game.status) {
    case 'checkmate':
      return isIt ? 'Per scacco matto' : 'By checkmate';
    case 'stalemate':
      return isIt ? 'Per stallo' : 'By stalemate';
    case 'timeout':
      return isIt ? 'Per tempo scaduto' : 'On time';
    case 'resigned':
      return isIt ? 'Per abbandono' : 'By resignation';
    case 'draw':
      if (/insufficient|insufficiente/i.test(raw)) {
        return isIt ? 'Per materiale insufficiente' : 'By insufficient material';
      }
      if (/repetition|ripetizione/i.test(raw)) {
        return isIt ? 'Per tripla ripetizione' : 'By threefold repetition';
      }
      if (/50|cinquanta/i.test(raw)) {
        return isIt ? 'Per la regola delle 50 mosse' : 'By the 50-move rule';
      }
      if (/agreement|concordat|accordo/i.test(raw)) {
        return isIt ? 'Per patta concordata' : 'By mutual agreement';
      }
      return translated || (isIt ? 'Per patta' : 'By draw');
    default:
      return translated || '';
  }
}

function getHeadline(
  outcome: OutcomeKind,
  opponentName: string,
  mode: GameOverMode,
  langCode: string
): string {
  const isIt = langCode === 'it';
  if (outcome === 'training') {
    return isIt ? 'Allenamento completato!' : 'Training complete!';
  }
  if (outcome === 'win') {
    const cleanOpp = opponentName.trim();
    if (cleanOpp && mode !== 'dummy') {
      return isIt ? `Hai sconfitto ${cleanOpp}!` : `You defeated ${cleanOpp}!`;
    }
    return isIt ? 'Hai vinto!' : 'You won!';
  }
  if (outcome === 'draw') {
    return isIt ? 'Partita patta' : 'Game drawn';
  }
  return isIt ? 'Hai perso la partita' : 'You lost the game';
}

function getCoachComment(
  outcome: OutcomeKind,
  game: GameState,
  mode: GameOverMode,
  counts: GameOverQualityCounts,
  langCode: string
): string {
  const isIt = langCode === 'it';

  if (outcome === 'training') {
    return isIt
      ? 'Sessione Dummy conclusa. Rivedi le linee principali per fissare gli schemi tattici.'
      : 'Dummy session finished. Review the key lines to lock in the tactical patterns.';
  }
  if (outcome === 'win') {
    if (counts.brilliant > 0) {
      return isIt
        ? 'Hai trovato una mossa brillante e gestito bene la conversione.'
        : 'You found a brilliant move and converted the position cleanly.';
    }
    if (game.status === 'checkmate') {
      return isIt
        ? 'Chiusura netta con scacco matto. Controlla in revisione eventuali alternative più rapide.'
        : 'Clean checkmate finish. Check the review for any faster continuations.';
    }
    if (game.status === 'timeout') {
      return isIt
        ? 'Ottima gestione dell’orologio nei momenti decisivi.'
        : 'Strong clock management through the decisive moments.';
    }
    if (game.status === 'resigned') {
      return isIt
        ? 'Pressione costante che ha portato l’avversario all’abbandono.'
        : 'Steady pressure forced your opponent to resign.';
    }
    return mode === 'online'
      ? isIt
        ? 'Buona partita. Apri la revisione per individuare i margini di miglioramento.'
        : 'Solid win. Open the review to spot where you can sharpen your play.'
      : isIt
        ? 'Hai superato il bot con lucidità. Pronto per un avversario più impegnativo?'
        : 'You outplayed the bot cleanly. Ready for a tougher opponent?';
  }
  if (outcome === 'draw') {
    if (game.status === 'stalemate') {
      return isIt
        ? 'Stallo decisivo: risorsa difensiva che salva mezzo punto.'
        : 'Decisive stalemate saving half a point.';
    }
    return isIt
      ? 'Partita equilibrata. La revisione mostra chi ha avuto le occasioni migliori.'
      : 'Evenly fought game. The review shows who held the best chances.';
  }
  if (game.status === 'checkmate') {
    return isIt
      ? 'Un dettaglio tattico ha deciso la partita. Rivedere la sequenza aiuta a evitarlo.'
      : 'A tactical detail decided the game. Stepping through the sequence is worth it.';
  }
  if (game.status === 'timeout') {
    return isIt
      ? 'Il tempo ha fatto la differenza. Utile controllare dove hai speso più minuti.'
      : 'The clock made the difference. Worth checking where you spent the most time.';
  }
  return isIt
    ? 'Controlla i passaggi chiave nella revisione per preparare la prossima sfida.'
    : 'Check the turning points in review to sharpen up for the next game.';
}

/**
 * Compact, flat matte quality marker tailored for the post-game breakdown table.
 * Keeps BioChess's familiar notation with restrained saturation and crisp legibility.
 */
function StatQualityMark({ quality }: { quality: StatQualityKey }) {
  const styles: Record<StatQualityKey, { bg: string; label: string; glyph: React.ReactNode }> = {
    brilliant: {
      bg: '#1F8E8A',
      label: '!!',
      glyph: (
        <svg viewBox="0 0 16 16" className="w-[10px] h-[10px]" fill="none" aria-hidden="true">
          <path d="M4.2 3.2h1.9l-.4 6H4.6l-.4-6ZM9.9 3.2h1.9l-.4 6h-1.1l-.4-6Z" fill="white" />
          <circle cx="5.15" cy="11.6" r="1.05" fill="white" />
          <circle cx="10.85" cy="11.6" r="1.05" fill="white" />
        </svg>
      ),
    },
    great: {
      bg: '#4B7494',
      label: '!',
      glyph: (
        <svg viewBox="0 0 16 16" className="w-[10px] h-[10px]" fill="none" aria-hidden="true">
          <path d="M7 3h2l-.35 6.4h-1.3L7 3Z" fill="white" />
          <circle cx="8" cy="11.9" r="1.15" fill="white" />
        </svg>
      ),
    },
    best: {
      bg: '#6F9C40',
      label: '★',
      glyph: (
        <svg viewBox="0 0 16 16" className="w-[10px] h-[10px]" fill="none" aria-hidden="true">
          <path
            d="M8 2.4l1.62 3.3 3.63.53-2.62 2.56.62 3.61L8 10.69 4.75 12.4l.62-3.61L2.75 6.23l3.63-.53L8 2.4Z"
            fill="white"
          />
        </svg>
      ),
    },
    excellent: {
      bg: '#7A9946',
      label: '✓✓',
      glyph: (
        <svg viewBox="0 0 16 16" className="w-[10px] h-[10px]" fill="none" aria-hidden="true">
          <path
            d="M2.8 8.7l2.4 2.4 4.3-5M7.8 10.8l1.1 1.1 4.3-5"
            stroke="white"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
    good: {
      bg: '#647E4D',
      label: '✓',
      glyph: (
        <svg viewBox="0 0 16 16" className="w-[10px] h-[10px]" fill="none" aria-hidden="true">
          <path
            d="M4 8.4l2.7 2.7 5.3-5.8"
            stroke="white"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ),
    },
    tricky: {
      bg: '#7D4E94',
      label: '!?',
      glyph: (
        <svg viewBox="0 0 16 16" className="w-[10px] h-[10px]" fill="none" aria-hidden="true">
          <path d="M3.6 3.2h1.7l-.35 5.9h-1l-.35-5.9Z" fill="white" />
          <circle cx="4.45" cy="11.6" r="0.95" fill="white" />
          <path
            d="M7.6 5.6c0-1.3 1-2.2 2.4-2.2 1.35 0 2.3.85 2.3 2.05 0 .95-.45 1.45-1.25 1.95-.5.32-.65.6-.65 1.25v.45H8.95v-.55c0-.95.35-1.5 1.05-1.95.55-.35.75-.62.75-1.08 0-.5-.38-.82-.9-.82-.55 0-.92.34-.95.95H7.6Z"
            fill="white"
          />
          <circle cx="9.68" cy="11.6" r="0.95" fill="white" />
        </svg>
      ),
    },
    neutral: {
      bg: '#A98428',
      label: '?!',
      glyph: (
        <svg viewBox="0 0 16 16" className="w-[10px] h-[10px]" fill="none" aria-hidden="true">
          <path
            d="M3.1 5.6c0-1.3 1-2.2 2.4-2.2 1.35 0 2.3.85 2.3 2.05 0 .95-.45 1.45-1.25 1.95-.5.32-.65.6-.65 1.25v.45H4.45v-.55c0-.95.35-1.5 1.05-1.95.55-.35.75-.62.75-1.08 0-.5-.38-.82-.9-.82-.55 0-.92.34-.95.95H3.1Z"
            fill="white"
          />
          <circle cx="5.18" cy="11.6" r="0.95" fill="white" />
          <path d="M10.4 3.2h1.7l-.35 5.9h-1l-.35-5.9Z" fill="white" />
          <circle cx="11.25" cy="11.6" r="0.95" fill="white" />
        </svg>
      ),
    },
    mistake: {
      bg: '#B36E26',
      label: '?',
      glyph: (
        <svg viewBox="0 0 16 16" className="w-[10px] h-[10px]" fill="none" aria-hidden="true">
          <path
            d="M5.1 5.6c0-1.55 1.2-2.55 2.95-2.55 1.68 0 2.85.95 2.85 2.42 0 1.08-.58 1.72-1.56 2.3-.62.38-.78.72-.78 1.52v.32H6.98v-.5c0-1.18.42-1.85 1.28-2.38.68-.42.92-.72.92-1.22 0-.58-.48-.95-1.15-.95-.68 0-1.14.42-1.18 1.15H5.1Z"
            fill="white"
          />
          <circle cx="7.78" cy="12" r="1.05" fill="white" />
        </svg>
      ),
    },
    blunder: {
      bg: '#A63A37',
      label: '??',
      glyph: (
        <svg viewBox="0 0 16 16" className="w-[10px] h-[10px]" fill="none" aria-hidden="true">
          <path
            d="M2.4 5.7c0-1.25.95-2.05 2.25-2.05 1.25 0 2.1.72 2.1 1.85 0 .85-.42 1.35-1.12 1.78-.45.28-.58.54-.58 1.18v.34H3.72v-.48c0-.9.32-1.42.95-1.82.48-.32.68-.55.68-.98 0-.45-.34-.72-.8-.72-.5 0-.82.3-.85.85H2.4Z"
            fill="white"
          />
          <circle cx="4.38" cy="11.55" r="0.9" fill="white" />
          <path
            d="M8.85 5.7c0-1.25.95-2.05 2.25-2.05 1.25 0 2.1.72 2.1 1.85 0 .85-.42 1.35-1.12 1.78-.45.28-.58.54-.58 1.18v.34h-1.33v-.48c0-.9.32-1.42.95-1.82.48-.32.68-.55.68-.98 0-.45-.34-.72-.8-.72-.5 0-.82.3-.85.85H8.85Z"
            fill="white"
          />
          <circle cx="10.83" cy="11.55" r="0.9" fill="white" />
        </svg>
      ),
    },
  };

  const entry = styles[quality];
  return (
    <span
      aria-hidden="true"
      title={entry.label}
      style={{ backgroundColor: entry.bg }}
      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
    >
      {entry.glyph}
    </span>
  );
}

export function GameOverModal({
  open,
  game,
  myColor,
  opponentName,
  mode,
  counts,
  accuracyPct,
  eloDelta,
  isAnalyzing,
  analysisProgress,
  rematchPending = false,
  dict,
  lang,
  onClose,
  onReview,
  onRematch,
  onNewBot,
  onNewOnlineGame,
  onNewDummyGame,
}: GameOverModalProps) {
  const prefersReducedMotion = useReducedMotion();
  const langCode = normalizeUiLang(lang);
  const isIt = langCode === 'it';

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const outcome = resolveOutcome(game, myColor, mode);
  const headline = getHeadline(outcome, opponentName, mode, langCode);
  const reasonLabel = getConclusionReasonLabel(game, langCode);
  const coachComment = getCoachComment(outcome, game, mode, counts, langCode);
  const timeControlLabel = getLocalizedTimeControl(game.timeControl, lang).label;
  const totalMyMoves = game.moves.filter((m) => m.color === myColor).length;

  const modeLabel = mode === 'online' ? 'Online' : mode === 'dummy' ? 'Dummy' : 'Bot';

  const OutcomeIcon =
    outcome === 'win'
      ? Trophy
      : outcome === 'draw'
        ? Handshake
        : outcome === 'training'
          ? GraduationCap
          : Flag;

  const outcomeIconClass =
    outcome === 'win' || outcome === 'training'
      ? 'text-[#81B64C]'
      : outcome === 'draw'
        ? 'text-[#8BA3B2]'
        : 'text-[#9E9B95]';

  const statGroups: Array<{
    id: string;
    title: string;
    rows: Array<{
      quality: StatQualityKey;
      label: string;
      value: number;
    }>;
  }> = [
    {
      id: 'top',
      title: isIt ? 'Colpi top' : 'Top moves',
      rows: [
        { quality: 'brilliant', label: isIt ? 'Brillante' : 'Brilliant', value: counts.brilliant },
        { quality: 'great', label: isIt ? 'Grande' : 'Great', value: counts.great },
        { quality: 'best', label: 'Best Move', value: counts.best },
      ],
    },
    {
      id: 'solid',
      title: isIt ? 'Solide e tattiche' : 'Solid & tactical',
      rows: [
        { quality: 'excellent', label: 'Excellent', value: counts.excellent },
        { quality: 'good', label: 'Good', value: counts.good },
        { quality: 'tricky', label: 'Tricky', value: counts.tricky },
      ],
    },
    {
      id: 'errors',
      title: isIt ? 'Da rivedere' : 'To review',
      rows: [
        { quality: 'neutral', label: 'Inaccuracy', value: counts.neutral },
        { quality: 'mistake', label: 'Mistake', value: counts.mistake },
        { quality: 'blunder', label: 'Blunder', value: counts.blunder },
      ],
    },
  ];

  const secondaryNewLabel =
    mode === 'bot'
      ? isIt
        ? 'Nuovo Bot'
        : 'New Bot'
      : mode === 'dummy'
        ? isIt
          ? 'Nuova Partita Dummy'
          : 'New Dummy Game'
        : isIt
          ? 'Nuova Partita'
          : 'New Game';

  const SecondaryNewIcon = mode === 'online' ? Swords : Bot;

  const handleSecondaryNew = () => {
    onClose();
    if (mode === 'bot') {
      onNewBot?.();
    } else if (mode === 'dummy') {
      onNewDummyGame?.();
    } else {
      onNewOnlineGame?.();
    }
  };

  const handleRematchClick = () => {
    if (mode !== 'online') {
      onClose();
    }
    onRematch();
  };

  const handleReviewClick = () => {
    onClose();
    onReview?.();
  };

  const rematchLabel =
    game.rematchRequestedBy === myColor
      ? dict.waitingRematch
      : game.rematchRequestedBy
        ? dict.acceptRematch
        : isIt
          ? 'Rivincita'
          : dict.rematch;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="biochess-gameover-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.04 : 0.14 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 overflow-y-auto"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="biochess-gameover-title"
        >
          <motion.div
            key={`biochess-gameover-card-${game.id}`}
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
            transition={{
              duration: prefersReducedMotion ? 0.04 : 0.16,
              ease: [0.22, 1, 0.36, 1],
            }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[480px] max-h-[92vh] overflow-y-auto rounded-xl bg-[#22201D] border border-[#34322E] shadow-[0_14px_40px_rgba(0,0,0,0.45)]"
          >
            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              aria-label={isIt ? 'Chiudi riepilogo' : 'Close summary'}
              className="absolute top-4 right-4 z-10 w-8 h-8 rounded-md text-[#85827C] hover:text-[#EAE9E6] hover:bg-[#2E2C28] inline-flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#81B64C]"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="p-5 sm:p-6">
              {/* 1. Outcome header */}
              <div className="pr-10">
                <div className="flex items-center gap-2.5">
                  <OutcomeIcon className={`w-5 h-5 shrink-0 ${outcomeIconClass}`} strokeWidth={2} />
                  <h2
                    id="biochess-gameover-title"
                    className="text-[21px] sm:text-[23px] font-semibold tracking-[-0.02em] leading-tight text-[#F2F1EE] [text-wrap:balance]"
                  >
                    {headline}
                  </h2>
                </div>

                {reasonLabel && (
                  <p className="mt-1 pl-[30px] text-[13.5px] font-normal text-[#C8C6C1]">
                    {reasonLabel}
                  </p>
                )}

                <div className="mt-2.5 pl-[30px] flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#8E8B85]">
                  <span>{opponentName ? `${modeLabel} · ${opponentName}` : modeLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{timeControlLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">
                    {totalMyMoves} {isIt ? 'tue mosse' : 'your moves'}
                  </span>
                  {eloDelta && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold font-mono-tabular ${eloDelta.className}`}>
                        {eloDelta.text}
                      </span>
                    </>
                  )}
                  {typeof accuracyPct === 'number' && totalMyMoves > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-[#81B64C] font-mono-tabular">
                        {dict.accuracyLabel}: {accuracyPct}%
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* 2. Stats breakdown — 3 open hairline-separated columns */}
              <div className="mt-5 pt-4 border-t border-[#2E2C28]">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-[#A09D97]">
                    {isIt ? 'Le tue statistiche' : 'Your match stats'}
                  </span>
                  {isAnalyzing && (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#81B64C] font-mono-tabular">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>
                        {isIt ? 'Analisi Stockfish 19' : 'Stockfish 19 analyzing'}
                        {analysisProgress && analysisProgress.total > 0
                          ? ` ${analysisProgress.completed}/${analysisProgress.total}`
                          : '…'}
                      </span>
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 divide-y divide-[#2E2C28] sm:divide-y-0 sm:divide-x sm:divide-[#2E2C28]">
                  {statGroups.map((group, groupIdx) => (
                    <div
                      key={group.id}
                      className={`py-3 sm:py-0 ${
                        groupIdx === 0
                          ? 'pt-0 sm:pr-4'
                          : groupIdx === 1
                            ? 'sm:px-4'
                            : 'pb-0 sm:pl-4'
                      }`}
                    >
                      <h3 className="mb-2 text-[11px] font-medium text-[#7F7C76]">
                        {group.title}
                      </h3>
                      <div className="space-y-1.5">
                        {group.rows.map((row) => (
                          <div
                            key={row.quality}
                            className="flex items-center justify-between gap-2 leading-5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <StatQualityMark quality={row.quality} />
                              <span className="text-[12.5px] font-normal text-[#CFCDC8] truncate">
                                {row.label}
                              </span>
                            </div>
                            <span
                              className={`text-[13px] font-semibold font-mono-tabular shrink-0 ${
                                row.value > 0 ? 'text-[#F0EFEA]' : 'text-[#5C5954]'
                              }`}
                            >
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 3. Discreet Coach note */}
              <div className="mt-4 pt-3.5 border-t border-[#2E2C28] flex items-start gap-2.5">
                <MessageSquareText
                  className="w-3.5 h-3.5 mt-[3px] shrink-0 text-[#81B64C]"
                  aria-hidden="true"
                />
                <p className="text-[12.5px] leading-relaxed text-[#B5B3AD]">
                  <span className="font-medium text-[#DDDCD7] mr-1.5">Coach:</span>
                  {coachComment}
                </p>
              </div>

              {/* 4. Action buttons — clean, uniform, mode-specific */}
              <div className="mt-5 space-y-2">
                {onReview && game.moves.length > 0 && (
                  <button
                    type="button"
                    onClick={handleReviewClick}
                    className="w-full min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg bg-[#81B64C] hover:bg-[#8EBF58] active:bg-[#75A644] text-[#11160C] text-[13.5px] font-semibold tracking-[-0.01em] inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A8D676] focus-visible:ring-offset-2 focus-visible:ring-offset-[#22201D]"
                  >
                    <GraduationCap className="w-4 h-4 shrink-0" strokeWidth={2} />
                    <span className="truncate">
                      {isIt ? 'Revisione Partita' : 'Game Review'}
                    </span>
                  </button>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleSecondaryNew}
                    className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg bg-[#2B2926] hover:bg-[#34322E] active:bg-[#262421] border border-[#3B3934] text-[#E5E4E0] text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#81B64C]"
                  >
                    <SecondaryNewIcon className="w-3.5 h-3.5 shrink-0 text-[#9F9C96]" strokeWidth={2} />
                    <span className="truncate">{secondaryNewLabel}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRematchClick}
                    disabled={rematchPending || game.rematchRequestedBy === myColor}
                    className="min-h-[44px] sm:min-h-[40px] px-4 py-2 rounded-lg bg-[#2B2926] hover:bg-[#34322E] active:bg-[#262421] disabled:opacity-50 border border-[#3B3934] text-[#E5E4E0] text-[13px] font-medium inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#81B64C]"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 shrink-0 text-[#9F9C96] ${rematchPending ? 'animate-spin' : ''}`}
                      strokeWidth={2}
                    />
                    <span className="truncate">{rematchLabel}</span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
