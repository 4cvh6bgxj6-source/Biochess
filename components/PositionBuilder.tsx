'use client';

import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eraser,
  GraduationCap,
  Hand,
  Play,
  RotateCcw,
  RotateCw,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import {
  boardMapToFen,
  fenToBoardMap,
  sanitizeCastlingRights,
  validateAndNormalizeFen,
  type BoardPieceMap,
  type BoardPieceSpec,
  type CastlingRightsSpec,
} from '@/lib/game-analyzer';
import type { PieceColor } from '@/lib/types';
import { normalizeUiLang } from '@/lib/i18n';
import { useBoardStyle } from './BoardThemeContext';
import { ChessPiece } from './ChessPiece';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;
const PIECE_ORDER: Array<BoardPieceSpec['type']> = ['k', 'q', 'r', 'b', 'n', 'p'];

const PIECE_LABELS_IT: Record<BoardPieceSpec['type'], string> = {
  k: 'Re',
  q: 'Donna',
  r: 'Torre',
  b: 'Alfiere',
  n: 'Cavallo',
  p: 'Pedone',
};

const PIECE_LABELS_EN: Record<BoardPieceSpec['type'], string> = {
  k: 'King',
  q: 'Queen',
  r: 'Rook',
  b: 'Bishop',
  n: 'Knight',
  p: 'Pawn',
};

type ToolSelection =
  | { kind: 'move' }
  | { kind: 'erase' }
  | { kind: 'place'; color: PieceColor; type: BoardPieceSpec['type'] };

interface DragPayload {
  source: 'palette' | 'board';
  color: PieceColor;
  type: BoardPieceSpec['type'];
  fromSquare?: string;
}

export interface PositionBuilderProps {
  initialFen?: string;
  lang: string;
  isAnalyzing?: boolean;
  onAnalyzeFen: (fen: string) => void;
  onPlayFen: (fen: string) => void;
  onCancel: () => void;
}

