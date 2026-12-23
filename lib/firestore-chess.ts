'use client';

import { Chess, type Square } from 'chess.js';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  deleteObject,
  getDownloadURL,
  ref as storageRef,
  uploadBytes,
} from 'firebase/storage';
import {
  BOT_DEFINITIONS,
  TIME_CONTROLS,
  type BotId,
  type Challenge,
  type ChatMessage,
  type ColorPref,
  type GameMove,
  type GameState,
  type GameStatus,
  type PieceColor,
  type PlayerSummary,
  type PublicProfileStats,
  type RecentMatchSummary,
  type SavedGameReview,
  type SolvedPuzzleRecord,
  type TimeControlId,
} from './types';
import {
  chooseBotMove,
  evaluatePlayedMove,
  evaluatePlayedMoveWithStockfish,
  getBotChatReply,
  getBotGreeting,
  getBotMoveComment,
  getBotQualityReaction,
} from './chess-bot';
import { getLocalizedBotDrawReply } from './bot-dialogue';
import {
  isSafeAvatarDataUrl,
  isSafeAvatarUrl,
  type PreparedAvatarAssets,
} from './avatar';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import { getUiDict, normalizeUiLang, type SupportedUiLang } from './i18n';
import {
  CHESS_BOARD_THEMES,
  CHESS_PIECE_SETS,
  type BoardThemeId,
  type PieceSetId,
} from './board-themes';

export type MoveSubmissionErrorCode =
  | 'illegal_move'
  | 'time_expired'
  | 'connection'
  | 'game_ended'
  | 'server_error'
  | 'sync_error';

export type SubmitMoveResult =
  | {
      ok: true;
      nextStatus: GameStatus;
      movedColor: PieceColor;
      captured?: string;
      inCheck: boolean;
      quality: GameMove['quality'];
      classification?: GameMove['classification'];
      cpLoss?: number;
      isDefinitive?: boolean;
    }
  | {
      ok: false;
      errorCode: MoveSubmissionErrorCode;
      error: string;
    };

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const MIN_ELO = 100;
const USERNAME_REGEX = /^[a-zA-Z0-9_]{2,20}$/;
const migratingMinEloUids = new Set<string>();
const repairingUserUids = new Map<string, Promise<void>>();
const eloSettlementQueueByUid = new Map<string, Promise<unknown>>();

interface FsLocaleText {
  usernameLength: string;
  usernameReserved: string;
  usernameTaken: string;
  invalidOpponent: string;
  cannotChallengeSelf: string;
  playerNotFound: (name: string) => string;
  playerUnavailable: (name: string) => string;
  challengeUnavailable: string;
  onePlayerUnavailable: string;
  matchStarted: string;
  gameEnded: string;
  invalidMove: string;
  timeExpired: string;
  gameNotFound: string;
  moveAlreadyUpdated: string;
  checkmateWins: (name: string) => string;
  stalemateDraw: string;
  repetitionDraw: string;
  insufficientDraw: string;
  fiftyMoveDraw: string;
  resignedReason: (name: string) => string;
  timeoutReason: (name: string) => string;
  drawOfferMsg: (name: string) => string;
  drawAgreedReason: string;
  drawAcceptedMsg: string;
  drawDeclinedMsg: (name: string) => string;
  rematchStartedMsg: string;
  goodGameFallback: string;
  whiteFallback: string;
  blackFallback: string;
  freeOpeningFallback: string;
}

const FS_TEXT: Record<SupportedUiLang, FsLocaleText> = {
  it: {
    usernameLength: 'Usa da 2 a 20 caratteri: solo lettere, numeri o underscore (_).',
    usernameReserved: 'Nome riservato. Scegline un altro.',
    usernameTaken: 'Nome già in uso.',
    invalidOpponent: 'Username avversario non valido.',
    cannotChallengeSelf: 'Non puoi sfidare te stesso.',
    playerNotFound: (n) => `Giocatore "${n}" non trovato.`,
    playerUnavailable: (n) => `Giocatore "${n}" non disponibile.`,
    challengeUnavailable: 'La sfida non è più disponibile.',
    onePlayerUnavailable: 'Uno dei giocatori non è più disponibile.',
    matchStarted: 'Partita iniziata. Buona sfida!',
    gameEnded: 'Partita già conclusa.',
    invalidMove: 'Mossa non valida.',
    timeExpired: 'Tempo scaduto.',
    gameNotFound: 'Partita non trovata.',
    moveAlreadyUpdated: 'Mossa già aggiornata.',
    checkmateWins: (n) => `Scacco matto · Vince ${n}`,
    stalemateDraw: 'Patta per stallo',
    repetitionDraw: 'Patta per ripetizione di mosse',
    insufficientDraw: 'Patta per materiale insufficiente',
    fiftyMoveDraw: 'Patta (regola delle 50 mosse)',
    resignedReason: (n) => `${n} ha abbandonato la partita.`,
    timeoutReason: (n) => `Tempo scaduto per ${n}.`,
    drawOfferMsg: (n) => `${n} propone la patta.`,
    drawAgreedReason: 'Patta concordata.',
    drawAcceptedMsg: 'Patta accettata.',
    drawDeclinedMsg: (n) => `${n} ha rifiutato la patta.`,
    rematchStartedMsg: 'Rivincita iniziata!',
    goodGameFallback: 'Buona partita!',
    whiteFallback: 'Bianco',
    blackFallback: 'Nero',
    freeOpeningFallback: 'Apertura Libera',
  },
  en: {
    usernameLength: 'Use 2 to 20 characters: letters, numbers, or underscore (_) only.',
    usernameReserved: 'Reserved name. Please choose another.',
    usernameTaken: 'Username already taken.',
    invalidOpponent: 'Invalid opponent username.',
    cannotChallengeSelf: 'You cannot challenge yourself.',
    playerNotFound: (n) => `Player "${n}" not found.`,
    playerUnavailable: (n) => `Player "${n}" is unavailable.`,
    challengeUnavailable: 'This challenge is no longer available.',
    onePlayerUnavailable: 'One of the players is no longer available.',
    matchStarted: 'Game started. Good luck!',
    gameEnded: 'Game has already ended.',
    invalidMove: 'Illegal move.',
    timeExpired: 'Time expired.',
    gameNotFound: 'Game not found.',
    moveAlreadyUpdated: 'Move already updated.',
    checkmateWins: (n) => `Checkmate · ${n} wins`,
    stalemateDraw: 'Draw by stalemate',
    repetitionDraw: 'Draw by threefold repetition',
    insufficientDraw: 'Draw by insufficient material',
    fiftyMoveDraw: 'Draw (50-move rule)',
    resignedReason: (n) => `${n} resigned.`,
    timeoutReason: (n) => `${n} ran out of time.`,
    drawOfferMsg: (n) => `${n} offers a draw.`,
    drawAgreedReason: 'Draw by agreement.',
    drawAcceptedMsg: 'Draw accepted.',
    drawDeclinedMsg: (n) => `${n} declined the draw.`,
    rematchStartedMsg: 'Rematch started!',
    goodGameFallback: 'Good game!',
    whiteFallback: 'White',
    blackFallback: 'Black',
    freeOpeningFallback: 'Free Opening',
  },
  es: {
    usernameLength: 'Usa de 2 a 20 caracteres: solo letras, números o guion bajo (_).',
    usernameReserved: 'Nombre reservado. Elige otro.',
    usernameTaken: 'El nombre de usuario ya está en uso.',
    invalidOpponent: 'Usuario del rival no válido.',
    cannotChallengeSelf: 'No puedes desafiarte a ti mismo.',
    playerNotFound: (n) => `Jugador "${n}" no encontrado.`,
    playerUnavailable: (n) => `Jugador "${n}" no disponible.`,
    challengeUnavailable: 'El desafío ya no está disponible.',
    onePlayerUnavailable: 'Uno de los jugadores ya no está disponible.',
    matchStarted: 'Partida iniciada. ¡Buena suerte!',
    gameEnded: 'La partida ya ha terminado.',
    invalidMove: 'Jugada no válida.',
    timeExpired: 'Tiempo agotado.',
    gameNotFound: 'Partida no encontrada.',
    moveAlreadyUpdated: 'Jugada ya actualizada.',
    checkmateWins: (n) => `Jaque mate · Gana ${n}`,
    stalemateDraw: 'Tablas por ahogado',
    repetitionDraw: 'Tablas por repetición triple',
    insufficientDraw: 'Tablas por material insuficiente',
    fiftyMoveDraw: 'Tablas (regla de 50 jugadas)',
    resignedReason: (n) => `${n} se rindió.`,
    timeoutReason: (n) => `Tiempo agotado para ${n}.`,
    drawOfferMsg: (n) => `${n} ofrece tablas.`,
    drawAgreedReason: 'Tablas acordadas.',
    drawAcceptedMsg: 'Tablas aceptadas.',
    drawDeclinedMsg: (n) => `${n} rechazó las tablas.`,
    rematchStartedMsg: '¡Revancha iniciada!',
    goodGameFallback: '¡Buena partida!',
    whiteFallback: 'Blancas',
    blackFallback: 'Negras',
    freeOpeningFallback: 'Apertura libre',
  },
  fr: {
    usernameLength: 'Utilisez 2 à 20 caractères : lettres, chiffres ou underscore (_).',
    usernameReserved: 'Nom réservé. Choisissez-en un autre.',
    usernameTaken: 'Nom déjà utilisé.',
    invalidOpponent: "Nom d'adversaire invalide.",
    cannotChallengeSelf: 'Vous ne pouvez pas vous défier vous-même.',
    playerNotFound: (n) => `Joueur "${n}" introuvable.`,
    playerUnavailable: (n) => `Joueur "${n}" indisponible.`,
    challengeUnavailable: "Le défi n'est plus disponible.",
    onePlayerUnavailable: "L'un des joueurs n'est plus disponible.",
    matchStarted: 'Partie commencée. Bonne partie !',
    gameEnded: 'La partie est déjà terminée.',
    invalidMove: 'Coup illégal.',
    timeExpired: 'Temps écoulé.',
    gameNotFound: 'Partie introuvable.',
    moveAlreadyUpdated: 'Coup déjà mis à jour.',
    checkmateWins: (n) => `Échec et mat · ${n} gagne`,
    stalemateDraw: 'Nulle par pat',
    repetitionDraw: 'Nulle par répétition',
    insufficientDraw: 'Nulle par matériel insuffisant',
    fiftyMoveDraw: 'Nulle (règle des 50 coups)',
    resignedReason: (n) => `${n} a abandonné.`,
    timeoutReason: (n) => `Temps écoulé pour ${n}.`,
    drawOfferMsg: (n) => `${n} propose la nulle.`,
    drawAgreedReason: 'Nulle convenue.',
    drawAcceptedMsg: 'Nulle acceptée.',
    drawDeclinedMsg: (n) => `${n} a refusé la nulle.`,
    rematchStartedMsg: 'Revanche lancée !',
    goodGameFallback: 'Bonne partie !',
    whiteFallback: 'Blancs',
    blackFallback: 'Noirs',
    freeOpeningFallback: 'Ouverture libre',
  },
  de: {
    usernameLength: 'Verwende 2 bis 20 Zeichen: nur Buchstaben, Ziffern oder Unterstrich (_).',
    usernameReserved: 'Reservierter Name. Bitte wähle einen anderen.',
    usernameTaken: 'Benutzername bereits vergeben.',
    invalidOpponent: 'Ungültiger Gegner-Benutzername.',
    cannotChallengeSelf: 'Du kannst dich nicht selbst herausfordern.',
    playerNotFound: (n) => `Spieler "${n}" nicht gefunden.`,
    playerUnavailable: (n) => `Spieler "${n}" nicht verfügbar.`,
    challengeUnavailable: 'Die Herausforderung ist nicht mehr verfügbar.',
    onePlayerUnavailable: 'Einer der Spieler ist nicht mehr verfügbar.',
    matchStarted: 'Partie gestartet. Viel Erfolg!',
    gameEnded: 'Partie ist bereits beendet.',
    invalidMove: 'Ungültiger Zug.',
    timeExpired: 'Zeit abgelaufen.',
    gameNotFound: 'Partie nicht gefunden.',
    moveAlreadyUpdated: 'Zug bereits aktualisiert.',
    checkmateWins: (n) => `Schachmatt · ${n} gewinnt`,
    stalemateDraw: 'Remis durch Patt',
    repetitionDraw: 'Remis durch Stellungswiederholung',
    insufficientDraw: 'Remis wegen unzureichenden Materials',
    fiftyMoveDraw: 'Remis (50-Züge-Regel)',
    resignedReason: (n) => `${n} hat aufgegeben.`,
    timeoutReason: (n) => `Zeit abgelaufen für ${n}.`,
    drawOfferMsg: (n) => `${n} bietet Remis an.`,
    drawAgreedReason: 'Remis vereinbart.',
    drawAcceptedMsg: 'Remis angenommen.',
    drawDeclinedMsg: (n) => `${n} hat Remis abgelehnt.`,
    rematchStartedMsg: 'Revanche gestartet!',
    goodGameFallback: 'Gute Partie!',
    whiteFallback: 'Weiß',
    blackFallback: 'Schwarz',
    freeOpeningFallback: 'Freie Eröffnung',
  },
  pt: {
    usernameLength: 'Use de 2 a 20 caracteres: apenas letras, números ou underscore (_).',
    usernameReserved: 'Nome reservado. Escolha outro.',
    usernameTaken: 'Nome já está em uso.',
    invalidOpponent: 'Nome de usuário do adversário inválido.',
    cannotChallengeSelf: 'Você não pode desafiar a si mesmo.',
    playerNotFound: (n) => `Jogador "${n}" não encontrado.`,
    playerUnavailable: (n) => `Jogador "${n}" indisponível.`,
    challengeUnavailable: 'O desafio não está mais disponível.',
    onePlayerUnavailable: 'Um dos jogadores não está mais disponível.',
    matchStarted: 'Partida iniciada. Bom jogo!',
    gameEnded: 'Partida já encerrada.',
    invalidMove: 'Lance inválido.',
    timeExpired: 'Tempo esgotado.',
    gameNotFound: 'Partida não encontrada.',
    moveAlreadyUpdated: 'Lance já atualizado.',
    checkmateWins: (n) => `Xeque-mate · ${n} vence`,
    stalemateDraw: 'Empate por afogamento',
    repetitionDraw: 'Empate por repetição de lances',
    insufficientDraw: 'Empate por material insuficiente',
    fiftyMoveDraw: 'Empate (regra dos 50 lances)',
    resignedReason: (n) => `${n} desistiu.`,
    timeoutReason: (n) => `Tempo esgotado para ${n}.`,
    drawOfferMsg: (n) => `${n} propõe empate.`,
    drawAgreedReason: 'Empate acordado.',
    drawAcceptedMsg: 'Empate aceito.',
    drawDeclinedMsg: (n) => `${n} recusou o empate.`,
    rematchStartedMsg: 'Revanche iniciada!',
    goodGameFallback: 'Bom jogo!',
    whiteFallback: 'Brancas',
    blackFallback: 'Pretas',
    freeOpeningFallback: 'Abertura Livre',
  },
  ru: {
    usernameLength: 'От 2 до 20 символов: только буквы, цифры или подчёркивание (_).',
    usernameReserved: 'Имя зарезервировано. Выберите другое.',
    usernameTaken: 'Имя уже занято.',
    invalidOpponent: 'Некорректное имя соперника.',
    cannotChallengeSelf: 'Нельзя вызвать самого себя.',
    playerNotFound: (n) => `Игрок «${n}» не найден.`,
    playerUnavailable: (n) => `Игрок «${n}» недоступен.`,
    challengeUnavailable: 'Вызов больше недействителен.',
    onePlayerUnavailable: 'Один из игроков больше недоступен.',
    matchStarted: 'Партия началась. Удачи!',
    gameEnded: 'Партия уже завершена.',
    invalidMove: 'Невозможный ход.',
    timeExpired: 'Время вышло.',
    gameNotFound: 'Партия не найдена.',
    moveAlreadyUpdated: 'Ход уже обновлён.',
    checkmateWins: (n) => `Мат · Победил ${n}`,
    stalemateDraw: 'Ничья (пат)',
    repetitionDraw: 'Ничья (троекратное повторение)',
    insufficientDraw: 'Ничья (недостаточно материала)',
    fiftyMoveDraw: 'Ничья (правило 50 ходов)',
    resignedReason: (n) => `${n} сдался.`,
    timeoutReason: (n) => `Время истекло у ${n}.`,
    drawOfferMsg: (n) => `${n} предлагает ничью.`,
    drawAgreedReason: 'Ничья по соглашению.',
    drawAcceptedMsg: 'Ничья принята.',
    drawDeclinedMsg: (n) => `${n} отклонил ничью.`,
    rematchStartedMsg: 'Реванш начался!',
    goodGameFallback: 'Хорошей игры!',
    whiteFallback: 'Белые',
    blackFallback: 'Чёрные',
    freeOpeningFallback: 'Свободный дебют',
  },
  zh: {
    usernameLength: '请使用 2 至 20 个字符：仅限字母、数字或下划线 (_)。',
    usernameReserved: '保留名称，请换一个。',
    usernameTaken: '该用户名已被占用。',
    invalidOpponent: '对手用户名无效。',
    cannotChallengeSelf: '不能挑战自己。',
    playerNotFound: (n) => `未找到玩家“${n}”。`,
    playerUnavailable: (n) => `玩家“${n}”当前不可用。`,
    challengeUnavailable: '该挑战已失效。',
    onePlayerUnavailable: '其中一位玩家已不可用。',
    matchStarted: '对局已开始，祝对弈愉快！',
    gameEnded: '对局已结束。',
    invalidMove: '非法着法。',
    timeExpired: '时间耗尽。',
    gameNotFound: '未找到对局。',
    moveAlreadyUpdated: '着法已更新。',
    checkmateWins: (n) => `将杀 · ${n} 获胜`,
    stalemateDraw: '逼和',
    repetitionDraw: '三次重复局面和棋',
    insufficientDraw: '子力不足和棋',
    fiftyMoveDraw: '50步规则和棋',
    resignedReason: (n) => `${n} 认输。`,
    timeoutReason: (n) => `${n} 超时。`,
    drawOfferMsg: (n) => `${n} 提出和棋。`,
    drawAgreedReason: '双方同意和棋。',
    drawAcceptedMsg: '和棋已接受。',
    drawDeclinedMsg: (n) => `${n} 拒绝了和棋。`,
    rematchStartedMsg: '再战已开始！',
    goodGameFallback: '祝你对局愉快！',
    whiteFallback: '白棋',
    blackFallback: '黑棋',
    freeOpeningFallback: '自由开局',
  },
  ja: {
    usernameLength: '2〜20文字の英数字またはアンダースコア(_)を使用してください。',
    usernameReserved: '予約語のため使用できません。別の名前を選んでください。',
    usernameTaken: 'このユーザー名は既に使用されています。',
    invalidOpponent: '対戦相手のユーザー名が無効です。',
    cannotChallengeSelf: '自分自身に挑戦することはできません。',
    playerNotFound: (n) => `プレイヤー「${n}」が見つかりません。`,
    playerUnavailable: (n) => `プレイヤー「${n}」は現在利用できません。`,
    challengeUnavailable: 'この挑戦は無効になりました。',
    onePlayerUnavailable: 'いずれかのプレイヤーが利用できません。',
    matchStarted: '対局開始。よろしくお願いします！',
    gameEnded: '対局は既に終了しています。',
    invalidMove: '反則手です。',
    timeExpired: '時間切れです。',
    gameNotFound: '対局が見つかりません。',
    moveAlreadyUpdated: '既に手が更新されています。',
    checkmateWins: (n) => `チェックメイト · ${n} の勝利`,
    stalemateDraw: 'ステイルメイト（引き分け）',
    repetitionDraw: '千日手（引き分け）',
    insufficientDraw: '戦力不足（引き分け）',
    fiftyMoveDraw: '50手ルール（引き分け）',
    resignedReason: (n) => `${n} が投了しました。`,
    timeoutReason: (n) => `${n} の時間切れ。`,
    drawOfferMsg: (n) => `${n} がドローを提案しました。`,
    drawAgreedReason: '合意による引き分け。',
    drawAcceptedMsg: 'ドローが承認されました。',
    drawDeclinedMsg: (n) => `${n} がドローを辞退しました。`,
    rematchStartedMsg: '再戦が開始されました！',
    goodGameFallback: 'よろしくお願いします！',
    whiteFallback: '白',
    blackFallback: '黒',
    freeOpeningFallback: '自由戦型',
  },
  ko: {
    usernameLength: '2~20자의 영문, 숫자 또는 밑줄(_)만 사용하세요.',
    usernameReserved: '예약된 이름입니다. 다른 이름을 선택하세요.',
    usernameTaken: '이미 사용 중인 사용자 이름입니다.',
    invalidOpponent: '상대 사용자 이름이 올바르지 않습니다.',
    cannotChallengeSelf: '자기 자신에게 도전할 수 없습니다.',
    playerNotFound: (n) => `플레이어 "${n}"을(를) 찾을 수 없습니다.`,
    playerUnavailable: (n) => `플레이어 "${n}"을(를) 이용할 수 없습니다.`,
    challengeUnavailable: '더 이상 유효하지 않은 도전입니다.',
    onePlayerUnavailable: '플레이어 중 한 명을 이용할 수 없습니다.',
    matchStarted: '대국이 시작되었습니다. 즐거운 대국 되세요!',
    gameEnded: '이미 종료된 대국입니다.',
    invalidMove: '유효하지 않은 수입니다.',
    timeExpired: '시간이 종료되었습니다.',
    gameNotFound: '대국을 찾을 수 없습니다.',
    moveAlreadyUpdated: '이미 업데이트된 수입니다.',
    checkmateWins: (n) => `체크메이트 · ${n} 승리`,
    stalemateDraw: '스테일메이트 무승부',
    repetitionDraw: '3회 동형 반복 무승부',
    insufficientDraw: '기물 부족 무승부',
    fiftyMoveDraw: '50수 규칙 무승부',
    resignedReason: (n) => `${n} 기권.`,
    timeoutReason: (n) => `${n} 시간 초과.`,
    drawOfferMsg: (n) => `${n} 님이 무승부를 제안했습니다.`,
    drawAgreedReason: '합의 무승부.',
    drawAcceptedMsg: '무승부가 수락되었습니다.',
    drawDeclinedMsg: (n) => `${n} 님이 무승부를 거절했습니다.`,
    rematchStartedMsg: '재대국이 시작되었습니다!',
    goodGameFallback: '좋은 대국 되세요!',
    whiteFallback: '백',
    blackFallback: '흑',
    freeOpeningFallback: '자유 오프닝',
  },
  ar: {
    usernameLength: 'استخدم 2 إلى 20 حرفاً: حروفاً أو أرقاماً أو شرطة سفلية (_) فقط.',
    usernameReserved: 'اسم محجوز. يرجى اختيار اسم آخر.',
    usernameTaken: 'اسم المستخدم مستخدم بالفعل.',
    invalidOpponent: 'اسم مستخدم الخصم غير صالح.',
    cannotChallengeSelf: 'لا يمكنك تحدي نفسك.',
    playerNotFound: (n) => `اللاعب "${n}" غير موجود.`,
    playerUnavailable: (n) => `اللاعب "${n}" غير متاح.`,
    challengeUnavailable: 'لم يعد التحدي متاحاً.',
    onePlayerUnavailable: 'أحد اللاعبين لم يعد متاحاً.',
    matchStarted: 'بدأت المباراة. حظاً موفقاً!',
    gameEnded: 'انتهت المباراة بالفعل.',
    invalidMove: 'نقلة غير قانونية.',
    timeExpired: 'انتهى الوقت.',
    gameNotFound: 'المباراة غير موجودة.',
    moveAlreadyUpdated: 'تم تحديث النقلة بالفعل.',
    checkmateWins: (n) => `كش مات · فاز ${n}`,
    stalemateDraw: 'تعادل بالردب',
    repetitionDraw: 'تعادل بتكرار النقلات',
    insufficientDraw: 'تعادل لعدم كفاية القطع',
    fiftyMoveDraw: 'تعادل (قاعدة 50 نقلة)',
    resignedReason: (n) => `استسلم ${n}.`,
    timeoutReason: (n) => `انتهى وقت ${n}.`,
    drawOfferMsg: (n) => `عرض ${n} التعادل.`,
    drawAgreedReason: 'تعادل بالاتفاق.',
    drawAcceptedMsg: 'تم قبول التعادل.',
    drawDeclinedMsg: (n) => `رفض ${n} التعادل.`,
    rematchStartedMsg: 'بدأت مباراة الإعادة!',
    goodGameFallback: 'مباراة موفقة!',
    whiteFallback: 'الأبيض',
    blackFallback: 'الأسود',
    freeOpeningFallback: 'افتتاح حر',
  },
};

