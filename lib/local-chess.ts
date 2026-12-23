'use client';

import { Chess, type Square } from 'chess.js';
import {
  BOT_DEFINITIONS,
  TIME_CONTROLS,
  type BotId,
  type ChatMessage,
  type ColorPref,
  type GameMove,
  type GameState,
  type GameStatus,
  type PieceColor,
  type SavedGameReview,
  type TimeControlId,
} from './types';
import {
  chooseBotMove,
  evaluatePlayedMove,
  getBotGreeting,
  getBotMoveComment,
  getBotQualityReaction,
} from './chess-bot';
import { getLocalizedBotDrawReply } from './bot-dialogue';
import {
  buildChessWithHistory,
  buildDrawAcceptedMsg,
  buildDrawAgreedReason,
  buildDrawDeclinedMsg,
  buildDrawOfferMsg,
  buildResignedEndReason,
  buildTimeoutEndReason,
  computeMoveOutcome,
  makeEntityId,
} from './firestore-chess';
import { buildSafePgnFromMoves } from './game-analyzer';
import { normalizeUiLang, type SupportedUiLang } from './i18n';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const OFFLINE_REVIEWS_KEY = 'biochess_offline_reviews_v1';
const GUEST_PUZZLES_KEY = 'biochess_guest_solved_puzzles_v1';

export interface OfflineUiCopy {
  playOfflineBtn: string;
  offlineGuestUsername: string;
  onlinePvpRequiresLogin: string;
  illegalMoveError: string;
  timeExpiredError: string;
  gameEndedError: string;
}

const OFFLINE_COPY: Record<SupportedUiLang, OfflineUiCopy> = {
  it: {
    playOfflineBtn: 'Gioca offline (Bot & Dummy)',
    offlineGuestUsername: 'Ospite',
    onlinePvpRequiresLogin: 'Accedi con Google per sfidare giocatori online.',
    illegalMoveError: 'Mossa non valida.',
    timeExpiredError: 'Tempo scaduto.',
    gameEndedError: 'Partita già conclusa.',
  },
  en: {
    playOfflineBtn: 'Play offline (Bots & Dummy)',
    offlineGuestUsername: 'Guest',
    onlinePvpRequiresLogin: 'Sign in with Google to challenge players online.',
    illegalMoveError: 'Illegal move.',
    timeExpiredError: 'Time expired.',
    gameEndedError: 'Game has already ended.',
  },
  es: {
    playOfflineBtn: 'Jugar sin conexión (Bots y Dummy)',
    offlineGuestUsername: 'Invitado',
    onlinePvpRequiresLogin: 'Inicia sesión con Google para desafiar jugadores online.',
    illegalMoveError: 'Jugada no válida.',
    timeExpiredError: 'Tiempo agotado.',
    gameEndedError: 'La partida ya ha terminado.',
  },
  fr: {
    playOfflineBtn: 'Jouer hors ligne (Bots & Dummy)',
    offlineGuestUsername: 'Invité',
    onlinePvpRequiresLogin: 'Connectez-vous avec Google pour défier des joueurs en ligne.',
    illegalMoveError: 'Coup illégal.',
    timeExpiredError: 'Temps écoulé.',
    gameEndedError: 'La partie est déjà terminée.',
  },
  de: {
    playOfflineBtn: 'Offline spielen (Bots & Dummy)',
    offlineGuestUsername: 'Gast',
    onlinePvpRequiresLogin: 'Melde dich mit Google an, um Spieler online herauszufordern.',
    illegalMoveError: 'Ungültiger Zug.',
    timeExpiredError: 'Zeit abgelaufen.',
    gameEndedError: 'Partie ist bereits beendet.',
  },
  pt: {
    playOfflineBtn: 'Jogar offline (Bots e Dummy)',
    offlineGuestUsername: 'Convidado',
    onlinePvpRequiresLogin: 'Entre com Google para desafiar jogadores online.',
    illegalMoveError: 'Lance inválido.',
    timeExpiredError: 'Tempo esgotado.',
    gameEndedError: 'Partida já encerrada.',
  },
  ru: {
    playOfflineBtn: 'Играть офлайн (Боты и Dummy)',
    offlineGuestUsername: 'Гость',
    onlinePvpRequiresLogin: 'Войдите через Google, чтобы вызывать игроков онлайн.',
    illegalMoveError: 'Невозможный ход.',
    timeExpiredError: 'Время вышло.',
    gameEndedError: 'Партия уже завершена.',
  },
  zh: {
    playOfflineBtn: '离线对弈（机器人与 Dummy）',
    offlineGuestUsername: '访客',
    onlinePvpRequiresLogin: '请使用 Google 登录以在线挑战玩家。',
    illegalMoveError: '非法着法。',
    timeExpiredError: '时间耗尽。',
    gameEndedError: '对局已结束。',
  },
  ja: {
    playOfflineBtn: 'オフラインで対局（ボット・Dummy）',
    offlineGuestUsername: 'ゲスト',
    onlinePvpRequiresLogin: 'オンライン対戦には Google ログインが必要です。',
    illegalMoveError: '反則手です。',
    timeExpiredError: '時間切れです。',
    gameEndedError: '対局は既に終了しています。',
  },
  ko: {
    playOfflineBtn: '오프라인 플레이 (봇 & Dummy)',
    offlineGuestUsername: '게스트',
    onlinePvpRequiresLogin: '온라인 대국은 Google 로그인이 필요합니다.',
    illegalMoveError: '유효하지 않은 수입니다.',
    timeExpiredError: '시간이 종료되었습니다.',
    gameEndedError: '이미 종료된 대국입니다.',
  },
  ar: {
    playOfflineBtn: 'اللعب دون اتصال (البوتات و Dummy)',
    offlineGuestUsername: 'ضيف',
    onlinePvpRequiresLogin: 'سجّل الدخول عبر Google لتحدي اللاعبين عبر الإنترنت.',
    illegalMoveError: 'نقلة غير قانونية.',
    timeExpiredError: 'انتهى الوقت.',
    gameEndedError: 'انتهت المباراة بالفعل.',
  },
};

