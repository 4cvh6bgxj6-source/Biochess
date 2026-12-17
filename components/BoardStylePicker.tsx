'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Check, ChevronDown, Highlighter, Volume2, X } from 'lucide-react';
import {
  CHESS_BOARD_THEMES,
  CHESS_PIECE_SETS,
  type BoardThemeDef,
} from '@/lib/board-themes';
import { getLocalizedSoundProfileLabel, getUiDict } from '@/lib/i18n';
import { soundFX } from '@/lib/sound';
import { useBoardStyle } from './BoardThemeContext';
import { ChessPiece } from './ChessPiece';

interface BoardStylePickerProps {
  label?: string;
  lang?: string;
  mobilePlacement?: 'top' | 'bottom';
}

type PickerTab = 'board' | 'pieces';

const PREVIEW_PIECES: Array<{
  row: number;
  col: number;
  type: 'r' | 'n' | 'b' | 'q' | 'k' | 'p';
  color: 'w' | 'b';
}> = [
  { row: 0, col: 0, type: 'r', color: 'b' },
  { row: 0, col: 1, type: 'n', color: 'b' },
  { row: 0, col: 2, type: 'b', color: 'b' },
  { row: 0, col: 3, type: 'k', color: 'b' },
  { row: 1, col: 0, type: 'p', color: 'b' },
  { row: 1, col: 2, type: 'p', color: 'b' },
  { row: 2, col: 1, type: 'n', color: 'w' },
  { row: 2, col: 3, type: 'p', color: 'w' },
  { row: 3, col: 0, type: 'r', color: 'w' },
  { row: 3, col: 1, type: 'q', color: 'w' },
  { row: 3, col: 2, type: 'b', color: 'w' },
  { row: 3, col: 3, type: 'k', color: 'w' },
];

const HERO_RANKS = ['4', '3', '2', '1'] as const;
const HERO_FILES = ['e', 'f', 'g', 'h'] as const;

function renderMiniBoardPreview(theme: BoardThemeDef, pieceSetId: string) {
  return (
    <div className="relative w-full aspect-[5/4] rounded-[4px] overflow-hidden grid grid-cols-4 grid-rows-4 ring-1 ring-black/45 shadow-inner">
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3].map((c) => {
          const isLight = (r + c) % 2 === 0;
          const isHighlight = (r === 2 && c === 1) || (r === 1 && c === 2);
          const bg = isHighlight
            ? isLight
              ? theme.highlightLight
              : theme.highlightDark
            : isLight
              ? theme.light
              : theme.dark;
          const tex = !isHighlight
            ? isLight
              ? theme.lightTexture
              : theme.darkTexture
            : undefined;

          const showKing = r === 2 && c === 1;
          const showKnight = r === 1 && c === 2;

          return (
            <div
              key={`${r}-${c}`}
              style={{
                backgroundColor: bg,
                backgroundImage: tex,
                backgroundSize: theme.id === 'sand' ? '8px 8px' : undefined,
              }}
              className="flex items-center justify-center p-[1px]"
            >
              {showKing && (
                <ChessPiece
                  type="k"
                  color="w"
                  pieceSet={pieceSetId as typeof CHESS_PIECE_SETS[number]['id']}
                />
              )}
              {showKnight && (
                <ChessPiece
                  type="n"
                  color="b"
                  pieceSet={pieceSetId as typeof CHESS_PIECE_SETS[number]['id']}
                />
              )}
            </div>
          );
        })
      )}
    </div>
  );
}

