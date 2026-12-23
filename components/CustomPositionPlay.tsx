'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  GraduationCap,
  LayoutGrid,
  RotateCcw,
  Undo2,
  RefreshCw,
} from 'lucide-react';
import {
  buildParsedInputFromCustomSession,
  type ParsedGameInput,
  type RawMoveEntry,
} from '@/lib/game-analyzer';
import type { PieceColor } from '@/lib/types';
import { normalizeUiLang } from '@/lib/i18n';
import { soundFX } from '@/lib/sound';
import { useBoardStyle } from './BoardThemeContext';
import { ChessBoard } from './ChessBoard';

export interface CustomPositionPlayProps {
  initialFen: string;
  lang: string;
  onFinishAndReview: (parsed: ParsedGameInput) => void;
  onAnalyzeInitialFen: (fen: string) => void;
  onEditPosition: (fen: string) => void;
  onBackToLobby: () => void;
}

interface SessionMoveItem extends RawMoveEntry {
  moveNumber: number;
}

function getGameStatus(chess: Chess, isIt: boolean): {
  isTerminal: boolean;
  isCheck: boolean;
  isDraw: boolean;
  winnerColor?: PieceColor;
  label: string | null;
} {
  if (chess.isCheckmate()) {
    const winnerColor: PieceColor = chess.turn() === 'w' ? 'b' : 'w';
    const winnerLabel =
      winnerColor === 'w'
        ? isIt
          ? 'Bianco'
          : 'White'
        : isIt
          ? 'Nero'
          : 'Black';
    return {
      isTerminal: true,
      isCheck: true,
      isDraw: false,
      winnerColor,
      label: isIt
        ? `Scacco matto — Vince il ${winnerLabel}`
        : `Checkmate — ${winnerLabel} wins`,
    };
  }
  if (chess.isStalemate()) {
    return {
      isTerminal: true,
      isCheck: false,
      isDraw: true,
      label: isIt ? 'Patta per stallo' : 'Draw by stalemate',
    };
  }
  if (chess.isInsufficientMaterial()) {
    return {
      isTerminal: true,
      isCheck: false,
      isDraw: true,
      label: isIt ? 'Patta per materiale insufficiente' : 'Draw by insufficient material',
    };
  }
  if (chess.isThreefoldRepetition()) {
    return {
      isTerminal: true,
      isCheck: false,
      isDraw: true,
      label: isIt ? 'Patta per ripetizione di mosse' : 'Draw by threefold repetition',
    };
  }
  if (chess.isDraw()) {
    return {
      isTerminal: true,
      isCheck: false,
      isDraw: true,
      label: isIt ? 'Patta' : 'Draw',
    };
  }
  if (chess.isCheck()) {
    return {
      isTerminal: false,
      isCheck: true,
      isDraw: false,
      label: isIt ? 'Scacco al Re!' : 'Check!',
    };
  }
  return {
    isTerminal: false,
    isCheck: false,
    isDraw: false,
    label: null,
  };
}