export function getOfflineUiCopy(lang?: string): OfflineUiCopy {
  return OFFLINE_COPY[normalizeUiLang(lang)] || OFFLINE_COPY.en;
}

export function isLocalGameId(gameId?: string | null): boolean {
  return Boolean(gameId && gameId.startsWith('local_game_'));
}

export function createLocalBotGame(params: {
  playerName: string;
  playerUid?: string;
  playerElo: number;
  playerCountry?: string;
  botId: BotId;
  timeControl: TimeControlId;
  colorPref: ColorPref;
  lang?: string;
}): GameState {
  const { playerName, playerUid = 'local_guest', playerElo, playerCountry, botId, timeControl, colorPref, lang } =
    params;
  const bot = BOT_DEFINITIONS[botId];
  const tc = TIME_CONTROLS[timeControl] || TIME_CONTROLS.blitz_5_0;
  const playerPlaysWhite =
    colorPref === 'w' ? true : colorPref === 'b' ? false : Math.random() < 0.5;
  const now = Date.now();
  const safePlayerName = playerName.trim() || getOfflineUiCopy(lang).offlineGuestUsername;

  const greetingMsg: ChatMessage = {
    id: makeEntityId('msg'),
    sender: bot.name,
    text: getBotGreeting(botId, safePlayerName, lang),
    timestamp: now,
    kind: 'bot',
  };

  const humanInfo = {
    uid: playerUid,
    username: safePlayerName,
    elo: playerElo,
    isBot: false,
    country: playerCountry,
  };
  const botInfo = {
    uid: 'bot',
    username: bot.name,
    elo: bot.elo,
    isBot: true,
    botId,
    country: bot.country,
  };

  return {
    id: makeEntityId('local_game'),
    white: playerPlaysWhite ? humanInfo : botInfo,
    black: playerPlaysWhite ? botInfo : humanInfo,
    fen: START_FEN,
    pgn: '',
    turn: 'w',
    moves: [],
    status: 'active',
    winner: null,
    timeControl,
    whiteTimeMs: tc.initialMs,
    blackTimeMs: tc.initialMs,
    lastMoveAt: now,
    createdAt: now,
    drawOfferBy: null,
    rematchRequestedBy: null,
    chat: [greetingMsg],
    isBotGame: true,
    botId,
  };
}

