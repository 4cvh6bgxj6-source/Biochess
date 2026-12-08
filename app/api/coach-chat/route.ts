import { NextResponse } from 'next/server';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { Chess } from 'chess.js';
import type { PieceSymbol, Square } from 'chess.js';

export const runtime = 'nodejs';

interface CoachChatRequestBody {
  question?: string;
  lang?: string;
  playerElo?: number;
  boardState?: 'before_move' | 'after_move';
  currentFen?: string;
  isQuizActive?: boolean;
  analysisSummary?: {
    whiteUsername: string;
    blackUsername: string;
    playerColor: 'w' | 'b';
    openingEco: string;
    openingName: string;
    resultLabel: string;
    whiteAccuracy: number;
    blackAccuracy: number;
    whiteMistakes: number;
    whiteBlunders: number;
    blackMistakes: number;
    blackBlunders: number;
  };
  focusedMove?: {
    ply: number;
    moveNumber: number;
    color: 'w' | 'b';
    san: string;
    bestMoveSan: string;
    classification: string;
    cpLoss: number;
    evalBeforeWhiteCp: number;
    evalAfterWhiteCp: number;
    mateBefore?: number;
    mateAfter?: number;
    bestPvSan?: string[];
    playedPvSan?: string[];
    tacticalNote?: string;
  } | null;
  recentMoves?: Array<{
    moveNumber: number;
    color: 'w' | 'b';
    san: string;
    classification: string;
    bestMoveSan: string;
    cpLoss: number;
  }>;
  keyMoments?: Array<{
    ply: number;
    moveNumber: number;
    color: 'w' | 'b';
    san: string;
    bestMoveSan: string;
    classification: string;
    cpLoss: number;
  }>;
  chatHistory?: Array<{
    role: 'coach' | 'student';
    text: string;
  }>;
}

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const PIECE_LABELS_EN: Record<PieceSymbol, string> = {
  p: 'Pawn',
  n: 'Knight',
  b: 'Bishop',
  r: 'Rook',
  q: 'Queen',
  k: 'King',
};

const LANG_NAME_MAP: Record<string, string> = {
  it: 'Italian',
  en: 'English',
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  pt: 'Portuguese',
  ru: 'Russian',
  zh: 'Chinese (Simplified)',
  ja: 'Japanese',
  ko: 'Korean',
  ar: 'Arabic',
};

function describeBoardFacts(fen: string): string {
  try {
    const chess = new Chess(fen);
    const turn = chess.turn() === 'w' ? 'White' : 'Black';
    const statusFlags: string[] = [];
    if (chess.isCheckmate()) statusFlags.push('checkmate');
    else if (chess.inCheck()) statusFlags.push('in check');
    if (chess.isStalemate()) statusFlags.push('stalemate');
    if (chess.isDraw()) statusFlags.push('draw');

    const board = chess.board();
    const whitePieces: string[] = [];
    const blackPieces: string[] = [];
    const hangingPieces: string[] = [];
    let whiteMat = 0;
    let blackMat = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sqObj = board[r][c];
        if (!sqObj) continue;
        const sq = `${'abcdefgh'[c]}${8 - r}` as Square;
        const label = `${sqObj.color === 'w' ? 'W' : 'B'} ${PIECE_LABELS_EN[sqObj.type]}@${sq}`;
        if (sqObj.color === 'w') {
          whitePieces.push(label);
          whiteMat += PIECE_VALUES[sqObj.type];
        } else {
          blackPieces.push(label);
          blackMat += PIECE_VALUES[sqObj.type];
        }

        if (sqObj.type !== 'k') {
          const opp = sqObj.color === 'w' ? 'b' : 'w';
          const attackers = chess.attackers(sq, opp);
          if (attackers.length > 0) {
            const defenders = chess.attackers(sq, sqObj.color);
            if (defenders.length === 0) {
              hangingPieces.push(`${sqObj.color === 'w' ? 'White' : 'Black'} ${PIECE_LABELS_EN[sqObj.type]} on ${sq} (attacked from ${attackers.join(', ')}, undefended)`);
            }
          }
        }
      }
    }

    const legal = chess.moves({ verbose: true });
    const checks = legal.filter((m) => m.san.includes('+') || m.san.includes('#')).map((m) => m.san);
    const captures = legal.filter((m) => Boolean(m.captured)).map((m) => m.san);

    return [
      `FEN: ${fen}`,
      `Side to move: ${turn}${statusFlags.length > 0 ? ` (${statusFlags.join(', ')})` : ''}`,
      `Material: White ${whiteMat} vs Black ${blackMat} (diff ${whiteMat - blackMat >= 0 ? '+' : ''}${whiteMat - blackMat})`,
      `White pieces: ${whitePieces.join(', ')}`,
      `Black pieces: ${blackPieces.join(', ')}`,
      hangingPieces.length > 0 ? `Undefended attacked pieces: ${hangingPieces.join('; ')}` : 'Undefended attacked pieces: none',
      checks.length > 0 ? `Available checks: ${checks.slice(0, 8).join(', ')}` : 'Available checks: none',
      captures.length > 0 ? `Available captures: ${captures.slice(0, 10).join(', ')}` : 'Available captures: none',
      `Legal moves sample: ${legal.slice(0, 18).map((m) => m.san).join(', ')}`,
    ].join('\n');
  } catch {
    return `FEN: ${fen}`;
  }
}

