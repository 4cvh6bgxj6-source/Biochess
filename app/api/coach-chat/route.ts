import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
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
  engineInfo?: {
    engineSource?: 'stockfish' | 'fallback';
    analysisDepth?: number;
  };
  playerProfileStats?: {
    gamesAnalyzed: number;
    avgAccuracy: number;
    recentAccuracy: number;
    olderAccuracy?: number;
    winRatePct: number;
    topOpenings: string[];
    avgBlunders: number;
    avgMistakes: number;
  } | null;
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
    playerOpeningAcc?: number;
    playerMiddlegameAcc?: number;
    playerEndgameAcc?: number;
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
  allMovesCompact?: string;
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
  livePositionEval?: {
    fen: string;
    bestMoveSan: string;
    pvSan: string[];
    evalWhiteCp: number;
    mateIn?: number;
    engineSource?: 'stockfish' | 'fallback';
    reachedDepth?: number;
    alternatives?: Array<{
      san: string;
      evalWhiteCp: number;
      mateIn?: number;
      pvSan: string[];
    }>;
  } | null;
  variationContext?: {
    label: string;
    sans: string[];
    stepIndex: number;
  } | null;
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

    const wCastle = chess.getCastlingRights('w');
    const bCastle = chess.getCastlingRights('b');
    const castleStr = [
      wCastle.k || wCastle.q ? `W(${wCastle.k ? 'O-O' : ''}${wCastle.q ? ' O-O-O' : ''})`.trim() : 'W(none)',
      bCastle.k || bCastle.q ? `B(${bCastle.k ? 'O-O' : ''}${bCastle.q ? ' O-O-O' : ''})`.trim() : 'B(none)',
    ].join(', ');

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
              hangingPieces.push(
                `${sqObj.color === 'w' ? 'White' : 'Black'} ${PIECE_LABELS_EN[sqObj.type]} on ${sq} (attacked from ${attackers.join(', ')}, undefended)`
              );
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
      `Castling rights: ${castleStr}`,
      `Material: White ${whiteMat} vs Black ${blackMat} (diff ${whiteMat - blackMat >= 0 ? '+' : ''}${whiteMat - blackMat})`,
      `White pieces: ${whitePieces.join(', ')}`,
      `Black pieces: ${blackPieces.join(', ')}`,
      hangingPieces.length > 0 ? `Undefended attacked pieces: ${hangingPieces.join('; ')}` : 'Undefended attacked pieces: none',
      checks.length > 0 ? `Available checks: ${checks.slice(0, 8).join(', ')}` : 'Available checks: none',
      captures.length > 0 ? `Available captures: ${captures.slice(0, 10).join(', ')}` : 'Available captures: none',
      `Legal moves sample: ${legal.map((m) => m.san).slice(0, 32).join(', ')}`,
    ].join('\n');
  } catch {
    return `FEN: ${fen}`;
  }
}