export interface LocalMoveEvalContext {
  fenBefore: string;
  fenAfter: string;
  from: string;
  to: string;
  promotion?: 'q' | 'r' | 'b' | 'n';
  lastMove?: { to: string; captured?: string };
  plyIndex: number;
}

export function patchLocalMoveEvaluation(
  game: GameState,
  ctx: LocalMoveEvalContext,
  evalResult: {
    quality: GameMove['quality'];
    cpLoss: number;
    classification?: GameMove['classification'];
  }
): GameState | null {
  const existing = game.moves[ctx.plyIndex];
  if (
    !existing ||
    existing.from !== ctx.from ||
    existing.to !== ctx.to ||
    existing.fen !== ctx.fenAfter
  ) {
    return null;
  }
  const safeQuality = evalResult.quality || 'good';
  const safeClassification = evalResult.classification;
  const safeCpLoss = Number.isFinite(evalResult.cpLoss)
    ? Math.max(0, Math.round(evalResult.cpLoss))
    : 0;
  if (
    existing.quality === safeQuality &&
    existing.classification === safeClassification &&
    existing.cpLoss === safeCpLoss
  ) {
    return null;
  }
  const nextMoves = game.moves.slice();
  nextMoves[ctx.plyIndex] = {
    ...existing,
    quality: safeQuality,
    ...(safeClassification ? { classification: safeClassification } : {}),
    cpLoss: safeCpLoss,
  };
  return {
    ...game,
    moves: nextMoves,
  };
}