function getFsText(lang?: string): FsLocaleText {
  return FS_TEXT[normalizeUiLang(lang)] || FS_TEXT.en;
}

function clampElo(raw: unknown, fallback = 300): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return Math.max(MIN_ELO, Math.min(10000, Math.round(fallback)));
  }
  return Math.max(MIN_ELO, Math.min(10000, Math.round(raw)));
}
const VALID_BOT_IDS = new Set<BotId>([
  'knight',
  'bishop',
  'king',
  'master',
  'dummy',
  'alien',
  'gothamchess',
  'mittens',
]);
const RESERVED_USERNAMES = new Set([
  'duolingo',
  'luna',
  'martin',
  'master',
  'bot_cavallo',
  'bot_alfiere',
  'bot_re',
  'coach_alien',
  'witty_alien',
  'coach_gothamchess',
  'coach_mittens',
  'dummy_training',
  'biochess',
  'sistema',
  'system',
  'bot',
]);

function sanitizeCountryCode(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const upper = raw.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(upper) ? upper : undefined;
}

function sanitizeLangCode(raw: unknown): string {
  if (typeof raw !== 'string') return 'it';
  const cleaned = raw.trim().toLowerCase().slice(0, 16);
  return cleaned.length >= 2 ? cleaned : 'it';
}

const VALID_BOARD_THEME_IDS = new Set<BoardThemeId>(CHESS_BOARD_THEMES.map((t) => t.id));
const VALID_PIECE_SET_IDS = new Set<PieceSetId>(CHESS_PIECE_SETS.map((p) => p.id));

function sanitizeBoardThemeId(raw: unknown): BoardThemeId | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim() as BoardThemeId;
  return VALID_BOARD_THEME_IDS.has(trimmed) ? trimmed : undefined;
}

function sanitizePieceSetId(raw: unknown): PieceSetId | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim() as PieceSetId;
  return VALID_PIECE_SET_IDS.has(trimmed) ? trimmed : undefined;
}

export function makeEntityId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function tsToMs(val: unknown): number {
  if (val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
    return val;
  }
  return Date.now();
}

function tsToMsStrict(val: unknown): number | undefined {
  if (val && typeof (val as Timestamp).toMillis === 'function') {
    return (val as Timestamp).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
    return val;
  }
  return undefined;
}

export function normalizeUsernameKey(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsernameInput(
  raw: string,
  lang?: string
): { ok: true; username: string; key: string } | { ok: false; error: string } {
  const t = getFsText(lang);
  const trimmed = raw.trim();
  if (!USERNAME_REGEX.test(trimmed)) {
    return {
      ok: false,
      error: t.usernameLength,
    };
  }
  const key = trimmed.toLowerCase();
  if (RESERVED_USERNAMES.has(key)) {
    return { ok: false, error: t.usernameReserved };
  }
  return { ok: true, username: trimmed, key };
}

export interface UserProfileDocData {
  uid: string;
  username: string;
  key: string;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  online: boolean;
  activeGameId: string;
}

export interface GameDocSnapshot {
  id: string;
  whiteUid: string;
  whiteUsername: string;
  whiteElo: number;
  whiteIsBot: boolean;
  whiteCountry?: string;
  blackUid: string;
  blackUsername: string;
  blackElo: number;
  blackIsBot: boolean;
  blackCountry?: string;
  participantUids: string[];
  fen: string;
  pgn: string;
  turn: PieceColor;
  movesCount: number;
  status: GameStatus;
  winner: PieceColor | 'draw' | '';
  endReason: string;
  timeControl: TimeControlId;
  whiteTimeMs: number;
  blackTimeMs: number;
  drawOfferBy: PieceColor | '';
  rematchRequestedBy: PieceColor | '';
  rematchGameId: string;
  whiteEloApplied: boolean;
  blackEloApplied: boolean;
  isBotGame: boolean;
  botId: BotId | '';
  lastMoveAtMs: number;
  createdAtMs: number;
  updatedAtMs: number;
  hasPendingWrites?: boolean;
}

function mapUserDocToSummary(data: Record<string, unknown>): PlayerSummary {
  const activeGameId = typeof data.activeGameId === 'string' ? data.activeGameId : '';
  const online = Boolean(data.online);
  const rawPhotoUrl = typeof data.photoUrl === 'string' ? data.photoUrl : '';
  const safePhotoUrl = isSafeAvatarUrl(rawPhotoUrl) ? rawPhotoUrl : undefined;
  const avatarVersion =
    typeof data.avatarVersion === 'number' && Number.isInteger(data.avatarVersion) && data.avatarVersion >= 0
      ? data.avatarVersion
      : undefined;
  const peakElo =
    typeof data.peakElo === 'number' && Number.isFinite(data.peakElo) && data.peakElo >= MIN_ELO
      ? Math.min(10000, Math.round(data.peakElo))
      : undefined;
  const createdAtMs = tsToMsStrict(data.createdAt);
  const usernameChangedAtMs = tsToMsStrict(data.usernameChangedAt);

  return {
    uid: String(data.uid || ''),
    username: String(data.username || ''),
    elo: clampElo(data.elo, 300),
    wins: typeof data.wins === 'number' ? data.wins : 0,
    losses: typeof data.losses === 'number' ? data.losses : 0,
    draws: typeof data.draws === 'number' ? data.draws : 0,
    status: !online ? 'offline' : activeGameId ? 'in_game' : 'online',
    activeGameId: activeGameId || null,
    lastSeenAtMs: tsToMsStrict(data.updatedAt),
    lang: typeof data.lang === 'string' ? sanitizeLangCode(data.lang) : undefined,
    country: sanitizeCountryCode(data.country),
    boardTheme: sanitizeBoardThemeId(data.boardTheme),
    pieceSet: sanitizePieceSetId(data.pieceSet),
    photoUrl: safePhotoUrl,
    avatarVersion,
    peakElo,
    createdAtMs: typeof createdAtMs === 'number' && createdAtMs > 0 ? createdAtMs : undefined,
    usernameChangedAtMs:
      typeof usernameChangedAtMs === 'number' && usernameChangedAtMs > 0
        ? usernameChangedAtMs
        : undefined,
  };
}

function mapGameDoc(id: string, data: Record<string, unknown>): GameDocSnapshot {
  const rawBotId = typeof data.botId === 'string' ? (data.botId as BotId) : '';
  const botId: BotId | '' = rawBotId && VALID_BOT_IDS.has(rawBotId) ? rawBotId : '';
  return {
    id,
    whiteUid: String(data.whiteUid || ''),
    whiteUsername: String(data.whiteUsername || ''),
    whiteElo: clampElo(data.whiteElo, 300),
    whiteIsBot: Boolean(data.whiteIsBot),
    whiteCountry: sanitizeCountryCode(data.whiteCountry),
    blackUid: String(data.blackUid || ''),
    blackUsername: String(data.blackUsername || ''),
    blackElo: clampElo(data.blackElo, 300),
    blackIsBot: Boolean(data.blackIsBot),
    blackCountry: sanitizeCountryCode(data.blackCountry),
    participantUids: Array.isArray(data.participantUids)
      ? data.participantUids.map((u) => String(u))
      : [],
    fen: typeof data.fen === 'string' && data.fen.trim() ? data.fen : START_FEN,
    pgn: typeof data.pgn === 'string' ? data.pgn : '',
    turn: data.turn === 'b' ? 'b' : 'w',
    movesCount:
      typeof data.movesCount === 'number' && Number.isFinite(data.movesCount)
        ? Math.max(0, Math.round(data.movesCount))
        : 0,
    status: (data.status as GameStatus) || 'active',
    winner:
      data.winner === 'w' || data.winner === 'b' || data.winner === 'draw'
        ? data.winner
        : '',
    endReason: typeof data.endReason === 'string' ? data.endReason : '',
    timeControl: (data.timeControl as TimeControlId) || 'blitz_5_0',
    whiteTimeMs:
      typeof data.whiteTimeMs === 'number' && Number.isFinite(data.whiteTimeMs)
        ? Math.max(0, data.whiteTimeMs)
        : 0,
    blackTimeMs:
      typeof data.blackTimeMs === 'number' && Number.isFinite(data.blackTimeMs)
        ? Math.max(0, data.blackTimeMs)
        : 0,
    drawOfferBy: data.drawOfferBy === 'w' || data.drawOfferBy === 'b' ? data.drawOfferBy : '',
    rematchRequestedBy:
      data.rematchRequestedBy === 'w' || data.rematchRequestedBy === 'b'
        ? data.rematchRequestedBy
        : '',
    rematchGameId: typeof data.rematchGameId === 'string' ? data.rematchGameId : '',
    whiteEloApplied: Boolean(data.whiteEloApplied),
    blackEloApplied: Boolean(data.blackEloApplied),
    isBotGame: Boolean(data.isBotGame),
    botId,
    lastMoveAtMs: tsToMs(data.lastMoveAt),
    createdAtMs: tsToMs(data.createdAt),
    updatedAtMs: tsToMs(data.updatedAt),
  };
}

const ALLOWED_MOVE_QUALITIES = new Set<GameMove['quality']>([
  'book',
  'brilliant',
  'great',
  'good',
  'mistake',
  'blunder',
  'neutral',
]);

function normalizeMoveQualityForRule(quality: unknown): NonNullable<GameMove['quality']> {
  if (typeof quality === 'string' && ALLOWED_MOVE_QUALITIES.has(quality as GameMove['quality'])) {
    return quality as NonNullable<GameMove['quality']>;
  }
  return 'good';
}

export function buildResignedEndReason(actorName: string, lang?: string): string {
  const t = getFsText(lang);
  const safeActor = (actorName || '').trim() || t.whiteFallback;
  return (t.resignedReason(safeActor) || `${safeActor} resigned.`).slice(0, 200);
}

export function buildTimeoutEndReason(loserName: string, lang?: string): string {
  const t = getFsText(lang);
  const safeLoser = (loserName || '').trim() || t.whiteFallback;
  return (t.timeoutReason(safeLoser) || `${safeLoser} ran out of time.`).slice(0, 200);
}

export function buildDrawOfferMsg(actorName: string, lang?: string): string {
  const t = getFsText(lang);
  const safeActor = (actorName || '').trim() || t.whiteFallback;
  return (t.drawOfferMsg(safeActor) || `${safeActor} offers a draw.`).slice(0, 400);
}

export function buildDrawAgreedReason(lang?: string): string {
  return getFsText(lang).drawAgreedReason.slice(0, 200);
}

export function buildDrawAcceptedMsg(lang?: string): string {
  return getFsText(lang).drawAcceptedMsg.slice(0, 400);
}

export function buildDrawDeclinedMsg(actorName: string, lang?: string): string {
  const t = getFsText(lang);
  const safeActor = (actorName || '').trim() || t.whiteFallback;
  return (t.drawDeclinedMsg(safeActor) || `${safeActor} declined the draw.`).slice(0, 400);
}

export function classifyMoveFirestoreError(
  error: unknown,
  isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true
): MoveSubmissionErrorCode {
  if (isOnline === false) {
    return 'connection';
  }
  const errCode =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '').toLowerCase()
      : '';
  const errMsg =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === 'string'
        ? error.toLowerCase()
        : '';

  if (
    errCode === 'unavailable' ||
    errCode === 'deadline-exceeded' ||
    errCode === 'cancelled' ||
    errMsg.includes('unavailable') ||
    errMsg.includes('deadline-exceeded') ||
    errMsg.includes('offline') ||
    errMsg.includes('network') ||
    errMsg.includes('could not reach') ||
    errMsg.includes('failed to fetch')
  ) {
    return 'connection';
  }
  if (
    errCode === 'aborted' ||
    errCode === 'already-exists' ||
    errMsg.includes('aborted') ||
    errMsg.includes('already-exists')
  ) {
    return 'sync_error';
  }
  if (
    errCode === 'permission-denied' ||
    errCode === 'unauthenticated' ||
    errMsg.includes('permission-denied') ||
    errMsg.includes('missing or insufficient permissions')
  ) {
    return 'server_error';
  }
  return 'server_error';
}

export function computeMoveOutcome(
  chess: Chess,
  movingColor: PieceColor,
  whiteUsername: string,
  blackUsername: string,
  lang?: string
): {
  status: GameStatus;
  winner: PieceColor | 'draw' | '';
  endReason: string;
} {
  const t = getFsText(lang);
  if (chess.isCheckmate()) {
    return {
      status: 'checkmate',
      winner: movingColor,
      endReason: t.checkmateWins(movingColor === 'w' ? whiteUsername : blackUsername),
    };
  }
  if (chess.isStalemate()) {
    return {
      status: 'stalemate',
      winner: 'draw',
      endReason: t.stalemateDraw,
    };
  }
  if (chess.isThreefoldRepetition()) {
    return {
      status: 'draw',
      winner: 'draw',
      endReason: t.repetitionDraw,
    };
  }
  if (chess.isInsufficientMaterial()) {
    return {
      status: 'draw',
      winner: 'draw',
      endReason: t.insufficientDraw,
    };
  }
  if (chess.isDraw()) {
    return {
      status: 'draw',
      winner: 'draw',
      endReason: t.fiftyMoveDraw,
    };
  }
  return {
    status: 'active',
    winner: '',
    endReason: '',
  };
}

export function assembleGameState(
  docSnap: GameDocSnapshot,
  moves: GameMove[],
  chat: ChatMessage[]
): GameState {
  const botIdVal = docSnap.botId ? (docSnap.botId as BotId) : undefined;
  return {
    id: docSnap.id,
    white: {
      uid: docSnap.whiteUid,
      username: docSnap.whiteUsername,
      elo: docSnap.whiteElo,
      isBot: docSnap.whiteIsBot,
      botId: docSnap.whiteIsBot ? botIdVal : undefined,
      country: docSnap.whiteCountry,
    },
    black: {
      uid: docSnap.blackUid,
      username: docSnap.blackUsername,
      elo: docSnap.blackElo,
      isBot: docSnap.blackIsBot,
      botId: docSnap.blackIsBot ? botIdVal : undefined,
      country: docSnap.blackCountry,
    },
    fen: docSnap.fen || START_FEN,
    pgn: typeof docSnap.pgn === 'string' ? docSnap.pgn : '',
    turn: docSnap.turn === 'b' ? 'b' : 'w',
    moves: Array.isArray(moves) ? moves : [],
    status: docSnap.status || 'active',
    winner: docSnap.winner === '' ? null : docSnap.winner,
    endReason: docSnap.endReason || undefined,
    timeControl: docSnap.timeControl || 'blitz_5_0',
    whiteTimeMs: Number.isFinite(docSnap.whiteTimeMs) ? docSnap.whiteTimeMs : 0,
    blackTimeMs: Number.isFinite(docSnap.blackTimeMs) ? docSnap.blackTimeMs : 0,
    lastMoveAt: docSnap.lastMoveAtMs,
    createdAt: docSnap.createdAtMs,
    drawOfferBy: docSnap.drawOfferBy === '' ? null : docSnap.drawOfferBy,
    rematchRequestedBy: docSnap.rematchRequestedBy === '' ? null : docSnap.rematchRequestedBy,
    rematchGameId: docSnap.rematchGameId || undefined,
    whiteEloApplied: docSnap.whiteEloApplied,
    blackEloApplied: docSnap.blackEloApplied,
    chat: Array.isArray(chat) ? chat : [],
    isBotGame: docSnap.isBotGame,
    botId: botIdVal,
  };
}