function playMoveSound(san: string, captured?: string, isTerminal?: boolean) {
  if (isTerminal) {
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

export function CustomPositionPlay({
  initialFen,
  lang,
  onFinishAndReview,
  onAnalyzeInitialFen,
  onEditPosition,
  onBackToLobby,
}: CustomPositionPlayProps) {
  const isIt = normalizeUiLang(lang) === 'it';
  const { boardTheme, pieceSet } = useBoardStyle();

  const initialMeta = useMemo(() => {
    const ch = new Chess(initialFen);
    const canonicalFen = ch.fen();
    const parts = canonicalFen.split(/\s+/);
    const firstToMove: PieceColor = parts[1] === 'b' ? 'b' : 'w';
    const castling = parts[2] || '-';
    const enPassant = parts[3] || '-';
    const fullmove = Math.max(1, Number(parts[5] || 1) || 1);
    return { canonicalFen, firstToMove, castling, enPassant, fullmove };
  }, [initialFen]);

  // Persistent Chess instance so threefold repetition and 50-move draw rules stay accurate
  const chessRef = useRef<Chess | null>(null);
  function getChess(): Chess {
    if (chessRef.current == null) {
      chessRef.current = new Chess(initialMeta.canonicalFen);
    }
    return chessRef.current;
  }

  const [moves, setMoves] = useState<SessionMoveItem[]>([]);
  const [currentFen, setCurrentFen] = useState<string>(initialMeta.canonicalFen);
  const [turn, setTurn] = useState<PieceColor>(initialMeta.firstToMove);
  const [orientation, setOrientation] = useState<PieceColor>(initialMeta.firstToMove);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);
  const [status, setStatus] = useState(() =>
    getGameStatus(new Chess(initialMeta.canonicalFen), isIt)
  );

  const groupedMoves = useMemo(() => {
    const byNum = new Map<
      number,
      { moveNumber: number; white?: SessionMoveItem; black?: SessionMoveItem }
    >();
    for (const m of moves) {
      let row = byNum.get(m.moveNumber);
      if (!row) {
        row = { moveNumber: m.moveNumber };
        byNum.set(m.moveNumber, row);
      }
      if (m.color === 'w') row.white = m;
      else row.black = m;
    }
    return Array.from(byNum.values()).sort((a, b) => a.moveNumber - b.moveNumber);
  }, [moves]);

  function handlePlayerMove(
    from: string,
    to: string,
    promotion?: 'q' | 'r' | 'b' | 'n'
  ) {
    const chess = getChess();
    if (status.isTerminal) return;
    setMoveError(null);

    const fenBefore = chess.fen();
    const moveNumber = Math.max(1, Number(fenBefore.split(/\s+/)[5] || 1) || 1);

    let played = null;
    try {
      played = chess.move({
        from,
        to,
        ...(promotion ? { promotion } : {}),
      });
    } catch {
      played = null;
    }

    if (!played) {
      setMoveError(
        isIt
          ? 'Mossa non legale in questa posizione.'
          : 'Illegal move in this position.'
      );
      return;
    }

    const fenAfter = chess.fen();
    const nextStatus = getGameStatus(chess, isIt);
    const entry: SessionMoveItem = {
      san: played.san,
      from: played.from,
      to: played.to,
      promotion: played.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
      captured: played.captured,
      color: played.color,
      fenBefore,
      fenAfter,
      moveNumber,
    };

    setMoves((prev) => [...prev, entry]);
    setCurrentFen(fenAfter);
    setTurn(chess.turn());
    setLastMove({ from: played.from, to: played.to });
    setStatus(nextStatus);
    playMoveSound(played.san, played.captured, nextStatus.isTerminal);
  }

  function handleUndoMove() {
    const chess = getChess();
    if (moves.length === 0) return;
    chess.undo();
    const nextMoves = moves.slice(0, -1);
    const prevMove = nextMoves[nextMoves.length - 1];
    setMoves(nextMoves);
    setCurrentFen(chess.fen());
    setTurn(chess.turn());
    setLastMove(prevMove ? { from: prevMove.from, to: prevMove.to } : null);
    setStatus(getGameStatus(chess, isIt));
    setMoveError(null);
  }

  function handleRestartFromInitialFen() {
    const fresh = new Chess(initialMeta.canonicalFen);
    chessRef.current = fresh;
    setMoves([]);
    setCurrentFen(initialMeta.canonicalFen);
    setTurn(initialMeta.firstToMove);
    setLastMove(null);
    setStatus(getGameStatus(fresh, isIt));
    setMoveError(null);
  }

  function handleFinishAndReview() {
    if (moves.length === 0) {
      onAnalyzeInitialFen(initialMeta.canonicalFen);
      return;
    }
    const parsed = buildParsedInputFromCustomSession({
      initialFen: initialMeta.canonicalFen,
      moves: moves.map(({ moveNumber: _ignore, ...raw }) => raw),
      firstToMove: initialMeta.firstToMove,
      lang,
    });
    onFinishAndReview(parsed);
  }

  const turnLabel =
    turn === 'w'
      ? isIt
        ? 'Bianco'
        : 'White'
      : isIt
        ? 'Nero'
        : 'Black';
  const startTurnLabel =
    initialMeta.firstToMove === 'w'
      ? isIt
        ? 'Bianco'
        : 'White'
      : isIt
        ? 'Nero'
        : 'Black';

  return (
    <div className="max-w-[1220px] mx-auto px-4 sm:px-6 py-4 sm:py-5 space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToLobby}
            className="px-3 py-1.5 min-h-[38px] rounded bg-[#262421] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#DAD9D7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isIt ? 'Lobby' : 'Lobby'}</span>
          </button>
          <button
            type="button"
            onClick={() => onEditPosition(initialMeta.canonicalFen)}
            className="px-3 py-1.5 min-h-[38px] rounded bg-[#262421] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#DAD9D7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#81B64C]" />
            <span>{isIt ? 'Modifica posizione' : 'Edit position'}</span>
          </button>
          <div className="pl-1 min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold text-white tracking-tight truncate">
              {isIt ? 'GIOCA LA POSIZIONE COSTRUITA' : 'PLAY BUILT POSITION'}
            </h1>
            <p className="text-[11px] text-[#9E9D9A] truncate">
              {isIt
                ? `Inizia il ${startTurnLabel} · Muovi liberamente entrambi i colori · Nessun bot attivo`
                : `${startTurnLabel} starts · Move both colors freely · No bot active`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="px-2.5 py-1.5 rounded bg-[#21201D] border border-[#3C3A36] text-[11px] font-semibold text-[#BABABA] whitespace-nowrap">
            {isIt ? 'Stile:' : 'Style:'}{' '}
            <strong className="text-white">{boardTheme.name}</strong> ·{' '}
            <strong className="text-white">{pieceSet.name}</strong>
          </span>
          <button
            type="button"
            onClick={handleFinishAndReview}
            className="px-4 py-2 min-h-[40px] rounded bg-[#81B64C] hover:bg-[#95C85E] text-[#142009] text-xs font-extrabold border-b-2 border-[#5D8A32] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <GraduationCap className="w-4 h-4" />
            <span>{isIt ? 'TERMINA E REVISIONA' : 'FINISH & REVIEW'}</span>
          </button>
        </div>
      </div>

      {/* Main Play Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Real Interactive ChessBoard */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="w-full max-w-[600px] space-y-2.5">
            {/* Turn & Status Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#262421] border border-[#3C3A36] rounded px-3 py-2">
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <span
                  className={`w-3.5 h-3.5 rounded-sm border ${
                    turn === 'w'
                      ? 'bg-[#F3F3F2] border-[#6E6B66]'
                      : 'bg-[#1B1917] border-[#81B64C]'
                  }`}
                />
                <span>
                  {status.isTerminal
                    ? isIt
                      ? 'Partita conclusa'
                      : 'Game over'
                    : isIt
                      ? `Tocca al ${turnLabel}`
                      : `${turnLabel} to move`}
                </span>
              </div>
              {status.label && (
                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-extrabold px-2.5 py-1 rounded ${
                    status.isTerminal
                      ? 'bg-[#3A4A2B] text-[#D7F0BC] border border-[#81B64C]/70'
                      : 'bg-amber-950/70 text-amber-200 border border-amber-500/50'
                  }`}
                >
                  {status.isTerminal ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                  <span>{status.label}</span>
                </span>
              )}
            </div>

            {moveError && (
              <div
                role="alert"
                className="rounded border border-red-500/50 bg-red-950/60 px-3 py-2 text-xs text-red-100"
              >
                {moveError}
              </div>
            )}

            {/* Official BioChess Board — mouse & touchscreen, both colors playable, exact Stile */}
            <div className="w-full">
              <ChessBoard
                fen={currentFen}
                orientation={orientation}
                canInteract={!status.isTerminal}
                playerColor={null}
                lastMove={lastMove}
                onMove={handlePlayerMove}
                lang={lang}
              />
            </div>

            {/* Board Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#262421] border border-[#3C3A36] rounded px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={moves.length === 0}
                  onClick={handleUndoMove}
                  className="px-3 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] disabled:opacity-40 text-xs font-bold text-[#F3F3F2] inline-flex items-center gap-1.5"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>{isIt ? 'Annulla mossa' : 'Undo'}</span>
                </button>
                <button
                  type="button"
                  disabled={moves.length === 0}
                  onClick={handleRestartFromInitialFen}
                  className="px-3 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] disabled:opacity-40 text-xs font-bold text-[#DAD9D7] inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isIt ? 'Ricomincia' : 'Restart'}</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
                className="px-3 py-1.5 rounded bg-[#302E2B] hover:bg-[#3C3A36] text-xs font-bold text-[#DAD9D7] inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#81B64C]" />
                <span>{isIt ? 'Ruota scacchiera' : 'Flip board'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Live Move Notation + Finish & Review CTA */}
        <div className="lg:col-span-5 bg-[#262421] border border-[#3C3A36] rounded-md flex flex-col max-h-[680px] overflow-hidden">
          <div className="px-4 py-3 bg-[#21201D] border-b border-[#3C3A36] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-xs font-extrabold tracking-wide text-white uppercase">
                {isIt ? 'Notazione della partita' : 'Game notation'}
              </h2>
              <p className="text-[11px] text-[#9E9D9A]">
                {isIt
                  ? `${moves.length} ${moves.length === 1 ? 'semimossa registrata' : 'semimosse registrate'}`
                  : `${moves.length} ${moves.length === 1 ? 'ply recorded' : 'plies recorded'}`}
              </p>
            </div>
            <span className="text-[11px] font-mono-tabular text-[#BABABA] bg-[#262421] border border-[#3C3A36] px-2 py-1 rounded">
              {isIt ? 'Arrocco' : 'Castle'}: {initialMeta.castling} · ep: {initialMeta.enPassant}
            </span>
          </div>

          {/* Moves Table */}
          <div className="flex-1 overflow-y-auto min-h-[220px]">
            {groupedMoves.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-sm font-bold text-[#E6E5E2]">
                  {isIt
                    ? 'Inizia a muovere i pezzi sulla scacchiera'
                    : 'Start moving pieces on the board'}
                </p>
                <p className="text-xs text-[#9E9D9A] max-w-xs mx-auto">
                  {isIt
                    ? `Tocca al ${turnLabel}. Puoi muovere entrambi i colori con mouse o touchscreen; tutte le mosse vengono registrate e poi analizzate da Stockfish 19.`
                    : `${turnLabel} to move. Move both sides using mouse or touch; every move is recorded for Stockfish 19 review.`}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#2F2D29] font-mono-tabular tabular-nums text-xs">
                {groupedMoves.map((row, rIdx) => (
                  <div
                    key={row.moveNumber}
                    className={`grid grid-cols-12 items-center px-3 py-2 ${
                      rIdx % 2 === 0 ? 'bg-[#262421]' : 'bg-[#2A2825]'
                    }`}
                  >
                    <span className="col-span-2 text-[#8B8987] font-semibold">
                      {row.moveNumber}.
                    </span>
                    <span
                      className={`col-span-5 px-2 py-1 rounded font-bold ${
                        row.white ? 'text-[#F3F3F2]' : 'text-[#6E6B66]'
                      }`}
                    >
                      {row.white ? row.white.san : '...'}
                    </span>
                    <span
                      className={`col-span-5 px-2 py-1 rounded font-bold ${
                        row.black ? 'text-[#F3F3F2]' : 'text-[#6E6B66]'
                      }`}
                    >
                      {row.black ? row.black.san : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Starting & Current FEN Metadata */}
          <div className="px-4 py-3 bg-[#21201D] border-t border-[#3C3A36] space-y-2">
            <div>
              <span className="text-[10px] font-extrabold tracking-wide text-[#81B64C] uppercase block mb-0.5">
                {isIt ? 'FEN iniziale' : 'Starting FEN'}
              </span>
              <p className="text-[11px] font-mono-tabular text-[#BABABA] break-all">
                {initialMeta.canonicalFen}
              </p>
            </div>
            {currentFen !== initialMeta.canonicalFen && (
              <div>
                <span className="text-[10px] font-extrabold tracking-wide text-[#9E9D9A] uppercase block mb-0.5">
                  {isIt ? 'FEN attuale' : 'Current FEN'}
                </span>
                <p className="text-[11px] font-mono-tabular text-[#DAD9D7] break-all">
                  {currentFen}
                </p>
              </div>
            )}
          </div>

          {/* Action Footer */}
          <div className="p-4 bg-[#262421] border-t border-[#3C3A36] space-y-2">
            <button
              type="button"
              onClick={handleFinishAndReview}
              className="w-full py-3 min-h-[46px] rounded bg-[#81B64C] hover:bg-[#95C85E] text-[#142009] text-xs font-extrabold border-b-2 border-[#5D8A32] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <GraduationCap className="w-4 h-4" />
              <span>{isIt ? 'TERMINA E REVISIONA' : 'FINISH & REVIEW'}</span>
            </button>
            <p className="text-[11px] text-[#9E9D9A] text-center">
              {moves.length > 0
                ? isIt
                  ? 'Analizza tutte le mosse giocate partendo dalla FEN costruita con Stockfish 19 e Coach AI.'
                  : 'Analyzes every played move starting from your custom FEN with Stockfish 19 & Coach AI.'
                : isIt
                  ? 'Nessuna mossa giocata: il pulsante aprirà direttamente l’analisi della FEN iniziale.'
                  : 'No moves played yet: clicking will analyze the starting FEN directly.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