export function applyLocalPlayerMove(params: {
  game: GameState;
  from: string;
  to: string;
  promotion?: 'q' | 'r' | 'b' | 'n';
  branchFromPly?: number;
  liveWhiteMs: number;
  liveBlackMs: number;
  deferEvaluation?: boolean;
  lang?: string;
}):
  | {
      ok: true;
      nextGame: GameState;
      movedColor: PieceColor;
      captured?: string;
      inCheck: boolean;
      quality: GameMove['quality'];
      nextStatus: GameStatus;
      evalContext: LocalMoveEvalContext;
    }
  | { ok: false; error: string } {
  const {
    game,
    from,
    to,
    promotion,
    branchFromPly,
    liveWhiteMs,
    liveBlackMs,
    deferEvaluation = false,
    lang,
  } = params;
  const copy = getOfflineUiCopy(lang);
  const isDummy = Boolean(game.isBotGame && game.botId === 'dummy');

  const safeBranchTarget =
    isDummy &&
    typeof branchFromPly === 'number' &&
    Number.isFinite(branchFromPly) &&
    branchFromPly >= 0 &&
    branchFromPly < game.moves.length
      ? Math.round(branchFromPly)
      : undefined;
  const isBranching = safeBranchTarget !== undefined;
  const canEditEndedDummy =
    isBranching &&
    (game.status === 'checkmate' || game.status === 'stalemate' || game.status === 'draw');

  if (game.status !== 'active' && !canEditEndedDummy) {
    return { ok: false, error: copy.gameEndedError };
  }

  const baseMoves = isBranching ? game.moves.slice(0, safeBranchTarget) : game.moves;
  const baseFen = isBranching
    ? safeBranchTarget === 0
      ? START_FEN
      : baseMoves[safeBranchTarget - 1]?.fen || START_FEN
    : game.fen;

  let chess: Chess;
  let moveRes: ReturnType<Chess['move']>;
  try {
    chess = buildChessWithHistory({
      fen: baseFen,
      pgn: isBranching ? '' : game.pgn,
      moves: baseMoves,
    });
    const fromPiece = chess.get(from as Square);
    const isPawnPromotion =
      fromPiece?.type === 'p' &&
      ((fromPiece.color === 'w' && to[1] === '8') ||
        (fromPiece.color === 'b' && to[1] === '1'));
    moveRes = chess.move({
      from,
      to,
      ...(promotion ? { promotion } : isPawnPromotion ? { promotion: 'q' } : {}),
    });
  } catch {
    return { ok: false, error: copy.illegalMoveError };
  }

  if (!moveRes) {
    return { ok: false, error: copy.illegalMoveError };
  }

  const movingColor: PieceColor = moveRes.color;
  const baseMovesCount = baseMoves.length;
  const tc = TIME_CONTROLS[game.timeControl] || TIME_CONTROLS.blitz_5_0;
  const isClockedActiveTurn =
    !isDummy && game.timeControl !== 'unlimited' && baseMovesCount >= 1;

  const moverRemainingBeforeMove = movingColor === 'w' ? liveWhiteMs : liveBlackMs;
  if (isClockedActiveTurn && moverRemainingBeforeMove <= 0) {
    return { ok: false, error: copy.timeExpiredError };
  }

  let nextWhiteMs = Math.max(
    0,
    Math.min(86400000, Math.round(Number.isFinite(liveWhiteMs) ? liveWhiteMs : game.whiteTimeMs))
  );
  let nextBlackMs = Math.max(
    0,
    Math.min(86400000, Math.round(Number.isFinite(liveBlackMs) ? liveBlackMs : game.blackTimeMs))
  );
  if (isClockedActiveTurn) {
    if (movingColor === 'w') {
      nextWhiteMs = Math.max(1, Math.min(86400000, nextWhiteMs + tc.incrementMs));
    } else {
      nextBlackMs = Math.max(1, Math.min(86400000, nextBlackMs + tc.incrementMs));
    }
  }

  const prevMove = baseMoves.length > 0 ? baseMoves[baseMoves.length - 1] : undefined;
  const lastMove = prevMove ? { to: prevMove.to, captured: prevMove.captured } : undefined;
  const movePromo = moveRes.promotion as 'q' | 'r' | 'b' | 'n' | undefined;

  let evalResult: {
    quality: GameMove['quality'];
    classification?: GameMove['classification'];
    cpLoss?: number;
  } = {
    quality: undefined,
    classification: undefined,
    cpLoss: undefined,
  };
  if (!deferEvaluation) {
    try {
      evalResult = evaluatePlayedMove(
        baseFen,
        from,
        to,
        movePromo,
        lastMove,
        baseMovesCount
      );
    } catch {
      evalResult = { quality: 'good', classification: 'good', cpLoss: 0 };
    }
  }

  const nextFen = chess.fen();
  const evalContext: LocalMoveEvalContext = {
    fenBefore: baseFen,
    fenAfter: nextFen,
    from: moveRes.from,
    to: moveRes.to,
    promotion: movePromo,
    lastMove,
    plyIndex: baseMovesCount,
  };

  const newMove: GameMove = {
    san: moveRes.san,
    from: moveRes.from,
    to: moveRes.to,
    fen: nextFen,
    color: movingColor,
    captured: moveRes.captured,
    promotion: moveRes.promotion,
    ...(evalResult.quality ? { quality: evalResult.quality } : {}),
    ...(evalResult.classification ? { classification: evalResult.classification } : {}),
    ...(typeof evalResult.cpLoss === 'number' && Number.isFinite(evalResult.cpLoss)
      ? { cpLoss: Math.max(0, Math.round(evalResult.cpLoss)) }
      : {}),
    timestamp: Date.now(),
  };

  const nextMoves = [...baseMoves, newMove];
  let safePgn = '';
  try {
    safePgn = chess.pgn();
  } catch {
    safePgn = '';
  }
  if (!safePgn.trim()) {
    safePgn = buildSafePgnFromMoves(nextMoves, game.pgn);
  }

  const outcome = computeMoveOutcome(
    chess,
    movingColor,
    game.white.username,
    game.black.username,
    lang
  );

  const nextGame: GameState = {
    ...game,
    fen: chess.fen(),
    pgn: safePgn,
    turn: chess.turn(),
    moves: nextMoves,
    status: outcome.status,
    winner: outcome.winner === '' ? null : outcome.winner,
    endReason: outcome.endReason || undefined,
    whiteTimeMs: nextWhiteMs,
    blackTimeMs: nextBlackMs,
    lastMoveAt: Date.now(),
    drawOfferBy: null,
  };

  return {
    ok: true,
    nextGame,
    movedColor: movingColor,
    captured: moveRes.captured,
    inCheck: chess.inCheck(),
    quality: newMove.quality,
    nextStatus: outcome.status,
    evalContext,
  };
}