function extractSanCandidates(text: string): string[] {
  const raw =
    text.match(
      /\b(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8](?:=[QRBN])?[+#]?)\b/g
    ) || [];
  const out: string[] = [];
  for (const t of raw) {
    if (!out.includes(t)) out.push(t);
  }
  return out;
}

function verifyCandidateMovesOnFen(
  fen: string,
  question: string,
  chatHistory: Array<{ role: 'coach' | 'student'; text: string }> = [],
  extraTokens: string[] = []
): string {
  try {
    const ch = new Chess(fen);
    const legal = ch.moves({ verbose: true });
    const qTokens = extractSanCandidates(question);
    const recentCoachTokens = chatHistory
      .filter((h) => h.role === 'coach')
      .slice(-2)
      .flatMap((h) => extractSanCandidates(h.text));

    const combined = Array.from(new Set([...qTokens, ...recentCoachTokens, ...extraTokens]));
    const simLines: string[] = [];
    const checkedMoves = new Set<string>();

    for (const tok of combined) {
      if (simLines.length >= 3) break;
      const base = tok.replace(/[+#?!]+$/g, '').toLowerCase();
      const found = legal.find((m) => m.san.replace(/[+#]+$/g, '').toLowerCase() === base);
      if (!found) {
        if (qTokens.includes(tok) && (/^[KQRBNO]/.test(tok) || tok.includes('+') || tok.includes('x'))) {
          simLines.push(`- Note on "${tok}": NOT legal in the current FEN.`);
        }
        continue;
      }
      if (checkedMoves.has(found.san)) continue;
      checkedMoves.add(found.san);

      const sim = new Chess(fen);
      const played = sim.move({ from: found.from, to: found.to, promotion: found.promotion });
      const oppTurn = sim.turn() === 'w' ? 'White' : 'Black';
      const replies = sim.moves({ verbose: true });

      let checkInfo = sim.isCheckmate()
        ? 'CHECKMATE'
        : sim.inCheck()
          ? 'GIVES CHECK'
          : 'no check';

      if (sim.inCheck()) {
        const oppCol = played.color === 'w' ? 'b' : 'w';
        const board = sim.board();
        let kingSq = '';
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = board[r][c];
            if (p && p.type === 'k' && p.color === oppCol) {
              kingSq = `${'abcdefgh'[c]}${8 - r}`;
            }
          }
        }
        if (kingSq) {
          const direct = sim.attackers(kingSq as Square, played.color).includes(played.to as Square);
          checkInfo += direct
            ? ` (moved ${PIECE_LABELS_EN[played.piece]} on ${played.to} directly attacks ${oppTurn} King on ${kingSq})`
            : ` (discovered check against ${oppTurn} King on ${kingSq})`;
        }
      }

      const captures = replies.filter((r) => Boolean(r.captured)).map((r) => r.san);
      const blocks = replies.filter((r) => !r.captured && r.piece !== 'k').map((r) => r.san);
      const kingMoves = replies.filter((r) => r.piece === 'k' && !r.captured).map((r) => r.san);
      const replySummary = sim.inCheck()
        ? `${replies.length} legal defenses -> Captures: [${captures.join(', ') || 'none'}] | Blocks: [${blocks.join(', ') || 'none'}] | King moves: [${kingMoves.join(', ') || 'none'}]`
        : `${replies.length} legal replies (sample: ${replies.slice(0, 14).map((r) => r.san).join(', ')})`;

      simLines.push(
        `- Candidate move ${played.san} (${played.from}->${played.to}): ${checkInfo} | ${oppTurn} responses: ${replySummary} | Result FEN: ${sim.fen()}`
      );
    }

    return simLines.length > 0 ? simLines.join('\n') : 'None simulated.';
  } catch {
    return 'None simulated.';
  }
}

async function withHardDeadline<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`${label} timed out after ${ms}ms`));
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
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
        timeout: 9800,
        retryOptions: {
          attempts: 1,
        },
      },
    });

    const langCode = (body.lang || 'it').toLowerCase().slice(0, 2);
    const responseLanguage = LANG_NAME_MAP[langCode] || 'Italian';
    const studentColor = body.analysisSummary?.playerColor === 'b' ? 'b' : 'w';
    const studentColorName = studentColor === 'b' ? 'Black' : 'White';
    const boardFacts = body.currentFen ? describeBoardFacts(body.currentFen) : 'No FEN provided.';
    const candidateSims = body.currentFen
      ? verifyCandidateMovesOnFen(
          body.currentFen,
          question,
          body.chatHistory || [],
          body.focusedMove?.bestMoveSan ? [body.focusedMove.bestMoveSan] : []
        )
      : 'None simulated.';

    const engineBadge =
      body.engineInfo?.engineSource === 'stockfish'
        ? `Stockfish 19 WASM (depth ${body.engineInfo.analysisDepth || 12})`
        : `Tactical search (depth ${body.engineInfo?.analysisDepth || 4})`;

    const fmtWhiteEval = (cp: number, mate?: number) => {
      if (typeof mate === 'number' && mate !== 0) {
        return mate > 0 ? `+M${mate} (White mates)` : `-M${Math.abs(mate)} (Black mates)`;
      }
      const p = cp / 100;
      return `${p >= 0 ? '+' : ''}${p.toFixed(2)} White POV`;
    };

    const fmtStudentEval = (cpWhite: number, mate?: number) => {
      const sign = studentColor === 'w' ? 1 : -1;
      if (typeof mate === 'number' && mate !== 0) {
        const sMate = mate * sign;
        return sMate > 0
          ? `Student mates in ${sMate}`
          : `Opponent mates in ${Math.abs(sMate)}`;
      }
      const p = (cpWhite * sign) / 100;
      return `${p >= 0 ? '+' : ''}${p.toFixed(2)} ${studentColorName} POV`;
    };

    const focusedLine = body.focusedMove
      ? `Focused move (ply ${body.focusedMove.ply + 1}, viewing ${body.boardState || 'after_move'}): ${body.focusedMove.moveNumber}${body.focusedMove.color === 'w' ? '.' : '...'} ${body.focusedMove.san} | Class: ${body.focusedMove.classification} | CP Loss: ${body.focusedMove.cpLoss} (${(body.focusedMove.cpLoss / 100).toFixed(2)} pawns) | Best: ${body.focusedMove.bestMoveSan} | Best PV: ${(body.focusedMove.bestPvSan || []).join(' ')} | Played PV: ${(body.focusedMove.playedPvSan || []).join(' ')} | Eval Before: ${fmtWhiteEval(body.focusedMove.evalBeforeWhiteCp, body.focusedMove.mateBefore)} / ${fmtStudentEval(body.focusedMove.evalBeforeWhiteCp, body.focusedMove.mateBefore)} | Eval After: ${fmtWhiteEval(body.focusedMove.evalAfterWhiteCp, body.focusedMove.mateAfter)} / ${fmtStudentEval(body.focusedMove.evalAfterWhiteCp, body.focusedMove.mateAfter)} | Engine Note: ${body.focusedMove.tacticalNote || ''}`
      : 'No specific move focused.';

    const summaryText = body.analysisSummary
      ? `Game (${engineBadge}): ${body.analysisSummary.whiteUsername} (White, ${body.analysisSummary.whiteAccuracy}% acc, ${body.analysisSummary.whiteMistakes} mistakes, ${body.analysisSummary.whiteBlunders} blunders) vs ${body.analysisSummary.blackUsername} (Black, ${body.analysisSummary.blackAccuracy}% acc, ${body.analysisSummary.blackMistakes} mistakes, ${body.analysisSummary.blackBlunders} blunders). Student played ${studentColorName} (ELO ~${body.playerElo || 800}). Opening: ${body.analysisSummary.openingEco} ${body.analysisSummary.openingName}. Result: ${body.analysisSummary.resultLabel}.${
          typeof body.analysisSummary.playerOpeningAcc === 'number'
            ? ` Student Phase Accuracy: Opening ${body.analysisSummary.playerOpeningAcc}%, Middlegame ${body.analysisSummary.playerMiddlegameAcc}%, Endgame ${body.analysisSummary.playerEndgameAcc}%.`
            : ''
        }`
      : '';

    const profileText = body.playerProfileStats
      ? `Student Saved Profile (${body.playerProfileStats.gamesAnalyzed} analyzed games): Avg accuracy ${body.playerProfileStats.avgAccuracy}% | Recent accuracy ${body.playerProfileStats.recentAccuracy}%${typeof body.playerProfileStats.olderAccuracy === 'number' ? ` (earlier ${body.playerProfileStats.olderAccuracy}%)` : ''} | Win rate ${body.playerProfileStats.winRatePct}% | Avg ${body.playerProfileStats.avgBlunders} blunders & ${body.playerProfileStats.avgMistakes} mistakes/game | Top openings: ${body.playerProfileStats.topOpenings.join(', ') || 'various'}.`
      : 'No multi-game saved profile available yet.';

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
            .map(
              (m) =>
                `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san} [${m.classification}${m.bestMoveSan !== m.san ? `, best:${m.bestMoveSan}` : ''}]`
            )
            .join(', ')
        : 'Not available';

    const fullCompactMoves = body.allMovesCompact ? `Full Game Moves:\n${body.allMovesCompact}` : '';

    const historyText =
      body.chatHistory && body.chatHistory.length > 0
        ? body.chatHistory
            .slice(-6)
            .map((h) => `${h.role === 'student' ? 'Student' : 'Coach'}: ${h.text}`)
            .join('\n')
        : 'No prior messages.';

    const quizGuard = body.isQuizActive
      ? 'IMPORTANT: A move-guessing quiz is currently active on the focused position. Unless the student explicitly asks for the solution/best move or why their move was wrong, avoid spoiling the exact best move SAN directly — give concrete tactical hints instead.'
      : '';

    const liveSfBlock = body.livePositionEval
      ? `Authoritative Stockfish 19 Eval for FEN (${body.livePositionEval.fen}): #1 Best Move ${body.livePositionEval.bestMoveSan} | Eval: ${fmtWhiteEval(body.livePositionEval.evalWhiteCp, body.livePositionEval.mateIn)} / ${fmtStudentEval(body.livePositionEval.evalWhiteCp, body.livePositionEval.mateIn)} | Best PV: ${body.livePositionEval.pvSan.join(' ')}${
          body.livePositionEval.alternatives && body.livePositionEval.alternatives.length > 1
            ? ` | #2 Alternative: ${body.livePositionEval.alternatives
                .slice(1, 3)
                .map((a) => `${a.san} (${fmtWhiteEval(a.evalWhiteCp, a.mateIn)}, PV: ${a.pvSan.slice(0, 4).join(' ')})`)
                .join(' ; ')}`
            : ''
        }`
      : '';

    const variationBlock = body.variationContext
      ? `Active Variation Preview: ${body.variationContext.label} (${body.variationContext.sans.join(' ')}, currently at step ${body.variationContext.stepIndex})`
      : '';

    const systemInstruction = `You are a Grandmaster Chess Coach inside BioChess Game Review.
CRITICAL COACHING RULES:
1. Read and answer DIRECTLY and SPECIFICALLY the exact question the student asked. NEVER ignore their question, NEVER reply with a generic list of moves or boilerplate game recap.
2. Distinguish clearly between:
   - Follow-up questions about a move/check previously discussed in Recent Conversation (e.g. "Why is Qa5+ check?", "What are White's legal replies?", "What is the best reply and why?", "What if I play another move?", "Explain more simply"): stay on the exact topic and move from Recent Conversation + Verified Tactical Simulations + Authoritative Stockfish 19 Eval.
   - Theoretical / conceptual chess questions (e.g. "what is the difference between a mistake and an inaccuracy?"): answer the general chess concept clearly with simple examples, WITHOUT forcing unrelated comments about the current move.
   - Questions about the focused move (e.g. "why is this move wrong?", "what was the best move?", "why is it a blunder?"): explain the Stockfish classification, centipawn loss, concrete tactical/positional consequence from the FEN, best alternative, and main PV line.
   - Positional plan questions (e.g. "how can I improve in this position?"): explain the best concrete plan and piece coordination from the current FEN and Stockfish continuation.
3. Always respond in ${responseLanguage}, in a clear, natural, warm coaching voice tailored to ~${body.playerElo || 800} ELO. When asked to simplify ("non ho capito", "più semplicemente"), drop jargon and explain in plain, everyday terms.
4. Ground every tactical and positional claim strictly in the provided Stockfish 19 evaluations, Verified Tactical Simulations, Legal moves sample, full move sequence, and FEN board facts. Whenever Authoritative Stockfish 19 Eval is provided, you MUST name its exact "#1 Best Move" (and its exact evaluation/PV) as the best move/reply — NEVER substitute a different move as "the best move"; you may only cite other moves as secondary alternatives. Never invent pieces, squares, or illegal replies. If a user asks about a move marked NOT legal in the Verified Tactical Simulations, state clearly that it is illegal here.
5. Maintain natural conversation flow using Recent Conversation and do not repeat boilerplate the student already heard.
6. Format chess moves in standard algebraic notation with **bold** (e.g. **Nf3**, **14... Qf6**, **Qa5+**) and keep responses crisp, insightful, and focused (2-5 sentences or a compact bullet breakdown when listing legal replies/options).
${quizGuard}`;

    const userPrompt = [
      summaryText,
      profileText,
      focusedLine,
      variationBlock,
      `Board Snapshot Facts:\n${boardFacts}`,
      `Verified Tactical Simulations:\n${candidateSims}`,
      liveSfBlock,
      `Key Moments in Game:\n${keyMomentsText}`,
      `Moves Window Around Focus:\n${recentMovesText}`,
      fullCompactMoves,
      `Recent Conversation:\n${historyText}`,
      `Student's Exact Question:\n${question}`,
    ]
      .filter(Boolean)
      .join('\n\n');

    const callModel = async (
      model: 'gemini-4-hydrogen' | 'gemini-3.5-flash-lite',
      deadlineMs: number
    ) => {
      const interaction = await withHardDeadline(
        ai.interactions.create(
          {
            model,
            input: userPrompt,
            system_instruction: systemInstruction,
            ...(model === 'gemini-4-hydrogen'
              ? { generation_config: { thinking_level: 'low' as const } }
              : {}),
            store: false,
          },
          {
            retries: { strategy: 'none' },
            timeout_ms: deadlineMs,
          }
        ),
        deadlineMs + 300,
        model
      );
      return (interaction.output_text || '').trim();
    };

    let replyText = '';
    let usedModel = 'gemini-4-hydrogen';
    let lastErr: unknown = null;

    try {
      replyText = await callModel('gemini-4-hydrogen', 9500);
    } catch (primaryErr) {
      lastErr = primaryErr;
      const errInfo = primaryErr as { status?: number; statusCode?: number; message?: string };
      console.warn(
        `[BioChess][coach-chat] Primary model gemini-4-hydrogen unavailable (${errInfo?.status || errInfo?.statusCode || 'err'}), trying gemini-3.5-flash-lite:`,
        errInfo?.message || primaryErr
      );
      try {
        usedModel = 'gemini-3.5-flash-lite';
        replyText = await callModel('gemini-3.5-flash-lite', 3500);
        lastErr = null;
      } catch (secondaryErr) {
        lastErr = secondaryErr;
      }
    }

    if (!replyText) {
      const errObj = lastErr as { status?: number; statusCode?: number; message?: string } | null;
      return NextResponse.json(
        {
          ok: false,
          fallback: true,
          errorCode: errObj?.status || errObj?.statusCode || 'EMPTY_OR_FAILED',
          errorMessage: errObj?.message || 'AI response empty',
        },
        { status: 200 }
      );
    }

    return NextResponse.json({ ok: true, model: usedModel, message: replyText }, { status: 200 });
  } catch (err) {
    const errObj = err as { status?: number; statusCode?: number; message?: string };
    console.warn('[BioChess][coach-chat] Gemini error, falling back to local coach engine:', errObj?.message || err);
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        errorCode: errObj?.status || errObj?.statusCode || 'INTERNAL_ERROR',
        errorMessage: errObj?.message || 'Unexpected error',
      },
      { status: 200 }
    );
  }
}