export function PositionBuilder({
  initialFen,
  lang,
  isAnalyzing = false,
  onAnalyzeFen,
  onPlayFen,
  onCancel,
}: PositionBuilderProps) {
  const isIt = normalizeUiLang(lang) === 'it';
  const { boardTheme, pieceSet } = useBoardStyle();

  const initialParsed = useMemo(
    () => fenToBoardMap(initialFen && initialFen.trim() ? initialFen : START_FEN),
    [initialFen]
  );

  const [pieces, setPieces] = useState<BoardPieceMap>(initialParsed.pieces);
  const [turn, setTurn] = useState<PieceColor>(initialParsed.turn);
  const [castling, setCastling] = useState<CastlingRightsSpec>(initialParsed.castling);
  const [enPassant, setEnPassant] = useState<string>(initialParsed.enPassant);
  const [halfmove] = useState<number>(initialParsed.halfmove);
  const [fullmove] = useState<number>(initialParsed.fullmove);

  const [orientation, setOrientation] = useState<PieceColor>('w');
  const [tool, setTool] = useState<ToolSelection>({ kind: 'move' });
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [hoverSquare, setHoverSquare] = useState<string | null>(null);
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const droppedOnBoardRef = useRef<boolean>(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiedFen, setCopiedFen] = useState<boolean>(false);

  const effectiveCastling = useMemo(
    () => sanitizeCastlingRights(pieces, castling),
    [pieces, castling]
  );

  const generatedFen = useMemo(
    () =>
      boardMapToFen(pieces, {
        turn,
        castling: effectiveCastling,
        enPassant,
        halfmove,
        fullmove,
      }),
    [pieces, turn, effectiveCastling, enPassant, halfmove, fullmove]
  );

  const liveValidation = useMemo(
    () => validateAndNormalizeFen(generatedFen, lang),
    [generatedFen, lang]
  );

  const displayRanks = useMemo(
    () => (orientation === 'w' ? [...RANKS] : [...RANKS].reverse()),
    [orientation]
  );
  const displayFiles = useMemo(
    () => (orientation === 'w' ? [...FILES] : [...FILES].reverse()),
    [orientation]
  );

  const pieceLabels = isIt ? PIECE_LABELS_IT : PIECE_LABELS_EN;

  const canEnableCastling = useMemo(() => {
    const hasWK = pieces.e1?.color === 'w' && pieces.e1?.type === 'k';
    const hasBK = pieces.e8?.color === 'b' && pieces.e8?.type === 'k';
    return {
      K: hasWK && pieces.h1?.color === 'w' && pieces.h1?.type === 'r',
      Q: hasWK && pieces.a1?.color === 'w' && pieces.a1?.type === 'r',
      k: hasBK && pieces.h8?.color === 'b' && pieces.h8?.type === 'r',
      q: hasBK && pieces.a8?.color === 'b' && pieces.a8?.type === 'r',
    };
  }, [pieces]);

  function placePieceOnSquare(square: string, piece: BoardPieceSpec, fromSquare?: string) {
    setSubmitError(null);
    setPieces((prev) => {
      const next: BoardPieceMap = { ...prev };
      if (fromSquare && fromSquare !== square) {
        delete next[fromSquare];
      }
      next[square] = { type: piece.type, color: piece.color };
      return next;
    });
  }

  function removePieceFromSquare(square: string) {
    setSubmitError(null);
    setPieces((prev) => {
      if (!prev[square]) return prev;
      const next: BoardPieceMap = { ...prev };
      delete next[square];
      return next;
    });
    if (selectedSquare === square) {
      setSelectedSquare(null);
    }
  }

  function handleSquareClick(square: string) {
    setSubmitError(null);

    if (tool.kind === 'erase') {
      removePieceFromSquare(square);
      return;
    }

    if (tool.kind === 'place') {
      placePieceOnSquare(square, { color: tool.color, type: tool.type });
      setSelectedSquare(null);
      return;
    }

    // Move tool: click piece to select, click destination to move/replace
    if (selectedSquare) {
      if (selectedSquare === square) {
        setSelectedSquare(null);
        return;
      }
      const moving = pieces[selectedSquare];
      if (moving) {
        placePieceOnSquare(square, moving, selectedSquare);
        setSelectedSquare(null);
        return;
      }
      setSelectedSquare(null);
    }

    if (pieces[square]) {
      setSelectedSquare(square);
    }
  }

  function handleSquareContextMenu(e: React.MouseEvent, square: string) {
    e.preventDefault();
    removePieceFromSquare(square);
  }

  function handlePaletteDragStart(
    e: React.DragEvent,
    color: PieceColor,
    type: BoardPieceSpec['type']
  ) {
    const payload: DragPayload = { source: 'palette', color, type };
    setDragPayload(payload);
    droppedOnBoardRef.current = false;
    setTool({ kind: 'place', color, type });
    setSelectedSquare(null);
    try {
      e.dataTransfer.setData('application/json', JSON.stringify(payload));
      e.dataTransfer.effectAllowed = 'copy';
    } catch {
      // ignore transfer limitations
    }
  }

  function handleBoardPieceDragStart(e: React.DragEvent, square: string, piece: BoardPieceSpec) {
    const payload: DragPayload = {
      source: 'board',
      color: piece.color,
      type: piece.type,
      fromSquare: square,
    };
    setDragPayload(payload);
    droppedOnBoardRef.current = false;
    setSelectedSquare(square);
    try {
      e.dataTransfer.setData('application/json', JSON.stringify(payload));
      e.dataTransfer.effectAllowed = 'move';
    } catch {
      // ignore transfer limitations
    }
  }

  function handleSquareDragOver(e: React.DragEvent, square: string) {
    e.preventDefault();
    if (hoverSquare !== square) {
      setHoverSquare(square);
    }
    try {
      e.dataTransfer.dropEffect = dragPayload?.source === 'palette' ? 'copy' : 'move';
    } catch {
      // ignore
    }
  }

  function handleSquareDrop(e: React.DragEvent, targetSquare: string) {
    e.preventDefault();
    e.stopPropagation();
    setHoverSquare(null);
    droppedOnBoardRef.current = true;

    let payload: DragPayload | null = dragPayload;
    if (!payload) {
      try {
        const raw = e.dataTransfer.getData('application/json');
        if (raw) payload = JSON.parse(raw) as DragPayload;
      } catch {
        payload = null;
      }
    }

    if (payload) {
      if (payload.source === 'board' && payload.fromSquare) {
        if (payload.fromSquare !== targetSquare) {
          placePieceOnSquare(
            targetSquare,
            { color: payload.color, type: payload.type },
            payload.fromSquare
          );
        }
      } else {
        placePieceOnSquare(targetSquare, { color: payload.color, type: payload.type });
      }
    }
    setSelectedSquare(null);
    setDragPayload(null);
  }

  function handleBoardDragEnd() {
    if (dragPayload?.source === 'board' && dragPayload.fromSquare && !droppedOnBoardRef.current) {
      // Piece dragged off the board: remove it cleanly
      removePieceFromSquare(dragPayload.fromSquare);
    }
    setHoverSquare(null);
    setDragPayload(null);
    droppedOnBoardRef.current = false;
  }

  function handleClearBoard() {
    setPieces({});
    setSelectedSquare(null);
    setEnPassant('-');
    setCastling({ K: false, Q: false, k: false, q: false });
    setSubmitError(null);
  }

  function handleResetStartingPosition() {
    const start = fenToBoardMap(START_FEN);
    setPieces(start.pieces);
    setTurn('w');
    setCastling({ K: true, Q: true, k: true, q: true });
    setEnPassant('-');
    setSelectedSquare(null);
    setSubmitError(null);
  }

  function handleToggleCastling(key: keyof CastlingRightsSpec) {
    if (!canEnableCastling[key]) return;
    setCastling((prev) => ({ ...prev, [key]: !prev[key] }));
    setSubmitError(null);
  }

  async function handleCopyFen() {
    try {
      await navigator.clipboard.writeText(generatedFen);
      setCopiedFen(true);
      window.setTimeout(() => setCopiedFen(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  }

  function handleSubmitAnalyze() {
    const check = validateAndNormalizeFen(generatedFen, lang);
    if (!check.ok) {
      setSubmitError(check.error);
      return;
    }
    setSubmitError(null);
    onAnalyzeFen(check.fen);
  }

  function handleSubmitPlay() {
    const check = validateAndNormalizeFen(generatedFen, lang);
    if (!check.ok) {
      setSubmitError(check.error);
      return;
    }
    setSubmitError(null);
    onPlayFen(check.fen);
  }

  const pieceCount = Object.keys(pieces).length;

  return (
    <div className="max-w-[1180px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 min-h-[40px] rounded bg-[#262421] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#DAD9D7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isIt ? 'Indietro' : 'Back'}</span>
          </button>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
              {isIt ? 'COSTRUISCI POSIZIONE' : 'BUILD POSITION'}
            </h1>
            <p className="text-xs text-[#9E9D9A]">
              {isIt
                ? 'Seleziona o trascina i pezzi, scegli chi muove per primo e poi premi GIOCA o ANALIZZA CON COACH.'
                : 'Click or drag pieces, choose who moves first, then click PLAY or ANALYZE WITH COACH.'}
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
            onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}
            className="px-3 py-2 min-h-[38px] rounded bg-[#262421] hover:bg-[#3C3A36] border border-[#3C3A36] text-xs font-bold text-[#DAD9D7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#81B64C]" />
            <span>{isIt ? 'Ruota scacchiera' : 'Flip board'}</span>
          </button>
        </div>
      </div>

      {/* Main Editor Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Interactive Board + Theme Sync */}
        <div className="lg:col-span-7 flex flex-col items-center">
          <div className="w-full max-w-[580px] space-y-2.5">
            {/* Black Palette above board */}
            <div className="bg-[#262421] border border-[#3C3A36] rounded-md p-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#BABABA] px-1.5 shrink-0">
                {isIt ? 'Nero' : 'Black'}
              </span>
              <div className="grid grid-cols-6 gap-1.5 flex-1">
                {PIECE_ORDER.map((type) => {
                  const isActive =
                    tool.kind === 'place' && tool.color === 'b' && tool.type === type;
                  return (
                    <button
                      key={`b-${type}`}
                      type="button"
                      draggable
                      onDragStart={(e) => handlePaletteDragStart(e, 'b', type)}
                      onDragEnd={() => {
                        setDragPayload(null);
                        setHoverSquare(null);
                      }}
                      onClick={() => {
                        setTool(isActive ? { kind: 'move' } : { kind: 'place', color: 'b', type });
                        setSelectedSquare(null);
                      }}
                      title={`${isIt ? 'Nero' : 'Black'} — ${pieceLabels[type]}`}
                      aria-label={`${isIt ? 'Posiziona' : 'Place'} ${pieceLabels[type]} ${isIt ? 'nero' : 'black'}`}
                      className={`h-12 rounded border flex items-center justify-center p-1 transition-colors cursor-grab active:cursor-grabbing ${
                        isActive
                          ? 'bg-[#3A4A2B] border-[#81B64C] ring-1 ring-[#81B64C]'
                          : 'bg-[#302E2B] hover:bg-[#3C3A36] border-[#3C3A36]'
                      }`}
                    >
                      <ChessPiece type={type} color="b" className="w-9 h-9" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chessboard reusing exact BioChess theme & piece graphics */}
            <div
              className="relative w-full aspect-square rounded overflow-hidden border-2 border-[#3C3A36] shadow-lg select-none"
              onDragOver={(e) => e.preventDefault()}
            >
              <div className="grid grid-cols-8 grid-rows-8 w-full h-full">
                {displayRanks.map((rankChar, rIdx) =>
                  displayFiles.map((fileChar, fIdx) => {
                    const square = `${fileChar}${rankChar}`;
                    const fileIndex = FILES.indexOf(fileChar);
                    const rankNum = Number(rankChar);
                    const isLight = (fileIndex + rankNum) % 2 === 1;
                    const piece = pieces[square];
                    const isSelected = selectedSquare === square;
                    const isHovered = hoverSquare === square;

                    const squareColor = isSelected
                      ? isLight
                        ? boardTheme.highlightLight
                        : boardTheme.highlightDark
                      : isLight
                        ? boardTheme.light
                        : boardTheme.dark;

                    const squareTexture = !isSelected
                      ? isLight
                        ? boardTheme.lightTexture
                        : boardTheme.darkTexture
                      : undefined;

                    const coordColor = isLight ? boardTheme.dark : boardTheme.light;
                    const showRank = fIdx === 0;
                    const showFile = rIdx === 7;

                    return (
                      <div
                        key={square}
                        role="button"
                        tabIndex={0}
                        aria-label={`${isIt ? 'Casella' : 'Square'} ${square}${piece ? ` (${piece.color === 'w' ? (isIt ? 'Bianco' : 'White') : isIt ? 'Nero' : 'Black'} ${pieceLabels[piece.type]})` : ''}`}
                        onClick={() => handleSquareClick(square)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleSquareClick(square);
                          }
                        }}
                        onContextMenu={(e) => handleSquareContextMenu(e, square)}
                        onDragOver={(e) => handleSquareDragOver(e, square)}
                        onDragLeave={() => {
                          if (hoverSquare === square) setHoverSquare(null);
                        }}
                        onDrop={(e) => handleSquareDrop(e, square)}
                        style={{
                          backgroundColor: squareColor,
                          backgroundImage: squareTexture,
                          backgroundSize: boardTheme.id === 'sand' ? '12px 12px' : undefined,
                        }}
                        className={`relative flex items-center justify-center w-full h-full focus:outline-none ${
                          isHovered ? 'ring-2 sm:ring-3 ring-inset ring-white/80' : ''
                        } ${tool.kind === 'erase' && piece ? 'cursor-not-allowed' : tool.kind === 'place' ? 'cursor-copy' : 'cursor-pointer'}`}
                      >
                        {showRank && (
                          <span
                            style={{ color: coordColor }}
                            className="absolute top-0.5 left-1 text-[10px] font-bold leading-none pointer-events-none select-none"
                          >
                            {rankChar}
                          </span>
                        )}
                        {showFile && (
                          <span
                            style={{ color: coordColor }}
                            className="absolute bottom-0.5 right-1 text-[10px] font-bold leading-none pointer-events-none select-none"
                          >
                            {fileChar}
                          </span>
                        )}

                        {piece && (
                          <div
                            draggable
                            onDragStart={(e) => handleBoardPieceDragStart(e, square, piece)}
                            onDragEnd={handleBoardDragEnd}
                            className="w-[86%] h-[86%] flex items-center justify-center cursor-grab active:cursor-grabbing"
                          >
                            <ChessPiece type={piece.type} color={piece.color} className="w-full h-full" />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* White Palette below board */}
            <div className="bg-[#262421] border border-[#3C3A36] rounded-md p-2 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#F3F3F2] px-1.5 shrink-0">
                {isIt ? 'Bianco' : 'White'}
              </span>
              <div className="grid grid-cols-6 gap-1.5 flex-1">
                {PIECE_ORDER.map((type) => {
                  const isActive =
                    tool.kind === 'place' && tool.color === 'w' && tool.type === type;
                  return (
                    <button
                      key={`w-${type}`}
                      type="button"
                      draggable
                      onDragStart={(e) => handlePaletteDragStart(e, 'w', type)}
                      onDragEnd={() => {
                        setDragPayload(null);
                        setHoverSquare(null);
                      }}
                      onClick={() => {
                        setTool(isActive ? { kind: 'move' } : { kind: 'place', color: 'w', type });
                        setSelectedSquare(null);
                      }}
                      title={`${isIt ? 'Bianco' : 'White'} — ${pieceLabels[type]}`}
                      aria-label={`${isIt ? 'Posiziona' : 'Place'} ${pieceLabels[type]} ${isIt ? 'bianco' : 'white'}`}
                      className={`h-12 rounded border flex items-center justify-center p-1 transition-colors cursor-grab active:cursor-grabbing ${
                        isActive
                          ? 'bg-[#3A4A2B] border-[#81B64C] ring-1 ring-[#81B64C]'
                          : 'bg-[#302E2B] hover:bg-[#3C3A36] border-[#3C3A36]'
                      }`}
                    >
                      <ChessPiece type={type} color="w" className="w-9 h-9" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Controls, Turn Selector, FEN Preview & Analyze */}
        <div className="lg:col-span-5 bg-[#262421] border border-[#3C3A36] rounded-md p-4 sm:p-5 space-y-5">
          {/* Active Tool Bar */}
          <div className="space-y-2">
            <p className="text-[11px] font-extrabold tracking-wide text-[#9E9D9A] uppercase">
              {isIt ? 'Strumenti' : 'Tools'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setTool({ kind: 'move' });
                  setSelectedSquare(null);
                }}
                className={`px-3 py-2.5 rounded border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  tool.kind === 'move'
                    ? 'bg-[#3A4A2B] border-[#81B64C] text-white'
                    : 'bg-[#21201D] border-[#3C3A36] text-[#BABABA] hover:text-white'
                }`}
              >
                <Hand className="w-3.5 h-3.5" />
                <span>{isIt ? 'Sposta pezzi' : 'Move pieces'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTool({ kind: 'erase' });
                  setSelectedSquare(null);
                }}
                className={`px-3 py-2.5 rounded border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  tool.kind === 'erase'
                    ? 'bg-red-950/70 border-red-500/70 text-red-200'
                    : 'bg-[#21201D] border-[#3C3A36] text-[#BABABA] hover:text-white'
                }`}
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>{isIt ? 'Rimuovi pezzo' : 'Erase piece'}</span>
              </button>
            </div>
            <p className="text-[11px] text-[#8B8987]">
              {isIt
                ? 'Suggerimento: puoi anche rimuovere un pezzo con tasto destro sulla casella o trascinandolo fuori dalla scacchiera.'
                : 'Tip: right-click any piece or drag it off the board to remove it.'}
            </p>
          </div>

          {/* Board Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleClearBoard}
              className="px-3 py-2.5 min-h-[42px] rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#45433E] text-xs font-extrabold text-[#F3F3F2] inline-flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5 text-[#EB6150]" />
              <span>{isIt ? 'CANCELLA TAVOLA' : 'CLEAR BOARD'}</span>
            </button>
            <button
              type="button"
              onClick={handleResetStartingPosition}
              className="px-3 py-2.5 min-h-[42px] rounded bg-[#302E2B] hover:bg-[#3C3A36] border border-[#45433E] text-xs font-bold text-[#DAD9D7] inline-flex items-center justify-center gap-1.5"
            >
              <RotateCw className="w-3.5 h-3.5 text-[#81B64C]" />
              <span>{isIt ? 'Posizione iniziale' : 'Starting pos'}</span>
            </button>
          </div>

          {/* Side to Move */}
          <div className="space-y-2 pt-1 border-t border-[#33302C]">
            <p className="text-xs font-extrabold tracking-wide text-white pt-2">
              {isIt ? 'CHI MUOVE PER PRIMO?' : 'WHO MOVES FIRST?'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setTurn('w');
                  setSubmitError(null);
                }}
                className={`px-3 py-2.5 rounded border text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors ${
                  turn === 'w'
                    ? 'bg-[#F3F3F2] text-[#21201D] border-[#F3F3F2]'
                    : 'bg-[#21201D] text-[#BABABA] border-[#3C3A36] hover:text-white'
                }`}
              >
                <span className="w-3 h-3 rounded-sm bg-[#F3F3F2] border border-[#4A4742]" />
                <span>{isIt ? 'Bianco' : 'White'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTurn('b');
                  setSubmitError(null);
                }}
                className={`px-3 py-2.5 rounded border text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-colors ${
                  turn === 'b'
                    ? 'bg-[#1B1917] text-white border-[#81B64C] ring-1 ring-[#81B64C]'
                    : 'bg-[#21201D] text-[#BABABA] border-[#3C3A36] hover:text-white'
                }`}
              >
                <span className="w-3 h-3 rounded-sm bg-[#1B1917] border border-[#6E6B66]" />
                <span>{isIt ? 'Nero' : 'Black'}</span>
              </button>
            </div>
          </div>

          {/* Optional Castling & En Passant */}
          <div className="space-y-2.5 pt-2 border-t border-[#33302C]">
            <p className="text-[11px] font-extrabold tracking-wide text-[#9E9D9A] uppercase">
              {isIt ? 'Diritti di arrocco & En passant' : 'Castling & En passant'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['K', isIt ? 'B: O-O' : 'W: O-O'],
                  ['Q', isIt ? 'B: O-O-O' : 'W: O-O-O'],
                  ['k', isIt ? 'N: O-O' : 'B: O-O'],
                  ['q', isIt ? 'N: O-O-O' : 'B: O-O-O'],
                ] as const
              ).map(([key, label]) => {
                const allowed = canEnableCastling[key];
                const active = allowed && effectiveCastling[key];
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={!allowed}
                    onClick={() => handleToggleCastling(key)}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors ${
                      active
                        ? 'bg-[#3A4A2B] border-[#81B64C] text-[#D7F0BC]'
                        : 'bg-[#21201D] border-[#3C3A36] text-[#9E9D9A]'
                    } disabled:opacity-35 disabled:cursor-not-allowed`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="pb-enpassant" className="text-[#9E9D9A] font-semibold shrink-0">
                En passant:
              </label>
              <select
                id="pb-enpassant"
                value={enPassant}
                onChange={(e) => {
                  setEnPassant(e.target.value);
                  setSubmitError(null);
                }}
                className="bg-[#21201D] border border-[#3C3A36] focus:border-[#81B64C] outline-none rounded px-2 py-1 text-xs font-mono-tabular text-white"
              >
                <option value="-">{isIt ? 'Nessuno (-)' : 'None (-)'}</option>
                {(turn === 'w' ? ['6'] : ['3']).flatMap((rk) =>
                  FILES.map((f) => (
                    <option key={`${f}${rk}`} value={`${f}${rk}`}>
                      {`${f}${rk}`}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Live FEN Preview */}
          <div className="space-y-1.5 pt-2 border-t border-[#33302C]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold tracking-wide text-[#9E9D9A] uppercase">
                {isIt ? `FEN generata (${pieceCount} pezzi)` : `Generated FEN (${pieceCount} pieces)`}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyFen()}
                className="px-2 py-1 rounded bg-[#302E2B] hover:bg-[#3C3A36] text-[10px] font-bold text-[#DAD9D7] inline-flex items-center gap-1"
              >
                {copiedFen ? <Check className="w-3 h-3 text-[#81B64C]" /> : <Copy className="w-3 h-3" />}
                <span>{copiedFen ? (isIt ? 'Copiata' : 'Copied') : isIt ? 'Copia' : 'Copy'}</span>
              </button>
            </div>
            <div className="p-2.5 rounded bg-[#21201D] border border-[#3C3A36] text-[11px] font-mono-tabular text-[#E6E5E2] break-all">
              {generatedFen}
            </div>
          </div>

          {/* Validation Feedback */}
          {(submitError || !liveValidation.ok) && (
            <div
              role="alert"
              className="rounded border border-red-500/50 bg-red-950/60 px-3 py-2.5 text-xs text-red-100 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" />
              <span>{submitError || (!liveValidation.ok ? liveValidation.error : '')}</span>
            </div>
          )}

          {/* Primary Actions */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={handleSubmitPlay}
              className="w-full py-3 min-h-[48px] rounded bg-[#81B64C] hover:bg-[#95C85E] disabled:opacity-50 text-[#142009] text-sm font-extrabold border-b-2 border-[#5D8A32] inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{isIt ? 'GIOCA' : 'PLAY'}</span>
            </button>
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={handleSubmitAnalyze}
              className="w-full py-2.5 min-h-[44px] rounded bg-[#3A4A2B] hover:bg-[#465A33] disabled:opacity-50 text-white text-xs font-extrabold border border-[#81B64C]/70 inline-flex items-center justify-center gap-2 transition-colors"
            >
              <GraduationCap className="w-4 h-4 text-[#A9DC76]" />
              <span>{isIt ? 'ANALIZZA CON COACH' : 'ANALYZE WITH COACH'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