export function applyLocalBotMove(params: {
  game: GameState;
  liveWhiteMs: number;
  liveBlackMs: number;
  humanLastMoveMeta?: { quality: GameMove['quality']; captured?: string; inCheck: boolean };
  deferEvaluation?: boolean;
  lang?: string;
}):
  | { moved: false }
  | {
      moved: true;
      nextGame: GameState;
      captured?: string;
      inCheck: boolean;
      san: string;
      evalContext: LocalMoveEvalContext;
    } {
  const { game, liveWhiteMs, liveBlackMs, humanLastMoveMeta, deferEvaluation = false, lang } = params;
  if (game.status !== 'active' || !game.isBotGame || !game.botId || game.botId === 'dummy') {
    return { moved: false };
  }
  const botColor: PieceColor = game.white.isBot ? 'w' : 'b';
  if (game.turn !== botColor) {
    return { moved: false };
  }

  const botMove = chooseBotMove(game.fen, game.botId);
  if (!botMove) {
    return { moved: false };
  }

  const res = applyLocalPlayerMove({
    game,
    from: botMove.from,
    to: botMove.to,
    promotion: (botMove.promotion as 'q' | 'r' | 'b' | 'n' | undefined) || undefined,
    liveWhiteMs,
    liveBlackMs,
    deferEvaluation,
    lang,
  });
  if (!res.ok) {
    return { moved: false };
  }

  let botComment: string | null = null;
  if (game.botId === 'alien' && botMove.san === 'Nxf7') {
    botComment = getBotMoveComment('alien', 'alien_gambit', lang);
  } else if (humanLastMoveMeta) {
    botComment = getBotQualityReaction(game.botId, humanLastMoveMeta.quality || 'neutral', lang);
    if (!botComment && humanLastMoveMeta.captured === 'q') {
      botComment = getBotMoveComment(game.botId, 'capture_queen', lang);
    } else if (!botComment && humanLastMoveMeta.inCheck && Math.random() < 0.45) {
      botComment = getBotMoveComment(game.botId, 'bot_checked', lang);
    }
  }

  if (!botComment) {
    if (res.nextStatus === 'checkmate') {
      botComment = getBotMoveComment(game.botId, 'checkmate_win', lang);
    } else if (res.nextStatus === 'active') {
      if (res.captured === 'q') {
        botComment = getBotMoveComment(game.botId, 'capture_queen', lang);
      } else if (res.inCheck && Math.random() < 0.35) {
        botComment = getBotMoveComment(game.botId, 'check_given', lang);
      }
    }
  }

  let nextGame = res.nextGame;
  if (botComment) {
    nextGame = appendLocalChatMessage(nextGame, {
      sender: BOT_DEFINITIONS[game.botId].name,
      text: botComment,
      kind: 'bot',
    });
  }

  return {
    moved: true,
    nextGame,
    captured: res.captured,
    inCheck: res.inCheck,
    san: botMove.san,
    evalContext: res.evalContext,
  };
}

export function applyLocalResign(params: {
  game: GameState;
  myColor: PieceColor;
  actorName: string;
  lang?: string;
}): GameState {
  const { game, myColor, actorName, lang } = params;
  if (game.status !== 'active') return game;
  const winner: PieceColor = myColor === 'w' ? 'b' : 'w';
  const endReason = buildResignedEndReason(actorName, lang);
  const resignedGame: GameState = {
    ...game,
    status: 'resigned',
    winner,
    endReason,
    drawOfferBy: null,
  };
  return appendLocalChatMessage(resignedGame, {
    sender: 'BioChess',
    text: endReason,
    kind: 'system',
  });
}