export async function POST(req: Request) {
  let body: CoachChatRequestBody;
  try {
    body = (await req.json()) as CoachChatRequestBody;
  } catch {
    return NextResponse.json({ ok: false, fallback: true }, { status: 200 });
  }

  const question = typeof body.question === 'string' ? body.question.trim() : '';
  if (!question) {
    return NextResponse.json({ ok: false, fallback: true }, { status: 200 });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({ ok: false, fallback: true }, { status: 200 });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const langCode = (body.lang || 'it').toLowerCase().slice(0, 2);
    const responseLanguage = LANG_NAME_MAP[langCode] || 'Italian';
    const studentColorName = body.analysisSummary?.playerColor === 'b' ? 'Black' : 'White';
    const boardFacts = body.currentFen ? describeBoardFacts(body.currentFen) : 'No FEN provided.';

    const focusedLine = body.focusedMove
      ? `Focused move (ply ${body.focusedMove.ply + 1}, viewing ${body.boardState || 'after_move'}): ${body.focusedMove.moveNumber}${body.focusedMove.color === 'w' ? '.' : '...'} ${body.focusedMove.san} | Class: ${body.focusedMove.classification} | CP Loss: ${body.focusedMove.cpLoss} | Best: ${body.focusedMove.bestMoveSan} | Best PV: ${(body.focusedMove.bestPvSan || []).join(' ')} | Played PV: ${(body.focusedMove.playedPvSan || []).join(' ')} | Eval Before: ${body.focusedMove.evalBeforeWhiteCp}cp${body.focusedMove.mateBefore ? ` (M${body.focusedMove.mateBefore})` : ''} | Eval After: ${body.focusedMove.evalAfterWhiteCp}cp${body.focusedMove.mateAfter ? ` (M${body.focusedMove.mateAfter})` : ''} | Engine Note: ${body.focusedMove.tacticalNote || ''}`
      : 'No specific move focused.';

    const summaryText = body.analysisSummary
      ? `Game: ${body.analysisSummary.whiteUsername} (White, ${body.analysisSummary.whiteAccuracy}% acc, ${body.analysisSummary.whiteMistakes} mistakes, ${body.analysisSummary.whiteBlunders} blunders) vs ${body.analysisSummary.blackUsername} (Black, ${body.analysisSummary.blackAccuracy}% acc, ${body.analysisSummary.blackMistakes} mistakes, ${body.analysisSummary.blackBlunders} blunders). Student played ${studentColorName} (ELO ~${body.playerElo || 800}). Opening: ${body.analysisSummary.openingEco} ${body.analysisSummary.openingName}. Result: ${body.analysisSummary.resultLabel}.`
      : '';

    const keyMomentsText =
      body.keyMoments && body.keyMoments.length > 0
        ? body.keyMoments
            .map(
              (m) =>
                `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san} (${m.classification}, -${(m.cpLoss / 100).toFixed(1)}, best: ${m.bestMoveSan})`
            )
            .join(' | ')
        : 'None';

    const recentMovesText =
      body.recentMoves && body.recentMoves.length > 0
        ? body.recentMoves
            .map((m) => `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san} [${m.classification}${m.bestMoveSan !== m.san ? `, best:${m.bestMoveSan}` : ''}]`)
            .join(', ')
        : 'Not available';

    const historyText =
      body.chatHistory && body.chatHistory.length > 0
        ? body.chatHistory
            .slice(-6)
            .map((h) => `${h.role === 'student' ? 'Student' : 'Coach'}: ${h.text}`)
            .join('\n')
        : 'No prior messages.';

    const quizGuard = body.isQuizActive
      ? 'IMPORTANT: A move-guessing quiz is currently active on the focused position. Unless the student explicitly asks for the solution/best move, do NOT reveal the exact best move SAN directly — give helpful hints instead.'
      : '';

    const systemInstruction = `You are a Grandmaster Chess Coach inside BioChess Game Review.
CRITICAL RULES:
1. Answer DIRECTLY and SPECIFICALLY the exact question the student asked. NEVER ignore the user's question or give a generic move recap when they asked something else.
2. Always respond in ${responseLanguage}, matching a clear, encouraging, accurate coaching tone tailored to ~${body.playerElo || 800} ELO.
3. Ground every tactical claim strictly in the provided FEN board state, piece locations, engine evaluations, and move list. Never hallucinate pieces, squares, or illegal moves.
4. Use **bold** sparingly for key chess moves (SAN), squares, or key takeaways. Keep answers focused, concrete, and concise (around 2-5 sentences unless a deeper explanation is explicitly requested).
${quizGuard}`;

    const userPrompt = `${summaryText}

${focusedLine}

Board Snapshot Facts:
${boardFacts}

Key Moments in Game:
${keyMomentsText}

Moves Window Around Focus:
${recentMovesText}

Recent Conversation:
${historyText}

Student's Exact Question:
${question}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: userPrompt,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const replyText = (response.text || '').trim();
    if (!replyText) {
      return NextResponse.json({ ok: false, fallback: true }, { status: 200 });
    }

    return NextResponse.json({ ok: true, message: replyText }, { status: 200 });
  } catch (err) {
    console.warn('[BioChess][coach-chat] Gemini error, falling back to local coach engine:', err);
    return NextResponse.json({ ok: false, fallback: true }, { status: 200 });
  }
}
