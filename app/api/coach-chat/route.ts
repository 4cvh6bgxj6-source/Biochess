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
  pgn?: string;
  isQuizActive?: boolean;
  stream?: boolean;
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

type CoachModel = 'gemini-helium' | 'gemini-3.5-flash-lite';
type QuestionIntent = 'conceptual' | 'followup' | 'game_overview' | 'position_tactical';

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

const SAN_TOKEN_RE =
  /\b(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8](?:=[QRBN])?[+#]?)\b/g;

// Reuse a singleton GoogleGenAI client across requests for HTTP keep-alive connection pooling.
let cachedAiClient: { apiKey: string; client: GoogleGenAI } | null = null;

function getGeminiClient(apiKey: string): GoogleGenAI {
  if (cachedAiClient && cachedAiClient.apiKey === apiKey) {
    return cachedAiClient.client;
  }
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
      timeout: 22000,
      retryOptions: {
        attempts: 1,
      },
    },
  });
  cachedAiClient = { apiKey, client };
  return client;
}

function extractSanCandidates(text: string): string[] {
  const raw = text.match(SAN_TOKEN_RE) || [];
  const out: string[] = [];
  for (const t of raw) {
    if (!out.includes(t)) out.push(t);
  }
  return out;
}

function classifyQuestionIntent(
  question: string,
  hasBoardContext: boolean,
  hasHistory: boolean,
  hasFocusedMove: boolean
): QuestionIntent {
  const q = question.toLowerCase().trim();
  const qTokens = extractSanCandidates(question);
  const wordCount = q.split(/\s+/).filter(Boolean).length;

  const asksAboutCurrentPos =
    /\b(qui|questa|questo|mossa|posizione|scacchiera|fen|pgn|linea|variante|miglior|alternativ|rispost|blunder|mistake|inaccuracy|brilliant|great|tricky|excellent|good|best|move|position|board|here|this|line|variation|reply|stockfish|errore|scacco|minacci|sacrific|pezzo appeso|attacc|difes|piano|cosa succede|e se|migliorar)\b/i.test(
      q
    );

  const isPureConcept =
    /(?:^|\s)(?:cos['’]è|cos e|cosa è|cosa sono|che cos['’]è|che cosa è|differenza tra|come funzion\w*|come si gioc\w*|regol[ae]|what is|what are|difference between|how does|explain the concept|define|significa|vuol dire)(?=\s|$|[?!.,;:])/i.test(
      q
    ) &&
    qTokens.length === 0 &&
    !/(?:^|\s)(?:qui|questa posizione|questa mossa|here|this position|this move|nel mio|nella mia|in questa|in my|in this)(?=\s|$|[?!.,;:])/i.test(
      q
    );

  if (isPureConcept) {
    return 'conceptual';
  }

  const isGeneralOverview =
    /(?:^|\s)(?:riassumi|riepilogo|come ho giocato|punti deboli|punti forti|dove posso migliorare|statistiche|apertura della partita|summary|recap|how did i play|strengths|weaknesses|key moments|momenti decisivi|momenti chiave|overall)(?=\s|$|[?!.,;:])/i.test(
      q
    ) &&
    qTokens.length === 0 &&
    !/(?:^|\s)(?:questa mossa|this move|qui|here)(?=\s|$|[?!.,;:])/i.test(q);

  if (isGeneralOverview) {
    return 'game_overview';
  }

  const isFollowUp =
    hasHistory &&
    wordCount <= 8 &&
    (/(?:^|\s)(?:semplic\w*|non ho capito|chiar\w*|breve|esempio|approfond\w*|dettagli\w*|altro|altre|e poi|e dopo|quindi|perché|perche|come mai|simpler|simply|more simply|shorter|example|why|and then|what else|elaborate|details|ok|sì|si|no|davvero)(?=\s|$|[?!.,;:])/i.test(
      q
    ) ||
      wordCount <= 4);

  if (isFollowUp && qTokens.length === 0) {
    return 'followup';
  }

  if (!hasBoardContext && !hasFocusedMove && qTokens.length === 0 && !asksAboutCurrentPos) {
    return 'conceptual';
  }

  return 'position_tactical';
}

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
      wCastle.k || wCastle.q
        ? `W(${wCastle.k ? 'O-O' : ''}${wCastle.q ? ' O-O-O' : ''})`.trim()
        : 'W(none)',
      bCastle.k || bCastle.q
        ? `B(${bCastle.k ? 'O-O' : ''}${bCastle.q ? ' O-O-O' : ''})`.trim()
        : 'B(none)',
    ].join(', ');

    const board = chess.board();
    const whitePieces: string[] = [];
    const blackPieces: string[] = [];
    const hangingPieces: string[] = [];
    const threatenedValueTargets: string[] = [];
    let whiteMat = 0;
    let blackMat = 0;

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sqObj = board[r][c];
        if (!sqObj) continue;
        const sq = `${'abcdefgh'[c]}${8 - r}` as Square;
        const label = `${sqObj.type.toUpperCase()}@${sq}`;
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
            const sideName = sqObj.color === 'w' ? 'W' : 'B';
            if (defenders.length === 0) {
              hangingPieces.push(
                `${sideName} ${PIECE_LABELS_EN[sqObj.type]}@${sq} (undefended, atk: ${attackers.join(',')})`
              );
            } else {
              let minAtkVal = 99;
              let minAtkSq = '';
              for (const aSq of attackers) {
                const ap = chess.get(aSq);
                if (ap && PIECE_VALUES[ap.type] < minAtkVal && ap.type !== 'k') {
                  minAtkVal = PIECE_VALUES[ap.type];
                  minAtkSq = aSq;
                }
              }
              if (minAtkVal < PIECE_VALUES[sqObj.type]) {
                threatenedValueTargets.push(
                  `${sideName} ${PIECE_LABELS_EN[sqObj.type]}@${sq} attacked by cheaper piece at ${minAtkSq}`
                );
              }
            }
          }
        }
      }
    }

    const legal = chess.moves({ verbose: true });
    const checks = legal
      .filter((m) => m.san.includes('+') || m.san.includes('#'))
      .map((m) => m.san);
    const captures = legal.filter((m) => Boolean(m.captured)).map((m) => m.san);
    const promotions = legal.filter((m) => Boolean(m.promotion)).map((m) => m.san);

    const lines = [
      `FEN: ${fen}`,
      `To move: ${turn}${statusFlags.length > 0 ? ` (${statusFlags.join(', ')})` : ''} | Castling: ${castleStr} | Material: W${whiteMat} vs B${blackMat} (${whiteMat - blackMat >= 0 ? '+' : ''}${whiteMat - blackMat})`,
      `White: ${whitePieces.join(' ')}`,
      `Black: ${blackPieces.join(' ')}`,
      hangingPieces.length > 0
        ? `Hanging/undefended attacked: ${hangingPieces.slice(0, 6).join('; ')}`
        : 'Hanging/undefended attacked: none',
    ];
    if (threatenedValueTargets.length > 0) {
      lines.push(`Higher-value targets attacked: ${threatenedValueTargets.slice(0, 5).join('; ')}`);
    }
    if (checks.length > 0) lines.push(`Checks: ${checks.slice(0, 8).join(', ')}`);
    if (captures.length > 0) lines.push(`Captures: ${captures.slice(0, 10).join(', ')}`);
    if (promotions.length > 0) lines.push(`Promotions: ${promotions.slice(0, 4).join(', ')}`);
    lines.push(`Legal sample (${legal.length} total): ${legal.map((m) => m.san).slice(0, 28).join(', ')}`);
    return lines.join('\n');
  } catch {
    return `FEN: ${fen}`;
  }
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

    const combined = Array.from(new Set([...qTokens, ...extraTokens, ...recentCoachTokens]));
    const simLines: string[] = [];
    const checkedMoves = new Set<string>();

    for (const tok of combined) {
      if (simLines.length >= 4) break;
      const base = tok.replace(/[+#?!]+$/g, '').toLowerCase();
      const found = legal.find((m) => m.san.replace(/[+#]+$/g, '').toLowerCase() === base);
      if (!found) {
        if (qTokens.includes(tok) && (/^[KQRBNO]/.test(tok) || tok.includes('+') || tok.includes('x'))) {
          simLines.push(`- "${tok}": NOT legal in current FEN.`);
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
        : sim.isStalemate()
          ? 'STALEMATE'
          : sim.inCheck()
            ? 'CHECK'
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
            ? ` (${PIECE_LABELS_EN[played.piece]}@${played.to} attacks ${oppTurn} King@${kingSq})`
            : ` (discovered vs ${oppTurn} King@${kingSq})`;
        }
      }

      const movedPieceHanging =
        played.piece !== 'k' &&
        sim.attackers(played.to as Square, sim.turn()).length > 0 &&
        sim.attackers(played.to as Square, played.color).length === 0;
      const capTag = played.captured
        ? `captures ${PIECE_LABELS_EN[played.captured]}${movedPieceHanging ? ' (leaves capturer undefended/sacrifice?)' : ''}`
        : movedPieceHanging
          ? 'piece lands undefended & attacked'
          : '';

      const captures = replies.filter((r) => Boolean(r.captured)).map((r) => r.san);
      const blocks = replies.filter((r) => !r.captured && r.piece !== 'k').map((r) => r.san);
      const kingMoves = replies.filter((r) => r.piece === 'k' && !r.captured).map((r) => r.san);
      const replySummary = sim.inCheck()
        ? `${replies.length} defenses [cap: ${captures.join(',') || '-'} | blk: ${blocks.join(',') || '-'} | K: ${kingMoves.join(',') || '-'}]`
        : `${replies.length} replies (sample: ${replies.slice(0, 10).map((r) => r.san).join(', ')})`;

      simLines.push(
        `- ${played.san} (${played.from}->${played.to}): ${checkInfo}${capTag ? ` | ${capTag}` : ''} | ${oppTurn}: ${replySummary}`
      );
    }

    return simLines.length > 0 ? simLines.join('\n') : '';
  } catch {
    return '';
  }
}

function buildSystemInstruction(
  responseLanguage: string,
  playerElo: number,
  intent: QuestionIntent,
  isQuizActive: boolean
): string {
  const levelGuide =
    playerElo < 900
      ? `Tailor to a beginner (~${playerElo} ELO): simple concrete language, minimal jargon, clear board ideas.`
      : playerElo < 1500
        ? `Tailor to an intermediate player (~${playerElo} ELO): explain concrete tactics, threats, and practical plans clearly.`
        : `Tailor to an advanced player (~${playerElo} ELO): be sharp, concise, and highlight subtle tactical/positional nuances.`;

  const lengthGuide =
    intent === 'conceptual'
      ? 'Keep it crisp and natural (2-5 sentences or up to 3 short bullets with concrete examples). Do NOT drag in unrelated moves from the current game.'
      : intent === 'followup'
        ? 'Answer the follow-up directly and concisely (1-4 sentences). Do NOT repeat boilerplate the student already heard. If asked to simplify, drop jargon immediately.'
        : 'Be direct, natural, and crisp (2-5 sentences, or tight bullets when comparing moves/legal defenses). Match depth to the question.';

  const core = `You are a real, sharp, warm Grandmaster Chess Coach inside BioChess.
Language: ALWAYS reply in ${responseLanguage}.
${levelGuide}
${lengthGuide}

STRICT RULES:
1. Answer the EXACT question asked directly — never give generic game recaps or repetitive boilerplate.
2. Stockfish 19 is the authoritative source of truth for evaluations, best moves, PVs, and move classifications. NEVER invent moves, squares, evaluations, or illegal replies. Whenever Authoritative Stockfish 19 Eval is provided, its "#1 Best Move" IS the best move — never contradict it or rename another move as best.
3. Explain move classifications accurately based on the real Stockfish data:
   - **Brilliant (!!)**: sound sacrifice or extraordinary hidden resource maintaining or winning advantage.
   - **Great (!)**: only/critical move clearly outperforming the 2nd-best option.
   - **Best (★)**: Stockfish's #1 top choice.
   - **Excellent**: nearly equal to #1 (tiny centipawn loss).
   - **Good**: solid playable move with modest loss.
   - **Tricky (!?)**: poses a real practical tactical problem/trap requiring a precise reply (while not Stockfish's #1).
   - **Inaccuracy (?!)**: slight slip giving up noticeable edge.
   - **Mistake (?)**: clear tactical or positional error losing significant ground.
   - **Blunder (??)**: severe error dropping a piece, winning advantage, or walking into mate.
4. Double-check piece geometry: White pawns advance/capture UP toward rank 8; Black pawns advance/capture DOWN toward rank 1; Kings can never step onto attacked squares. If a candidate move is marked NOT legal, say so plainly.
5. Maintain natural conversation flow from Recent Conversation without repeating earlier wording.
6. Write chess moves in bold standard algebraic notation (e.g. **Nf3**, **14... Qf6**, **Qxf7#**).`;

  if (isQuizActive) {
    return `${core}\nQUIZ GUARD: A move-guessing quiz is active. Unless the student explicitly asks for the solution/best move or why their move failed, give concrete tactical hints without revealing the exact best move SAN.`;
  }
  return core;
}

function buildUserPrompt(body: CoachChatRequestBody, intent: QuestionIntent, question: string): string {
  const studentColor = body.analysisSummary?.playerColor === 'b' ? 'b' : 'w';
  const studentColorName = studentColor === 'b' ? 'Black' : 'White';
  const sign = studentColor === 'w' ? 1 : -1;

  const fmtWhiteEval = (cp: number, mate?: number) => {
    if (typeof mate === 'number' && mate !== 0) {
      return mate > 0 ? `+M${mate} (W mates)` : `-M${Math.abs(mate)} (B mates)`;
    }
    const p = cp / 100;
    return `${p >= 0 ? '+' : ''}${p.toFixed(2)} W`;
  };

  const fmtStudentEval = (cpWhite: number, mate?: number) => {
    if (typeof mate === 'number' && mate !== 0) {
      const sMate = mate * sign;
      return sMate > 0 ? `Student mates in ${sMate}` : `Opp mates in ${Math.abs(sMate)}`;
    }
    const p = (cpWhite * sign) / 100;
    return `${p >= 0 ? '+' : ''}${p.toFixed(2)} ${studentColorName}`;
  };

  const historyLines =
    body.chatHistory && body.chatHistory.length > 0
      ? body.chatHistory
          .slice(intent === 'conceptual' ? -4 : -8)
          .map((h) => `${h.role === 'student' ? 'Student' : 'Coach'}: ${h.text.slice(0, 420)}`)
          .join('\n')
      : '';

  if (intent === 'conceptual') {
    return [
      historyLines ? `Recent Conversation:\n${historyLines}` : '',
      `Student Question:\n${question}`,
    ]
      .filter(Boolean)
      .join('\n\n');
  }

  const parts: string[] = [];

  if (body.analysisSummary) {
    const eng =
      body.engineInfo?.engineSource === 'stockfish'
        ? `Stockfish 19 d${body.engineInfo.analysisDepth || 12}`
        : `Search d${body.engineInfo?.analysisDepth || 4}`;
    const s = body.analysisSummary;
    parts.push(
      `Game (${eng}): ${s.whiteUsername} (W ${s.whiteAccuracy}% acc, ${s.whiteMistakes}M/${s.whiteBlunders}B) vs ${s.blackUsername} (B ${s.blackAccuracy}% acc, ${s.blackMistakes}M/${s.blackBlunders}B) | Student=${studentColorName} | ${s.openingEco} ${s.openingName} | Result: ${s.resultLabel}${
        typeof s.playerOpeningAcc === 'number'
          ? ` | Phases O:${s.playerOpeningAcc}% M:${s.playerMiddlegameAcc}% E:${s.playerEndgameAcc}%`
          : ''
      }`
    );
  }

  if (intent === 'game_overview' && body.playerProfileStats) {
    const p = body.playerProfileStats;
    parts.push(
      `Profile (${p.gamesAnalyzed} games): avg ${p.avgAccuracy}%, recent ${p.recentAccuracy}%${
        typeof p.olderAccuracy === 'number' ? ` (prev ${p.olderAccuracy}%)` : ''
      }, win ${p.winRatePct}%, avg ${p.avgBlunders}B/${p.avgMistakes}M, openings: ${p.topOpenings.join(', ') || 'various'}`
    );
  }

  if (body.focusedMove) {
    const f = body.focusedMove;
    parts.push(
      `Focused Move (ply ${f.ply + 1}, viewing ${body.boardState || 'after_move'}): ${f.moveNumber}${f.color === 'w' ? '.' : '...'} ${f.san} | Class: ${f.classification} | Loss: ${f.cpLoss}cp (${(f.cpLoss / 100).toFixed(2)}) | Best: ${f.bestMoveSan} | Best PV: ${(f.bestPvSan || []).join(' ')} | Played PV: ${(f.playedPvSan || []).join(' ')} | Eval: ${fmtWhiteEval(f.evalBeforeWhiteCp, f.mateBefore)} -> ${fmtWhiteEval(f.evalAfterWhiteCp, f.mateAfter)} (${fmtStudentEval(f.evalAfterWhiteCp, f.mateAfter)})${f.tacticalNote ? ` | Note: ${f.tacticalNote}` : ''}`
    );
  }

  if (body.variationContext) {
    parts.push(
      `Active Variation: ${body.variationContext.label} (${body.variationContext.sans.join(' ')}, step ${body.variationContext.stepIndex})`
    );
  }

  if (body.livePositionEval) {
    const le = body.livePositionEval;
    const altStr =
      le.alternatives && le.alternatives.length > 1
        ? ` | Alternatives: ${le.alternatives
            .slice(1, 3)
            .map((a) => `${a.san} (${fmtWhiteEval(a.evalWhiteCp, a.mateIn)}, PV: ${a.pvSan.slice(0, 4).join(' ')})`)
            .join('; ')}`
        : '';
    parts.push(
      `Authoritative Stockfish 19 Eval for FEN (${le.fen}): #1 Best Move ${le.bestMoveSan} | Eval: ${fmtWhiteEval(le.evalWhiteCp, le.mateIn)} / ${fmtStudentEval(le.evalWhiteCp, le.mateIn)} | PV: ${le.pvSan.join(' ')}${altStr}`
    );
  }

  if (intent === 'position_tactical' || (intent === 'followup' && body.currentFen)) {
    if (body.currentFen) {
      parts.push(`Board Facts:\n${describeBoardFacts(body.currentFen)}`);
      const sims = verifyCandidateMovesOnFen(
        body.currentFen,
        question,
        body.chatHistory || [],
        [
          ...(body.focusedMove?.bestMoveSan ? [body.focusedMove.bestMoveSan] : []),
          ...(body.livePositionEval?.bestMoveSan ? [body.livePositionEval.bestMoveSan] : []),
        ]
      );
      if (sims) {
        parts.push(`Verified Candidate Moves:\n${sims}`);
      }
    }
  }

  if (intent === 'game_overview' || (intent === 'position_tactical' && !body.focusedMove)) {
    if (body.keyMoments && body.keyMoments.length > 0) {
      parts.push(
        `Key Moments: ${body.keyMoments
          .map(
            (m) =>
              `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san} (${m.classification}, -${(m.cpLoss / 100).toFixed(1)}, best:${m.bestMoveSan})`
          )
          .join(' | ')}`
      );
    }
  }

  if (intent !== 'followup') {
    if (body.recentMoves && body.recentMoves.length > 0) {
      parts.push(
        `Nearby Moves: ${body.recentMoves
          .map(
            (m) =>
              `${m.moveNumber}${m.color === 'w' ? '.' : '...'} ${m.san}[${m.classification}${m.bestMoveSan !== m.san ? `,best:${m.bestMoveSan}` : ''}]`
          )
          .join(', ')}`
      );
    }
    if (body.allMovesCompact && (intent === 'game_overview' || /pgn|partita|apertura|opening|game/i.test(question))) {
      parts.push(`Game Moves: ${body.allMovesCompact.slice(0, 1200)}`);
    } else if (body.pgn && /pgn/i.test(question)) {
      parts.push(`PGN: ${body.pgn.slice(0, 1200)}`);
    }
  }

  if (historyLines) {
    parts.push(`Recent Conversation:\n${historyLines}`);
  }

  parts.push(`Student Question:\n${question}`);
  return parts.join('\n\n');
}

function extractInteractionText(interaction: {
  output_text?: string;
  steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
}): string {
  if (interaction.output_text && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  return (interaction.steps || [])
    .filter((s) => s.type === 'model_output')
    .flatMap((s) => s.content || [])
    .filter((c): c is { type: 'text'; text: string } => c.type === 'text' && typeof c.text === 'string')
    .map((c) => c.text)
    .join('')
    .trim();
}

function createDeadlineSignal(parentSignal: AbortSignal | undefined, timeoutMs: number): {
  signal: AbortSignal;
  clear: () => void;
} {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new Error(`Request timed out after ${timeoutMs}ms`));
  }, timeoutMs);
  const onParentAbort = () => controller.abort(parentSignal?.reason);
  if (parentSignal) {
    if (parentSignal.aborted) {
      controller.abort(parentSignal.reason);
    } else {
      parentSignal.addEventListener('abort', onParentAbort, { once: true });
    }
  }
  return {
    signal: controller.signal,
    clear: () => {
      clearTimeout(timer);
      parentSignal?.removeEventListener('abort', onParentAbort);
    },
  };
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

  const wantsStream =
    body.stream === true || (req.headers.get('accept') || '').includes('text/event-stream');

  const ai = getGeminiClient(apiKey);
  const langCode = (body.lang || 'it').toLowerCase().slice(0, 2);
  const responseLanguage = LANG_NAME_MAP[langCode] || 'Italian';
  const playerElo = typeof body.playerElo === 'number' && Number.isFinite(body.playerElo)
    ? body.playerElo
    : 800;
  const intent = classifyQuestionIntent(
    question,
    Boolean(body.currentFen || body.livePositionEval),
    Boolean(body.chatHistory && body.chatHistory.length > 0),
    Boolean(body.focusedMove)
  );
  const systemInstruction = buildSystemInstruction(
    responseLanguage,
    playerElo,
    intent,
    Boolean(body.isQuizActive)
  );
  const userPrompt = buildUserPrompt(body, intent, question);

  const primaryTimeoutMs = intent === 'conceptual' || intent === 'followup' ? 9500 : 13000;
  const fallbackTimeoutMs = 8000;

  if (wantsStream) {
    const encoder = new TextEncoder();
    const sseStream = new ReadableStream({
      async start(controller) {
        const sendEvent = (payload: Record<string, unknown>) => {
          if (req.signal.aborted) return;
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
          } catch {
            // Stream closed by client
          }
        };

        const runStreamModel = async (model: CoachModel, timeoutMs: number): Promise<string> => {
          const deadline = createDeadlineSignal(req.signal, timeoutMs);
          let emitted = '';
          let sentMeta = false;
          try {
            const stream = await ai.interactions.create(
              {
                model,
                input: userPrompt,
                system_instruction: systemInstruction,
                ...(model === 'gemini-helium'
                  ? { generation_config: { thinking_level: 'minimal' as const } }
                  : {}),
                stream: true,
                store: false,
              },
              {
                retries: { strategy: 'none' },
                timeout_ms: timeoutMs,
                signal: deadline.signal,
              }
            );

            for await (const event of stream) {
              if (req.signal.aborted) break;
              if (
                event.event_type === 'step.delta' &&
                event.delta.type === 'text' &&
                event.delta.text
              ) {
                if (!sentMeta) {
                  sentMeta = true;
                  sendEvent({ type: 'meta', model, intent });
                }
                emitted += event.delta.text;
                sendEvent({ type: 'delta', text: event.delta.text });
              }
            }
            return emitted.trim();
          } catch (err) {
            // If we already streamed partial text, keep what we have instead of mixing two models.
            if (emitted.trim().length > 0) {
              return emitted.trim();
            }
            throw err;
          } finally {
            deadline.clear();
          }
        };

        let usedModel: CoachModel = 'gemini-helium';
        let finalText = '';
        let lastErr: unknown = null;

        try {
          finalText = await runStreamModel('gemini-helium', primaryTimeoutMs);
        } catch (primaryErr) {
          lastErr = primaryErr;
          if (!req.signal.aborted) {
            const errInfo = primaryErr as { status?: number; statusCode?: number; message?: string };
            console.info(
              `[BioChess][coach-chat] Primary model gemini-helium unavailable (${errInfo?.status || errInfo?.statusCode || 'timeout'}), trying gemini-3.5-flash-lite:`,
              errInfo?.message || primaryErr
            );
            try {
              usedModel = 'gemini-3.5-flash-lite';
              finalText = await runStreamModel('gemini-3.5-flash-lite', fallbackTimeoutMs);
              lastErr = null;
            } catch (secondaryErr) {
              lastErr = secondaryErr;
              const secInfo = secondaryErr as { status?: number; statusCode?: number; message?: string };
              console.warn(
                `[BioChess][coach-chat] Fallback model gemini-3.5-flash-lite unavailable (${secInfo?.status || secInfo?.statusCode || 'err'}):`,
                secInfo?.message || secondaryErr
              );
            }
          }
        }

        if (finalText) {
          sendEvent({ type: 'done', model: usedModel, intent, text: finalText });
        } else if (!req.signal.aborted) {
          const errObj = lastErr as { status?: number; statusCode?: number; message?: string } | null;
          sendEvent({
            type: 'fallback',
            errorCode: errObj?.status || errObj?.statusCode || 'EMPTY_OR_FAILED',
            errorMessage: errObj?.message || 'AI response empty',
          });
        }

        try {
          controller.close();
        } catch {
          // already closed
        }
      },
    });

    return new Response(sseStream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  }

  // Non-streaming JSON mode (kept for backward compatibility)
  const callModel = async (model: CoachModel, deadlineMs: number) => {
    const deadline = createDeadlineSignal(req.signal, deadlineMs);
    try {
      const interaction = await ai.interactions.create(
        {
          model,
          input: userPrompt,
          system_instruction: systemInstruction,
          ...(model === 'gemini-helium'
            ? { generation_config: { thinking_level: 'minimal' as const } }
            : {}),
          store: false,
        },
        {
          retries: { strategy: 'none' },
          timeout_ms: deadlineMs,
          signal: deadline.signal,
        }
      );
      return extractInteractionText(interaction);
    } finally {
      deadline.clear();
    }
  };

  let replyText = '';
  let usedModel: CoachModel = 'gemini-helium';
  let lastErr: unknown = null;

  try {
    replyText = await callModel('gemini-helium', primaryTimeoutMs);
  } catch (primaryErr) {
    lastErr = primaryErr;
    const errInfo = primaryErr as { status?: number; statusCode?: number; message?: string };
    console.info(
      `[BioChess][coach-chat] Primary model gemini-helium unavailable (${errInfo?.status || errInfo?.statusCode || 'timeout'}), trying gemini-3.5-flash-lite:`,
      errInfo?.message || primaryErr
    );
    try {
      usedModel = 'gemini-3.5-flash-lite';
      replyText = await callModel('gemini-3.5-flash-lite', fallbackTimeoutMs);
      lastErr = null;
    } catch (secondaryErr) {
      lastErr = secondaryErr;
      const secInfo = secondaryErr as { status?: number; statusCode?: number; message?: string };
      console.warn(
        `[BioChess][coach-chat] Fallback model gemini-3.5-flash-lite unavailable (${secInfo?.status || secInfo?.statusCode || 'err'}):`,
        secInfo?.message || secondaryErr
      );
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

  return NextResponse.json(
    { ok: true, model: usedModel, intent, message: replyText },
    { status: 200 }
  );
}