export async function registerBioChessUsername(
  uid: string,
  rawUsername: string,
  rawLang = 'en',
  rawCountry = 'US'
): Promise<{ ok: true; profile: PlayerSummary } | { ok: false; error: string }> {
  const t = getFsText(rawLang);
  const v = validateUsernameInput(rawUsername, rawLang);
  if (!v.ok) return v;

  const lang = sanitizeLangCode(rawLang);
  const country = sanitizeCountryCode(rawCountry) || 'US';

  const usernamePath = `usernames/${v.key}`;
  let claimOwnedByMe = false;
  try {
    const [existingUserSnap, existingClaim] = await Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'usernames', v.key)),
    ]);
    if (existingUserSnap.exists()) {
      return { ok: true, profile: mapUserDocToSummary(existingUserSnap.data()) };
    }
    claimOwnedByMe = existingClaim.exists() && existingClaim.data()?.uid === uid;
    if (existingClaim.exists() && !claimOwnedByMe) {
      return { ok: false, error: t.usernameTaken };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, usernamePath);
  }

  try {
    const batch = writeBatch(db);
    if (!claimOwnedByMe) {
      batch.set(doc(db, 'usernames', v.key), {
        uid,
        username: v.username,
        createdAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'users', uid), {
      uid,
      username: v.username,
      key: v.key,
      elo: 300,
      wins: 0,
      losses: 0,
      draws: 0,
      online: true,
      activeGameId: '',
      lang,
      country,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    return {
      ok: true,
      profile: {
        uid,
        username: v.username,
        elo: 300,
        wins: 0,
        losses: 0,
        draws: 0,
        status: 'online',
        activeGameId: null,
        lang,
        country,
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateUserLocale(
  uid: string,
  rawLang: string,
  rawCountry: string
): Promise<void> {
  const path = `users/${uid}`;
  const lang = sanitizeLangCode(rawLang);
  const country = sanitizeCountryCode(rawCountry) || 'IT';
  try {
    await updateDoc(doc(db, 'users', uid), {
      lang,
      country,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserBoardPreferences(
  uid: string,
  prefs: { boardTheme?: BoardThemeId; pieceSet?: PieceSetId }
): Promise<void> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  const cleanBoard = sanitizeBoardThemeId(prefs.boardTheme);
  const cleanPieces = sanitizePieceSetId(prefs.pieceSet);
  if (cleanBoard) {
    payload.boardTheme = cleanBoard;
  }
  if (cleanPieces) {
    payload.pieceSet = cleanPieces;
  }
  if (!cleanBoard && !cleanPieces) return;
  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setPresence(
  uid: string,
  online: boolean,
  activeGameId?: string
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      online,
      updatedAt: serverTimestamp(),
    };
    if (activeGameId !== undefined) {
      payload.activeGameId = activeGameId;
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function ensureMinEloFloor(uid: string): Promise<void> {
  if (!uid || migratingMinEloUids.has(uid)) return;
  migratingMinEloUids.add(uid);
  try {
    await runTransaction(db, async (tx) => {
      const userRef = doc(db, 'users', uid);
      const snap = await tx.get(userRef);
      if (!snap.exists()) return;
      const data = snap.data();
      if (typeof data.elo !== 'number' || !Number.isFinite(data.elo) || data.elo < MIN_ELO) {
        tx.update(userRef, {
          elo: MIN_ELO,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    console.warn('[BioChess][ELO] Minimum ELO migration deferred:', err);
  } finally {
    migratingMinEloUids.delete(uid);
  }
}

export function subscribeMyProfile(
  uid: string,
  onProfile: (profile: PlayerSummary | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onProfile(null);
        return;
      }
      const rawData = snap.data();
      if (!isValidUserDocForRules(rawData, uid)) {
        void repairLegacyUserProfileIfNeeded(uid);
      } else if (
        typeof rawData.elo !== 'number' ||
        !Number.isFinite(rawData.elo) ||
        rawData.elo < MIN_ELO
      ) {
        void ensureMinEloFloor(uid);
      }
      onProfile(mapUserDocToSummary(rawData));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeOnlinePlayers(
  myUid: string,
  onPlayers: (players: PlayerSummary[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(collection(db, 'users'), where('online', '==', true), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapUserDocToSummary(d.data()))
        .filter((p) => p.uid !== myUid)
        .sort((a, b) => b.elo - a.elo);
      onPlayers(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'users');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeLeaderboard(
  onLeaderboard: (players: PlayerSummary[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'users'),
    where('elo', '>=', 0),
    orderBy('elo', 'desc'),
    limit(12)
  );
  return onSnapshot(
    q,
    (snap) => {
      onLeaderboard(
        snap.docs
          .map((d) => mapUserDocToSummary(d.data()))
          .sort((a, b) => b.elo - a.elo)
      );
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'users');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeRecentMatches(
  onMatches: (matches: RecentMatchSummary[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'recentMatches'),
    where('createdAt', '>', Timestamp.fromMillis(0)),
    orderBy('createdAt', 'desc'),
    limit(10)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: RecentMatchSummary[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          white: String(data.white || ''),
          black: String(data.black || ''),
          winner:
            data.winner === 'w' || data.winner === 'b' || data.winner === 'draw'
              ? data.winner
              : null,
          status: (data.status as GameStatus) || 'draw',
          endReason: String(data.endReason || ''),
          movesCount: typeof data.movesCount === 'number' ? data.movesCount : 0,
          timeControl: (data.timeControl as TimeControlId) || 'blitz_5_0',
          finishedAt: tsToMs(data.createdAt),
          isBotGame: Boolean(data.isBotGame),
        };
      });
      onMatches(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'recentMatches');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeChallenges(
  uid: string,
  onIncoming: (challenges: Challenge[]) => void,
  onOutgoing: (challenges: Challenge[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const qIncoming = query(collection(db, 'challenges'), where('toUid', '==', uid), limit(25));
  const qOutgoing = query(collection(db, 'challenges'), where('fromUid', '==', uid), limit(25));

  const mapDoc = (id: string, data: Record<string, unknown>): Challenge => ({
    id,
    fromUid: String(data.fromUid || ''),
    from: String(data.fromUsername || ''),
    fromElo: clampElo(data.fromElo, 300),
    fromCountry: sanitizeCountryCode(data.fromCountry),
    toUid: String(data.toUid || ''),
    to: String(data.toUsername || ''),
    toCountry: sanitizeCountryCode(data.toCountry),
    timeControl: (data.timeControl as TimeControlId) || 'blitz_5_0',
    colorPref: (data.colorPref as ColorPref) || 'random',
    createdAt: tsToMs(data.createdAt),
    expiresAt: typeof data.expiresAtMs === 'number' ? data.expiresAtMs : Date.now() + 300000,
    targetOnline: true,
  });

  const unsub1 = onSnapshot(
    qIncoming,
    (snap) => {
      const now = Date.now();
      const pending = snap.docs
        .filter((d) => {
          const data = d.data();
          const exp = typeof data.expiresAtMs === 'number' ? data.expiresAtMs : now + 1000;
          return data.status === 'pending' && exp > now;
        })
        .map((d) => mapDoc(d.id, d.data()))
        .sort((a, b) => b.createdAt - a.createdAt);
      onIncoming(pending);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'challenges');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );

  const unsub2 = onSnapshot(
    qOutgoing,
    (snap) => {
      const now = Date.now();
      const pending = snap.docs
        .filter((d) => {
          const data = d.data();
          const exp = typeof data.expiresAtMs === 'number' ? data.expiresAtMs : now + 1000;
          return data.status === 'pending' && exp > now;
        })
        .map((d) => mapDoc(d.id, d.data()))
        .sort((a, b) => b.createdAt - a.createdAt);
      onOutgoing(pending);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'challenges');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );

  return () => {
    unsub1();
    unsub2();
  };
}

export function subscribeMyGames(
  uid: string,
  onGamesUpdate: (activeGames: GameDocSnapshot[], unappliedFinished: GameDocSnapshot[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const q = query(
    collection(db, 'games'),
    where('participantUids', 'array-contains', uid),
    limit(500)
  );
  return onSnapshot(
    q,
    (snap) => {
      const docs = snap.docs.map((d) => mapGameDoc(d.id, d.data()));
      const activeGames = docs
        .filter((g) => g.status === 'active')
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);

      const unapplied = docs.filter((g) => {
        if (g.status === 'active') return false;
        const isWhite = !g.whiteIsBot && g.whiteUid === uid;
        const isBlack = !g.blackIsBot && g.blackUid === uid;
        return (isWhite && !g.whiteEloApplied) || (isBlack && !g.blackEloApplied);
      });

      onGamesUpdate(activeGames, unapplied);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'games');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeGameRoom(
  gameId: string,
  onGame: (gameDoc: GameDocSnapshot | null) => void,
  onMoves: (moves: GameMove[]) => void,
  onMessages: (messages: ChatMessage[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const unsubGame = onSnapshot(
    doc(db, 'games', gameId),
    (snap) => {
      if (!snap.exists()) {
        onGame(null);
        return;
      }
      const mapped = mapGameDoc(snap.id, snap.data());
      mapped.hasPendingWrites = snap.metadata.hasPendingWrites;
      onGame(mapped);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, `games/${gameId}`);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );

  const qMoves = query(collection(db, 'games', gameId, 'moves'), orderBy('ply', 'asc'));
  const unsubMoves = onSnapshot(
    qMoves,
    (snap) => {
      const list: GameMove[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          san: String(data.san || ''),
          from: String(data.from || ''),
          to: String(data.to || ''),
          fen: String(data.fen || ''),
          color: data.color === 'b' ? 'b' : 'w',
          captured: data.captured ? String(data.captured) : undefined,
          promotion: data.promotion ? String(data.promotion) : undefined,
          quality: data.quality as GameMove['quality'],
          cpLoss: typeof data.cpLoss === 'number' ? data.cpLoss : 0,
          timestamp: tsToMs(data.createdAt),
        };
      });
      onMoves(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `games/${gameId}/moves`);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );

  const qMsgs = query(collection(db, 'games', gameId, 'messages'), orderBy('createdAt', 'asc'));
  const unsubMsgs = onSnapshot(
    qMsgs,
    (snap) => {
      const list: ChatMessage[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          sender: String(data.sender || ''),
          text: String(data.text || ''),
          timestamp: tsToMs(data.createdAt),
          kind:
            data.kind === 'bot' || data.kind === 'system' || data.kind === 'player'
              ? data.kind
              : 'player',
        };
      });
      onMessages(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, `games/${gameId}/messages`);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );

  return () => {
    unsubGame();
    unsubMoves();
    unsubMsgs();
  };
}

export async function sendChallengeToUser(
  me: PlayerSummary,
  myUid: string,
  targetRawUsername: string,
  timeControl: TimeControlId,
  colorPref: ColorPref,
  lang?: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const t = getFsText(lang || me.lang);
  const trimmed = targetRawUsername.trim();
  const key = normalizeUsernameKey(trimmed);
  if (!USERNAME_REGEX.test(trimmed)) {
    return { ok: false, error: t.invalidOpponent };
  }
  if (key === normalizeUsernameKey(me.username)) {
    return { ok: false, error: t.cannotChallengeSelf };
  }

  let targetUid = '';
  try {
    const claimSnap = await getDoc(doc(db, 'usernames', key));
    if (!claimSnap.exists()) {
      return { ok: false, error: t.playerNotFound(trimmed) };
    }
    targetUid = String(claimSnap.data().uid || '');
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `usernames/${key}`);
  }

  if (!targetUid || targetUid === myUid) {
    return { ok: false, error: t.cannotChallengeSelf };
  }

  let targetUsername = trimmed;
  let targetCountry: string | undefined;
  try {
    const userSnap = await getDoc(doc(db, 'users', targetUid));
    if (!userSnap.exists()) {
      return { ok: false, error: t.playerUnavailable(trimmed) };
    }
    const targetData = userSnap.data();
    targetUsername = String(targetData.username || trimmed).slice(0, 20);
    targetCountry = sanitizeCountryCode(targetData.country);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${targetUid}`);
  }

  const fromCountry = sanitizeCountryCode(me.country);
  const challengeId = makeEntityId('ch');
  try {
    const batch = writeBatch(db);
    const challengePayload: Record<string, unknown> = {
      id: challengeId,
      fromUid: myUid,
      fromUsername: me.username.slice(0, 20),
      fromElo: clampElo(me.elo, 300),
      toUid: targetUid,
      toUsername: targetUsername,
      timeControl,
      colorPref,
      status: 'pending',
      gameId: '',
      expiresAtMs: Date.now() + 5 * 60 * 1000,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (fromCountry) challengePayload.fromCountry = fromCountry;
    if (targetCountry) challengePayload.toCountry = targetCountry;

    batch.set(doc(db, 'challenges', challengeId), challengePayload);
    await batch.commit();
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `challenges/${challengeId}`);
  }
}

export async function cancelPendingChallenge(challengeId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'challenges', challengeId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `challenges/${challengeId}`);
  }
}

export async function respondToChallenge(
  challengeId: string,
  accept: boolean,
  myUid: string,
  lang?: string
): Promise<{ ok: true; gameId?: string } | { ok: false; error: string }> {
  const t = getFsText(lang);
  if (!accept) {
    try {
      await updateDoc(doc(db, 'challenges', challengeId), {
        status: 'declined',
        updatedAt: serverTimestamp(),
      });
      return { ok: true };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `challenges/${challengeId}`);
    }
  }

  let chData: Record<string, unknown>;
  try {
    const chSnap = await getDoc(doc(db, 'challenges', challengeId));
    if (!chSnap.exists() || chSnap.data().status !== 'pending') {
      return { ok: false, error: t.challengeUnavailable };
    }
    chData = chSnap.data();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `challenges/${challengeId}`);
  }

  const fromUid = String(chData.fromUid || '');
  const toUid = String(chData.toUid || '');
  const timeControl = (chData.timeControl as TimeControlId) || 'blitz_5_0';
  const colorPref = (chData.colorPref as ColorPref) || 'random';

  let fromProfile: { username: string; elo: number; country?: string };
  let toProfile: { username: string; elo: number; country?: string };
  let toRawData: Record<string, unknown> = {};
  try {
    const [fromSnap, toSnap] = await Promise.all([
      getDoc(doc(db, 'users', fromUid)),
      getDoc(doc(db, 'users', toUid)),
    ]);
    if (!fromSnap.exists() || !toSnap.exists()) {
      return { ok: false, error: t.onePlayerUnavailable };
    }
    const fd = fromSnap.data();
    const td = toSnap.data();
    toRawData = td;
    fromProfile = {
      username: String(fd.username || chData.fromUsername || t.whiteFallback).trim(),
      elo: clampElo(fd.elo, 300),
      country: sanitizeCountryCode(fd.country) || sanitizeCountryCode(chData.fromCountry),
    };
    toProfile = {
      username: String(td.username || chData.toUsername || t.blackFallback).trim(),
      elo: clampElo(td.elo, 300),
      country: sanitizeCountryCode(td.country) || sanitizeCountryCode(chData.toCountry),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${fromUid}`);
  }

  const challengerPlaysWhite =
    colorPref === 'w' ? true : colorPref === 'b' ? false : Math.random() < 0.5;

  const whiteUid = challengerPlaysWhite ? fromUid : toUid;
  const whiteUsername = (
    (challengerPlaysWhite ? fromProfile.username : toProfile.username) || t.whiteFallback
  )
    .slice(0, 32)
    .padEnd(2, '_');
  const whiteElo = challengerPlaysWhite ? fromProfile.elo : toProfile.elo;
  const whiteCountry = challengerPlaysWhite ? fromProfile.country : toProfile.country;

  const blackUid = challengerPlaysWhite ? toUid : fromUid;
  const blackUsername = (
    (challengerPlaysWhite ? toProfile.username : fromProfile.username) || t.blackFallback
  )
    .slice(0, 32)
    .padEnd(2, '_');
  const blackElo = challengerPlaysWhite ? toProfile.elo : fromProfile.elo;
  const blackCountry = challengerPlaysWhite ? toProfile.country : fromProfile.country;

  const gameId = makeEntityId('game');
  const tc = TIME_CONTROLS[timeControl] || TIME_CONTROLS.blitz_5_0;
  const startMsgId = makeEntityId('msg');

  try {
    const batch = writeBatch(db);
    const gamePayload: Record<string, unknown> = {
      id: gameId,
      whiteUid,
      whiteUsername,
      whiteElo: clampElo(whiteElo, 300),
      whiteIsBot: false,
      blackUid,
      blackUsername,
      blackElo: clampElo(blackElo, 300),
      blackIsBot: false,
      participantUids: [whiteUid, blackUid],
      fen: START_FEN,
      pgn: '',
      turn: 'w',
      movesCount: 0,
      status: 'active',
      winner: '',
      endReason: '',
      timeControl: TIME_CONTROLS[timeControl] ? timeControl : 'blitz_5_0',
      whiteTimeMs: tc.initialMs,
      blackTimeMs: tc.initialMs,
      drawOfferBy: '',
      rematchRequestedBy: '',
      rematchGameId: '',
      whiteEloApplied: false,
      blackEloApplied: false,
      isBotGame: false,
      botId: '',
      lastMoveAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (whiteCountry) gamePayload.whiteCountry = whiteCountry;
    if (blackCountry) gamePayload.blackCountry = blackCountry;

    batch.set(doc(db, 'games', gameId), gamePayload);
    batch.set(doc(db, 'games', gameId, 'messages', startMsgId), {
      id: startMsgId,
      sender: 'BioChess',
      authorUid: myUid,
      text: t.matchStarted,
      kind: 'system',
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'challenges', challengeId), {
      status: 'accepted',
      gameId,
      updatedAt: serverTimestamp(),
    });
    if (isValidUserDocForRules(toRawData, myUid)) {
      batch.update(doc(db, 'users', myUid), {
        online: true,
        activeGameId: gameId,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(
        doc(db, 'users', myUid),
        buildSanitizedUserProfilePayload({ ...toRawData, online: true, activeGameId: gameId }, myUid)
      );
    }
    await batch.commit();
    return { ok: true, gameId };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `games/${gameId}`);
  }
}

export async function createBotGameInFirestore(
  me: PlayerSummary,
  myUid: string,
  botId: BotId,
  timeControl: TimeControlId,
  colorPref: ColorPref,
  lang?: string
): Promise<string> {
  const bot = BOT_DEFINITIONS[botId];
  const botLang = lang || me.lang;
  const playerPlaysWhite =
    colorPref === 'w' ? true : colorPref === 'b' ? false : Math.random() < 0.5;

  const gameId = makeEntityId('game');
  const tc = TIME_CONTROLS[timeControl];
  const greetMsgId = makeEntityId('msg');

  const myCountry = sanitizeCountryCode(me.country);
  const botCountry = sanitizeCountryCode(bot.country);
  const whiteCountry = playerPlaysWhite ? myCountry : botCountry;
  const blackCountry = playerPlaysWhite ? botCountry : myCountry;

  try {
    const batch = writeBatch(db);
    const gamePayload: Record<string, unknown> = {
      id: gameId,
      whiteUid: playerPlaysWhite ? myUid : 'bot',
      whiteUsername: (playerPlaysWhite ? me.username : bot.name).slice(0, 32),
      whiteElo: playerPlaysWhite ? clampElo(me.elo, 300) : clampElo(bot.elo, 300),
      whiteIsBot: !playerPlaysWhite,
      blackUid: playerPlaysWhite ? 'bot' : myUid,
      blackUsername: (playerPlaysWhite ? bot.name : me.username).slice(0, 32),
      blackElo: playerPlaysWhite ? clampElo(bot.elo, 300) : clampElo(me.elo, 300),
      blackIsBot: playerPlaysWhite,
      participantUids: [myUid],
      fen: START_FEN,
      pgn: '',
      turn: 'w',
      movesCount: 0,
      status: 'active',
      winner: '',
      endReason: '',
      timeControl,
      whiteTimeMs: tc.initialMs,
      blackTimeMs: tc.initialMs,
      drawOfferBy: '',
      rematchRequestedBy: '',
      rematchGameId: '',
      whiteEloApplied: false,
      blackEloApplied: false,
      isBotGame: true,
      botId,
      lastMoveAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (whiteCountry) gamePayload.whiteCountry = whiteCountry;
    if (blackCountry) gamePayload.blackCountry = blackCountry;

    batch.set(doc(db, 'games', gameId), gamePayload);
    batch.set(doc(db, 'games', gameId, 'messages', greetMsgId), {
      id: greetMsgId,
      sender: bot.name.slice(0, 32),
      authorUid: myUid,
      text: getBotGreeting(botId, me.username, botLang).slice(0, 400),
      kind: 'bot',
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', myUid), {
      online: true,
      activeGameId: gameId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return gameId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `games/${gameId}`);
  }
}

export function buildChessWithHistory(game: {
  fen: string;
  pgn?: string;
  moves?: Array<{ from: string; to: string; promotion?: string }>;
}): Chess {
  if (game.moves && game.moves.length > 0) {
    try {
      const replayed = new Chess();
      let ok = true;
      for (const m of game.moves) {
        const res = replayed.move({
          from: m.from,
          to: m.to,
          ...(m.promotion ? { promotion: m.promotion } : {}),
        });
        if (!res) {
          ok = false;
          break;
        }
      }
      if (ok && replayed.fen() === game.fen) {
        return replayed;
      }
    } catch {
      // fall through to PGN / FEN fallback
    }
  }

  if (game.pgn && game.pgn.trim().length > 0) {
    try {
      const fromPgn = new Chess();
      fromPgn.loadPgn(game.pgn);
      if (fromPgn.fen() === game.fen) {
        return fromPgn;
      }
    } catch {
      // fall through to bare FEN fallback
    }
  }

  try {
    return new Chess(game.fen);
  } catch {
    return new Chess();
  }
}

export async function submitMoveToFirestore(params: {
  game: GameState;
  uid: string;
  from: string;
  to: string;
  promotion?: 'q' | 'r' | 'b' | 'n';
  liveWhiteMs: number;
  liveBlackMs: number;
  botChatText?: string | null;
  expectedMovesCount?: number;
  branchFromPly?: number;
  lang?: string;
}): Promise<SubmitMoveResult> {
  const {
    game,
    uid,
    from,
    to,
    promotion,
    liveWhiteMs,
    liveBlackMs,
    botChatText,
    expectedMovesCount,
    branchFromPly,
    lang,
  } = params;
  const t = getFsText(lang);
  const uiDict = getUiDict(lang);

  const isDummyGame = Boolean(game.isBotGame && game.botId === 'dummy');
  const safeBranchPly =
    isDummyGame &&
    typeof branchFromPly === 'number' &&
    Number.isFinite(branchFromPly) &&
    branchFromPly >= 0 &&
    branchFromPly <= game.moves.length
      ? Math.round(branchFromPly)
      : undefined;
  const isBranchingRequest = safeBranchPly !== undefined && safeBranchPly < game.moves.length;
  const canEditEndedDummy =
    isBranchingRequest &&
    (game.status === 'checkmate' || game.status === 'stalemate' || game.status === 'draw');

  if (game.status !== 'active' && !canEditEndedDummy) {
    return { ok: false, errorCode: 'game_ended', error: uiDict.errMoveGameEnded };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, errorCode: 'connection', error: uiDict.errMoveConnection };
  }

  // Pre-validate locally and pre-compute move quality outside the Firestore transaction
  // so the transaction never holds read locks during CPU engine evaluation.
  const preSliceMoves = isBranchingRequest ? game.moves.slice(0, safeBranchPly) : game.moves;
  const preBaseFen = isBranchingRequest
    ? safeBranchPly === 0
      ? START_FEN
      : preSliceMoves[safeBranchPly! - 1]?.fen || START_FEN
    : game.fen;
  const preChess = isBranchingRequest
    ? buildChessWithHistory({ fen: preBaseFen, pgn: '', moves: preSliceMoves })
    : buildChessWithHistory(game);
  const preMovingColor = preChess.turn();
  const prevMove =
    preSliceMoves.length > 0 ? preSliceMoves[preSliceMoves.length - 1] : undefined;

  let preMoveRes;
  try {
    const fromPiece = preChess.get(from as Square);
    const isPawnPromotion =
      fromPiece?.type === 'p' &&
      ((fromPiece.color === 'w' && to[1] === '8') ||
        (fromPiece.color === 'b' && to[1] === '1'));
    preMoveRes = preChess.move({
      from,
      to,
      ...(promotion ? { promotion } : isPawnPromotion ? { promotion: 'q' } : {}),
    });
  } catch {
    return { ok: false, errorCode: 'illegal_move', error: uiDict.errMoveIllegal };
  }
  if (!preMoveRes) {
    return { ok: false, errorCode: 'illegal_move', error: uiDict.errMoveIllegal };
  }

  const preBaseMovesCount = isBranchingRequest
    ? safeBranchPly!
    : Math.max(
        game.moves.length,
        typeof expectedMovesCount === 'number' && Number.isFinite(expectedMovesCount)
          ? expectedMovesCount
          : 0
      );

  let preEvalResult: {
    quality: GameMove['quality'];
    cpLoss: number;
    classification?: GameMove['classification'];
    isDefinitive?: boolean;
  } = {
    quality: 'good',
    cpLoss: 0,
    isDefinitive: false,
  };
  // Only evaluate synchronously for Bot/Dummy games. Online PvP moves must commit
  // immediately without blocking the main JS thread on alpha-beta searches.
  if (game.isBotGame) {
    try {
      preEvalResult = await evaluatePlayedMoveWithStockfish(
        preBaseFen,
        from,
        to,
        preMoveRes.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
        prevMove ? { to: prevMove.to, captured: prevMove.captured } : undefined,
        preBaseMovesCount
      );
    } catch {
      preEvalResult = { quality: 'good', cpLoss: 0, isDefinitive: false };
    }
  }

  const gameRef = doc(db, 'games', game.id);
  const recentRef = doc(db, 'recentMatches', game.id);
  const botMsgId = botChatText && game.isBotGame && game.botId ? makeEntityId('msg') : '';

  const executeMoveTx = () =>
    runTransaction(db, async (tx) => {
      const latestSnap = await tx.get(gameRef);
      if (!latestSnap.exists()) {
        return {
          ok: false as const,
          errorCode: 'server_error' as const,
          error: uiDict.errMoveServer,
        };
      }

      const latest = mapGameDoc(latestSnap.id, latestSnap.data());
      const isDummyLatest = Boolean(latest.isBotGame && latest.botId === 'dummy');
      const txBranchPly =
        isDummyLatest &&
        safeBranchPly !== undefined &&
        safeBranchPly >= 0 &&
        safeBranchPly <= latest.movesCount
          ? safeBranchPly
          : undefined;
      const txBranching = txBranchPly !== undefined && txBranchPly < latest.movesCount;

      // Check idempotency if the expected ply was already committed by an earlier attempt
      if (
        !txBranching &&
        typeof expectedMovesCount === 'number' &&
        Number.isFinite(expectedMovesCount) &&
        latest.movesCount === expectedMovesCount + 1
      ) {
        const committedMoveRef = doc(db, 'games', latest.id, 'moves', String(expectedMovesCount + 1));
        const committedMoveSnap = await tx.get(committedMoveRef);
        if (committedMoveSnap.exists()) {
          const md = committedMoveSnap.data();
          if (md.authorUid === uid && md.from === from && md.to === to) {
            const sanStr = String(md.san || '');
            return {
              ok: true as const,
              nextStatus: latest.status,
              movedColor: (md.color === 'b' ? 'b' : 'w') as PieceColor,
              captured: md.captured ? String(md.captured) : undefined,
              inCheck: sanStr.includes('+') || sanStr.includes('#'),
              quality: (md.quality as GameMove['quality']) || 'good',
            };
          }
        }
      }

      const canRewindLatestDummy =
        txBranching &&
        (latest.status === 'checkmate' || latest.status === 'stalemate' || latest.status === 'draw');

      if (latest.status !== 'active' && !canRewindLatestDummy) {
        return {
          ok: false as const,
          errorCode: 'game_ended' as const,
          error: uiDict.errMoveGameEnded,
        };
      }

      if (
        !txBranching &&
        typeof expectedMovesCount === 'number' &&
        Number.isFinite(expectedMovesCount) &&
        latest.movesCount !== expectedMovesCount
      ) {
        return {
          ok: false as const,
          errorCode: 'sync_error' as const,
          error: uiDict.errMoveSync,
        };
      }

      if (!latest.isBotGame) {
        const expectedTurnUid = latest.turn === 'w' ? latest.whiteUid : latest.blackUid;
        if (expectedTurnUid !== uid) {
          return {
            ok: false as const,
            errorCode: 'sync_error' as const,
            error: uiDict.errMoveSync,
          };
        }
      }

      let branchBaseFen = latest.fen;
      let chess: Chess;
      if (txBranching) {
        if (txBranchPly! === 0) {
          branchBaseFen = START_FEN;
        } else {
          const branchMoveSnap = await tx.get(
            doc(db, 'games', latest.id, 'moves', String(txBranchPly!))
          );
          branchBaseFen = branchMoveSnap.exists()
            ? String(branchMoveSnap.data().fen || START_FEN)
            : preBaseFen;
        }
        const sliceHistory = game.moves.slice(0, txBranchPly!);
        const matchesSlice =
          sliceHistory.length === txBranchPly! &&
          (txBranchPly! === 0 || sliceHistory[txBranchPly! - 1]?.fen === branchBaseFen);
        chess = matchesSlice
          ? buildChessWithHistory({ fen: branchBaseFen, pgn: '', moves: sliceHistory })
          : new Chess(branchBaseFen);
      } else {
        const alignedMoves =
          game.moves.length === latest.movesCount ? game.moves : undefined;
        chess = buildChessWithHistory({
          fen: latest.fen,
          pgn: latest.pgn,
          moves: alignedMoves,
        });
      }
      const movingColor = chess.turn();

      if (!latest.isBotGame && movingColor !== latest.turn) {
        return {
          ok: false as const,
          errorCode: 'sync_error' as const,
          error: uiDict.errMoveSync,
        };
      }

      let moveRes;
      try {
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
        return {
          ok: false as const,
          errorCode: 'illegal_move' as const,
          error: uiDict.errMoveIllegal,
        };
      }
      if (!moveRes) {
        return {
          ok: false as const,
          errorCode: 'illegal_move' as const,
          error: uiDict.errMoveIllegal,
        };
      }

      const baseMovesCount = txBranching ? txBranchPly! : latest.movesCount;
      const tc = TIME_CONTROLS[latest.timeControl] || TIME_CONTROLS.blitz_5_0;
      const isDummyTraining = Boolean(latest.isBotGame && latest.botId === 'dummy');
      const isClockedActiveTurn =
        !isDummyTraining && latest.timeControl !== 'unlimited' && baseMovesCount >= 1;

      const moverRemainingBeforeMove = movingColor === 'w' ? liveWhiteMs : liveBlackMs;
      if (isClockedActiveTurn && moverRemainingBeforeMove <= 0) {
        return {
          ok: false as const,
          errorCode: 'time_expired' as const,
          error: uiDict.errMoveTimeout,
        };
      }

      let nextWhiteMs = Math.max(
        0,
        Math.min(86400000, Math.round(Number.isFinite(liveWhiteMs) ? liveWhiteMs : latest.whiteTimeMs))
      );
      let nextBlackMs = Math.max(
        0,
        Math.min(86400000, Math.round(Number.isFinite(liveBlackMs) ? liveBlackMs : latest.blackTimeMs))
      );
      if (isClockedActiveTurn) {
        if (movingColor === 'w') {
          nextWhiteMs = Math.max(1, Math.min(86400000, nextWhiteMs + tc.incrementMs));
        } else {
          nextBlackMs = Math.max(1, Math.min(86400000, nextBlackMs + tc.incrementMs));
        }
      }

      const outcome = computeMoveOutcome(
        chess,
        movingColor,
        latest.whiteUsername,
        latest.blackUsername,
        lang
      );
      const nextStatus = outcome.status;
      const nextWinner = outcome.winner;
      const nextEndReason = outcome.endReason;

      let recentAlreadyExists = false;
      if (nextStatus !== 'active') {
        const recentSnap = await tx.get(recentRef);
        recentAlreadyExists = recentSnap.exists();
      }

      let evalResult = preEvalResult;
      if (latest.isBotGame && branchBaseFen !== preBaseFen) {
        try {
          const reEval = evaluatePlayedMove(
            branchBaseFen,
            from,
            to,
            moveRes.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
            undefined,
            baseMovesCount
          );
          evalResult = {
            quality: reEval.quality,
            cpLoss: reEval.cpLoss,
            classification: reEval.classification,
            isDefinitive: false,
          };
        } catch {
          evalResult = { quality: 'good', cpLoss: 0, isDefinitive: false };
        }
      }

      const nextPly = baseMovesCount + 1;
      const moveDocId = String(nextPly);
      const safeCpLoss = Number.isFinite(evalResult.cpLoss)
        ? Math.max(0, Math.min(200000, Math.round(evalResult.cpLoss)))
        : 0;

      const safeMoveQuality = normalizeMoveQualityForRule(evalResult.quality);

      tx.set(doc(db, 'games', latest.id, 'moves', moveDocId), {
        ply: nextPly,
        san: moveRes.san.slice(0, 16),
        from: moveRes.from,
        to: moveRes.to,
        fen: chess.fen().slice(0, 200),
        color: movingColor,
        captured: moveRes.captured ? String(moveRes.captured).slice(0, 2) : '',
        promotion: moveRes.promotion ? String(moveRes.promotion).slice(0, 2) : '',
        quality: safeMoveQuality,
        cpLoss: safeCpLoss,
        authorUid: uid,
        createdAt: serverTimestamp(),
      });

      if (txBranching && latest.movesCount > nextPly) {
        const maxDeletePly = Math.min(latest.movesCount, nextPly + 400);
        for (let p = nextPly + 1; p <= maxDeletePly; p++) {
          tx.delete(doc(db, 'games', latest.id, 'moves', String(p)));
        }
      }

      const rawLatestData = latestSnap.data();
      const moveUpdatePatch: Record<string, unknown> = {
        fen: chess.fen().slice(0, 200),
        pgn: chess.pgn().slice(0, 8000),
        turn: chess.turn(),
        movesCount: nextPly,
        status: nextStatus,
        winner: nextWinner,
        endReason: nextEndReason.slice(0, 200),
        whiteTimeMs: nextWhiteMs,
        blackTimeMs: nextBlackMs,
        drawOfferBy: '',
        lastMoveAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (isValidGameDocShape(rawLatestData, latestSnap.id)) {
        tx.update(gameRef, moveUpdatePatch);
      } else {
        tx.set(
          gameRef,
          buildSanitizedFullGameDoc(latestSnap.id, rawLatestData, moveUpdatePatch)
        );
      }

      if (botChatText && latest.isBotGame && latest.botId && botMsgId) {
        tx.set(doc(db, 'games', latest.id, 'messages', botMsgId), {
          id: botMsgId,
          sender: BOT_DEFINITIONS[latest.botId].name.slice(0, 32),
          authorUid: uid,
          text: botChatText.slice(0, 400),
          kind: 'bot',
          createdAt: serverTimestamp(),
        });
      }

      const safeWhiteName = (latest.whiteUsername.trim() || t.whiteFallback)
        .slice(0, 32)
        .padEnd(2, '_');
      const safeBlackName = (latest.blackUsername.trim() || t.blackFallback)
        .slice(0, 32)
        .padEnd(2, '_');

      return {
        ok: true as const,
        nextStatus,
        movedColor: movingColor,
        captured: moveRes.captured,
        inCheck: chess.inCheck(),
        quality: safeMoveQuality,
        recentPayload:
          nextStatus !== 'active' && !recentAlreadyExists
            ? {
                id: latest.id,
                white: safeWhiteName,
                black: safeBlackName,
                winner: nextWinner || 'draw',
                status: nextStatus,
                endReason: nextEndReason.slice(0, 200),
                movesCount: nextPly,
                timeControl: latest.timeControl,
                isBotGame: latest.isBotGame,
                authorUid: uid,
                createdAt: serverTimestamp(),
              }
            : null,
      };
    });

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const txOutcome = await executeMoveTx();
      if (txOutcome.ok && txOutcome.recentPayload) {
        const recentPayload = txOutcome.recentPayload;
        void (async () => {
          try {
            const recentSnap = await getDoc(recentRef);
            if (!recentSnap.exists()) {
              await setDoc(recentRef, recentPayload);
            }
          } catch (postErr) {
            console.warn('[BioChess][Move] Post-move recentMatches write skipped:', postErr);
          }
        })();
      }
      if (txOutcome.ok) {
        return {
          ok: true,
          nextStatus: txOutcome.nextStatus,
          movedColor: txOutcome.movedColor,
          captured: txOutcome.captured,
          inCheck: txOutcome.inCheck,
          quality: txOutcome.quality,
          ...(preEvalResult.classification && preEvalResult.isDefinitive !== false
            ? {
                classification: preEvalResult.classification,
                cpLoss: Math.max(0, Math.round(preEvalResult.cpLoss)),
                isDefinitive: true,
              }
            : { isDefinitive: false }),
        };
      }
      return txOutcome;
    } catch (error) {
      lastError = error;
      const errCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code || '').toLowerCase()
          : '';
      const isTransient =
        errCode === 'aborted' ||
        errCode === 'unavailable' ||
        errCode === 'deadline-exceeded' ||
        errCode === 'cancelled' ||
        errCode === 'internal' ||
        errCode === 'unknown' ||
        errCode === 'resource-exhausted';
      if (isTransient && attempt < 2) {
        await new Promise((r) => setTimeout(r, attempt === 0 ? 120 : 300));
        continue;
      }
      break;
    }
  }

  // Handle concurrent game-end, idempotent network drop, or turn mismatch cleanly
  try {
    let latestSnap;
    try {
      latestSnap = await getDocFromServer(gameRef);
    } catch {
      latestSnap = await getDoc(gameRef);
    }
    if (!latestSnap.exists()) {
      return { ok: false, errorCode: 'server_error', error: uiDict.errMoveServer };
    }
    const latestData = latestSnap.data();
    const latestMovesCount =
      typeof latestData.movesCount === 'number' ? latestData.movesCount : 0;

    if (!isBranchingRequest && latestMovesCount >= preBaseMovesCount + 1) {
      try {
        const committedSnap = await getDoc(
          doc(db, 'games', game.id, 'moves', String(preBaseMovesCount + 1))
        );
        if (committedSnap.exists()) {
          const md = committedSnap.data();
          if (md.authorUid === uid && md.from === from && md.to === to) {
            const sanStr = String(md.san || '');
            return {
              ok: true,
              nextStatus: (latestData.status as GameStatus) || 'active',
              movedColor: md.color === 'b' ? 'b' : 'w',
              captured: md.captured ? String(md.captured) : undefined,
              inCheck: sanStr.includes('+') || sanStr.includes('#'),
              quality: (md.quality as GameMove['quality']) || 'good',
            };
          }
        }
      } catch {
        // continue to status / sync checks below
      }
    }

    if (latestData.status !== 'active' && !isBranchingRequest) {
      return { ok: false, errorCode: 'game_ended', error: uiDict.errMoveGameEnded };
    }
    if (
      !isBranchingRequest &&
      ((!latestData.isBotGame && latestData.turn !== preMovingColor) ||
        latestMovesCount >= preBaseMovesCount + 1)
    ) {
      return { ok: false, errorCode: 'sync_error', error: uiDict.errMoveSync };
    }
  } catch {
    // fall through to categorized error below
  }

  const rawErrCode =
    typeof lastError === 'object' && lastError !== null && 'code' in lastError
      ? String((lastError as { code?: unknown }).code || '')
      : '';
  console.error('[BioChess][Move] Move transaction failed:', {
    gameId: game.id,
    nextPly: preBaseMovesCount + 1,
    isBotGame: game.isBotGame,
    errCode: rawErrCode || 'unknown',
    error: lastError,
  });
  const classifiedCode = classifyMoveFirestoreError(lastError);
  const classifiedMsg =
    classifiedCode === 'connection'
      ? uiDict.errMoveConnection
      : classifiedCode === 'sync_error'
        ? uiDict.errMoveSync
        : uiDict.errMoveServer;
  return { ok: false, errorCode: classifiedCode, error: classifiedMsg };
}

export async function runBotTurnInFirestore(params: {
  game: GameState;
  uid: string;
  liveWhiteMs: number;
  liveBlackMs: number;
  humanLastMoveMeta?: { quality: GameMove['quality']; captured?: string; inCheck: boolean };
  lang?: string;
  onMoveClassified?: (payload: {
    gameId: string;
    plyIndex: number;
    from: string;
    to: string;
    fenAfter: string;
    classification: NonNullable<GameMove['classification']>;
    cpLoss: number;
    quality: NonNullable<GameMove['quality']>;
  }) => void;
}): Promise<boolean> {
  const { game, uid, liveWhiteMs, liveBlackMs, humanLastMoveMeta, lang, onMoveClassified } = params;
  if (game.status !== 'active' || !game.isBotGame || !game.botId || game.botId === 'dummy') {
    return false;
  }

  const botColor: PieceColor = game.white.isBot ? 'w' : 'b';
  if (game.turn !== botColor) return false;

  const botMove = chooseBotMove(game.fen, game.botId);
  if (!botMove) return false;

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

  const res = await submitMoveToFirestore({
    game,
    uid,
    from: botMove.from,
    to: botMove.to,
    promotion: (botMove.promotion as 'q' | 'r' | 'b' | 'n' | undefined) || undefined,
    liveWhiteMs,
    liveBlackMs,
    botChatText: botComment,
    lang,
  });

  if (!res.ok) {
    return false;
  }

  if (onMoveClassified && res.classification && res.isDefinitive !== false) {
    try {
      const ch = new Chess(game.fen);
      const played = ch.move({
        from: botMove.from,
        to: botMove.to,
        ...(botMove.promotion ? { promotion: botMove.promotion } : {}),
      });
      if (played) {
        onMoveClassified({
          gameId: game.id,
          plyIndex: game.moves.length,
          from: played.from,
          to: played.to,
          fenAfter: ch.fen(),
          classification: res.classification,
          cpLoss: typeof res.cpLoss === 'number' ? Math.max(0, Math.round(res.cpLoss)) : 0,
          quality: res.quality || 'good',
        });
      }
    } catch {
      // non-fatal
    }
  }

  if (res.nextStatus === 'checkmate' && game.botId) {
    const winMsg = getBotMoveComment(game.botId, 'checkmate_win', lang);
    if (winMsg) {
      await sendSystemOrBotChatMessage({
        gameId: game.id,
        uid,
        sender: BOT_DEFINITIONS[game.botId].name,
        text: winMsg,
        kind: 'bot',
      });
    }
  } else if (res.nextStatus === 'active' && game.botId && !botComment) {
    if (res.captured === 'q') {
      const text = getBotMoveComment(game.botId, 'capture_queen', lang);
      if (text) {
        await sendSystemOrBotChatMessage({
          gameId: game.id,
          uid,
          sender: BOT_DEFINITIONS[game.botId].name,
          text,
          kind: 'bot',
        });
      }
    } else if (res.inCheck && Math.random() < 0.35) {
      const text = getBotMoveComment(game.botId, 'check_given', lang);
      if (text) {
        await sendSystemOrBotChatMessage({
          gameId: game.id,
          uid,
          sender: BOT_DEFINITIONS[game.botId].name,
          text,
          kind: 'bot',
        });
      }
    }
  }

  return true;
}

export async function sendSystemOrBotChatMessage(params: {
  gameId: string;
  uid: string;
  sender: string;
  text: string;
  kind: 'player' | 'bot' | 'system';
}): Promise<void> {
  const clean = params.text.replace(/\s+/g, ' ').trim().slice(0, 400);
  if (!clean) return;
  const msgId = makeEntityId('msg');
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'games', params.gameId, 'messages', msgId), {
      id: msgId,
      sender: (params.sender.trim() || 'Player').slice(0, 32),
      authorUid: params.uid,
      text: clean,
      kind: params.kind,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `games/${params.gameId}/messages/${msgId}`);
  }
}

export async function sendPlayerChatAndMaybeBotReply(
  game: GameState,
  uid: string,
  myUsername: string,
  rawText: string,
  lang?: string
): Promise<void> {
  const clean = rawText.replace(/\s+/g, ' ').trim().slice(0, 400);
  if (!clean) return;

  await sendSystemOrBotChatMessage({
    gameId: game.id,
    uid,
    sender: myUsername,
    text: clean,
    kind: 'player',
  });

  if (game.isBotGame && game.botId) {
    const botId = game.botId;
    const botColor: PieceColor = game.white.isBot ? 'w' : 'b';
    const replyText = getBotChatReply(botId, clean, game.fen, botColor, game.moves.length, lang);
    setTimeout(() => {
      void sendSystemOrBotChatMessage({
        gameId: game.id,
        uid,
        sender: BOT_DEFINITIONS[botId].name,
        text: replyText,
        kind: 'bot',
      });
    }, 350);
  }
}

export async function resignGameInFirestore(
  game: GameState,
  myColor: PieceColor,
  myUsername: string,
  uid: string,
  lang?: string
): Promise<void> {
  if (!game?.id || game.status !== 'active') return;
  const t = getFsText(lang);
  const gameRef = doc(db, 'games', game.id);
  const recentRef = doc(db, 'recentMatches', game.id);

  type ResignTxResult =
    | { committed: false }
    | {
        committed: true;
        latest: GameDocSnapshot;
        winner: PieceColor;
        endReason: string;
        safeWhiteName: string;
        safeBlackName: string;
        safeMovesCount: number;
      };

  const executeResignTx = (): Promise<ResignTxResult> =>
    runTransaction(db, async (tx) => {
      const latestSnap = await tx.get(gameRef);
      if (!latestSnap.exists()) return { committed: false };
      const latest = mapGameDoc(latestSnap.id, latestSnap.data());
      if (latest.status !== 'active') return { committed: false };

      const actualMyColor: PieceColor =
        !latest.whiteIsBot && latest.whiteUid === uid
          ? 'w'
          : !latest.blackIsBot && latest.blackUid === uid
            ? 'b'
            : myColor;
      const winner: PieceColor = actualMyColor === 'w' ? 'b' : 'w';
      const fallbackActor =
        actualMyColor === 'w'
          ? latest.whiteUsername.trim() || t.whiteFallback
          : latest.blackUsername.trim() || t.blackFallback;
      const safeUsername = (myUsername || '').trim() || fallbackActor;
      const endReason = (t.resignedReason(safeUsername) || `${safeUsername} resigned.`).slice(0, 200);
      const safeWhiteName = (latest.whiteUsername.trim() || t.whiteFallback).slice(0, 32).padEnd(2, '_');
      const safeBlackName = (latest.blackUsername.trim() || t.blackFallback).slice(0, 32).padEnd(2, '_');
      const safeMovesCount = Math.max(
        0,
        Math.min(2000, Math.round(Number.isFinite(latest.movesCount) ? latest.movesCount : 0))
      );

      const rawLatest = latestSnap.data();
      const resignPatch: Record<string, unknown> = {
        status: 'resigned',
        winner,
        endReason,
        drawOfferBy: '',
        updatedAt: serverTimestamp(),
      };
      if (isValidGameDocShape(rawLatest, latestSnap.id)) {
        tx.update(gameRef, resignPatch);
      } else {
        tx.set(
          gameRef,
          buildSanitizedFullGameDoc(latestSnap.id, rawLatest, resignPatch)
        );
      }

      return {
        committed: true,
        latest,
        winner,
        endReason,
        safeWhiteName,
        safeBlackName,
        safeMovesCount,
      };
    });

  let lastError: unknown;
  let resignResult: ResignTxResult | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      resignResult = await executeResignTx();
      break;
    } catch (error) {
      lastError = error;
      const errCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code || '').toLowerCase()
          : '';
      const isTransient =
        errCode === 'aborted' ||
        errCode === 'unavailable' ||
        errCode === 'deadline-exceeded' ||
        errCode === 'cancelled' ||
        errCode === 'internal' ||
        errCode === 'unknown' ||
        errCode === 'resource-exhausted';
      if (isTransient && attempt < 2) {
        await new Promise((r) => setTimeout(r, attempt === 0 ? 120 : 300));
        continue;
      }
      break;
    }
  }

  if (resignResult) {
    if (!resignResult.committed) return;
    // Best-effort secondary writes (system chat message + public recentMatches summary for non-Dummy games)
    try {
      const msgId = makeEntityId('msg');
      const msgRef = doc(db, 'games', game.id, 'messages', msgId);
      await setDoc(msgRef, {
        id: msgId,
        sender: 'BioChess',
        authorUid: uid,
        text: resignResult.endReason.slice(0, 400),
        kind: 'system',
        createdAt: serverTimestamp(),
      });
    } catch (msgErr) {
      console.warn('[BioChess][Resign] Post-resign chat message write skipped:', msgErr);
    }

    const isDummyGame = Boolean(
      resignResult.latest.isBotGame && resignResult.latest.botId === 'dummy'
    );
    if (!isDummyGame) {
      try {
        const recentSnap = await getDoc(recentRef);
        if (!recentSnap.exists()) {
          await setDoc(recentRef, {
            id: resignResult.latest.id,
            white: resignResult.safeWhiteName,
            black: resignResult.safeBlackName,
            winner: resignResult.winner,
            status: 'resigned',
            endReason: resignResult.endReason,
            movesCount: resignResult.safeMovesCount,
            timeControl: resignResult.latest.timeControl,
            isBotGame: resignResult.latest.isBotGame,
            authorUid: uid,
            createdAt: serverTimestamp(),
          });
        }
      } catch (recentErr) {
        console.warn('[BioChess][Resign] Post-resign recentMatches write skipped:', recentErr);
      }
    }
    return;
  }

  try {
    let latestSnap;
    try {
      latestSnap = await getDocFromServer(gameRef);
    } catch {
      latestSnap = await getDoc(gameRef);
    }
    if (!latestSnap.exists() || latestSnap.data()?.status !== 'active') {
      return;
    }
  } catch {
    // ignore secondary check failure
  }
  try {
    handleFirestoreError(lastError, OperationType.WRITE, `games/${game.id}`);
  } catch (wrapped) {
    if (
      wrapped instanceof Error &&
      typeof lastError === 'object' &&
      lastError !== null &&
      'code' in lastError
    ) {
      (wrapped as Error & { code?: unknown }).code = (lastError as { code?: unknown }).code;
    }
    throw wrapped;
  }
}

export async function claimTimeoutInFirestore(
  game: GameState,
  timedOutColor: PieceColor,
  uid: string,
  lang?: string
): Promise<'claimed' | 'already_resolved'> {
  const t = getFsText(lang);
  console.info('[BioChess][Timeout] claimTimeoutInFirestore invoked', {
    gameId: game.id,
    timedOutColor,
    clientStatus: game.status,
    clientTurn: game.turn,
    clientMovesLen: game.moves.length,
    timeControl: game.timeControl,
    uid,
  });

  if (
    game.status !== 'active' ||
    (game.isBotGame && game.botId === 'dummy') ||
    game.timeControl === 'unlimited' ||
    game.moves.length < 1 ||
    game.turn !== timedOutColor
  ) {
    return 'already_resolved';
  }

  const gameRef = doc(db, 'games', game.id);
  const recentRef = doc(db, 'recentMatches', game.id);
  const msgId = makeEntityId('msg');
  const msgRef = doc(db, 'games', game.id, 'messages', msgId);

  try {
    const outcome = await runTransaction(db, async (tx) => {
      const latestSnap = await tx.get(gameRef);
      if (!latestSnap.exists()) {
        return 'already_resolved' as const;
      }
      const latest = mapGameDoc(latestSnap.id, latestSnap.data());

      if (
        latest.status !== 'active' ||
        (latest.isBotGame && latest.botId === 'dummy') ||
        latest.timeControl === 'unlimited' ||
        latest.movesCount < 1 ||
        latest.turn !== timedOutColor
      ) {
        return 'already_resolved' as const;
      }

      const winner: PieceColor = timedOutColor === 'w' ? 'b' : 'w';
      const loserName = timedOutColor === 'w' ? latest.whiteUsername : latest.blackUsername;
      const safeWhiteName = (latest.whiteUsername.trim() || t.whiteFallback).slice(0, 32).padEnd(2, '_');
      const safeBlackName = (latest.blackUsername.trim() || t.blackFallback).slice(0, 32).padEnd(2, '_');
      const endReason = t.timeoutReason(loserName || (timedOutColor === 'w' ? t.whiteFallback : t.blackFallback)).slice(0, 200);
      const clampClock = (ms: number) =>
        Math.max(0, Math.min(86400000, Math.round(Number.isFinite(ms) ? ms : 0)));
      const nextWhiteTimeMs = timedOutColor === 'w' ? 0 : clampClock(latest.whiteTimeMs);
      const nextBlackTimeMs = timedOutColor === 'b' ? 0 : clampClock(latest.blackTimeMs);
      const recentSnap = await tx.get(recentRef);
      const safeMovesCount = Math.max(1, Math.min(2000, Math.round(latest.movesCount)));

      const rawLatest = latestSnap.data();
      const timeoutPatch: Record<string, unknown> = {
        status: 'timeout',
        winner,
        endReason,
        whiteTimeMs: nextWhiteTimeMs,
        blackTimeMs: nextBlackTimeMs,
        drawOfferBy: '',
        updatedAt: serverTimestamp(),
      };
      if (isValidGameDocShape(rawLatest, latestSnap.id)) {
        tx.update(gameRef, timeoutPatch);
      } else {
        tx.set(
          gameRef,
          buildSanitizedFullGameDoc(latestSnap.id, rawLatest, timeoutPatch)
        );
      }
      if (!recentSnap.exists()) {
        tx.set(recentRef, {
          id: latest.id,
          white: safeWhiteName,
          black: safeBlackName,
          winner,
          status: 'timeout',
          endReason,
          movesCount: safeMovesCount,
          timeControl: latest.timeControl,
          isBotGame: latest.isBotGame,
          authorUid: uid,
          createdAt: serverTimestamp(),
        });
      }
      tx.set(msgRef, {
        id: msgId,
        sender: 'BioChess',
        authorUid: uid,
        text: endReason,
        kind: 'system',
        createdAt: serverTimestamp(),
      });
      return 'claimed' as const;
    });

    console.info('[BioChess][Timeout] Transaction outcome', { gameId: game.id, outcome });
    return outcome;
  } catch (error) {
    console.warn('[BioChess][Timeout] Transaction failed; inspecting authoritative game state', {
      gameId: game.id,
      error,
    });
    try {
      const checkSnap = await getDoc(gameRef);
      if (!checkSnap.exists()) return 'already_resolved';
      const checkDoc = mapGameDoc(checkSnap.id, checkSnap.data());
      if (checkDoc.status !== 'active' || checkDoc.turn !== timedOutColor) {
        return 'already_resolved';
      }
    } catch {
      // ignore secondary check errors
    }
    handleFirestoreError(error, OperationType.WRITE, `games/${game.id}`);
  }
}

export async function offerDrawInFirestore(
  game: GameState,
  myColor: PieceColor,
  myUsername: string,
  uid: string,
  lang?: string
): Promise<void> {
  if (game.status !== 'active' || game.drawOfferBy === myColor) return;
  const t = getFsText(lang);
  const gameRef = doc(db, 'games', game.id);
  const msgId = makeEntityId('msg');
  const msgRef = doc(db, 'games', game.id, 'messages', msgId);

  try {
    await runTransaction(db, async (tx) => {
      const latestSnap = await tx.get(gameRef);
      if (!latestSnap.exists()) return;
      const latest = mapGameDoc(latestSnap.id, latestSnap.data());
      if (latest.status !== 'active' || latest.drawOfferBy !== '') return;

      const rawLatest = latestSnap.data();
      const offerPatch: Record<string, unknown> = {
        drawOfferBy: myColor,
        updatedAt: serverTimestamp(),
      };
      if (isValidGameDocShape(rawLatest, latestSnap.id)) {
        tx.update(gameRef, offerPatch);
      } else {
        tx.set(gameRef, buildSanitizedFullGameDoc(latestSnap.id, rawLatest, offerPatch));
      }
      tx.set(msgRef, {
        id: msgId,
        sender: 'BioChess',
        authorUid: uid,
        text: t.drawOfferMsg(myUsername).slice(0, 400),
        kind: 'system',
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `games/${game.id}`);
  }

  if (game.isBotGame && game.botId) {
    const botId = game.botId;
    const chess = new Chess(game.fen);
    const botAccepts =
      botId === 'dummy' || (game.moves.length >= 24 && !chess.inCheck() && botId === 'knight');
    setTimeout(() => {
      void respondDrawInFirestore(
        { ...game, drawOfferBy: myColor },
        botAccepts,
        BOT_DEFINITIONS[botId].name,
        uid,
        lang
      );
    }, 380);
  }
}

export async function respondDrawInFirestore(
  game: GameState,
  accept: boolean,
  responderName: string,
  uid: string,
  lang?: string
): Promise<void> {
  if (!game?.id || game.status !== 'active' || !game.drawOfferBy) return;
  const t = getFsText(lang);
  const gameRef = doc(db, 'games', game.id);
  const recentRef = doc(db, 'recentMatches', game.id);

  const executeDrawTx = () => {
    const msgId = makeEntityId('msg');
    const msgRef = doc(db, 'games', game.id, 'messages', msgId);
    return runTransaction(db, async (tx) => {
      const latestSnap = await tx.get(gameRef);
      if (!latestSnap.exists()) return;
      const latest = mapGameDoc(latestSnap.id, latestSnap.data());
      if (latest.status !== 'active' || !latest.drawOfferBy) return;

      const safeResponder = (responderName || '').trim() || 'Player';
      const rawLatest = latestSnap.data();
      if (accept) {
        const recentSnap = await tx.get(recentRef);
        const endReason = t.drawAgreedReason.slice(0, 200);
        const safeWhiteName = (latest.whiteUsername.trim() || t.whiteFallback).slice(0, 32).padEnd(2, '_');
        const safeBlackName = (latest.blackUsername.trim() || t.blackFallback).slice(0, 32).padEnd(2, '_');
        const safeMovesCount = Math.max(
          0,
          Math.min(2000, Math.round(Number.isFinite(latest.movesCount) ? latest.movesCount : 0))
        );

        const acceptPatch: Record<string, unknown> = {
          status: 'draw',
          winner: 'draw',
          endReason,
          drawOfferBy: '',
          updatedAt: serverTimestamp(),
        };
        if (isValidGameDocShape(rawLatest, latestSnap.id)) {
          tx.update(gameRef, acceptPatch);
        } else {
          tx.set(
            gameRef,
            buildSanitizedFullGameDoc(latestSnap.id, rawLatest, acceptPatch)
          );
        }
        if (!recentSnap.exists()) {
          tx.set(recentRef, {
            id: latest.id,
            white: safeWhiteName,
            black: safeBlackName,
            winner: 'draw',
            status: 'draw',
            endReason,
            movesCount: safeMovesCount,
            timeControl: latest.timeControl,
            isBotGame: latest.isBotGame,
            authorUid: uid,
            createdAt: serverTimestamp(),
          });
        }
        tx.set(msgRef, {
          id: msgId,
          sender: latest.isBotGame ? safeResponder.slice(0, 32) : 'BioChess',
          authorUid: uid,
          text: (latest.isBotGame ? getLocalizedBotDrawReply(true, lang) : t.drawAcceptedMsg).slice(0, 400),
          kind: latest.isBotGame ? 'bot' : 'system',
          createdAt: serverTimestamp(),
        });
      } else {
        const declinePatch: Record<string, unknown> = {
          drawOfferBy: '',
          updatedAt: serverTimestamp(),
        };
        if (isValidGameDocShape(rawLatest, latestSnap.id)) {
          tx.update(gameRef, declinePatch);
        } else {
          tx.set(
            gameRef,
            buildSanitizedFullGameDoc(latestSnap.id, rawLatest, declinePatch)
          );
        }
        tx.set(msgRef, {
          id: msgId,
          sender: latest.isBotGame ? safeResponder.slice(0, 32) : 'BioChess',
          authorUid: uid,
          text: (latest.isBotGame
            ? getLocalizedBotDrawReply(false, lang)
            : t.drawDeclinedMsg(safeResponder)
          ).slice(0, 400),
          kind: latest.isBotGame ? 'bot' : 'system',
          createdAt: serverTimestamp(),
        });
      }
    });
  };

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await executeDrawTx();
      return;
    } catch (error) {
      lastError = error;
      const errCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code || '').toLowerCase()
          : '';
      const isTransient =
        errCode === 'aborted' ||
        errCode === 'unavailable' ||
        errCode === 'deadline-exceeded';
      if (isTransient && attempt < 2) {
        await new Promise((r) => setTimeout(r, attempt === 0 ? 100 : 250));
        continue;
      }
      break;
    }
  }

  try {
    let latestSnap;
    try {
      latestSnap = await getDocFromServer(gameRef);
    } catch {
      latestSnap = await getDoc(gameRef);
    }
    if (!latestSnap.exists() || latestSnap.data()?.status !== 'active') {
      return;
    }
  } catch {
    // ignore
  }
  handleFirestoreError(lastError, OperationType.WRITE, `games/${game.id}`);
}

export async function requestOrAcceptRematchInFirestore(
  game: GameState,
  myColor: PieceColor,
  uid: string,
  lang?: string
): Promise<string | null> {
  if (game.rematchGameId) return game.rematchGameId;
  if (game.status === 'active') return null;

  const gameRef = doc(db, 'games', game.id);
  const userRef = doc(db, 'users', uid);

  const buildRematchWriteData = (
    latestGame: GameDocSnapshot,
    userData: Record<string, unknown> | null,
    newGameId: string,
    newMsgId: string
  ) => {
    const nextWhiteUid = latestGame.blackIsBot ? 'bot' : latestGame.blackUid;
    const nextBlackUid = latestGame.whiteIsBot ? 'bot' : latestGame.whiteUid;
    const nextWhiteIsBot = latestGame.blackIsBot;
    const nextBlackIsBot = latestGame.whiteIsBot;

    const myLatestElo = userData ? clampElo(userData.elo, 300) : undefined;
    const myLatestUsername = userData ? String(userData.username || '').trim() : '';
    const myLatestCountry = userData ? sanitizeCountryCode(userData.country) : undefined;

    const t = getFsText(lang);
    const rawNextWhiteName =
      (!nextWhiteIsBot && nextWhiteUid === uid && myLatestUsername) ||
      latestGame.blackUsername.trim() ||
      t.whiteFallback;
    const rawNextBlackName =
      (!nextBlackIsBot && nextBlackUid === uid && myLatestUsername) ||
      latestGame.whiteUsername.trim() ||
      t.blackFallback;

    const nextWhiteUsername = rawNextWhiteName.trim().slice(0, 32).padEnd(2, '_');
    const nextBlackUsername = rawNextBlackName.trim().slice(0, 32).padEnd(2, '_');

    const nextWhiteElo =
      !nextWhiteIsBot && nextWhiteUid === uid && myLatestElo !== undefined
        ? myLatestElo
        : clampElo(latestGame.blackElo, 300);
    const nextBlackElo =
      !nextBlackIsBot && nextBlackUid === uid && myLatestElo !== undefined
        ? myLatestElo
        : clampElo(latestGame.whiteElo, 300);

    const nextWhiteCountry =
      (!nextWhiteIsBot && nextWhiteUid === uid ? myLatestCountry : undefined) ||
      sanitizeCountryCode(latestGame.blackCountry);
    const nextBlackCountry =
      (!nextBlackIsBot && nextBlackUid === uid ? myLatestCountry : undefined) ||
      sanitizeCountryCode(latestGame.whiteCountry);

    const participantUids = Array.from(
      new Set(
        [nextWhiteUid, nextBlackUid].filter((u): u is string => Boolean(u && u !== 'bot'))
      )
    );

    const safeTimeControl: TimeControlId = TIME_CONTROLS[latestGame.timeControl]
      ? latestGame.timeControl
      : 'blitz_5_0';
    const tc = TIME_CONTROLS[safeTimeControl];

    const resolvedBotId: BotId | '' = latestGame.isBotGame
      ? latestGame.botId && VALID_BOT_IDS.has(latestGame.botId)
        ? latestGame.botId
        : 'knight'
      : '';

    const rematchPayload: Record<string, unknown> = {
      id: newGameId,
      whiteUid: nextWhiteUid,
      whiteUsername: nextWhiteUsername,
      whiteElo: nextWhiteElo,
      whiteIsBot: nextWhiteIsBot,
      blackUid: nextBlackUid,
      blackUsername: nextBlackUsername,
      blackElo: nextBlackElo,
      blackIsBot: nextBlackIsBot,
      participantUids,
      fen: START_FEN,
      pgn: '',
      turn: 'w',
      movesCount: 0,
      status: 'active',
      winner: '',
      endReason: '',
      timeControl: safeTimeControl,
      whiteTimeMs: tc.initialMs,
      blackTimeMs: tc.initialMs,
      drawOfferBy: '',
      rematchRequestedBy: '',
      rematchGameId: '',
      whiteEloApplied: false,
      blackEloApplied: false,
      isBotGame: latestGame.isBotGame,
      botId: resolvedBotId,
      lastMoveAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (nextWhiteCountry) rematchPayload.whiteCountry = nextWhiteCountry;
    if (nextBlackCountry) rematchPayload.blackCountry = nextBlackCountry;

    const botDef =
      latestGame.isBotGame && resolvedBotId ? BOT_DEFINITIONS[resolvedBotId] : undefined;
    const humanName = nextWhiteIsBot ? nextBlackUsername : nextWhiteUsername;
    const greetingText = botDef
      ? getBotGreeting(botDef.id, humanName, lang).trim().slice(0, 400) || t.goodGameFallback
      : t.rematchStartedMsg;

    const msgPayload = {
      id: newMsgId,
      sender: botDef ? botDef.name.slice(0, 32) : 'BioChess',
      authorUid: uid,
      text: greetingText,
      kind: latestGame.isBotGame ? 'bot' : 'system',
      createdAt: serverTimestamp(),
    };

    return { rematchPayload, msgPayload };
  };

  const resolveColorAndAction = (latestGame: GameDocSnapshot) => {
    const actualMyColor: PieceColor =
      !latestGame.whiteIsBot && latestGame.whiteUid === uid
        ? 'w'
        : !latestGame.blackIsBot && latestGame.blackUid === uid
          ? 'b'
          : myColor;

    const shouldCreateNow =
      latestGame.isBotGame ||
      (latestGame.rematchRequestedBy !== '' && latestGame.rematchRequestedBy !== actualMyColor);

    return { actualMyColor, shouldCreateNow };
  };

  try {
    const candidateNewGameId = makeEntityId('game');
    const candidateMsgId = makeEntityId('msg');
    const newGameRef = doc(db, 'games', candidateNewGameId);
    const newMsgRef = doc(db, 'games', candidateNewGameId, 'messages', candidateMsgId);

    const resultGameId = await runTransaction(db, async (tx) => {
      const [latestGameSnap, userSnap] = await Promise.all([
        tx.get(gameRef),
        tx.get(userRef),
      ]);
      if (!latestGameSnap.exists()) return null;

      const rawLatestGame = latestGameSnap.data();
      const latestGame = mapGameDoc(latestGameSnap.id, rawLatestGame);
      if (latestGame.status === 'active') return null;

      if (latestGame.rematchGameId) {
        return latestGame.rematchGameId;
      }

      const { actualMyColor, shouldCreateNow } = resolveColorAndAction(latestGame);

      if (!shouldCreateNow) {
        if (latestGame.rematchRequestedBy === actualMyColor) {
          return null;
        }
        const requestPatch = {
          rematchRequestedBy: actualMyColor,
          updatedAt: serverTimestamp(),
        };
        if (isValidGameDocShape(rawLatestGame, latestGameSnap.id)) {
          tx.update(gameRef, requestPatch);
        } else {
          tx.set(
            gameRef,
            buildSanitizedFullGameDoc(latestGameSnap.id, rawLatestGame, requestPatch)
          );
        }
        return null;
      }

      const userData = userSnap.exists() ? userSnap.data() : null;
      const { rematchPayload, msgPayload } = buildRematchWriteData(
        latestGame,
        userData,
        candidateNewGameId,
        candidateMsgId
      );

      tx.set(newGameRef, rematchPayload);
      tx.set(newMsgRef, msgPayload);
      const linkPatch = {
        ...(latestGame.rematchRequestedBy ? { rematchRequestedBy: '' } : {}),
        rematchGameId: candidateNewGameId,
        updatedAt: serverTimestamp(),
      };
      if (isValidGameDocShape(rawLatestGame, latestGameSnap.id)) {
        tx.update(gameRef, linkPatch);
      } else {
        tx.set(
          gameRef,
          buildSanitizedFullGameDoc(latestGameSnap.id, rawLatestGame, linkPatch)
        );
      }
      if (userData) {
        if (isValidUserDocForRules(userData, uid)) {
          tx.update(userRef, {
            online: true,
            activeGameId: candidateNewGameId,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(
            userRef,
            buildSanitizedUserProfilePayload(
              { ...userData, online: true, activeGameId: candidateNewGameId },
              uid
            )
          );
        }
      }

      return candidateNewGameId;
    });

    return resultGameId;
  } catch (txError) {
    console.warn('[BioChess][Rematch] Atomic rematch transaction failed, attempting resilient fallback:', txError);
    try {
      const [checkSnap, userSnap] = await Promise.all([
        getDoc(gameRef),
        getDoc(userRef),
      ]);

      if (checkSnap.exists()) {
        const rawChecked = checkSnap.data();
        const checked = mapGameDoc(checkSnap.id, rawChecked);
        if (checked.rematchGameId) {
          return checked.rematchGameId;
        }
        if (checked.status === 'active') {
          return null;
        }

        const { actualMyColor, shouldCreateNow } = resolveColorAndAction(checked);
        if (!shouldCreateNow) {
          if (checked.rematchRequestedBy === actualMyColor) {
            return null;
          }
          const reqPatch = {
            rematchRequestedBy: actualMyColor,
            updatedAt: serverTimestamp(),
          };
          if (isValidGameDocShape(rawChecked, checkSnap.id)) {
            await updateDoc(gameRef, reqPatch);
          } else {
            await setDoc(gameRef, buildSanitizedFullGameDoc(checkSnap.id, rawChecked, reqPatch));
          }
          return null;
        }

        const fallbackGameId = makeEntityId('game');
        const fallbackMsgId = makeEntityId('msg');
        const fallbackGameRef = doc(db, 'games', fallbackGameId);
        const fallbackMsgRef = doc(db, 'games', fallbackGameId, 'messages', fallbackMsgId);
        const userData = userSnap.exists() ? userSnap.data() : null;
        const { rematchPayload, msgPayload } = buildRematchWriteData(
          checked,
          userData,
          fallbackGameId,
          fallbackMsgId
        );

        try {
          const batch = writeBatch(db);
          batch.set(fallbackGameRef, rematchPayload);
          batch.set(fallbackMsgRef, msgPayload);
          if (userData) {
            if (isValidUserDocForRules(userData, uid)) {
              batch.update(userRef, {
                online: true,
                activeGameId: fallbackGameId,
                updatedAt: serverTimestamp(),
              });
            } else {
              batch.set(
                userRef,
                buildSanitizedUserProfilePayload(
                  { ...userData, online: true, activeGameId: fallbackGameId },
                  uid
                )
              );
            }
          }
          await batch.commit();
        } catch (batchWithUserErr) {
          console.warn('[BioChess][Rematch] Fallback batch with user update failed, retrying without user update:', batchWithUserErr);
          const minBatch = writeBatch(db);
          minBatch.set(fallbackGameRef, rematchPayload);
          minBatch.set(fallbackMsgRef, msgPayload);
          await minBatch.commit();
        }

        try {
          const linkPatch = {
            ...(checked.rematchRequestedBy ? { rematchRequestedBy: '' } : {}),
            rematchGameId: fallbackGameId,
            updatedAt: serverTimestamp(),
          };
          if (isValidGameDocShape(rawChecked, checkSnap.id)) {
            await updateDoc(gameRef, linkPatch);
          } else {
            await setDoc(gameRef, buildSanitizedFullGameDoc(checkSnap.id, rawChecked, linkPatch));
          }
        } catch (linkErr) {
          console.warn('[BioChess][Rematch] Non-fatal: new game created but old game link skipped:', linkErr);
        }

        return fallbackGameId;
      }
    } catch (fallbackError) {
      handleFirestoreError(fallbackError, OperationType.WRITE, `games/${game.id}`);
    }
    handleFirestoreError(txError, OperationType.WRITE, `games/${game.id}`);
  }
}

const ALLOWED_GAME_DOC_KEYS = new Set([
  'id',
  'whiteUid',
  'whiteUsername',
  'whiteElo',
  'whiteIsBot',
  'blackUid',
  'blackUsername',
  'blackElo',
  'blackIsBot',
  'participantUids',
  'fen',
  'pgn',
  'turn',
  'movesCount',
  'status',
  'winner',
  'endReason',
  'timeControl',
  'whiteTimeMs',
  'blackTimeMs',
  'drawOfferBy',
  'rematchRequestedBy',
  'rematchGameId',
  'whiteEloApplied',
  'blackEloApplied',
  'isBotGame',
  'botId',
  'whiteCountry',
  'blackCountry',
  'lastMoveAt',
  'createdAt',
  'updatedAt',
]);

const REQUIRED_GAME_DOC_KEYS = [
  'id',
  'whiteUid',
  'whiteUsername',
  'whiteElo',
  'whiteIsBot',
  'blackUid',
  'blackUsername',
  'blackElo',
  'blackIsBot',
  'participantUids',
  'fen',
  'pgn',
  'turn',
  'movesCount',
  'status',
  'winner',
  'endReason',
  'timeControl',
  'whiteTimeMs',
  'blackTimeMs',
  'drawOfferBy',
  'rematchRequestedBy',
  'rematchGameId',
  'whiteEloApplied',
  'blackEloApplied',
  'isBotGame',
  'botId',
  'lastMoveAt',
  'createdAt',
  'updatedAt',
] as const;

function isFirestoreTimestampLike(val: unknown): boolean {
  return Boolean(
    val &&
      typeof val === 'object' &&
      'toMillis' in val &&
      typeof (val as { toMillis?: unknown }).toMillis === 'function'
  );
}

function isValidIntInRange(val: unknown, min: number, max: number): boolean {
  return typeof val === 'number' && Number.isInteger(val) && val >= min && val <= max;
}

function isValidFiniteNumberInRange(val: unknown, min: number, max: number): boolean {
  return typeof val === 'number' && Number.isFinite(val) && val >= min && val <= max;
}

const ALLOWED_USER_DOC_KEYS = new Set([
  'uid',
  'username',
  'key',
  'elo',
  'wins',
  'losses',
  'draws',
  'online',
  'activeGameId',
  'createdAt',
  'updatedAt',
  'lang',
  'country',
  'boardTheme',
  'pieceSet',
  'photoUrl',
  'avatarVersion',
  'peakElo',
  'usernameChangedAt',
]);

const REQUIRED_USER_DOC_KEYS = [
  'uid',
  'username',
  'key',
  'elo',
  'wins',
  'losses',
  'draws',
  'online',
  'activeGameId',
  'createdAt',
  'updatedAt',
] as const;

function isValidIdStr(val: unknown): boolean {
  return typeof val === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(val);
}

function isValidEntityIdStr(val: unknown): boolean {
  return typeof val === 'string' && /^[a-zA-Z0-9_-]{4,128}$/.test(val);
}

function isValidUserDocForRules(raw: Record<string, unknown>, uid: string): boolean {
  if (!isValidIdStr(uid)) return false;
  for (const reqKey of REQUIRED_USER_DOC_KEYS) {
    if (!(reqKey in raw)) return false;
  }
  for (const k of Object.keys(raw)) {
    if (!ALLOWED_USER_DOC_KEYS.has(k)) return false;
  }
  if (raw.uid !== uid || !isValidIdStr(raw.uid)) return false;
  if (typeof raw.username !== 'string' || !USERNAME_REGEX.test(raw.username)) return false;
  if (typeof raw.key !== 'string' || !/^[a-z0-9_]{2,20}$/.test(raw.key)) return false;
  if (raw.username.toLowerCase() !== raw.key) return false;
  if (!isValidIntInRange(raw.elo, 0, 10000)) return false;
  if (!isValidIntInRange(raw.wins, 0, 1000000)) return false;
  if (!isValidIntInRange(raw.losses, 0, 1000000)) return false;
  if (!isValidIntInRange(raw.draws, 0, 1000000)) return false;
  if (typeof raw.online !== 'boolean') return false;
  if (
    typeof raw.activeGameId !== 'string' ||
    raw.activeGameId.length > 128 ||
    (raw.activeGameId !== '' && !isValidEntityIdStr(raw.activeGameId))
  ) {
    return false;
  }
  if ('lang' in raw && (typeof raw.lang !== 'string' || raw.lang.length < 2 || raw.lang.length > 16)) {
    return false;
  }
  if ('country' in raw && (typeof raw.country !== 'string' || !/^[A-Z]{2}$/.test(raw.country))) {
    return false;
  }
  if ('boardTheme' in raw && !sanitizeBoardThemeId(raw.boardTheme)) {
    return false;
  }
  if ('pieceSet' in raw && !sanitizePieceSetId(raw.pieceSet)) {
    return false;
  }
  if (
    'photoUrl' in raw &&
    (typeof raw.photoUrl !== 'string' ||
      raw.photoUrl.length > 512 ||
      (raw.photoUrl !== '' && !isSafeAvatarUrl(raw.photoUrl)))
  ) {
    return false;
  }
  if (
    'avatarVersion' in raw &&
    (typeof raw.avatarVersion !== 'number' || !Number.isInteger(raw.avatarVersion) || raw.avatarVersion < 0)
  ) {
    return false;
  }
  if ('peakElo' in raw && !isValidIntInRange(raw.peakElo, MIN_ELO, 10000)) {
    return false;
  }
  if ('usernameChangedAt' in raw && !isFirestoreTimestampLike(raw.usernameChangedAt)) {
    return false;
  }
  if (!isFirestoreTimestampLike(raw.createdAt) || !isFirestoreTimestampLike(raw.updatedAt)) {
    return false;
  }
  return true;
}

function buildSanitizedUserProfilePayload(raw: Record<string, unknown>, uid: string): Record<string, unknown> {
  const rawName = typeof raw.username === 'string' ? raw.username.trim() : '';
  const safeUsername = USERNAME_REGEX.test(rawName)
    ? rawName
    : `player_${uid.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 8) || 'user'}`.slice(0, 20);
  const safeKey = safeUsername.toLowerCase();

  const rawElo = typeof raw.elo === 'number' && Number.isFinite(raw.elo) ? raw.elo : 300;
  const safeElo =
    rawElo < MIN_ELO ? MIN_ELO : rawElo > 10000 ? 300 : Math.round(rawElo);

  const safeStat = (val: unknown) =>
    typeof val === 'number' && Number.isInteger(val) && val >= 0 && val <= 1000000 ? val : 0;

  const rawActiveId = typeof raw.activeGameId === 'string' ? raw.activeGameId : '';
  const safeActiveId = isValidEntityIdStr(rawActiveId) ? rawActiveId : '';

  const payload: Record<string, unknown> = {
    uid,
    username: safeUsername,
    key: safeKey,
    elo: safeElo,
    wins: safeStat(raw.wins),
    losses: safeStat(raw.losses),
    draws: safeStat(raw.draws),
    online: typeof raw.online === 'boolean' ? raw.online : true,
    activeGameId: safeActiveId,
    createdAt: isFirestoreTimestampLike(raw.createdAt) ? raw.createdAt : serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (typeof raw.lang === 'string') {
    const cleanLang = sanitizeLangCode(raw.lang);
    if (cleanLang.length >= 2 && cleanLang.length <= 16) {
      payload.lang = cleanLang;
    }
  }
  const cleanCountry = sanitizeCountryCode(raw.country);
  if (cleanCountry) payload.country = cleanCountry;
  const cleanBoardTheme = sanitizeBoardThemeId(raw.boardTheme);
  if (cleanBoardTheme) payload.boardTheme = cleanBoardTheme;
  const cleanPieceSet = sanitizePieceSetId(raw.pieceSet);
  if (cleanPieceSet) payload.pieceSet = cleanPieceSet;
  if (typeof raw.photoUrl === 'string' && (raw.photoUrl === '' || isSafeAvatarUrl(raw.photoUrl))) {
    payload.photoUrl = raw.photoUrl;
  }
  if (typeof raw.avatarVersion === 'number' && Number.isInteger(raw.avatarVersion) && raw.avatarVersion >= 0) {
    payload.avatarVersion = raw.avatarVersion;
  }
  if (typeof raw.peakElo === 'number' && Number.isFinite(raw.peakElo)) {
    payload.peakElo = Math.max(MIN_ELO, Math.min(10000, Math.round(raw.peakElo)));
  }
  if (isFirestoreTimestampLike(raw.usernameChangedAt)) {
    payload.usernameChangedAt = raw.usernameChangedAt;
  }

  return payload;
}

async function repairLegacyUserProfileIfNeeded(uid: string): Promise<boolean> {
  if (!uid || !isValidIdStr(uid)) return false;
  const existingPromise = repairingUserUids.get(uid);
  if (existingPromise) {
    await existingPromise;
    return true;
  }

  const runRepair = (async () => {
    try {
      const userRef = doc(db, 'users', uid);
      let snap;
      try {
        snap = await getDocFromServer(userRef);
      } catch {
        snap = await getDoc(userRef);
      }
      if (!snap.exists()) return;
      const raw = snap.data();
      if (isValidUserDocForRules(raw, uid)) return;
      const cleanPayload = buildSanitizedUserProfilePayload(raw, uid);
      await setDoc(userRef, cleanPayload);
    } catch (err) {
      console.warn('[BioChess][Profile] Legacy profile repair deferred:', err);
    } finally {
      repairingUserUids.delete(uid);
    }
  })();

  repairingUserUids.set(uid, runRepair);
  await runRepair;
  return true;
}

function isValidGameDocShape(raw: Record<string, unknown>, docId: string): boolean {
  if (!isValidEntityIdStr(docId)) return false;
  const keys = Object.keys(raw);
  for (const reqKey of REQUIRED_GAME_DOC_KEYS) {
    if (!(reqKey in raw)) return false;
  }
  for (const k of keys) {
    if (!ALLOWED_GAME_DOC_KEYS.has(k)) return false;
  }
  if (raw.id !== docId) return false;
  if (!isValidIdStr(raw.whiteUid) || !isValidIdStr(raw.blackUid)) return false;
  if (typeof raw.whiteUsername !== 'string' || raw.whiteUsername.length < 2 || raw.whiteUsername.length > 32) return false;
  if (typeof raw.blackUsername !== 'string' || raw.blackUsername.length < 2 || raw.blackUsername.length > 32) return false;
  if (!isValidFiniteNumberInRange(raw.whiteElo, 0, 10000) || !isValidFiniteNumberInRange(raw.blackElo, 0, 10000)) return false;
  if (typeof raw.whiteIsBot !== 'boolean' || typeof raw.blackIsBot !== 'boolean') return false;
  if (
    !Array.isArray(raw.participantUids) ||
    raw.participantUids.length < 1 ||
    raw.participantUids.length > 2 ||
    !raw.participantUids.every((p) => isValidIdStr(p)) ||
    (raw.participantUids.length === 2 && raw.participantUids[1] === raw.participantUids[0])
  ) {
    return false;
  }
  if (typeof raw.isBotGame !== 'boolean') return false;
  if (!raw.isBotGame && raw.participantUids.length !== 2) return false;
  if (typeof raw.fen !== 'string' || raw.fen.length < 10 || raw.fen.length > 200) return false;
  if (typeof raw.pgn !== 'string' || raw.pgn.length > 8000) return false;
  if (raw.turn !== 'w' && raw.turn !== 'b') return false;
  if (!isValidFiniteNumberInRange(raw.movesCount, 0, 2000)) return false;
  if (!['active', 'checkmate', 'stalemate', 'draw', 'resigned', 'timeout'].includes(String(raw.status))) return false;
  if (!['', 'w', 'b', 'draw'].includes(String(raw.winner))) return false;
  if (typeof raw.endReason !== 'string' || raw.endReason.length > 200) return false;
  if (!['bullet_1_0', 'blitz_3_2', 'blitz_5_0', 'rapid_10_0', 'unlimited'].includes(String(raw.timeControl))) return false;
  if (!isValidFiniteNumberInRange(raw.whiteTimeMs, 0, 86400000) || !isValidFiniteNumberInRange(raw.blackTimeMs, 0, 86400000)) return false;
  if (!['', 'w', 'b'].includes(String(raw.drawOfferBy))) return false;
  if (!['', 'w', 'b'].includes(String(raw.rematchRequestedBy))) return false;
  if (typeof raw.rematchGameId !== 'string' || raw.rematchGameId.length > 128 || (raw.rematchGameId !== '' && !isValidEntityIdStr(raw.rematchGameId))) return false;
  if (typeof raw.whiteEloApplied !== 'boolean' || typeof raw.blackEloApplied !== 'boolean') return false;
  if (typeof raw.botId !== 'string' || (raw.botId !== '' && !VALID_BOT_IDS.has(raw.botId as BotId))) return false;
  if (!raw.isBotGame && raw.botId !== '') return false;
  if ('whiteCountry' in raw && (typeof raw.whiteCountry !== 'string' || !/^[A-Z]{2}$/.test(raw.whiteCountry))) return false;
  if ('blackCountry' in raw && (typeof raw.blackCountry !== 'string' || !/^[A-Z]{2}$/.test(raw.blackCountry))) return false;
  if (!isFirestoreTimestampLike(raw.lastMoveAt) || !isFirestoreTimestampLike(raw.createdAt) || !isFirestoreTimestampLike(raw.updatedAt)) {
    return false;
  }
  return true;
}

function buildSanitizedFullGameDoc(
  docId: string,
  raw: Record<string, unknown>,
  patch: Record<string, unknown>
): Record<string, unknown> {
  const merged = { ...raw, ...patch };
  const safeWhiteUid = isValidIdStr(merged.whiteUid) ? String(merged.whiteUid) : 'white';
  const safeBlackUid = isValidIdStr(merged.blackUid) ? String(merged.blackUid) : 'black';
  const safeWhiteIsBot = typeof merged.whiteIsBot === 'boolean' ? merged.whiteIsBot : safeWhiteUid === 'bot';
  const safeBlackIsBot = typeof merged.blackIsBot === 'boolean' ? merged.blackIsBot : safeBlackUid === 'bot';
  const safeIsBotGame =
    typeof merged.isBotGame === 'boolean' ? merged.isBotGame : safeWhiteIsBot || safeBlackIsBot;
  const rawBotId = typeof merged.botId === 'string' ? (merged.botId as BotId) : '';
  const safeBotId: BotId | '' = safeIsBotGame
    ? rawBotId && VALID_BOT_IDS.has(rawBotId)
      ? rawBotId
      : 'knight'
    : '';

  const participantSet = Array.isArray(merged.participantUids)
    ? Array.from(new Set(merged.participantUids.filter((u): u is string => isValidIdStr(u) && u !== 'bot')))
    : [];
  const fallbackParticipants = Array.from(
    new Set([safeWhiteUid, safeBlackUid].filter((u) => u && u !== 'bot' && isValidIdStr(u)))
  );
  const preservesExistingPvpParticipants =
    !safeIsBotGame &&
    fallbackParticipants.length === 2 &&
    participantSet.length === 2 &&
    fallbackParticipants.every((p) => participantSet.includes(p));
  const safeParticipants = preservesExistingPvpParticipants
    ? participantSet
    : !safeIsBotGame && fallbackParticipants.length === 2
      ? fallbackParticipants
      : participantSet.length === 1 && safeIsBotGame
        ? participantSet
        : fallbackParticipants.length >= 1
          ? fallbackParticipants.slice(0, 2)
          : [safeWhiteUid];

  const safeTc: TimeControlId =
    typeof merged.timeControl === 'string' && merged.timeControl in TIME_CONTROLS
      ? (merged.timeControl as TimeControlId)
      : 'blitz_5_0';
  const tcDefaultMs = TIME_CONTROLS[safeTc].initialMs;

  const clampTime = (val: unknown) =>
    typeof val === 'number' && Number.isFinite(val)
      ? Math.max(0, Math.min(86400000, Math.round(val)))
      : tcDefaultMs;

  const safeMovesCount =
    typeof merged.movesCount === 'number' && Number.isFinite(merged.movesCount)
      ? Math.max(0, Math.min(2000, Math.round(merged.movesCount)))
      : 0;

  const safeStatus: GameStatus = ['active', 'checkmate', 'stalemate', 'draw', 'resigned', 'timeout'].includes(
    String(merged.status)
  )
    ? (String(merged.status) as GameStatus)
    : 'active';

  const safeWinner = ['', 'w', 'b', 'draw'].includes(String(merged.winner))
    ? String(merged.winner)
    : '';

  const safeFen =
    typeof merged.fen === 'string' && merged.fen.length >= 10 && merged.fen.length <= 200
      ? merged.fen
      : START_FEN;

  const safeRematchId =
    typeof merged.rematchGameId === 'string' && isValidEntityIdStr(merged.rematchGameId)
      ? merged.rematchGameId
      : '';

  const cleanDoc: Record<string, unknown> = {
    id: docId,
    whiteUid: safeWhiteUid,
    whiteUsername: (String(merged.whiteUsername || 'White').trim() || 'White')
      .slice(0, 32)
      .padEnd(2, '_'),
    whiteElo: clampElo(merged.whiteElo, 300),
    whiteIsBot: safeWhiteIsBot,
    blackUid: safeBlackUid,
    blackUsername: (String(merged.blackUsername || 'Black').trim() || 'Black')
      .slice(0, 32)
      .padEnd(2, '_'),
    blackElo: clampElo(merged.blackElo, 300),
    blackIsBot: safeBlackIsBot,
    participantUids: safeParticipants,
    fen: safeFen,
    pgn: typeof merged.pgn === 'string' ? merged.pgn.slice(0, 8000) : '',
    turn: merged.turn === 'b' ? 'b' : 'w',
    movesCount: safeMovesCount,
    status: safeStatus,
    winner: safeWinner,
    endReason: typeof merged.endReason === 'string' ? merged.endReason.slice(0, 200) : '',
    timeControl: safeTc,
    whiteTimeMs: clampTime(merged.whiteTimeMs),
    blackTimeMs: clampTime(merged.blackTimeMs),
    drawOfferBy: merged.drawOfferBy === 'w' || merged.drawOfferBy === 'b' ? merged.drawOfferBy : '',
    rematchRequestedBy:
      merged.rematchRequestedBy === 'w' || merged.rematchRequestedBy === 'b'
        ? merged.rematchRequestedBy
        : '',
    rematchGameId: safeRematchId,
    whiteEloApplied: Boolean(merged.whiteEloApplied),
    blackEloApplied: Boolean(merged.blackEloApplied),
    isBotGame: safeIsBotGame,
    botId: safeBotId,
    lastMoveAt:
      patch.lastMoveAt ??
      (isFirestoreTimestampLike(raw.lastMoveAt) ? raw.lastMoveAt : serverTimestamp()),
    createdAt: isFirestoreTimestampLike(raw.createdAt) ? raw.createdAt : serverTimestamp(),
    updatedAt: patch.updatedAt ?? serverTimestamp(),
  };

  const wc = sanitizeCountryCode(merged.whiteCountry);
  if (wc) cleanDoc.whiteCountry = wc;
  const bc = sanitizeCountryCode(merged.blackCountry);
  if (bc) cleanDoc.blackCountry = bc;

  return cleanDoc;
}

function isValidGameDocForRules(raw: Record<string, unknown>, docId: string, uid: string, isWhite: boolean): boolean {
  if (!isValidGameDocShape(raw, docId)) return false;
  if (isWhite ? (Boolean(raw.whiteIsBot) || raw.whiteUid !== uid) : (Boolean(raw.blackIsBot) || raw.blackUid !== uid)) {
    return false;
  }
  return true;
}

export async function settleMyEloForGame(uid: string, gameDoc: GameDocSnapshot): Promise<boolean> {
  if (!uid || !isValidIdStr(uid) || !gameDoc?.id || !isValidEntityIdStr(gameDoc.id)) return true;
  if (gameDoc.status === 'active') return false;
  const isWhite = !gameDoc.whiteIsBot && gameDoc.whiteUid === uid;
  const isBlack = !gameDoc.blackIsBot && gameDoc.blackUid === uid;
  if (!isWhite && !isBlack) return false;
  if ((isWhite && gameDoc.whiteEloApplied) || (isBlack && gameDoc.blackEloApplied)) return true;

  const previousInQueue = eloSettlementQueueByUid.get(uid) ?? Promise.resolve();
  const currentTask = previousInQueue
    .catch(() => undefined)
    .then(() => executeSettleMyEloForGame(uid, gameDoc, isWhite, isBlack));
  const queueMarker = currentTask.catch(() => undefined);
  eloSettlementQueueByUid.set(uid, queueMarker);
  try {
    return await currentTask;
  } finally {
    if (eloSettlementQueueByUid.get(uid) === queueMarker) {
      eloSettlementQueueByUid.delete(uid);
    }
  }
}

async function executeSettleMyEloForGame(
  uid: string,
  gameDoc: GameDocSnapshot,
  isWhite: boolean,
  isBlack: boolean
): Promise<boolean> {
  const userRef = doc(db, 'users', uid);
  const gameRef = doc(db, 'games', gameDoc.id);
  const appliedField = isWhite ? 'whiteEloApplied' : 'blackEloApplied';
  let attemptedUserWrite = false;
  let attemptedGameWrite = false;

  const runSettlementTx = () =>
    runTransaction(db, async (tx) => {
      attemptedUserWrite = false;
      attemptedGameWrite = false;

      const [userSnap, latestGameSnap] = await Promise.all([
        tx.get(userRef),
        tx.get(gameRef),
      ]);
      if (!userSnap.exists() || !latestGameSnap.exists()) return 'retry' as const;
      const rawGameData = latestGameSnap.data();
      if (!isValidGameDocForRules(rawGameData, latestGameSnap.id, uid, isWhite)) {
        return 'done' as const;
      }

      const latestGame = mapGameDoc(latestGameSnap.id, rawGameData);
      if (latestGame.status === 'active') return 'retry' as const;
      if ((isWhite && latestGame.whiteEloApplied) || (isBlack && latestGame.blackEloApplied)) {
        return 'done' as const;
      }

      const u = userSnap.data();
      if (!isValidUserDocForRules(u, uid)) {
        return 'repair_user' as const;
      }

      const rawCurActiveGameId = typeof u.activeGameId === 'string' ? u.activeGameId : '';
      const preservedActiveGameId =
        rawCurActiveGameId &&
        rawCurActiveGameId !== latestGame.id &&
        isValidEntityIdStr(rawCurActiveGameId)
          ? rawCurActiveGameId
          : '';

      // Games against ANY bot do NOT affect ranked ELO or W/L/D stats
      if (latestGame.isBotGame) {
        if (rawCurActiveGameId === latestGame.id) {
          attemptedUserWrite = true;
          tx.update(userRef, {
            online: true,
            activeGameId: preservedActiveGameId,
            updatedAt: serverTimestamp(),
          });
        }
        attemptedGameWrite = true;
        tx.update(gameRef, {
          [appliedField]: true,
          updatedAt: serverTimestamp(),
        });
        return 'done' as const;
      }

      const rawCurElo =
        typeof u.elo === 'number' && Number.isFinite(u.elo) ? Math.max(0, Math.trunc(u.elo)) : 300;
      const effectiveCurElo = Math.max(MIN_ELO, Math.min(10000, rawCurElo));
      const curWins =
        typeof u.wins === 'number' && Number.isFinite(u.wins) ? Math.max(0, Math.trunc(u.wins)) : 0;
      const curLosses =
        typeof u.losses === 'number' && Number.isFinite(u.losses)
          ? Math.max(0, Math.trunc(u.losses))
          : 0;
      const curDraws =
        typeof u.draws === 'number' && Number.isFinite(u.draws)
          ? Math.max(0, Math.trunc(u.draws))
          : 0;

      const myColor: PieceColor = isWhite ? 'w' : 'b';
      const isTimeout = latestGame.status === 'timeout';
      const winDelta = isTimeout ? 20 : 50;
      const lossDelta = isTimeout ? 5 : 76;

      let nextElo = effectiveCurElo;
      let nextWins = curWins;
      let nextLosses = curLosses;
      let nextDraws = curDraws;

      if (latestGame.winner === 'draw' || latestGame.winner === '') {
        nextDraws += 1;
      } else if (latestGame.winner === myColor) {
        nextWins += 1;
        nextElo = Math.min(10000, effectiveCurElo + winDelta);
      } else {
        nextLosses += 1;
        nextElo = Math.max(MIN_ELO, effectiveCurElo - lossDelta);
      }

      const existingPeak =
        typeof u.peakElo === 'number' && Number.isFinite(u.peakElo)
          ? Math.max(MIN_ELO, Math.min(10000, Math.trunc(u.peakElo)))
          : rawCurElo;
      const nextPeakElo = Math.max(existingPeak, nextElo);

      attemptedUserWrite = true;
      tx.update(userRef, {
        elo: nextElo,
        peakElo: nextPeakElo,
        wins: nextWins,
        losses: nextLosses,
        draws: nextDraws,
        activeGameId: preservedActiveGameId,
        updatedAt: serverTimestamp(),
      });
      attemptedGameWrite = true;
      tx.update(gameRef, {
        [appliedField]: true,
        updatedAt: serverTimestamp(),
      });
      return 'done' as const;
    });

  try {
    let outcome = await runSettlementTx();
    if (outcome === 'repair_user') {
      await repairLegacyUserProfileIfNeeded(uid);
      outcome = await runSettlementTx();
    }
    return outcome === 'done';
  } catch (error) {
    let failingPath = attemptedUserWrite ? `users/${uid}` : `games/${gameDoc.id}`;
    try {
      const [checkGameSnap, checkUserSnap] = await Promise.all([
        getDocFromServer(gameRef).catch(() => getDoc(gameRef)),
        getDocFromServer(userRef).catch(() => getDoc(userRef)),
      ]);
      if (checkGameSnap.exists()) {
        const rawGame = checkGameSnap.data();
        if (!isValidGameDocForRules(rawGame, checkGameSnap.id, uid, isWhite)) {
          return true;
        }
        const checked = mapGameDoc(checkGameSnap.id, rawGame);
        if ((isWhite && checked.whiteEloApplied) || (isBlack && checked.blackEloApplied)) {
          return true;
        }
        if (
          attemptedGameWrite &&
          !attemptedUserWrite
        ) {
          failingPath = `games/${gameDoc.id}`;
        } else if (
          attemptedUserWrite &&
          (!checkUserSnap.exists() || !isValidUserDocForRules(checkUserSnap.data(), uid))
        ) {
          failingPath = `users/${uid}`;
        }
      }
    } catch {
      // ignore check errors
    }
    handleFirestoreError(error, OperationType.WRITE, failingPath);
  }
}

export async function saveGameReviewToFirestore(
  uid: string,
  review: SavedGameReview
): Promise<void> {
  const safeId = String(review?.id || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const reviewId = safeId.length >= 4 ? safeId : `rev_${Date.now().toString(36)}`;
  const path = `users/${uid}/reviews/${reviewId}`;

  const clampPct = (v: number) =>
    Math.max(0, Math.min(100, Math.round(Number.isFinite(v) ? v : 0)));
  const clampCount = (v: number) =>
    Math.max(0, Math.min(2000, Math.round(Number.isFinite(v) ? v : 0)));

  const payload: SavedGameReview = {
    id: reviewId,
    whiteUsername: (String(review?.whiteUsername || '').trim() || 'White').slice(0, 32),
    blackUsername: (String(review?.blackUsername || '').trim() || 'Black').slice(0, 32),
    playerColor: review?.playerColor === 'b' ? 'b' : 'w',
    result: review?.result === 'win' || review?.result === 'loss' ? review.result : 'draw',
    accuracyPct: clampPct(review?.accuracyPct),
    openingName: (String(review?.openingName || '').trim() || 'Free Opening').slice(0, 80),
    openingAcc: clampPct(review?.openingAcc),
    middlegameAcc: clampPct(review?.middlegameAcc),
    endgameAcc: clampPct(review?.endgameAcc),
    brilliantCount: clampCount(review?.brilliantCount),
    greatCount: clampCount(review?.greatCount),
    goodCount: clampCount(review?.goodCount),
    inaccuracyCount: clampCount(review?.inaccuracyCount),
    mistakeCount: clampCount(review?.mistakeCount),
    blunderCount: clampCount(review?.blunderCount),
    missedWinCount: clampCount(review?.missedWinCount),
    movesCount: clampCount(review?.movesCount),
    source: review?.source === 'pgn' ? 'pgn' : 'biochess',
    pgn: String(review?.pgn || '').slice(0, 8000),
    createdAtMs: Math.max(
      1,
      Math.round(
        typeof review?.createdAtMs === 'number' && Number.isFinite(review.createdAtMs)
          ? review.createdAtMs
          : Date.now()
      )
    ),
    ...(typeof review?.bestCount === 'number' ? { bestCount: clampCount(review.bestCount) } : {}),
    ...(typeof review?.excellentCount === 'number'
      ? { excellentCount: clampCount(review.excellentCount) }
      : {}),
    ...(typeof review?.trickyCount === 'number' ? { trickyCount: clampCount(review.trickyCount) } : {}),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'reviews', reviewId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeMyGameReviews(
  uid: string,
  onReviews: (reviews: SavedGameReview[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/reviews`;
  const q = query(collection(db, 'users', uid, 'reviews'), orderBy('createdAtMs', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list: SavedGameReview[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id || d.id),
          whiteUsername: String(data.whiteUsername || 'White'),
          blackUsername: String(data.blackUsername || 'Black'),
          playerColor: data.playerColor === 'b' ? 'b' : 'w',
          result: data.result === 'win' || data.result === 'loss' ? data.result : 'draw',
          accuracyPct: typeof data.accuracyPct === 'number' ? data.accuracyPct : 0,
          openingName: String(data.openingName || 'Free Opening'),
          openingAcc: typeof data.openingAcc === 'number' ? data.openingAcc : 0,
          middlegameAcc: typeof data.middlegameAcc === 'number' ? data.middlegameAcc : 0,
          endgameAcc: typeof data.endgameAcc === 'number' ? data.endgameAcc : 0,
          brilliantCount: typeof data.brilliantCount === 'number' ? data.brilliantCount : 0,
          greatCount: typeof data.greatCount === 'number' ? data.greatCount : 0,
          ...(typeof data.bestCount === 'number' ? { bestCount: data.bestCount } : {}),
          ...(typeof data.excellentCount === 'number' ? { excellentCount: data.excellentCount } : {}),
          ...(typeof data.trickyCount === 'number' ? { trickyCount: data.trickyCount } : {}),
          goodCount: typeof data.goodCount === 'number' ? data.goodCount : 0,
          inaccuracyCount: typeof data.inaccuracyCount === 'number' ? data.inaccuracyCount : 0,
          mistakeCount: typeof data.mistakeCount === 'number' ? data.mistakeCount : 0,
          blunderCount: typeof data.blunderCount === 'number' ? data.blunderCount : 0,
          missedWinCount: typeof data.missedWinCount === 'number' ? data.missedWinCount : 0,
          movesCount: typeof data.movesCount === 'number' ? data.movesCount : 0,
          source: data.source === 'pgn' ? 'pgn' : 'biochess',
          pgn: String(data.pgn || ''),
          createdAtMs: typeof data.createdAtMs === 'number' ? data.createdAtMs : Date.now(),
        };
      });
      onReviews(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function saveSolvedPuzzleToFirestore(
  uid: string,
  puzzleId: string,
  attempts: number
): Promise<void> {
  const safeId = String(puzzleId || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  if (safeId.length < 4) return;
  const path = `users/${uid}/puzzles/${safeId}`;
  const payload: SolvedPuzzleRecord = {
    puzzleId: safeId,
    attempts: Math.max(1, Math.min(10000, Math.round(Number.isFinite(attempts) ? attempts : 1))),
    solvedAtMs: Math.max(1, Date.now()),
  };
  try {
    await setDoc(doc(db, 'users', uid, 'puzzles', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeMySolvedPuzzles(
  uid: string,
  onSolved: (records: SolvedPuzzleRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/puzzles`;
  const q = query(collection(db, 'users', uid, 'puzzles'), orderBy('solvedAtMs', 'desc'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: SolvedPuzzleRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          puzzleId: String(data.puzzleId || d.id),
          attempts: typeof data.attempts === 'number' ? data.attempts : 1,
          solvedAtMs: typeof data.solvedAtMs === 'number' ? data.solvedAtMs : Date.now(),
        };
      });
      onSolved(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

// -----------------------------------------------------------------------------
// Player Profiles: Public Profile, Avatar (Storage + Fallback), Rename, Stats
// -----------------------------------------------------------------------------

export async function fetchUserProfile(uid: string): Promise<PlayerSummary | null> {
  if (!uid || !isValidIdStr(uid)) return null;
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return mapUserDocToSummary(snap.data());
  } catch (error) {
    console.warn(`[BioChess][Profile] Unable to fetch ${path}:`, error);
    return null;
  }
}

export async function fetchUserAvatarDataUrl(uid: string): Promise<string | null> {
  if (!uid || !isValidIdStr(uid)) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'avatar', 'current'));
    if (!snap.exists()) return null;
    const raw = snap.data()?.dataUrl;
    return typeof raw === 'string' && isSafeAvatarDataUrl(raw) ? raw : null;
  } catch {
    return null;
  }
}

export type UploadUserAvatarResult =
  | {
      ok: true;
      mode: 'storage';
      photoUrl: string;
      avatarVersion: number;
    }
  | {
      ok: true;
      mode: 'firestore_fallback';
      photoUrl: '';
      avatarVersion: number;
      warning: string;
      storageCode: string;
    }
  | {
      ok: false;
      error: string;
      storageCode: string;
      firestoreCode?: string;
    };

function extractFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/\b((?:storage|firestore)\/[a-z0-9-]+|permission-denied|unauthenticated)\b/i);
  return match ? match[1].toLowerCase() : 'unknown';
}

function describeStorageError(code: string, isIt: boolean): string {
  switch (code) {
    case 'storage/unauthorized':
      return isIt
        ? 'Permesso negato su Firebase Storage (storage/unauthorized). Pubblica storage.rules nella console Firebase.'
        : 'Permission denied on Firebase Storage (storage/unauthorized). Publish storage.rules in Firebase Console.';
    case 'storage/bucket-not-found':
      return isIt
        ? 'Bucket Firebase Storage non trovato o non inizializzato (storage/bucket-not-found).'
        : 'Firebase Storage bucket not found or not initialized (storage/bucket-not-found).';
    case 'storage/project-not-found':
      return isIt
        ? 'Progetto Firebase non trovato per Storage (storage/project-not-found).'
        : 'Firebase project not found for Storage (storage/project-not-found).';
    case 'storage/unauthenticated':
      return isIt
        ? 'Sessione scaduta o non autenticata (storage/unauthenticated). Effettua di nuovo l’accesso.'
        : 'Session expired or unauthenticated (storage/unauthenticated). Please sign in again.';
    case 'storage/quota-exceeded':
      return isIt
        ? 'Quota Firebase Storage superata (storage/quota-exceeded).'
        : 'Firebase Storage quota exceeded (storage/quota-exceeded).';
    case 'storage/retry-limit-exceeded':
      return isIt
        ? 'Connessione a Firebase Storage scaduta (storage/retry-limit-exceeded). Controlla la rete e il bucket.'
        : 'Firebase Storage request timed out (storage/retry-limit-exceeded). Check network and bucket setup.';
    case 'storage/canceled':
      return isIt
        ? 'Caricamento annullato (storage/canceled).'
        : 'Upload canceled (storage/canceled).';
    case 'permission-denied':
      return isIt
        ? 'Permesso negato dalle regole Firestore (permission-denied). Pubblica firestore.rules nella console Firebase.'
        : 'Permission denied by Firestore rules (permission-denied). Publish firestore.rules in Firebase Console.';
    default:
      return isIt
        ? `Firebase Storage non disponibile (${code}).`
        : `Firebase Storage unavailable (${code}).`;
  }
}

export async function uploadUserAvatar(
  uid: string,
  assets: PreparedAvatarAssets,
  rawLang = 'it'
): Promise<UploadUserAvatarResult> {
  const isIt = normalizeUiLang(rawLang) === 'it';
  if (!uid || !isValidIdStr(uid)) {
    return {
      ok: false,
      error: isIt ? 'ID utente non valido.' : 'Invalid user id.',
      storageCode: 'invalid-uid',
    };
  }
  if (!assets.storageBlob || assets.storageBlob.size <= 0 || assets.storageBlob.size > 5 * 1024 * 1024) {
    return {
      ok: false,
      error: isIt
        ? 'Dimensione immagine non valida (deve essere > 0 e ≤ 5 MB).'
        : 'Invalid image size (must be > 0 and ≤ 5 MB).',
      storageCode: 'invalid-size',
    };
  }
  if (
    assets.storageContentType !== 'image/webp' &&
    assets.storageContentType !== 'image/jpeg'
  ) {
    return {
      ok: false,
      error: isIt
        ? 'Formato immagine non supportato.'
        : 'Unsupported image format.',
      storageCode: 'invalid-format',
    };
  }

  const version = Date.now();
  const userRef = doc(db, 'users', uid);

  // Repair legacy /users/{uid} docs before updating avatar metadata so strict rules succeed
  await repairLegacyUserProfileIfNeeded(uid);

  let storageCode = 'unknown';
  let storageErrMsg = '';

  // Primary path: Firebase Storage
  try {
    const objRef = storageRef(storage, `avatars/${uid}/profile.${assets.storageExt}`);
    await uploadBytes(objRef, assets.storageBlob, {
      contentType: assets.storageContentType,
      cacheControl: 'public, max-age=3600',
    });
    const downloadUrl = await getDownloadURL(objRef);
    if (!isSafeAvatarUrl(downloadUrl)) {
      storageCode = 'invalid-download-url';
      storageErrMsg = isIt
        ? 'URL di download restituito da Storage non valido.'
        : 'Invalid download URL returned by Storage.';
    } else if (downloadUrl.length > 512) {
      storageCode = 'url-too-long';
      storageErrMsg = isIt
        ? 'URL dell’immagine troppo lungo per le regole del profilo (> 512 caratteri).'
        : 'Image URL exceeds profile rule limit (> 512 characters).';
    } else {
      await updateDoc(userRef, {
        photoUrl: downloadUrl,
        avatarVersion: version,
        updatedAt: serverTimestamp(),
      });
      // Clean up alternate extension + any old fallback doc (best effort)
      const altExt = assets.storageExt === 'webp' ? 'jpg' : 'webp';
      deleteObject(storageRef(storage, `avatars/${uid}/profile.${altExt}`)).catch(() => undefined);
      deleteObject(storageRef(storage, `avatars/${uid}/profile.png`)).catch(() => undefined);
      deleteDoc(doc(db, 'users', uid, 'avatar', 'current')).catch(() => undefined);
      return {
        ok: true,
        mode: 'storage',
        photoUrl: downloadUrl,
        avatarVersion: version,
      };
    }
  } catch (storageErr) {
    storageCode = extractFirebaseErrorCode(storageErr);
    storageErrMsg = describeStorageError(storageCode, isIt);
    console.error('[BioChess][Profile] Firebase Storage upload failed:', storageCode, storageErr);
  }

  // Fallback path: isolated publicly readable sub-doc /users/{uid}/avatar/current (<= 85KB)
  // Always surface a visible warning describing the real Storage error (never hide it silently).
  if (!assets.fallbackDataUrl || !isSafeAvatarDataUrl(assets.fallbackDataUrl)) {
    return {
      ok: false,
      error: isIt
        ? `${storageErrMsg} Anche il salvataggio alternativo non è disponibile perché l’immagine supera il limite.`
        : `${storageErrMsg} Fallback save is also unavailable because the image exceeds the size limit.`,
      storageCode,
    };
  }
  try {
    await setDoc(doc(db, 'users', uid, 'avatar', 'current'), {
      uid,
      dataUrl: assets.fallbackDataUrl,
      updatedAtMs: version,
    });
    await updateDoc(userRef, {
      photoUrl: '',
      avatarVersion: version,
      updatedAt: serverTimestamp(),
    });
    return {
      ok: true,
      mode: 'firestore_fallback',
      photoUrl: '',
      avatarVersion: version,
      warning: isIt
        ? `Foto salvata tramite fallback Firestore perché Firebase Storage ha risposto con errore: ${storageErrMsg}`
        : `Photo saved via Firestore fallback because Firebase Storage returned an error: ${storageErrMsg}`,
      storageCode,
    };
  } catch (fsErr) {
    const fsCode = extractFirebaseErrorCode(fsErr);
    console.error('[BioChess][Profile] Avatar fallback Firestore write failed:', fsCode, fsErr);
    return {
      ok: false,
      error: isIt
        ? `${storageErrMsg} Fallback Firestore fallito (${fsCode}). Pubblica sia storage.rules che firestore.rules nella console Firebase.`
        : `${storageErrMsg} Firestore fallback failed (${fsCode}). Publish both storage.rules and firestore.rules in Firebase Console.`,
      storageCode,
      firestoreCode: fsCode,
    };
  }
}

export async function removeUserAvatar(
  uid: string,
  rawLang = 'it'
): Promise<{ ok: true } | { ok: false; error: string }> {
  const isIt = normalizeUiLang(rawLang) === 'it';
  if (!uid || !isValidIdStr(uid)) {
    return { ok: false, error: isIt ? 'ID utente non valido.' : 'Invalid user id.' };
  }
  await repairLegacyUserProfileIfNeeded(uid);

  const cleanupResults = await Promise.allSettled([
    deleteObject(storageRef(storage, `avatars/${uid}/profile.webp`)),
    deleteObject(storageRef(storage, `avatars/${uid}/profile.jpg`)),
    deleteObject(storageRef(storage, `avatars/${uid}/profile.png`)),
    deleteDoc(doc(db, 'users', uid, 'avatar', 'current')),
  ]);
  for (const res of cleanupResults) {
    if (res.status === 'rejected') {
      const code = extractFirebaseErrorCode(res.reason);
      if (code !== 'storage/object-not-found' && code !== 'not-found') {
        console.warn('[BioChess][Profile] Avatar cleanup warning:', code, res.reason);
      }
    }
  }

  try {
    await updateDoc(doc(db, 'users', uid), {
      photoUrl: '',
      avatarVersion: 0,
      updatedAt: serverTimestamp(),
    });
    return { ok: true };
  } catch (error) {
    const code = extractFirebaseErrorCode(error);
    console.error('[BioChess][Profile] Avatar metadata clear failed:', code, error);
    return {
      ok: false,
      error: isIt
        ? `Impossibile rimuovere la foto profilo (${code}). Verifica che firestore.rules sia aggiornato.`
        : `Could not remove profile photo (${code}). Verify firestore.rules is published.`,
    };
  }
}

export async function changeBioChessUsername(
  uid: string,
  oldUsername: string,
  rawNewUsername: string,
  rawLang = 'it'
): Promise<
  | { ok: true; username: string; usernameChangedAtMs: number }
  | { ok: false; error: string; code?: 'invalid' | 'taken' | 'cooldown' | 'unchanged' | 'permission' | 'unauthenticated' }
> {
  const isIt = normalizeUiLang(rawLang) === 'it';
  const t = getFsText(rawLang);
  if (!uid || !isValidIdStr(uid)) {
    return {
      ok: false,
      error: isIt ? 'Utente non autenticato.' : 'User is not authenticated.',
      code: 'unauthenticated',
    };
  }
  const v = validateUsernameInput(rawNewUsername, rawLang);
  if (!v.ok) return { ok: false, error: v.error, code: 'invalid' };

  const oldKey = oldUsername.trim().toLowerCase();
  if (v.key === oldKey) {
    return {
      ok: false,
      error: isIt ? 'Il nuovo nome utente è uguale a quello attuale.' : 'New username is the same as the current one.',
      code: 'unchanged',
    };
  }

  // Verify availability, ownership, legacy schema compliance & 30-day cooldown before committing
  try {
    await repairLegacyUserProfileIfNeeded(uid);

    const userRef = doc(db, 'users', uid);
    const [userSnap, newClaimSnap] = await Promise.all([
      getDocFromServer(userRef).catch(() => getDoc(userRef)),
      getDocFromServer(doc(db, 'usernames', v.key)).catch(() => getDoc(doc(db, 'usernames', v.key))),
    ]);
    if (!userSnap.exists()) {
      return { ok: false, error: isIt ? 'Profilo non trovato.' : 'Profile not found.' };
    }
    const uData = userSnap.data();
    const changedAtMs = tsToMsStrict(uData.usernameChangedAt);
    const COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
    if (typeof changedAtMs === 'number' && changedAtMs > 0 && changedAtMs + COOLDOWN_MS > Date.now()) {
      return {
        ok: false,
        error: isIt
          ? 'Puoi cambiare nome utente una sola volta ogni 30 giorni.'
          : 'You can only change your username once every 30 days.',
        code: 'cooldown',
      };
    }
    if (newClaimSnap.exists() && newClaimSnap.data()?.uid !== uid) {
      return { ok: false, error: t.usernameTaken, code: 'taken' };
    }

    const oldDocKey =
      typeof uData.key === 'string' && /^[a-z0-9_]{2,20}$/.test(uData.key) ? uData.key : oldKey;

    // Only delete the old /usernames doc if it actually exists AND belongs to this uid.
    // Otherwise Firestore rules evaluate existing() == null and reject the entire batch.
    let shouldDeleteOldClaim = false;
    if (oldDocKey && oldDocKey !== v.key) {
      const oldClaimSnap = await getDocFromServer(doc(db, 'usernames', oldDocKey)).catch(() =>
        getDoc(doc(db, 'usernames', oldDocKey))
      );
      shouldDeleteOldClaim = Boolean(oldClaimSnap.exists() && oldClaimSnap.data()?.uid === uid);
    }

    const batch = writeBatch(db);
    if (!newClaimSnap.exists()) {
      batch.set(doc(db, 'usernames', v.key), {
        uid,
        username: v.username,
        createdAt: serverTimestamp(),
      });
    }
    batch.update(userRef, {
      username: v.username,
      key: v.key,
      usernameChangedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (shouldDeleteOldClaim && oldDocKey && oldDocKey !== v.key) {
      batch.delete(doc(db, 'usernames', oldDocKey));
    }
    await batch.commit();

    return {
      ok: true,
      username: v.username,
      usernameChangedAtMs: Date.now(),
    };
  } catch (err) {
    const code = extractFirebaseErrorCode(err);
    const msg = err instanceof Error ? err.message : String(err);
    if (code === 'unauthenticated') {
      return {
        ok: false,
        error: isIt
          ? 'Sessione non valida (unauthenticated). Effettua di nuovo l’accesso.'
          : 'Invalid session (unauthenticated). Please sign in again.',
        code: 'unauthenticated',
      };
    }
    if (code === 'permission-denied' || msg.toLowerCase().includes('permission')) {
      return {
        ok: false,
        error: isIt
          ? 'Cambio nome bloccato dalle regole Firestore (permission-denied): pubblica firestore.rules aggiornato, verifica il limite dei 30 giorni o che il nome non sia già in uso.'
          : 'Username change rejected by Firestore rules (permission-denied): publish updated firestore.rules, check the 30-day limit, or verify username availability.',
        code: 'permission',
      };
    }
    return {
      ok: false,
      error: isIt
        ? `Impossibile aggiornare il nome utente ora (${code}).`
        : `Could not update username right now (${code}).`,
    };
  }
}

export async function syncMyPublicProfileStats(
  uid: string,
  stats: PublicProfileStats
): Promise<void> {
  if (!uid || !isValidIdStr(uid)) return;
  const clampInt = (val: number, min: number, max: number) =>
    Math.max(min, Math.min(max, Math.round(Number.isFinite(val) ? val : min)));

  const safeTitle = (String(stats.academyLevelTitle || 'Livello 1').trim() || 'Livello 1').slice(0, 64);
  const payload: PublicProfileStats = {
    uid,
    peakElo: clampInt(stats.peakElo, MIN_ELO, 10000),
    reviewsCount: clampInt(stats.reviewsCount, 0, 100000),
    avgAccuracyPct: clampInt(stats.avgAccuracyPct, 0, 100),
    openingAcc: clampInt(stats.openingAcc, 0, 100),
    middlegameAcc: clampInt(stats.middlegameAcc, 0, 100),
    endgameAcc: clampInt(stats.endgameAcc, 0, 100),
    brilliantCount: clampInt(stats.brilliantCount, 0, 1000000),
    greatCount: clampInt(stats.greatCount, 0, 1000000),
    bestCount: clampInt(stats.bestCount, 0, 1000000),
    excellentCount: clampInt(stats.excellentCount, 0, 1000000),
    goodCount: clampInt(stats.goodCount, 0, 1000000),
    trickyCount: clampInt(stats.trickyCount, 0, 1000000),
    inaccuracyCount: clampInt(stats.inaccuracyCount, 0, 1000000),
    mistakeCount: clampInt(stats.mistakeCount, 0, 1000000),
    blunderCount: clampInt(stats.blunderCount, 0, 1000000),
    hasSplitQualityCounts: Boolean(stats.hasSplitQualityCounts),
    puzzlesSolvedCount: clampInt(stats.puzzlesSolvedCount, 0, 10000),
    puzzlesTotalCount: clampInt(stats.puzzlesTotalCount, 0, 10000),
    puzzlesFirstTryCount: clampInt(stats.puzzlesFirstTryCount, 0, 10000),
    puzzlesTotalAttempts: clampInt(stats.puzzlesTotalAttempts, 0, 1000000),
    academyLevelTitle: safeTitle,
    academyLevelOrder: clampInt(stats.academyLevelOrder, 1, 10),
    academyLessonsCompleted: clampInt(stats.academyLessonsCompleted, 0, 1000),
    academyLessonsTotal: clampInt(stats.academyLessonsTotal, 0, 1000),
    academyStepsCompleted: clampInt(stats.academyStepsCompleted, 0, 10000),
    academyStepsTotal: clampInt(stats.academyStepsTotal, 0, 10000),
    updatedAtMs: Math.max(1, Date.now()),
  };

  try {
    await setDoc(doc(db, 'users', uid, 'publicProfile', 'stats'), payload);
  } catch (err) {
    console.warn('[BioChess][Profile] Could not sync publicProfile/stats:', err);
  }
}

export async function fetchPublicProfileStats(uid: string): Promise<PublicProfileStats | null> {
  if (!uid || !isValidIdStr(uid)) return null;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'publicProfile', 'stats'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid || uid),
      peakElo: typeof d.peakElo === 'number' ? d.peakElo : MIN_ELO,
      reviewsCount: typeof d.reviewsCount === 'number' ? d.reviewsCount : 0,
      avgAccuracyPct: typeof d.avgAccuracyPct === 'number' ? d.avgAccuracyPct : 0,
      openingAcc: typeof d.openingAcc === 'number' ? d.openingAcc : 0,
      middlegameAcc: typeof d.middlegameAcc === 'number' ? d.middlegameAcc : 0,
      endgameAcc: typeof d.endgameAcc === 'number' ? d.endgameAcc : 0,
      brilliantCount: typeof d.brilliantCount === 'number' ? d.brilliantCount : 0,
      greatCount: typeof d.greatCount === 'number' ? d.greatCount : 0,
      bestCount: typeof d.bestCount === 'number' ? d.bestCount : 0,
      excellentCount: typeof d.excellentCount === 'number' ? d.excellentCount : 0,
      goodCount: typeof d.goodCount === 'number' ? d.goodCount : 0,
      trickyCount: typeof d.trickyCount === 'number' ? d.trickyCount : 0,
      inaccuracyCount: typeof d.inaccuracyCount === 'number' ? d.inaccuracyCount : 0,
      mistakeCount: typeof d.mistakeCount === 'number' ? d.mistakeCount : 0,
      blunderCount: typeof d.blunderCount === 'number' ? d.blunderCount : 0,
      hasSplitQualityCounts: Boolean(d.hasSplitQualityCounts),
      puzzlesSolvedCount: typeof d.puzzlesSolvedCount === 'number' ? d.puzzlesSolvedCount : 0,
      puzzlesTotalCount: typeof d.puzzlesTotalCount === 'number' ? d.puzzlesTotalCount : 0,
      puzzlesFirstTryCount: typeof d.puzzlesFirstTryCount === 'number' ? d.puzzlesFirstTryCount : 0,
      puzzlesTotalAttempts: typeof d.puzzlesTotalAttempts === 'number' ? d.puzzlesTotalAttempts : 0,
      academyLevelTitle: typeof d.academyLevelTitle === 'string' ? d.academyLevelTitle : 'Livello 1',
      academyLevelOrder: typeof d.academyLevelOrder === 'number' ? d.academyLevelOrder : 1,
      academyLessonsCompleted: typeof d.academyLessonsCompleted === 'number' ? d.academyLessonsCompleted : 0,
      academyLessonsTotal: typeof d.academyLessonsTotal === 'number' ? d.academyLessonsTotal : 0,
      academyStepsCompleted: typeof d.academyStepsCompleted === 'number' ? d.academyStepsCompleted : 0,
      academyStepsTotal: typeof d.academyStepsTotal === 'number' ? d.academyStepsTotal : 0,
      updatedAtMs: typeof d.updatedAtMs === 'number' ? d.updatedAtMs : 0,
    };
  } catch {
    return null;
  }
}