export function applyLocalTimeout(params: {
  game: GameState;
  timedOutColor: PieceColor;
  lang?: string;
}): GameState {
  const { game, timedOutColor, lang } = params;
  if (
    game.status !== 'active' ||
    (game.isBotGame && game.botId === 'dummy') ||
    game.timeControl === 'unlimited' ||
    game.moves.length < 1 ||
    game.turn !== timedOutColor
  ) {
    return game;
  }

  const winner: PieceColor = timedOutColor === 'w' ? 'b' : 'w';
  const loserName = timedOutColor === 'w' ? game.white.username : game.black.username;
  const endReason = buildTimeoutEndReason(loserName, lang);

  const nextGame: GameState = {
    ...game,
    status: 'timeout',
    winner,
    endReason,
    whiteTimeMs: timedOutColor === 'w' ? 0 : game.whiteTimeMs,
    blackTimeMs: timedOutColor === 'b' ? 0 : game.blackTimeMs,
    drawOfferBy: null,
  };

  return appendLocalChatMessage(nextGame, {
    sender: 'BioChess',
    text: endReason,
    kind: 'system',
  });
}

export function applyLocalDrawOffer(params: {
  game: GameState;
  myColor: PieceColor;
  myUsername: string;
  lang?: string;
}): { nextGame: GameState; botAccepts: boolean } {
  const { game, myColor, myUsername, lang } = params;
  if (game.status !== 'active' || game.drawOfferBy === myColor) {
    return { nextGame: game, botAccepts: false };
  }
  const offered = appendLocalChatMessage(
    {
      ...game,
      drawOfferBy: myColor,
    },
    {
      sender: 'BioChess',
      text: buildDrawOfferMsg(myUsername, lang),
      kind: 'system',
    }
  );
  const chess = new Chess(game.fen);
  const botAccepts =
    game.botId === 'dummy' || (game.moves.length >= 24 && !chess.inCheck() && game.botId === 'knight');
  return { nextGame: offered, botAccepts };
}

export function applyLocalDrawResponse(params: {
  game: GameState;
  accept: boolean;
  responderName: string;
  lang?: string;
}): GameState {
  const { game, accept, responderName, lang } = params;
  if (game.status !== 'active' || !game.drawOfferBy) return game;

  if (accept) {
    const endReason = buildDrawAgreedReason(lang);
    const nextGame: GameState = {
      ...game,
      status: 'draw',
      winner: 'draw',
      endReason,
      drawOfferBy: null,
    };
    return appendLocalChatMessage(nextGame, {
      sender: game.isBotGame ? responderName : 'BioChess',
      text: game.isBotGame ? getLocalizedBotDrawReply(true, lang) : buildDrawAcceptedMsg(lang),
      kind: game.isBotGame ? 'bot' : 'system',
    });
  }

  const nextGame: GameState = {
    ...game,
    drawOfferBy: null,
  };
  return appendLocalChatMessage(nextGame, {
    sender: game.isBotGame ? responderName : 'BioChess',
    text: game.isBotGame
      ? getLocalizedBotDrawReply(false, lang)
      : buildDrawDeclinedMsg(responderName, lang),
    kind: game.isBotGame ? 'bot' : 'system',
  });
}

export function appendLocalChatMessage(
  game: GameState,
  message: Omit<ChatMessage, 'id' | 'timestamp'>
): GameState {
  const clean = message.text.replace(/\s+/g, ' ').trim().slice(0, 400);
  if (!clean) return game;
  return {
    ...game,
    chat: [
      ...game.chat,
      {
        id: makeEntityId('msg'),
        sender: message.sender.slice(0, 32),
        text: clean,
        kind: message.kind,
        timestamp: Date.now(),
      },
    ],
  };
}

export function loadLocalOfflineReviews(): SavedGameReview[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_REVIEWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedGameReview[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalOfflineReview(review: SavedGameReview): SavedGameReview[] {
  const existing = loadLocalOfflineReviews();
  const filtered = existing.filter((r) => r.id !== review.id);
  const next = [review, ...filtered].slice(0, 100);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(OFFLINE_REVIEWS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage restrictions
    }
  }
  return next;
}

export function loadLocalGuestSolvedPuzzles(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_PUZZLES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function saveLocalGuestSolvedPuzzle(puzzleId: string): string[] {
  const existing = loadLocalGuestSolvedPuzzles();
  if (existing.includes(puzzleId)) return existing;
  const next = [...existing, puzzleId];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(GUEST_PUZZLES_KEY, JSON.stringify(next));
    } catch {
      // ignore storage restrictions
    }
  }
  return next;
}
