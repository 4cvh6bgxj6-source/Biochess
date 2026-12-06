'use client';

import React, { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { CheckCircle2, Flame, Puzzle, Sparkles, Target } from 'lucide-react';
import {
  DAILY_PUZZLES,
  getDailyFeaturedPuzzle,
  getLocalizedPuzzleTitle,
} from '@/lib/puzzles';
import {
  getLocalizedPuzzleDifficulty,
  getLocalizedPuzzleTheme,
  type UiDictionary,
} from '@/lib/i18n';
import type { DailyPuzzle, PieceColor, PuzzleDifficulty, PuzzleTheme } from '@/lib/types';
import { useBoardStyle } from './BoardThemeContext';
import { ChessPiece } from './ChessPiece';

interface PuzzleLobbyProps {
  dict: UiDictionary;
  lang?: string;
  solvedPuzzleIds: Set<string>;
  onSolvePuzzle: (puzzle: DailyPuzzle) => void;
}

const DIFFICULTY_TEXT_CLASS: Record<PuzzleDifficulty, string> = {
  easy: 'text-[#81B64C]',
  intermediate: 'text-[#7AB3E0]',
  hard: 'text-[#E6912C]',
  master: 'text-[#F16562]',
};

function MiniPuzzleBoard({
  fen,
  orientation,
  sizeClass = 'w-28 h-28 sm:w-32 sm:h-32',
}: {
  fen: string;
  orientation: PieceColor;
  sizeClass?: string;
}) {
  const { boardTheme, pieceSetId } = useBoardStyle();

  const squares = useMemo(() => {
    const out: Array<{
      key: string;
      isLight: boolean;
      piece: { type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k'; color: PieceColor } | null;
    }> = [];
    try {
      const chess = new Chess(fen);
      const board = chess.board();
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const boardRow = orientation === 'w' ? r : 7 - r;
          const boardCol = orientation === 'w' ? c : 7 - c;
          const sq = board[boardRow]?.[boardCol] ?? null;
          const isLight = (boardRow + boardCol) % 2 === 0;
          out.push({
            key: `${r}-${c}`,
            isLight,
            piece: sq ? { type: sq.type, color: sq.color } : null,
          });
        }
      }
    } catch {
      for (let i = 0; i < 64; i++) {
        const r = Math.floor(i / 8);
        const c = i % 8;
        out.push({ key: `${r}-${c}`, isLight: (r + c) % 2 === 0, piece: null });
      }
    }
    return out;
  }, [fen, orientation]);

  return (
    <div
      className={`${sizeClass} rounded overflow-hidden border border-[#3C3A36] grid grid-cols-8 grid-rows-8 shrink-0 shadow-md select-none`}
      aria-hidden="true"
    >
      {squares.map((sq) => (
        <div
          key={sq.key}
          className="relative flex items-center justify-center"
          style={{
            backgroundColor: sq.isLight ? boardTheme.light : boardTheme.dark,
            backgroundImage: sq.isLight ? boardTheme.lightTexture : boardTheme.darkTexture,
          }}
        >
          {sq.piece && (
            <div className="w-[88%] h-[88%]">
              <ChessPiece
                type={sq.piece.type}
                color={sq.piece.color}
                pieceSet={pieceSetId}
                className="w-full h-full"
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export function PuzzleLobby({
  dict,
  lang,
  solvedPuzzleIds,
  onSolvePuzzle,
}: PuzzleLobbyProps) {
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | PuzzleDifficulty>('all');
  const [themeFilter, setThemeFilter] = useState<'all' | PuzzleTheme>('all');

  const featuredPuzzle = useMemo(() => getDailyFeaturedPuzzle(), []);

  const availableThemes = useMemo(() => {
    const seen = new Set<PuzzleTheme>();
    for (const p of DAILY_PUZZLES) {
      seen.add(p.theme);
    }
    return Array.from(seen);
  }, []);

  const filteredPuzzles = useMemo(() => {
    return DAILY_PUZZLES.filter((p) => {
      if (difficultyFilter !== 'all' && p.difficulty !== difficultyFilter) return false;
      if (themeFilter !== 'all' && p.theme !== themeFilter) return false;
      return true;
    });
  }, [difficultyFilter, themeFilter]);

  const solvedCount = useMemo(
    () => DAILY_PUZZLES.filter((p) => solvedPuzzleIds.has(p.id)).length,
    [solvedPuzzleIds]
  );
  const solvedPct =
    DAILY_PUZZLES.length > 0 ? Math.round((solvedCount / DAILY_PUZZLES.length) * 100) : 0;

  const difficulties: PuzzleDifficulty[] = ['easy', 'intermediate', 'hard', 'master'];

  const renderTurnSwatch = (color: PieceColor) => (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={`inline-block w-2.5 h-2.5 rounded-[2px] border shrink-0 ${
          color === 'w'
            ? 'bg-[#F3F3F2] border-[#9E9D9A]'
            : 'bg-[#1D1B18] border-[#6B6760]'
        }`}
        aria-hidden="true"
      />
      <span>{color === 'w' ? dict.puzzleWhiteToMove : dict.puzzleBlackToMove}</span>
    </span>
  );

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
      {/* Header Row */}
      <div className="bg-[#262421] border border-[#3C3A36] rounded-md p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Puzzle className="w-5 h-5 text-[#81B64C] shrink-0" />
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
              {dict.puzzleLobbyTitle}
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#BABABA] max-w-2xl">
            {dict.puzzleLobbySubtitle}
          </p>
        </div>

        <div className="flex items-center gap-4 bg-[#21201D] border border-[#3C3A36] rounded px-4 py-2.5 shrink-0">
          <div>
            <div className="text-[11px] font-semibold text-[#9E9D9A] uppercase tracking-wider">
              {dict.puzzleSolvedCountLabel}
            </div>
            <div className="text-lg sm:text-xl font-extrabold text-white font-mono-tabular">
              {solvedCount}/{DAILY_PUZZLES.length}{' '}
              <span className="text-xs font-bold text-[#81B64C]">({solvedPct}%)</span>
            </div>
          </div>
          <div className="w-16 h-1.5 rounded bg-[#302E2B] overflow-hidden">
            <div
              className="h-full bg-[#81B64C] transition-all duration-300"
              style={{ width: `${solvedPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Daily Featured Spotlight */}
      <section className="bg-[#262421] border border-[#3C3A36] rounded-md p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5 min-w-0">
            <MiniPuzzleBoard
              fen={featuredPuzzle.fen}
              orientation={featuredPuzzle.playerColor}
              sizeClass="w-32 h-32 sm:w-36 sm:h-36"
            />
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#E6912C]">
                <Flame className="w-3.5 h-3.5 shrink-0" />
                <span>{dict.puzzleDailySpotlight}</span>
                <span className="text-[#6B6760]">·</span>
                <span className="text-[#9E9D9A] font-mono-tabular">
                  #{featuredPuzzle.dayNumber}
                </span>
                {solvedPuzzleIds.has(featuredPuzzle.id) && (
                  <>
                    <span className="text-[#6B6760]">·</span>
                    <span className="inline-flex items-center gap-1 text-[#81B64C]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{dict.puzzleSolvedTag}</span>
                    </span>
                  </>
                )}
              </div>

              <h2 className="text-lg sm:text-xl font-extrabold text-white leading-snug">
                {getLocalizedPuzzleTitle(featuredPuzzle, lang)}
              </h2>

              <p className="text-xs sm:text-sm text-[#C3C2C0] flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={`font-bold ${DIFFICULTY_TEXT_CLASS[featuredPuzzle.difficulty]}`}>
                  {getLocalizedPuzzleDifficulty(featuredPuzzle.difficulty, lang)}
                </span>
                <span className="text-[#6B6760]">·</span>
                <span className="text-[#DAD9D7] font-semibold">
                  {getLocalizedPuzzleTheme(featuredPuzzle.theme, lang)}
                </span>
                <span className="text-[#6B6760]">·</span>
                <span className="font-mono-tabular text-[#9E9D9A]">
                  {featuredPuzzle.rating} ELO
                </span>
                <span className="text-[#6B6760]">·</span>
                {renderTurnSwatch(featuredPuzzle.playerColor)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onSolvePuzzle(featuredPuzzle)}
              className="w-full md:w-auto px-6 py-3 rounded bg-[#81B64C] hover:bg-[#95C85E] text-white text-sm font-extrabold border-b-4 border-[#5D8A32] inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{dict.puzzleSolveBtn}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#21201D] border border-[#3C3A36] rounded-md px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setDifficultyFilter('all')}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-colors whitespace-nowrap ${
              difficultyFilter === 'all'
                ? 'bg-[#81B64C] text-white'
                : 'bg-[#262421] hover:bg-[#302E2B] text-[#C3C2C0] border border-[#3C3A36]'
            }`}
          >
            {dict.puzzleFilterAll}
          </button>
          {difficulties.map((diff) => (
            <button
              key={diff}
              type="button"
              onClick={() => setDifficultyFilter(diff)}
              className={`px-3 py-1.5 rounded text-xs font-bold transition-colors whitespace-nowrap ${
                difficultyFilter === diff
                  ? 'bg-[#81B64C] text-white'
                  : 'bg-[#262421] hover:bg-[#302E2B] text-[#C3C2C0] border border-[#3C3A36]'
              }`}
            >
              {getLocalizedPuzzleDifficulty(diff, lang)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Target className="w-3.5 h-3.5 text-[#9E9D9A] shrink-0" />
          <select
            value={themeFilter}
            onChange={(e) => setThemeFilter(e.target.value as 'all' | PuzzleTheme)}
            aria-label={dict.puzzleFilterAll}
            className="bg-[#262421] border border-[#3C3A36] rounded px-2.5 py-1.5 text-xs font-semibold text-[#DAD9D7] focus:outline-none focus:border-[#81B64C]"
          >
            <option value="all">{dict.puzzleFilterAll}</option>
            {availableThemes.map((theme) => (
              <option key={theme} value={theme}>
                {getLocalizedPuzzleTheme(theme, lang)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Daily Puzzles Grid */}
      {filteredPuzzles.length === 0 ? (
        <div className="bg-[#262421] border border-[#3C3A36] rounded-md p-8 text-center space-y-3">
          <p className="text-sm text-[#BABABA]">{dict.puzzleNoMatchesFilter}</p>
          <button
            type="button"
            onClick={() => {
              setDifficultyFilter('all');
              setThemeFilter('all');
            }}
            className="px-4 py-2 rounded bg-[#3C3A36] hover:bg-[#4B4843] text-xs font-bold text-white"
          >
            {dict.puzzleResetFiltersBtn}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPuzzles.map((puzzle) => {
            const isSolved = solvedPuzzleIds.has(puzzle.id);
            const playerMovesNeeded = Math.ceil(puzzle.solution.length / 2);

            return (
              <article
                key={puzzle.id}
                className="bg-[#262421] border border-[#3C3A36] hover:border-[#524F49] rounded-md p-4 flex items-center gap-4 transition-colors"
              >
                <MiniPuzzleBoard
                  fen={puzzle.fen}
                  orientation={puzzle.playerColor}
                  sizeClass="w-24 h-24 sm:w-28 sm:h-28"
                />

                <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                      <span className="font-mono-tabular text-[#9E9D9A]">
                        #{puzzle.dayNumber} · {puzzle.rating} ELO
                      </span>
                      {isSolved && (
                        <span className="inline-flex items-center gap-1 text-[#81B64C] shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{dict.puzzleSolvedTag}</span>
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-extrabold text-white leading-snug line-clamp-2">
                      {getLocalizedPuzzleTitle(puzzle, lang)}
                    </h3>

                    <p className="text-xs text-[#C3C2C0] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className={`font-bold ${DIFFICULTY_TEXT_CLASS[puzzle.difficulty]}`}>
                        {getLocalizedPuzzleDifficulty(puzzle.difficulty, lang)}
                      </span>
                      <span className="text-[#6B6760]">·</span>
                      <span>{getLocalizedPuzzleTheme(puzzle.theme, lang)}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#33302C]">
                    <span className="text-[11px] text-[#9E9D9A] inline-flex items-center gap-2">
                      {renderTurnSwatch(puzzle.playerColor)}
                      <span className="text-[#6B6760]">·</span>
                      <span className="font-mono-tabular">
                        {playerMovesNeeded} {dict.puzzleMovesPlural}
                      </span>
                    </span>

                    <button
                      type="button"
                      onClick={() => onSolvePuzzle(puzzle)}
                      className={`px-3.5 py-1.5 rounded text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 ${
                        isSolved
                          ? 'bg-[#3C3A36] hover:bg-[#4B4843] text-[#F3F3F2] border-b-2 border-[#2A2825]'
                          : 'bg-[#81B64C] hover:bg-[#95C85E] text-white border-b-2 border-[#5D8A32]'
                      }`}
                    >
                      {isSolved ? dict.puzzleSolvedBtn : dict.puzzleSolveBtn}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