export function BoardStylePicker({
  label,
  lang = 'en',
  mobilePlacement = 'top',
}: BoardStylePickerProps) {
  const {
    boardThemeId,
    pieceSetId,
    soundProfileId,
    boardTheme,
    pieceSet,
    setBoardThemeId,
    setPieceSetId,
  } = useBoardStyle();
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<PickerTab>('board');
  const [soundPulse, setSoundPulse] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const soundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const dict = getUiDict(lang);
  const triggerLabel = label || dict.navStyle;
  const activeSoundName = getLocalizedSoundProfileLabel(soundProfileId, lang);

  const boardTabLabel = dict.boardLabel.replace(/[:：\s]+$/u, '').trim() || dict.boardThemeSection;
  const piecesTabLabel = dict.piecesLabel.replace(/[:：\s]+$/u, '').trim() || dict.pieceSetSection;

  useEffect(() => {
    if (!open) return;

    function handleOutside(e: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    }

    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (soundTimerRef.current) clearTimeout(soundTimerRef.current);
    };
  }, []);

  function handleTestSound() {
    soundFX.playCapture();
    setSoundPulse(true);
    if (soundTimerRef.current) clearTimeout(soundTimerRef.current);
    soundTimerRef.current = setTimeout(() => setSoundPulse(false), 260);
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`px-2 py-1 sm:px-2.5 sm:py-1.5 rounded border text-[11px] sm:text-xs font-bold inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0 transition-colors touch-manipulation ${
          open
            ? 'bg-[#3C3A36] border-[#81B64C] text-white'
            : 'bg-[#302E2B] hover:bg-[#3C3A36] border-[#3C3A36] text-[#E5E4E2]'
        }`}
      >
        <Highlighter className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#81B64C] shrink-0" />
        <span>{triggerLabel}</span>
        <span
          className="hidden sm:grid grid-cols-2 w-3.5 h-3.5 rounded-[2px] overflow-hidden border border-black/45 shrink-0 transition-colors"
          aria-hidden="true"
        >
          <span style={{ backgroundColor: boardTheme.light }} />
          <span style={{ backgroundColor: boardTheme.dark }} />
          <span style={{ backgroundColor: boardTheme.dark }} />
          <span style={{ backgroundColor: boardTheme.light }} />
        </span>
        <ChevronDown
          className={`w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#9E9D9A] shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <>
            {/* Mobile backdrop prevents accidental chessboard taps while closing the drawer */}
            <motion.div
              key="style-picker-backdrop"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              onClick={() => setOpen(false)}
              className="md:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px]"
              aria-hidden="true"
            />

            <motion.div
              key="style-picker-panel"
              role="dialog"
              aria-label={dict.styleHeader}
              initial={
                prefersReducedMotion
                  ? false
                  : {
                      opacity: 0,
                      y: mobilePlacement === 'bottom' ? 8 : -8,
                      scale: 0.98,
                    }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : {
                      opacity: 0,
                      y: mobilePlacement === 'bottom' ? 6 : -6,
                      scale: 0.98,
                    }
              }
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className={`fixed left-2.5 right-2.5 mx-auto max-w-[392px] flex flex-col md:inset-x-auto md:bottom-auto md:top-full md:mx-0 md:max-w-none md:max-h-none md:absolute md:right-0 md:mt-2 md:w-[436px] z-50 bg-[#21201D] border border-[#45433E] rounded-lg shadow-[0_20px_50px_rgba(0,0,0,0.68)] overflow-hidden ${
                mobilePlacement === 'bottom'
                  ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+106px)] top-auto max-h-[calc(100dvh-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-122px)]'
                  : 'top-[calc(env(safe-area-inset-top,0px)+60px)] max-h-[calc(100dvh-env(safe-area-inset-top,0px)-76px)]'
              }`}
            >
              {/* Header Bar */}
              <div className="px-3.5 py-2.5 bg-[#262421] border-b border-[#363430] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Highlighter className="w-4 h-4 text-[#81B64C] shrink-0" />
                  <h2 className="text-xs sm:text-[13px] font-extrabold text-white truncate tracking-tight">
                    {dict.styleHeader}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="w-7 h-7 rounded-md bg-[#302E2B] hover:bg-[#3C3A36] border border-[#3C3A36] text-[#BABABA] hover:text-white inline-flex items-center justify-center transition-colors shrink-0 touch-manipulation"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Realistic Live 4x4 Showcase */}
              <div className="px-3.5 py-3 bg-[#1C1B18] border-b border-[#33302C] flex items-center gap-3.5 shrink-0">
                <div className="w-[88px] h-[88px] sm:w-[104px] sm:h-[104px] p-[3px] rounded-md bg-[#131210] ring-1 ring-white/10 shadow-xl shrink-0">
                  <div className="w-full h-full rounded-[3px] overflow-hidden grid grid-cols-4 grid-rows-4">
                    {[0, 1, 2, 3].map((r) =>
                      [0, 1, 2, 3].map((c) => {
                        const isLight = (r + c) % 2 === 0;
                        const isHighlight = (r === 2 && c === 1) || (r === 0 && c === 0);
                        const bg = isHighlight
                          ? isLight
                            ? boardTheme.highlightLight
                            : boardTheme.highlightDark
                          : isLight
                            ? boardTheme.light
                            : boardTheme.dark;
                        const tex = !isHighlight
                          ? isLight
                            ? boardTheme.lightTexture
                            : boardTheme.darkTexture
                          : undefined;
                        const coordColor = isLight ? boardTheme.dark : boardTheme.light;
                        const piece = PREVIEW_PIECES.find((p) => p.row === r && p.col === c);

                        return (
                          <div
                            key={`${r}-${c}`}
                            style={{
                              backgroundColor: bg,
                              backgroundImage: tex,
                              backgroundSize: boardTheme.id === 'sand' ? '10px 10px' : undefined,
                            }}
                            className="relative flex items-center justify-center p-[1px] transition-colors duration-150"
                          >
                            {c === 0 && (
                              <span
                                style={{ color: coordColor }}
                                className="absolute top-[1px] left-[2px] text-[7px] font-bold leading-none opacity-85 pointer-events-none"
                              >
                                {HERO_RANKS[r]}
                              </span>
                            )}
                            {r === 3 && (
                              <span
                                style={{ color: coordColor }}
                                className="absolute bottom-[1px] right-[2px] text-[7px] font-bold leading-none opacity-85 pointer-events-none"
                              >
                                {HERO_FILES[c]}
                              </span>
                            )}
                            {piece && <ChessPiece type={piece.type} color={piece.color} />}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                    <span className="text-[#9E9D9A] shrink-0">{dict.boardLabel}</span>
                    <span className="font-bold text-white truncate inline-flex items-center gap-1.5">
                      <span
                        className="inline-grid grid-cols-2 w-2.5 h-2.5 rounded-[2px] overflow-hidden border border-black/40 shrink-0"
                        aria-hidden="true"
                      >
                        <span style={{ backgroundColor: boardTheme.light }} />
                        <span style={{ backgroundColor: boardTheme.dark }} />
                        <span style={{ backgroundColor: boardTheme.dark }} />
                        <span style={{ backgroundColor: boardTheme.light }} />
                      </span>
                      <span className="truncate">{boardTheme.name}</span>
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                    <span className="text-[#9E9D9A] shrink-0">{dict.piecesLabel}</span>
                    <span className="font-bold text-white truncate">{pieceSet.name}</span>
                  </div>

                  <div className="pt-1 border-t border-[#2E2C28] flex items-center justify-between gap-2">
                    <span className="text-[10px] sm:text-[11px] text-[#81B64C] font-semibold truncate">
                      {activeSoundName}
                    </span>
                    <button
                      type="button"
                      onClick={handleTestSound}
                      title={dict.testSoundTitle}
                      className={`px-2.5 py-1 rounded bg-[#302E2B] hover:bg-[#3C3A36] border text-[10px] sm:text-[11px] font-bold text-[#EAE9E7] inline-flex items-center gap-1 shrink-0 transition-colors touch-manipulation ${
                        soundPulse ? 'border-[#81B64C] text-white' : 'border-[#45433E]'
                      }`}
                    >
                      <Volume2
                        className={`w-3 h-3 shrink-0 transition-transform duration-150 ${
                          soundPulse ? 'text-[#95C85E] scale-110' : 'text-[#81B64C]'
                        }`}
                      />
                      <span>{dict.testSoundBtn}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Segmented Tabs: Board vs Pieces */}
              <div className="px-3 pt-2.5 pb-2 bg-[#21201D] border-b border-[#2F2D29] shrink-0">
                <div
                  role="tablist"
                  aria-label={dict.styleHeader}
                  className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#171614] border border-[#32302C]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'board'}
                    onClick={() => setActiveTab('board')}
                    className={`min-h-[36px] px-2.5 rounded-[5px] text-xs font-bold inline-flex items-center justify-center gap-2 transition-all touch-manipulation ${
                      activeTab === 'board'
                        ? 'bg-[#302E2B] text-white shadow-sm ring-1 ring-[#81B64C]/70'
                        : 'text-[#A8A6A2] hover:text-white hover:bg-[#262421]'
                    }`}
                  >
                    <span
                      className="grid grid-cols-2 w-3.5 h-3.5 rounded-[2px] overflow-hidden border border-black/45 shrink-0"
                      aria-hidden="true"
                    >
                      <span style={{ backgroundColor: boardTheme.light }} />
                      <span style={{ backgroundColor: boardTheme.dark }} />
                      <span style={{ backgroundColor: boardTheme.dark }} />
                      <span style={{ backgroundColor: boardTheme.light }} />
                    </span>
                    <span className="truncate">{boardTabLabel}</span>
                    <span className="text-[10px] font-semibold text-[#8B8987] shrink-0">
                      {CHESS_BOARD_THEMES.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === 'pieces'}
                    onClick={() => setActiveTab('pieces')}
                    className={`min-h-[36px] px-2.5 rounded-[5px] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all touch-manipulation ${
                      activeTab === 'pieces'
                        ? 'bg-[#302E2B] text-white shadow-sm ring-1 ring-[#81B64C]/70'
                        : 'text-[#A8A6A2] hover:text-white hover:bg-[#262421]'
                    }`}
                  >
                    <span className="w-4 h-4 shrink-0">
                      <ChessPiece type="n" color="w" />
                    </span>
                    <span className="truncate">{piecesTabLabel}</span>
                    <span className="text-[10px] font-semibold text-[#8B8987] shrink-0">
                      {CHESS_PIECE_SETS.length}
                    </span>
                  </button>
                </div>
              </div>

              {/* Scrollable Grid Body */}
              <div className="flex-1 min-h-0 max-h-[44dvh] md:max-h-[348px] overflow-y-auto p-3">
                {activeTab === 'board' ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-0.5">
                      <h3 className="text-[11px] font-extrabold tracking-wide text-[#BABABA]">
                        {dict.boardThemeSection}
                      </h3>
                      <span className="text-[11px] font-bold text-[#81B64C]">
                        {boardTheme.name}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {CHESS_BOARD_THEMES.map((theme) => {
                        const active = theme.id === boardThemeId;
                        return (
                          <button
                            key={theme.id}
                            type="button"
                            onClick={() => setBoardThemeId(theme.id)}
                            aria-pressed={active}
                            className={`group relative rounded-md p-1.5 border transition-all flex flex-col items-center gap-1.5 touch-manipulation ${
                              active
                                ? 'bg-[#302E2B] border-[#81B64C] ring-1 ring-[#81B64C] shadow-md'
                                : 'bg-[#262421] border-[#383631] hover:bg-[#2E2B27] hover:border-[#59564F]'
                            }`}
                          >
                            <div className="relative w-full">
                              {renderMiniBoardPreview(theme, pieceSetId)}
                              {active && (
                                <span className="absolute -top-1 -right-1 w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-full bg-[#81B64C] ring-2 ring-[#21201D] flex items-center justify-center shadow">
                                  <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                                </span>
                              )}
                            </div>

                            <span
                              className={`text-[11px] font-bold truncate w-full text-center leading-tight ${
                                active
                                  ? 'text-white'
                                  : 'text-[#D4D2CE] group-hover:text-white'
                              }`}
                            >
                              {theme.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-0.5">
                      <h3 className="text-[11px] font-extrabold tracking-wide text-[#BABABA]">
                        {dict.pieceSetSection}
                      </h3>
                      <span className="text-[11px] font-bold text-[#81B64C]">
                        {pieceSet.name}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {CHESS_PIECE_SETS.map((set) => {
                        const active = set.id === pieceSetId;
                        const soundLabel = getLocalizedSoundProfileLabel(set.soundProfile, lang);

                        return (
                          <button
                            key={set.id}
                            type="button"
                            onClick={() => {
                              setPieceSetId(set.id);
                              soundFX.playMove();
                            }}
                            aria-pressed={active}
                            className={`group relative rounded-md p-2 border transition-all flex flex-col gap-1.5 text-left touch-manipulation ${
                              active
                                ? 'bg-[#302E2B] border-[#81B64C] ring-1 ring-[#81B64C] shadow-md'
                                : 'bg-[#262421] border-[#383631] hover:bg-[#2E2B27] hover:border-[#59564F]'
                            }`}
                          >
                            <div className="w-full h-11 sm:h-12 rounded-[4px] grid grid-cols-3 overflow-hidden ring-1 ring-black/40 shadow-inner">
                              <div
                                style={{
                                  backgroundColor: boardTheme.light,
                                  backgroundImage: boardTheme.lightTexture,
                                  backgroundSize:
                                    boardTheme.id === 'sand' ? '10px 10px' : undefined,
                                }}
                                className="flex items-center justify-center p-0.5"
                              >
                                <div className="w-8 h-8 sm:w-9 sm:h-9">
                                  <ChessPiece type="k" color="w" pieceSet={set.id} />
                                </div>
                              </div>
                              <div
                                style={{
                                  backgroundColor: boardTheme.dark,
                                  backgroundImage: boardTheme.darkTexture,
                                  backgroundSize:
                                    boardTheme.id === 'sand' ? '10px 10px' : undefined,
                                }}
                                className="flex items-center justify-center p-0.5"
                              >
                                <div className="w-8 h-8 sm:w-9 sm:h-9">
                                  <ChessPiece type="n" color="b" pieceSet={set.id} />
                                </div>
                              </div>
                              <div
                                style={{
                                  backgroundColor: boardTheme.light,
                                  backgroundImage: boardTheme.lightTexture,
                                  backgroundSize:
                                    boardTheme.id === 'sand' ? '10px 10px' : undefined,
                                }}
                                className="flex items-center justify-center p-0.5"
                              >
                                <div className="w-7 h-7 sm:w-8 sm:h-8">
                                  <ChessPiece type="p" color="w" pieceSet={set.id} />
                                </div>
                              </div>
                            </div>

                            {active && (
                              <span className="absolute top-1.5 right-1.5 w-4 h-4 sm:w-[18px] sm:h-[18px] rounded-full bg-[#81B64C] ring-2 ring-[#21201D] flex items-center justify-center shadow">
                                <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                              </span>
                            )}

                            <div className="min-w-0 px-0.5">
                              <p
                                className={`text-xs font-bold truncate ${
                                  active
                                    ? 'text-white'
                                    : 'text-[#EAE9E7] group-hover:text-white'
                                }`}
                              >
                                {set.name}
                              </p>
                              <p className="text-[10px] text-[#9E9D9A] truncate">
                                {soundLabel}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
