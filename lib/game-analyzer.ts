import { Chess, validateFen } from 'chess.js';
import type { Move, PieceSymbol, Square } from 'chess.js';
import type { GameState, PieceColor, SavedGameReview } from './types';
import { searchPositionWithPv } from './fast-chess-engine';
import { analyzeSingleMoveWithStockfish } from './chess-bot';
import {
  evaluatePositionWithStockfish,
  resetStockfishHash,
  STOCKFISH_PRESETS,
  type StockfishDepthPreset,
  type StockfishPositionEval,
} from './stockfish-engine';
import { normalizeUiLang, type SupportedUiLang } from './i18n';

export type CoachMoveClass =
  | 'book'
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'tricky'
  | 'forced'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder'
  | 'missed_win';

export interface AnalyzedMove {
  ply: number; // 0-indexed
  moveNumber: number;
  color: PieceColor;
  san: string;
  from: string;
  to: string;
  promotion?: 'q' | 'r' | 'b' | 'n';
  captured?: string;
  fenBefore: string;
  fenAfter: string;
  evalBeforeWhiteCp: number;
  evalAfterWhiteCp: number;
  mateBefore?: number; // +N = White mates in N, -N = Black mates in N
  mateAfter?: number;
  bestMoveSan: string;
  bestMoveFrom: string;
  bestMoveTo: string;
  bestMovePromo?: 'q' | 'r' | 'b' | 'n';
  bestPvSan: string[];
  playedPvSan: string[];
  cpLoss: number;
  evalSwingCp: number;
  classification: CoachMoveClass;
  phase: 'opening' | 'middlegame' | 'endgame';
  isDecisiveMoment: boolean;
  tacticalNote: string;
}

export interface PlayerSideSummary {
  accuracyPct: number;
  openingAcc: number;
  middlegameAcc: number;
  endgameAcc: number;
  book: number;
  brilliant: number;
  great: number;
  best: number;
  excellent: number;
  good: number;
  tricky: number;
  forced: number;
  inaccuracy: number;
  mistake: number;
  blunder: number;
  missedWin: number;
}

export interface FullGameAnalysis {
  id: string;
  source: 'biochess' | 'pgn';
  whiteUsername: string;
  blackUsername: string;
  whiteElo?: number;
  blackElo?: number;
  playerColor: PieceColor;
  result: 'win' | 'loss' | 'draw';
  resultLabel: string;
  endReason: string;
  openingEco: string;
  openingName: string;
  pgn: string;
  initialFen?: string;
  moves: AnalyzedMove[];
  decisiveMoments: AnalyzedMove[];
  whiteStats: PlayerSideSummary;
  blackStats: PlayerSideSummary;
  analyzedAtMs: number;
  engineSource?: 'stockfish' | 'fallback';
  analysisDepth?: number;
}

export interface StudentAttemptEvaluation {
  san: string;
  from: string;
  to: string;
  isBest: boolean;
  cpLossVsBest: number;
  evalWhiteCp: number;
  mateIn?: number;
  refutationLineSan: string[];
  verdict: 'exact_best' | 'strong_alternative' | 'inaccurate' | 'blunder';
}

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

interface OpeningEntry {
  eco: string;
  name: string;
  line: string[];
}

const OPENING_BOOK_CATALOG: OpeningEntry[] = [
  { eco: 'B15', name: 'Caro-Kann: Alien Gambit', line: ['e4', 'c6', 'd4', 'd5', 'Nc3', 'dxe4', 'Nxe4', 'Nf6', 'Ng5', 'h6', 'Nxf7'] },
  { eco: 'C50', name: 'Partita Italiana (Giuoco Piano)', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'] },
  { eco: 'C55', name: 'Partita Italiana: Difesa dei Due Cavalli', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'] },
  { eco: 'C50', name: 'Partita Italiana', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'] },
  { eco: 'C60', name: 'Partita Spagnola (Ruy Lopez)', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'] },
  { eco: 'C45', name: 'Partita Scozzese', line: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'] },
  { eco: 'C47', name: 'Partita dei Quattro Cavalli', line: ['e4', 'e5', 'Nf3', 'Nc6', 'Nc3', 'Nf6'] },
  { eco: 'C42', name: 'Difesa Petrov (Stafford Gambit)', line: ['e4', 'e5', 'Nf3', 'Nf6', 'Nxe5', 'Nc6'] },
  { eco: 'C42', name: 'Difesa Petrov (Russa)', line: ['e4', 'e5', 'Nf3', 'Nf6'] },
  { eco: 'C41', name: 'Difesa Philidor', line: ['e4', 'e5', 'Nf3', 'd6'] },
  { eco: 'C25', name: 'Partita Viennese', line: ['e4', 'e5', 'Nc3'] },
  { eco: 'C30', name: 'Gambetto di Re', line: ['e4', 'e5', 'f4'] },
  { eco: 'B27', name: 'Difesa Siciliana: Drago / Najdorf', line: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3'] },
  { eco: 'B23', name: 'Difesa Siciliana: Chiusa', line: ['e4', 'c5', 'Nc3'] },
  { eco: 'B20', name: 'Difesa Siciliana', line: ['e4', 'c5'] },
  { eco: 'C02', name: 'Difesa Francese: Variante di Spinta', line: ['e4', 'e6', 'd4', 'd5', 'e5'] },
  { eco: 'C00', name: 'Difesa Francese', line: ['e4', 'e6'] },
  { eco: 'B12', name: 'Difesa Caro-Kann', line: ['e4', 'c6', 'd4', 'd5'] },
  { eco: 'B10', name: 'Difesa Caro-Kann', line: ['e4', 'c6'] },
  { eco: 'B01', name: 'Difesa Scandinava', line: ['e4', 'd5'] },
  { eco: 'B07', name: 'Difesa Pirc', line: ['e4', 'd6', 'd4', 'Nf6'] },
  { eco: 'B02', name: 'Difesa Alekhine', line: ['e4', 'Nf6'] },
  { eco: 'D30', name: 'Gambetto di Donna Rifiutato', line: ['d4', 'd5', 'c4', 'e6'] },
  { eco: 'D10', name: 'Difesa Slava', line: ['d4', 'd5', 'c4', 'c6'] },
  { eco: 'D20', name: 'Gambetto di Donna Accettato', line: ['d4', 'd5', 'c4', 'dxc4'] },
  { eco: 'D06', name: 'Gambetto di Donna', line: ['d4', 'd5', 'c4'] },
  { eco: 'D02', name: 'Sistema Londra', line: ['d4', 'd5', 'Bf4'] },
  { eco: 'A45', name: 'Sistema Londra', line: ['d4', 'Nf6', 'Bf4'] },
  { eco: 'A40', name: 'Gambetto Englund', line: ['d4', 'e5'] },
  { eco: 'E20', name: 'Difesa Nimzo-Indiana', line: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'] },
  { eco: 'E60', name: 'Difesa Est-Indiana', line: ['d4', 'Nf6', 'c4', 'g6'] },
  { eco: 'A50', name: 'Difesa Indiana', line: ['d4', 'Nf6'] },
  { eco: 'A10', name: 'Apertura Inglese', line: ['c4'] },
  { eco: 'A06', name: 'Apertura Reti', line: ['Nf3', 'd5'] },
  { eco: 'A04', name: 'Apertura Zukertort / Reti', line: ['Nf3'] },
  { eco: 'C20', name: 'Apertura di Pedone di Re', line: ['e4'] },
  { eco: 'D00', name: 'Apertura di Pedone di Donna', line: ['d4'] },
];

const OPENING_NAMES_BY_IT: Record<string, Partial<Record<SupportedUiLang, string>>> = {
  'Caro-Kann: Alien Gambit': {
    en: 'Caro-Kann: Alien Gambit',
  },
  'Partita Italiana (Giuoco Piano)': {
    en: 'Italian Game (Giuoco Piano)',
    es: 'Apertura Italiana (Giuoco Piano)',
    fr: 'Partie Italienne (Giuoco Piano)',
    de: 'Italienische Partie (Giuoco Piano)',
    pt: 'Abertura Italiana (Giuoco Piano)',
    ru: 'Итальянская партия',
    zh: '意大利开局',
    ja: 'イタリアン・ゲーム',
    ko: '이탈리안 게임',
    ar: 'الافتتاح الإيطالي',
  },
  'Partita Italiana: Difesa dei Due Cavalli': {
    en: 'Italian Game: Two Knights Defense',
    es: 'Italiana: Defensa de los Dos Caballos',
    fr: 'Italienne : Défense des Deux Cavaliers',
    de: 'Italienisch: Zweispringerspiel',
    pt: 'Italiana: Defesa dos Dois Cavalos',
    ru: 'Итальянская: Защита двух коней',
    zh: '意大利开局：双马防御',
    ja: 'イタリアン：トゥーナイツ・ディフェンス',
    ko: '이탈리안: 투 나이츠 디펜스',
    ar: 'الإيطالي: دفاع الحصانين',
  },
  'Partita Italiana': {
    en: 'Italian Game',
    es: 'Apertura Italiana',
    fr: 'Partie Italienne',
    de: 'Italienische Partie',
    pt: 'Abertura Italiana',
    ru: 'Итальянская партия',
    zh: '意大利开局',
    ja: 'イタリアン・ゲーム',
    ko: '이탈리안 게임',
    ar: 'الافتتاح الإيطالي',
  },
  'Partita Spagnola (Ruy Lopez)': {
    en: 'Ruy Lopez (Spanish Opening)',
    es: 'Apertura Española (Ruy López)',
    fr: 'Partie Espagnole (Ruy Lopez)',
    de: 'Spanische Partie (Ruy Lopez)',
    pt: 'Abertura Espanhola (Ruy Lopez)',
    ru: 'Испанская партия',
    zh: '西班牙开局',
    ja: 'ルイ・ロペス',
    ko: '루이 로페즈',
    ar: 'الافتتاح الإسباني (روي لوبيز)',
  },
  'Partita Scozzese': {
    en: 'Scotch Game',
    es: 'Apertura Escocesa',
    fr: 'Partie Écossaise',
    de: 'Schottische Partie',
    pt: 'Abertura Escocesa',
    ru: 'Шотландская партия',
    zh: '苏格兰开局',
    ja: 'スコッチ・ゲーム',
    ko: '스카치 게임',
    ar: 'الافتتاح الاسكتلندي',
  },
  'Partita dei Quattro Cavalli': {
    en: 'Four Knights Game',
    es: 'Apertura de los Cuatro Caballos',
    fr: 'Partie des Quatre Cavaliers',
    de: 'Vierspringerspiel',
    pt: 'Abertura dos Quatro Cavalos',
    ru: 'Дебют четырёх коней',
    zh: '四马开局',
    ja: 'フォー・ナイツ・ゲーム',
    ko: '포 나이츠 게임',
    ar: 'افتتاح الأحصنة الأربعة',
  },
  'Difesa Petrov (Stafford Gambit)': {
    en: "Petrov's Defense (Stafford Gambit)",
    es: 'Defensa Petrov (Gambito Stafford)',
    fr: 'Défense Petrov (Gambit Stafford)',
    de: 'Russische Verteidigung (Stafford-Gambit)',
    pt: 'Defesa Petrov (Gambito Stafford)',
    ru: 'Русская партия (Гамбит Стаффорда)',
    zh: '彼得罗夫防御（斯塔福德弃兵）',
    ja: 'ペトロフ・ディフェンス (スタッフォード・ギャンビット)',
    ko: '페트로프 디펜스 (스태포드 갬빗)',
    ar: 'دفاع بتروف (غامبيت ستافورد)',
  },
  'Difesa Petrov (Russa)': {
    en: "Petrov's Defense",
    es: 'Defensa Petrov',
    fr: 'Défense Petrov',
    de: 'Russische Verteidigung',
    pt: 'Defesa Petrov',
    ru: 'Русская партия',
    zh: '彼得罗夫防御',
    ja: 'ペトロフ・ディフェンス',
    ko: '페트로프 디펜스',
    ar: 'دفاع بتروف',
  },
  'Difesa Philidor': {
    en: 'Philidor Defense',
    es: 'Defensa Philidor',
    fr: 'Défense Philidor',
    de: 'Philidor-Verteidigung',
    pt: 'Defesa Philidor',
    ru: 'Защита Филидора',
    zh: '菲利多尔防御',
    ja: 'フィリドール・ディフェンス',
    ko: '필리도어 디펜스',
    ar: 'دفاع فيليدور',
  },
  'Partita Viennese': {
    en: 'Vienna Game',
    es: 'Apertura Vienesa',
    fr: 'Partie Viennoise',
    de: 'Wiener Partie',
    pt: 'Abertura Vienense',
    ru: 'Венская партия',
    zh: '维也纳开局',
    ja: 'ウィーン・ゲーム',
    ko: '비엔나 게임',
    ar: 'افتتاح فيينا',
  },
  'Gambetto di Re': {
    en: "King's Gambit",
    es: 'Gambito de Rey',
    fr: 'Gambit du Roi',
    de: 'Königsgambit',
    pt: 'Gambito do Rei',
    ru: 'Королевский гамбит',
    zh: '王翼弃兵',
    ja: 'キングズ・ギャンビット',
    ko: '킹스 갬빗',
    ar: 'غامبيت الملك',
  },
  'Difesa Siciliana: Drago / Najdorf': {
    en: 'Sicilian Defense: Dragon / Najdorf',
    es: 'Defensa Siciliana: Dragón / Najdorf',
    fr: 'Défense Sicilienne : Dragon / Najdorf',
    de: 'Sizilianisch: Drache / Najdorf',
    pt: 'Defesa Siciliana: Dragão / Najdorf',
    ru: 'Сицилианская: Дракон / Найдорф',
    zh: '西西里防御：龙式 / 纳道夫',
    ja: 'シシリアン：ドラゴン / ナイドルフ',
    ko: '시실리안: 드래곤 / 나이도르프',
    ar: 'الدفاع الصقلي: التنين / نايدورف',
  },
  'Difesa Siciliana: Chiusa': {
    en: 'Closed Sicilian Defense',
    es: 'Siciliana Cerrada',
    fr: 'Sicilienne Fermée',
    de: 'Geschlossener Sizilianer',
    pt: 'Siciliana Fechada',
    ru: 'Закрытая сицилианская',
    zh: '封闭式西西里防御',
    ja: 'クローズド・シシリアン',
    ko: '클로즈드 시실리안',
    ar: 'الصقلي المغلق',
  },
  'Difesa Siciliana': {
    en: 'Sicilian Defense',
    es: 'Defensa Siciliana',
    fr: 'Défense Sicilienne',
    de: 'Sizilianische Verteidigung',
    pt: 'Defesa Siciliana',
    ru: 'Сицилианская защита',
    zh: '西西里防御',
    ja: 'シシリアン・ディフェンス',
    ko: '시실리안 디펜스',
    ar: 'الدفاع الصقلي',
  },
  'Difesa Francese: Variante di Spinta': {
    en: 'French Defense: Advance Variation',
    es: 'Defensa Francesa: Variante de Avance',
    fr: 'Défense Française : Variante d’Avance',
    de: 'Französisch: Vorstoßvariante',
    pt: 'Defesa Francesa: Variante do Avanço',
    ru: 'Французская: Вариант с продвижением',
    zh: '法兰西防御：推进变例',
    ja: 'フレンチ：アドバンス・バリエーション',
    ko: '프렌치: 어드밴스 바리에이션',
    ar: 'الدفاع الفرنسي: تفريع التقدم',
  },
  'Difesa Francese': {
    en: 'French Defense',
    es: 'Defensa Francesa',
    fr: 'Défense Française',
    de: 'Französische Verteidigung',
    pt: 'Defesa Francesa',
    ru: 'Французская защита',
    zh: '法兰西防御',
    ja: 'フレンチ・ディフェンス',
    ko: '프렌치 디펜스',
    ar: 'الدفاع الفرنسي',
  },
  'Difesa Caro-Kann': {
    en: 'Caro-Kann Defense',
    es: 'Defensa Caro-Kann',
    fr: 'Défense Caro-Kann',
    de: 'Caro-Kann-Verteidigung',
    pt: 'Defesa Caro-Kann',
    ru: 'Защита Каро-Канн',
    zh: '卡罗-康防御',
    ja: 'カロ・カン・ディフェンス',
    ko: '카로-칸 디펜스',
    ar: 'دفاع كارو-كان',
  },
  'Difesa Scandinava': {
    en: 'Scandinavian Defense',
    es: 'Defensa Escandinava',
    fr: 'Défense Scandinave',
    de: 'Skandinavische Verteidigung',
    pt: 'Defesa Escandinava',
    ru: 'Скандинавская защита',
    zh: '斯堪的纳维亚防御',
    ja: 'スカンジナビアン・ディフェンス',
    ko: '스칸디나비안 디펜스',
    ar: 'الدفاع الإسكندنافي',
  },
  'Difesa Pirc': {
    en: 'Pirc Defense',
    es: 'Defensa Pirc',
    fr: 'Défense Pirc',
    de: 'Pirc-Verteidigung',
    pt: 'Defesa Pirc',
    ru: 'Защита Пирца-Уфимцева',
    zh: '皮尔茨防御',
    ja: 'ピルツ・ディフェンス',
    ko: '피르츠 디펜스',
    ar: 'دفاع بيرتس',
  },
  'Difesa Alekhine': {
    en: "Alekhine's Defense",
    es: 'Defensa Alekhine',
    fr: 'Défense Alekhine',
    de: 'Aljechin-Verteidigung',
    pt: 'Defesa Alekhine',
    ru: 'Защита Алехина',
    zh: '阿廖欣防御',
    ja: 'アリョーヒン・ディフェンス',
    ko: '알레힌 디펜스',
    ar: 'دفاع أليخين',
  },
  'Gambetto di Donna Rifiutato': {
    en: "Queen's Gambit Declined",
    es: 'Gambito de Dama Rehusado',
    fr: 'Gambit Dame Refusé',
    de: 'Abgelehntes Damengambit',
    pt: 'Gambito da Dama Recusado',
    ru: 'Отказанный ферзевый гамбит',
    zh: '拒后翼弃兵',
    ja: 'クイーンズ・ギャンビット・ディクラインド',
    ko: '퀸즈 갬빗 디클라인드',
    ar: 'غامبيت الوزير المرفوض',
  },
  'Difesa Slava': {
    en: 'Slav Defense',
    es: 'Defensa Eslava',
    fr: 'Défense Slave',
    de: 'Slawische Verteidigung',
    pt: 'Defesa Eslava',
    ru: 'Славянская защита',
    zh: '斯拉夫防御',
    ja: 'スラブ・ディフェンス',
    ko: '슬라브 디펜스',
    ar: 'الدفاع السلافي',
  },
  'Gambetto di Donna Accettato': {
    en: "Queen's Gambit Accepted",
    es: 'Gambito de Dama Aceptado',
    fr: 'Gambit Dame Accepté',
    de: 'Angenommenes Damengambit',
    pt: 'Gambito da Dama Aceito',
    ru: 'Принятый ферзевый гамбит',
    zh: '接受后翼弃兵',
    ja: 'クイーンズ・ギャンビット・アクセプテッド',
    ko: '퀸즈 갬빗 억셉티드',
    ar: 'غامبيت الوزير المقبول',
  },
  'Gambetto di Donna': {
    en: "Queen's Gambit",
    es: 'Gambito de Dama',
    fr: 'Gambit Dame',
    de: 'Damengambit',
    pt: 'Gambito da Dama',
    ru: 'Ферзевый гамбит',
    zh: '后翼弃兵',
    ja: 'クイーンズ・ギャンビット',
    ko: '퀸즈 갬빗',
    ar: 'غامبيت الوزير',
  },
  'Sistema Londra': {
    en: 'London System',
    es: 'Sistema Londres',
    fr: 'Système de Londres',
    de: 'Londoner System',
    pt: 'Sistema Londres',
    ru: 'Лондонская система',
    zh: '伦敦体系',
    ja: 'ロンドン・システム',
    ko: '런던 시스템',
    ar: 'نظام لندن',
  },
  'Gambetto Englund': {
    en: 'Englund Gambit',
    es: 'Gambito Englund',
    fr: 'Gambit Englund',
    de: 'Englund-Gambit',
    pt: 'Gambito Englund',
    ru: 'Гамбит Энглунда',
    zh: '英格伦德弃兵',
    ja: 'エングルンド・ギャンビット',
    ko: '잉글런드 갬빗',
    ar: 'غامبيت إنجلوند',
  },
  'Difesa Nimzo-Indiana': {
    en: 'Nimzo-Indian Defense',
    es: 'Defensa Nimzoindia',
    fr: 'Défense Nimzo-Indienne',
    de: 'Nimzo-Indische Verteidigung',
    pt: 'Defesa Nimzo-Índia',
    ru: 'Защита Нимцовича',
    zh: '尼姆佐-印度防御',
    ja: 'ニムゾ・インディアン',
    ko: '님조-인디언 디펜스',
    ar: 'الدفاع النمزو-هندي',
  },
  'Difesa Est-Indiana': {
    en: "King's Indian Defense",
    es: 'Defensa India de Rey',
    fr: 'Défense Est-Indienne',
    de: 'Königsindische Verteidigung',
    pt: 'Defesa Índia do Rei',
    ru: 'Староиндийская защита',
    zh: '王翼印度防御',
    ja: 'キングズ・インディアン',
    ko: '킹즈 인디언 디펜스',
    ar: 'الدفاع الهندي الملكي',
  },
  'Difesa Indiana': {
    en: 'Indian Defense',
    es: 'Defensa India',
    fr: 'Défense Indienne',
    de: 'Indische Verteidigung',
    pt: 'Defesa Índia',
    ru: 'Индийская защита',
    zh: '印度防御',
    ja: 'インディアン・ディフェンス',
    ko: '인디언 디펜스',
    ar: 'الدفاع الهندي',
  },
  'Apertura Inglese': {
    en: 'English Opening',
    es: 'Apertura Inglesa',
    fr: 'Ouverture Anglaise',
    de: 'Englische Eröffnung',
    pt: 'Abertura Inglesa',
    ru: 'Английское начало',
    zh: '英国式开局',
    ja: 'イングリッシュ・オープニング',
    ko: '잉글리시 오프닝',
    ar: 'الافتتاح الإنجليزي',
  },
  'Apertura Reti': {
    en: 'Réti Opening',
    es: 'Apertura Réti',
    fr: 'Ouverture Réti',
    de: 'Réti-Eröffnung',
    pt: 'Abertura Réti',
    ru: 'Дебют Рети',
    zh: '雷蒂开局',
    ja: 'レティ・オープニング',
    ko: '레티 오프닝',
    ar: 'افتتاح ريتي',
  },
  'Apertura Zukertort / Reti': {
    en: 'Zukertort / Réti Opening',
    es: 'Apertura Zukertort / Réti',
    fr: 'Ouverture Zukertort / Réti',
    de: 'Zukertort- / Réti-Eröffnung',
    pt: 'Abertura Zukertort / Réti',
    ru: 'Дебют Цукерторта / Рети',
    zh: '祖克托特 / 雷蒂开局',
    ja: 'ズカートート / レティ',
    ko: '주커토르트 / 레티',
    ar: 'افتتاح زوكيرتورت / ريتي',
  },
  'Apertura di Pedone di Re': {
    en: "King's Pawn Opening",
    es: 'Apertura de Peón de Rey',
    fr: 'Ouverture du Pion Roi',
    de: 'Königsbauern-Eröffnung',
    pt: 'Abertura do Peão do Rei',
    ru: 'Дебют королевской пешки',
    zh: '王前兵开局',
    ja: 'キングズ・ポーン・オープニング',
    ko: '킹즈 폰 오프닝',
    ar: 'افتتاح بيدق الملك',
  },
  'Apertura di Pedone di Donna': {
    en: "Queen's Pawn Opening",
    es: 'Apertura de Peón de Dama',
    fr: 'Ouverture du Pion Dame',
    de: 'Damenbauern-Eröffnung',
    pt: 'Abertura do Peão da Dama',
    ru: 'Дебют ферзевой пешки',
    zh: '后前兵开局',
    ja: 'クイーンズ・ポーン・オープニング',
    ko: '퀸즈 폰 오프닝',
    ar: 'افتتاح بيدق الوزير',
  },
  'Apertura Libera': {
    en: 'Unclassified Opening',
    es: 'Apertura Libre',
    fr: 'Ouverture Libre',
    de: 'Freie Eröffnung',
    pt: 'Abertura Livre',
    ru: 'Свободный дебют',
    zh: '自由开局',
    ja: '自由戦型',
    ko: '자유 오프닝',
    ar: 'افتتاح حر',
  },
};

export function translateOpeningName(name: string, lang?: string): string {
  const code = normalizeUiLang(lang);
  if (code === 'it') return name;
  const entry = OPENING_NAMES_BY_IT[name];
  if (!entry) return name;
  return entry[code] || entry.en || name;
}

export function detectOpeningFromSans(sans: string[], lang?: string): { eco: string; name: string } {
  let bestMatch: OpeningEntry | null = null;
  for (const entry of OPENING_BOOK_CATALOG) {
    if (sans.length < entry.line.length) continue;
    let matches = true;
    for (let i = 0; i < entry.line.length; i++) {
      if (sans[i] !== entry.line[i]) {
        matches = false;
        break;
      }
    }
    if (matches && (!bestMatch || entry.line.length > bestMatch.line.length)) {
      bestMatch = entry;
    }
  }
  const rawName = bestMatch ? bestMatch.name : 'Apertura Libera';
  return {
    eco: bestMatch ? bestMatch.eco : 'A00',
    name: translateOpeningName(rawName, lang),
  };
}

function pvUciToSan(
  fen: string,
  pv: Array<string | { from: string; to: string; promo?: string }>
): string[] {
  try {
    const chess = new Chess(fen);
    const sans: string[] = [];
    for (const step of pv) {
      try {
        const parsed =
          typeof step === 'string'
            ? {
                from: step.slice(0, 2),
                to: step.slice(2, 4),
                promo: step.length >= 5 ? step[4] : undefined,
              }
            : step;
        const m = chess.move({
          from: parsed.from,
          to: parsed.to,
          promotion: (parsed.promo as 'q' | 'r' | 'b' | 'n' | undefined) || 'q',
        });
        if (!m) break;
        sans.push(m.san);
      } catch {
        break;
      }
    }
    return sans;
  } catch {
    return [];
  }
}

function sanitizePvSan(fen: string, sanLine: string[]): string[] {
  try {
    const chess = new Chess(fen);
    const out: string[] = [];
    for (const san of sanLine) {
      if (!san) break;
      try {
        const m = chess.move(san);
        if (!m) break;
        out.push(m.san);
      } catch {
        break;
      }
    }
    return out;
  } catch {
    return [];
  }
}

function moveToSan(fen: string, from: string, to: string, promo?: string): string {
  try {
    const chess = new Chess(fen);
    const m = chess.move({
      from,
      to,
      promotion: (promo as 'q' | 'r' | 'b' | 'n' | undefined) || 'q',
    });
    return m ? m.san : '';
  } catch {
    return '';
  }
}

function getGamePhase(fen: string, ply: number): 'opening' | 'middlegame' | 'endgame' {
  if (ply < 14) return 'opening';
  try {
    const chess = new Chess(fen);
    const board = chess.board();
    let nonKingMaterial = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = board[r][c];
        if (!sq || sq.type === 'k' || sq.type === 'p') continue;
        nonKingMaterial += PIECE_VALUES[sq.type];
      }
    }
    if (nonKingMaterial <= 2600) return 'endgame';
    return 'middlegame';
  } catch {
    return 'middlegame';
  }
}

function buildTacticalNote(params: {
  color: PieceColor;
  san: string;
  bestMoveSan: string;
  classification: CoachMoveClass;
  cpLoss: number;
  evalBeforeMoverCp: number;
  evalAfterMoverCp: number;
  mateBefore?: number;
  mateAfter?: number;
  bestPvSan: string[];
  playedPvSan: string[];
  isStalemate?: boolean;
  isInsufficientMaterial?: boolean;
  isStalemateSacrifice?: boolean;
  lang?: string;
}): string {
  const {
    color,
    san,
    bestMoveSan,
    classification,
    cpLoss,
    evalBeforeMoverCp,
    evalAfterMoverCp,
    mateBefore,
    mateAfter,
    bestPvSan,
    playedPvSan,
    isStalemate,
    isInsufficientMaterial,
    isStalemateSacrifice,
    lang,
  } = params;

  const code = normalizeUiLang(lang);
  const moverSign = color === 'w' ? 1 : -1;
  const mateBeforeForMover = mateBefore ? mateBefore * moverSign : undefined;
  const mateAfterForMover = mateAfter ? mateAfter * moverSign : undefined;
  const lossStr = (cpLoss / 100).toFixed(1);
  const bestPv = bestPvSan.slice(0, 3).join(' ');
  const playedPv = playedPvSan.slice(0, 3).join(' ');
  const evalAfterStr = (evalAfterMoverCp / 100).toFixed(1);
  const evalBeforeStr = (evalBeforeMoverCp / 100).toFixed(1);

  if (code === 'it') {
    if (san.includes('#')) return 'Scacco matto decisivo.';
    if (isStalemate) {
      return classification === 'blunder' || classification === 'missed_win'
        ? `Patta per stallo: posizione vinta sprecata (${bestMoveSan} manteneva il vantaggio).`
        : 'Patta per stallo: nessuna mossa legale e Re non sotto scacco.';
    }
    if (isInsufficientMaterial) {
      return 'Patta per materiale insufficiente: impossibile dare scacco matto.';
    }
    if (mateAfterForMover !== undefined && mateAfterForMover < 0) {
      return `Permette uno scacco matto forzato in ${Math.abs(mateAfterForMover)} mosse (${playedPv}).`;
    }
    if (mateBeforeForMover !== undefined && mateBeforeForMover > 0 && (!mateAfterForMover || mateAfterForMover < 0)) {
      return `Manca un matto forzato in ${mateBeforeForMover} con ${bestMoveSan}.`;
    }
    if (classification === 'brilliant' && isStalemateSacrifice) {
      return `Sacrificio brillante (${san}): crea una risorsa di stallo che salva la partita.`;
    }
    if (classification === 'brilliant') {
      return `Sacrificio brillante (${san}) con giustificazione tattica profonda e vantaggio concreto.`;
    }
    if (classification === 'great') {
      return `Grande mossa (${san}): unica continuazione precisa che preserva il vantaggio o salva la posizione.`;
    }
    if (classification === 'best') {
      return `Mossa migliore secondo Stockfish (${san}): massima precisione nella posizione.`;
    }
    if (classification === 'excellent') {
      return `Mossa ottima (${san}): quasi identica alla prima scelta di Stockfish.`;
    }
    if (classification === 'tricky') {
      return `Mossa Tricky (${san}): crea una minaccia tattica pratica che richiede una risposta precisa (${bestMoveSan} era la scelta oggettiva di Stockfish).`;
    }
    if (classification === 'forced') {
      return `Mossa forzata (${san}): unica risposta legale disponibile.`;
    }
    if (classification === 'missed_win') {
      return `Occasione mancata: ${bestMoveSan} (${bestPv}) dava un vantaggio decisivo (~+${evalBeforeStr}).`;
    }
    if (classification === 'blunder') {
      const seq = playedPv ? ` L'avversario risponde con ${playedPv}.` : '';
      return `Blunder (-${lossStr} pedoni): invece di ${san}, bisognava giocare ${bestMoveSan} (${bestPv}).${seq}`;
    }
    if (classification === 'mistake') {
      return `Errore (-${lossStr} pedoni): ${bestMoveSan} (${bestPv}) era nettamente migliore (valutazione ${evalAfterStr}).`;
    }
    if (classification === 'inaccuracy') {
      return `Imprecisione: ${bestMoveSan} manteneva maggiore controllo.`;
    }
    if (classification === 'book') {
      return 'Mossa teorica di apertura.';
    }
    return 'Mossa solida e coerente con la posizione.';
  }

  const packs: Record<
    Exclude<SupportedUiLang, 'it'>,
    {
      mate: string;
      allowsMate: (n: number) => string;
      missedMate: (n: number) => string;
      brilliant: string;
      great: string;
      best?: string;
      excellent?: string;
      tricky?: string;
      forced?: string;
      missedWin: string;
      blunder: (seq: string) => string;
      mistake: string;
      inaccuracy: string;
      book: string;
      good: string;
    }
  > = {
    en: {
      mate: 'Decisive checkmate.',
      allowsMate: (n) => `Allows a forced checkmate in ${n} moves (${playedPv}).`,
      missedMate: (n) => `Misses a forced mate in ${n} with ${bestMoveSan}.`,
      brilliant: `Brilliant sacrifice (${san}) verified by Stockfish tactical depth.`,
      great: `Great find (${san}): only accurate move preserving the critical edge.`,
      best: `Best move by Stockfish (${san}): top engine precision.`,
      excellent: `Excellent move (${san}): nearly identical to Stockfish's top choice.`,
      tricky: `Tricky move (${san}): poses practical tactical problems requiring a precise reply (${bestMoveSan} was Stockfish's objective top choice).`,
      forced: `Forced move (${san}): the only legal continuation.`,
      missedWin: `Missed winning chance: ${bestMoveSan} (${bestPv}) gave a clear edge (~+${evalBeforeStr}).`,
      blunder: (seq) => `Blunder (-${lossStr} pawns): instead of ${san}, ${bestMoveSan} (${bestPv}) was needed.${seq}`,
      mistake: `Mistake (-${lossStr} pawns): ${bestMoveSan} (${bestPv}) was much stronger (eval ${evalAfterStr}).`,
      inaccuracy: `Inaccuracy: ${bestMoveSan} kept tighter control.`,
      book: 'Opening theory move.',
      good: 'Solid move consistent with the position.',
    },
    es: {
      mate: 'Jaque mate decisivo.',
      allowsMate: (n) => `Permite jaque mate forzado en ${n} jugadas (${playedPv}).`,
      missedMate: (n) => `Omite mate forzado en ${n} con ${bestMoveSan}.`,
      brilliant: `Sacrificio brillante (${san}) que mantiene una ventaja ganadora.`,
      great: `Única jugada precisa (${san}) que conserva la ventaja clave.`,
      missedWin: `Victoria perdida: ${bestMoveSan} (${bestPv}) daba ventaja clara (~+${evalBeforeStr}).`,
      blunder: (seq) => `Error grave (-${lossStr} peones): en vez de ${san}, había que jugar ${bestMoveSan} (${bestPv}).${seq}`,
      mistake: `Error (-${lossStr} peones): ${bestMoveSan} (${bestPv}) era muy superior (eval ${evalAfterStr}).`,
      inaccuracy: `Imprecisión: ${bestMoveSan} mantenía mayor control.`,
      book: 'Jugada teórica de apertura.',
      good: 'Jugada sólida y coherente con la posición.',
    },
    fr: {
      mate: 'Échec et mat décisif.',
      allowsMate: (n) => `Permet un mat forcé en ${n} coups (${playedPv}).`,
      missedMate: (n) => `Manque un mat forcé en ${n} avec ${bestMoveSan}.`,
      brilliant: `Sacrifice brillant (${san}) qui maintient un avantage gagnant.`,
      great: `Seul coup précis (${san}) préservant l’avantage critique.`,
      missedWin: `Gain manqué : ${bestMoveSan} (${bestPv}) donnait un net avantage (~+${evalBeforeStr}).`,
      blunder: (seq) => `Gaffe (-${lossStr} pions) : au lieu de ${san}, il fallait jouer ${bestMoveSan} (${bestPv}).${seq}`,
      mistake: `Erreur (-${lossStr} pions) : ${bestMoveSan} (${bestPv}) était nettement meilleur (éval ${evalAfterStr}).`,
      inaccuracy: `Imprécision : ${bestMoveSan} gardait plus de contrôle.`,
      book: 'Coup théorique d’ouverture.',
      good: 'Coup solide cohérent avec la position.',
    },
    de: {
      mate: 'Entscheidendes Schachmatt.',
      allowsMate: (n) => `Ermöglicht erzwungenes Matt in ${n} Zügen (${playedPv}).`,
      missedMate: (n) => `Verpasst Matt in ${n} mit ${bestMoveSan}.`,
      brilliant: `Spektakuläres Opfer (${san}) mit klarer Gewinnstellung.`,
      great: `Einziger genauer Zug (${san}), der den Vorteil wahrt.`,
      missedWin: `Gewinn verpasst: ${bestMoveSan} (${bestPv}) gab klaren Vorteil (~+${evalBeforeStr}).`,
      blunder: (seq) => `Patzer (-${lossStr} Bauern): statt ${san} war ${bestMoveSan} (${bestPv}) nötig.${seq}`,
      mistake: `Fehler (-${lossStr} Bauern): ${bestMoveSan} (${bestPv}) war deutlich stärker (Bew. ${evalAfterStr}).`,
      inaccuracy: `Ungenauigkeit: ${bestMoveSan} hielt mehr Kontrolle.`,
      book: 'Theoriezug in der Eröffnung.',
      good: 'Solider, zur Stellung passender Zug.',
    },
    pt: {
      mate: 'Xeque-mate decisivo.',
      allowsMate: (n) => `Permite mate forçado em ${n} lances (${playedPv}).`,
      missedMate: (n) => `Perde mate forçado em ${n} com ${bestMoveSan}.`,
      brilliant: `Sacrifício brilhante (${san}) mantendo avaliação vencedora.`,
      great: `Único lance preciso (${san}) preservando a vantagem crítica.`,
      missedWin: `Vitória perdida: ${bestMoveSan} (${bestPv}) dava vantagem clara (~+${evalBeforeStr}).`,
      blunder: (seq) => `Erro grave (-${lossStr} peões): em vez de ${san}, jogue ${bestMoveSan} (${bestPv}).${seq}`,
      mistake: `Erro (-${lossStr} peões): ${bestMoveSan} (${bestPv}) era bem melhor (aval. ${evalAfterStr}).`,
      inaccuracy: `Imprecisão: ${bestMoveSan} mantinha maior controle.`,
      book: 'Lance teórico de abertura.',
      good: 'Lance sólido e coerente com a posição.',
    },
    ru: {
      mate: 'Решающий мат.',
      allowsMate: (n) => `Допускает форсированный мат в ${n} х. (${playedPv}).`,
      missedMate: (n) => `Упущен мат в ${n} ходов ходом ${bestMoveSan}.`,
      brilliant: `Блестящая жертва (${san}) с сохранением выигрыша.`,
      great: `Единственный точный ход (${san}), сохраняющий перевес.`,
      missedWin: `Упущенная победа: ${bestMoveSan} (${bestPv}) давал перевес (~+${evalBeforeStr}).`,
      blunder: (seq) => `Зевок (-${lossStr} пешки): вместо ${san} следовало ${bestMoveSan} (${bestPv}).${seq}`,
      mistake: `Ошибка (-${lossStr} пешки): ${bestMoveSan} (${bestPv}) сильнее (оценка ${evalAfterStr}).`,
      inaccuracy: `Неточность: ${bestMoveSan} давал больше контроля.`,
      book: 'Теоретический дебютный ход.',
      good: 'Надёжный позиционный ход.',
    },
    zh: {
      mate: '决定性将杀。',
      allowsMate: (n) => `允许对手在 ${n} 步内强制将杀 (${playedPv})。`,
      missedMate: (n) => `错失 ${bestMoveSan} 的 ${n} 步强制将杀。`,
      brilliant: `精彩弃子 (${san})，保持胜势。`,
      great: `唯一精确着法 (${san})，守住关键优势。`,
      missedWin: `错失胜机：${bestMoveSan} (${bestPv}) 可获得明显优势 (~+${evalBeforeStr})。`,
      blunder: (seq) => `大漏着 (-${lossStr} 兵)：应走 ${bestMoveSan} (${bestPv}) 而非 ${san}。${seq}`,
      mistake: `失误 (-${lossStr} 兵)：${bestMoveSan} (${bestPv}) 明显更佳（评估 ${evalAfterStr}）。`,
      inaccuracy: `不精确：${bestMoveSan} 控制力更强。`,
      book: '开局定式着法。',
      good: '稳健且合理的着法。',
    },
    ja: {
      mate: '決定的なチェックメイト。',
      allowsMate: (n) => `${n} 手詰みを許します (${playedPv})。`,
      missedMate: (n) => `${bestMoveSan} による ${n} 手詰みを逃しました。`,
      brilliant: `勝勢を保つ見事なサクリファイス (${san})。`,
      great: `重要な優位を保つ唯一の好手 (${san})。`,
      missedWin: `勝ち逃し：${bestMoveSan} (${bestPv}) で明確な優位でした (~+${evalBeforeStr})。`,
      blunder: (seq) => `大悪手 (-${lossStr} ポーン)：${san} ではなく ${bestMoveSan} (${bestPv}) が必要でした。${seq}`,
      mistake: `悪手 (-${lossStr} ポーン)：${bestMoveSan} (${bestPv}) の方が有力でした (評価 ${evalAfterStr})。`,
      inaccuracy: `疑問手：${bestMoveSan} で主導権を維持できました。`,
      book: '定跡手。',
      good: '局面に合った堅実な手。',
    },
    ko: {
      mate: '결정적인 체크메이트.',
      allowsMate: (n) => `${n}수 강제 메이트를 허용합니다 (${playedPv}).`,
      missedMate: (n) => `${bestMoveSan}로 ${n}수 메이트를 놓쳤습니다.`,
      brilliant: `승세를 유지하는 멋진 희생 (${san}).`,
      great: `핵심 우위를 지키는 유일한 정확한 수 (${san}).`,
      missedWin: `승리 놓침: ${bestMoveSan} (${bestPv})가 유리했습니다 (~+${evalBeforeStr}).`,
      blunder: (seq) => `대실수 (-${lossStr} 폰): ${san} 대신 ${bestMoveSan} (${bestPv})가 필요했습니다.${seq}`,
      mistake: `실수 (-${lossStr} 폰): ${bestMoveSan} (${bestPv})가 훨씬 좋았습니다 (평가 ${evalAfterStr}).`,
      inaccuracy: `부정확: ${bestMoveSan}가 더 안정적이었습니다.`,
      book: '오프닝 이론 수.',
      good: '포지션에 어울리는 탄탄한 수.',
    },
    ar: {
      mate: 'كش مات حاسم.',
      allowsMate: (n) => `يسمح بكش مات إجباري خلال ${n} نقلات (${playedPv}).`,
      missedMate: (n) => `يُضيّع كش مات خلال ${n} نقلات عبر ${bestMoveSan}.`,
      brilliant: `تضحية رائعة (${san}) تحافظ على الأفضلية الحاسمة.`,
      great: `النقلة الدقيقة الوحيدة (${san}) للحفاظ على الأفضلية.`,
      missedWin: `فرصة فوز ضائعة: ${bestMoveSan} (${bestPv}) كان يمنح أفضلية واضحة (~+${evalBeforeStr}).`,
      blunder: (seq) => `خطأ فادح (-${lossStr} بيادق): بدلاً من ${san} كان يجب لعب ${bestMoveSan} (${bestPv}).${seq}`,
      mistake: `خطأ (-${lossStr} بيادق): ${bestMoveSan} (${bestPv}) أفضل بكثير (تقييم ${evalAfterStr}).`,
      inaccuracy: `عدم دقة: ${bestMoveSan} يحافظ على سيطرة أكبر.`,
      book: 'نقلة افتتاحية نظرية.',
      good: 'نقلة متماسكة متوافقة مع الوضعية.',
    },
  };

  const p = packs[code] || packs.en;
  if (san.includes('#')) return p.mate;
  if (isStalemate) {
    return classification === 'blunder' || classification === 'missed_win'
      ? `Draw by stalemate: winning position spoiled (${bestMoveSan} kept the edge).`
      : 'Draw by stalemate: no legal moves and king is not in check.';
  }
  if (isInsufficientMaterial) {
    return 'Draw by insufficient material.';
  }
  if (mateAfterForMover !== undefined && mateAfterForMover < 0) {
    return p.allowsMate(Math.abs(mateAfterForMover));
  }
  if (mateBeforeForMover !== undefined && mateBeforeForMover > 0 && (!mateAfterForMover || mateAfterForMover < 0)) {
    return p.missedMate(mateBeforeForMover);
  }
  if (classification === 'brilliant' && isStalemateSacrifice) {
    return `Brilliant sacrifice (${san}): creates a stalemate resource saving the game.`;
  }
  if (classification === 'brilliant') return p.brilliant;
  if (classification === 'great') return p.great;
  if (classification === 'best') return p.best || p.good;
  if (classification === 'excellent') return p.excellent || p.good;
  if (classification === 'tricky') return p.tricky || p.inaccuracy;
  if (classification === 'forced') return p.forced || p.good;
  if (classification === 'missed_win') return p.missedWin;
  if (classification === 'blunder') {
    const seq = playedPv ? ` (${playedPv})` : '';
    return p.blunder(seq);
  }
  if (classification === 'mistake') return p.mistake;
  if (classification === 'inaccuracy') return p.inaccuracy;
  if (classification === 'book') return p.book;
  return p.good;
}

function summarizeSide(moves: AnalyzedMove[], color: PieceColor): PlayerSideSummary {
  const sideMoves = moves.filter((m) => m.color === color);
  const calcAcc = (arr: AnalyzedMove[]): number => {
    if (arr.length === 0) return 100;
    const avgLoss =
      arr.reduce((sum, m) => sum + Math.min(600, m.cpLoss), 0) / arr.length;
    return Math.max(10, Math.min(99, Math.round(100 * Math.exp(-avgLoss / 175))));
  };

  const counts = {
    book: 0,
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    tricky: 0,
    forced: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
    missedWin: 0,
  };

  for (const m of sideMoves) {
    if (m.classification === 'book') counts.book++;
    else if (m.classification === 'brilliant') counts.brilliant++;
    else if (m.classification === 'great') counts.great++;
    else if (m.classification === 'best') counts.best++;
    else if (m.classification === 'excellent') counts.excellent++;
    else if (m.classification === 'good') counts.good++;
    else if (m.classification === 'tricky') counts.tricky++;
    else if (m.classification === 'forced') counts.forced++;
    else if (m.classification === 'inaccuracy') counts.inaccuracy++;
    else if (m.classification === 'mistake') counts.mistake++;
    else if (m.classification === 'blunder') counts.blunder++;
    else if (m.classification === 'missed_win') counts.missedWin++;
  }

  return {
    accuracyPct: calcAcc(sideMoves),
    openingAcc: calcAcc(sideMoves.filter((m) => m.phase === 'opening')),
    middlegameAcc: calcAcc(sideMoves.filter((m) => m.phase === 'middlegame')),
    endgameAcc: calcAcc(sideMoves.filter((m) => m.phase === 'endgame')),
    ...counts,
  };
}

export interface RawMoveEntry {
  san: string;
  from: string;
  to: string;
  promotion?: 'q' | 'r' | 'b' | 'n';
  captured?: string;
  color: PieceColor;
  fenBefore: string;
  fenAfter: string;
}

export interface ParsedGameInput {
  id: string;
  source: 'biochess' | 'pgn';
  whiteUsername: string;
  blackUsername: string;
  whiteElo?: number;
  blackElo?: number;
  playerColor: PieceColor;
  result: 'win' | 'loss' | 'draw';
  resultLabel: string;
  endReason: string;
  pgn: string;
  initialFen?: string;
  rawMoves: RawMoveEntry[];
}

function detectTerminalBoardReason(
  chess: Chess,
  whiteName: string,
  blackName: string,
  lang?: string
): {
  isTerminal: boolean;
  isDraw: boolean;
  winnerColor?: PieceColor;
  endReason: string;
} {
  const isIt = normalizeUiLang(lang) === 'it';
  if (chess.isCheckmate()) {
    const winnerColor: PieceColor = chess.turn() === 'w' ? 'b' : 'w';
    const winnerName = winnerColor === 'w' ? whiteName : blackName;
    return {
      isTerminal: true,
      isDraw: false,
      winnerColor,
      endReason: isIt
        ? `Scacco matto · Vince ${winnerName}`
        : `Checkmate · ${winnerName} wins`,
    };
  }
  if (chess.isStalemate()) {
    return {
      isTerminal: true,
      isDraw: true,
      endReason: isIt ? 'Patta per stallo' : 'Draw by stalemate',
    };
  }
  if (chess.isInsufficientMaterial()) {
    return {
      isTerminal: true,
      isDraw: true,
      endReason: isIt ? 'Patta per materiale insufficiente' : 'Draw by insufficient material',
    };
  }
  if (chess.isThreefoldRepetition()) {
    return {
      isTerminal: true,
      isDraw: true,
      endReason: isIt ? 'Patta per ripetizione di mosse' : 'Draw by threefold repetition',
    };
  }
  if (chess.isDraw()) {
    return {
      isTerminal: true,
      isDraw: true,
      endReason: isIt ? 'Patta (regola delle 50 mosse)' : 'Draw (50-move rule)',
    };
  }
  return {
    isTerminal: false,
    isDraw: false,
    endReason: '',
  };
}

export function parsePgnForAnalysis(
  pgnText: string,
  preferredColor: PieceColor = 'w',
  myUsername?: string,
  lang?: string
): { ok: true; parsed: ParsedGameInput } | { ok: false; error: string } {
  const code = normalizeUiLang(lang);
  const msgPack = {
    it: {
      empty: 'Incolla un PGN valido prima di avviare l’analisi.',
      invalid: 'PGN non valido o illeggibile. Verifica le mosse algebriche (es. 1. e4 e5 2. Nf3 Nc6).',
      noMoves: 'Il PGN non contiene alcuna mossa da analizzare.',
      white: 'Bianco',
      black: 'Nero',
    },
    en: {
      empty: 'Paste a valid PGN before starting the analysis.',
      invalid: 'Invalid or unreadable PGN. Check algebraic moves (e.g. 1. e4 e5 2. Nf3 Nc6).',
      noMoves: 'The PGN does not contain any moves to analyze.',
      white: 'White',
      black: 'Black',
    },
    es: {
      empty: 'Pega un PGN válido antes de iniciar el análisis.',
      invalid: 'PGN inválido o ilegible. Verifica las jugadas (ej. 1. e4 e5 2. Nf3 Nc6).',
      noMoves: 'El PGN no contiene jugadas para analizar.',
      white: 'Blancas',
      black: 'Negras',
    },
    fr: {
      empty: 'Collez un PGN valide avant de lancer l’analyse.',
      invalid: 'PGN invalide ou illisible. Vérifiez les coups (ex. 1. e4 e5 2. Nf3 Nc6).',
      noMoves: 'Le PGN ne contient aucun coup à analyser.',
      white: 'Blancs',
      black: 'Noirs',
    },
    de: {
      empty: 'Bitte ein gültiges PGN vor der Analyse einfügen.',
      invalid: 'Ungültiges oder unlesbares PGN (z. B. 1. e4 e5 2. Nf3 Nc6).',
      noMoves: 'Das PGN enthält keine Züge.',
      white: 'Weiß',
      black: 'Schwarz',
    },
    pt: {
      empty: 'Cole um PGN válido antes de iniciar a análise.',
      invalid: 'PGN inválido ou ilegível (ex. 1. e4 e5 2. Nf3 Nc6).',
      noMoves: 'O PGN não contém lances para analisar.',
      white: 'Brancas',
      black: 'Pretas',
    },
  }[code === 'it' || code === 'en' || code === 'es' || code === 'fr' || code === 'de' || code === 'pt' ? code : 'en'];

  const cleaned = pgnText.trim();
  if (!cleaned) {
    return { ok: false, error: msgPack.empty };
  }

  const chess = new Chess();
  try {
    chess.loadPgn(cleaned);
  } catch {
    return {
      ok: false,
      error: msgPack.invalid,
    };
  }

  const history = chess.history({ verbose: true }) as Move[];
  if (history.length === 0) {
    return { ok: false, error: msgPack.noMoves };
  }

  const headers = chess.header();
  const rawWhiteHeader = (headers.White || '').trim();
  const rawBlackHeader = (headers.Black || '').trim();
  const whiteName = (rawWhiteHeader && rawWhiteHeader !== '?' ? rawWhiteHeader : msgPack.white).slice(0, 32);
  const blackName = (rawBlackHeader && rawBlackHeader !== '?' ? rawBlackHeader : msgPack.black).slice(0, 32);
  const whiteElo = headers.WhiteElo ? parseInt(headers.WhiteElo, 10) : undefined;
  const blackElo = headers.BlackElo ? parseInt(headers.BlackElo, 10) : undefined;

  let detectedColor: PieceColor = preferredColor;
  if (myUsername) {
    const low = myUsername.toLowerCase();
    if (blackName.toLowerCase() === low && whiteName.toLowerCase() !== low) {
      detectedColor = 'b';
    } else if (whiteName.toLowerCase() === low && blackName.toLowerCase() !== low) {
      detectedColor = 'w';
    }
  }

  const terminal = detectTerminalBoardReason(chess, whiteName, blackName, lang);
  const resStr = headers.Result || '*';
  let result: 'win' | 'loss' | 'draw' = 'draw';
  let resultLabel = '½-½';
  if (terminal.isTerminal) {
    if (terminal.isDraw) {
      result = 'draw';
      resultLabel = '½-½';
    } else if (terminal.winnerColor) {
      result = terminal.winnerColor === detectedColor ? 'win' : 'loss';
      resultLabel = terminal.winnerColor === 'w' ? '1-0' : '0-1';
    }
  } else if (resStr === '1-0') {
    result = detectedColor === 'w' ? 'win' : 'loss';
    resultLabel = '1-0';
  } else if (resStr === '0-1') {
    result = detectedColor === 'b' ? 'win' : 'loss';
    resultLabel = '0-1';
  } else if (resStr === '1/2-1/2') {
    result = 'draw';
    resultLabel = '½-½';
  } else {
    resultLabel = '*';
  }

  const rawMoves: RawMoveEntry[] = [];
  try {
    const startFenHeader = headers.FEN || headers.Fen;
    let fallbackReplay: Chess | null = null;
    for (const m of history) {
      let fenBefore = typeof m.before === 'string' && m.before ? m.before : '';
      let fenAfter = typeof m.after === 'string' && m.after ? m.after : '';

      if (!fenBefore || !fenAfter) {
        if (!fallbackReplay) {
          fallbackReplay = startFenHeader ? new Chess(startFenHeader) : new Chess();
        }
        fenBefore = fallbackReplay.fen();
        const res = fallbackReplay.move({
          from: m.from,
          to: m.to,
          promotion: m.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
        });
        fenAfter = fallbackReplay.fen();
        rawMoves.push({
          san: res.san,
          from: res.from,
          to: res.to,
          promotion: res.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
          captured: res.captured,
          color: res.color,
          fenBefore,
          fenAfter,
        });
      } else {
        rawMoves.push({
          san: m.san,
          from: m.from,
          to: m.to,
          promotion: m.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
          captured: m.captured,
          color: m.color,
          fenBefore,
          fenAfter,
        });
      }
    }
  } catch (err) {
    console.warn('[BioChess][Coach] Failed extracting PGN moves cleanly:', err);
    if (rawMoves.length === 0) {
      return {
        ok: false,
        error: msgPack.invalid,
      };
    }
  }

  // Deterministic short hash for PGN deduplication
  let hash = 2166136261;
  for (let i = 0; i < cleaned.length; i++) {
    hash ^= cleaned.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const pgnId = `pgn_${(hash >>> 0).toString(36)}`;

  const startFenHeader = (headers.FEN || headers.Fen || '').trim() || undefined;
  let normalizedInitialFen = START_FEN;
  if (startFenHeader) {
    try {
      normalizedInitialFen = new Chess(startFenHeader).fen();
    } catch {
      normalizedInitialFen = startFenHeader;
    }
  } else if (rawMoves.length > 0 && rawMoves[0].fenBefore) {
    normalizedInitialFen = rawMoves[0].fenBefore;
  }

  let exportedPgn = chess.pgn();
  if (
    normalizedInitialFen !== START_FEN &&
    !/\[FEN\s+"/i.test(exportedPgn)
  ) {
    exportedPgn = `[SetUp "1"]\n[FEN "${normalizedInitialFen}"]\n\n${exportedPgn}`;
  }

  return {
    ok: true,
    parsed: {
      id: pgnId,
      source: 'pgn',
      whiteUsername: whiteName,
      blackUsername: blackName,
      whiteElo: Number.isFinite(whiteElo) ? whiteElo : undefined,
      blackElo: Number.isFinite(blackElo) ? blackElo : undefined,
      playerColor: detectedColor,
      result,
      resultLabel,
      endReason: terminal.isTerminal
        ? terminal.endReason
        : headers.Termination ||
          headers.Event ||
          (code === 'it' ? 'Partita importata da PGN' : 'Imported PGN Game'),
      pgn: exportedPgn,
      initialFen: normalizedInitialFen,
      rawMoves,
    },
  };
}

export function buildSafePgnFromMoves(
  moves?: ReadonlyArray<{ from?: string; to?: string; promotion?: string; san?: string } | string> | null,
  fallbackPgn?: string | null
): string {
  const trimmedFallback = typeof fallbackPgn === 'string' ? fallbackPgn.trim() : '';
  const safeMoves = Array.isArray(moves) ? moves : [];

  if (trimmedFallback) {
    try {
      const checkPgn = new Chess();
      checkPgn.loadPgn(trimmedFallback);
      if (safeMoves.length === 0 || checkPgn.history().length === safeMoves.length) {
        return checkPgn.pgn() || trimmedFallback;
      }
    } catch {
      // fall through to deterministic replay from move list
    }
  }

  if (safeMoves.length > 0) {
    try {
      const replay = new Chess();
      for (const m of safeMoves) {
        if (!m) break;
        if (typeof m === 'string') {
          const mv = replay.move(m);
          if (!mv) break;
          continue;
        }
        if (m.from && m.to) {
          const mv = replay.move({
            from: m.from,
            to: m.to,
            ...(m.promotion ? { promotion: m.promotion } : {}),
          });
          if (!mv) break;
        } else if (m.san) {
          const mv = replay.move(m.san);
          if (!mv) break;
        } else {
          break;
        }
      }
      const generated = replay.pgn();
      if (generated && generated.trim()) {
        return generated;
      }
    } catch {
      // fall through to fallback string
    }
  }

  return trimmedFallback;
}

export function gameStateToParsedInput(
  game: GameState,
  myUsername: string,
  lang?: string
): ParsedGameInput {
  const safeWhiteName =
    (typeof game?.white?.username === 'string' && game.white.username.trim()) ||
    (normalizeUiLang(lang) === 'it' ? 'Bianco' : 'White');
  const safeBlackName =
    (typeof game?.black?.username === 'string' && game.black.username.trim()) ||
    (normalizeUiLang(lang) === 'it' ? 'Nero' : 'Black');

  const safeMyName = (myUsername || '').trim().toLowerCase();
  const playerColor: PieceColor =
    !game?.white?.isBot && safeMyName && safeWhiteName.toLowerCase() === safeMyName
      ? 'w'
      : !game?.black?.isBot && safeMyName && safeBlackName.toLowerCase() === safeMyName
        ? 'b'
        : game?.white?.isBot
          ? 'b'
          : 'w';

  const result: 'win' | 'loss' | 'draw' =
    game?.winner === 'draw' || !game?.winner
      ? 'draw'
      : game.winner === playerColor
        ? 'win'
        : 'loss';

  const resultLabel =
    game?.winner === 'w' ? '1-0' : game?.winner === 'b' ? '0-1' : '½-½';

  const sourceMoves = Array.isArray(game?.moves) ? game.moves : [];
  const rawMoves: RawMoveEntry[] = [];
  const replay = new Chess();
  for (let i = 0; i < sourceMoves.length; i++) {
    const m = sourceMoves[i];
    if (!m || !m.from || !m.to) continue;
    const fenBefore =
      i === 0
        ? START_FEN
        : sourceMoves[i - 1]?.fen || replay.fen() || START_FEN;
    let fenAfter = typeof m.fen === 'string' && m.fen.trim() ? m.fen : '';
    let san = typeof m.san === 'string' ? m.san : '';
    let color: PieceColor = m.color === 'b' ? 'b' : 'w';
    let captured = m.captured;
    let promotion = m.promotion as 'q' | 'r' | 'b' | 'n' | undefined;

    try {
      const mv = replay.move({
        from: m.from,
        to: m.to,
        ...(promotion ? { promotion } : {}),
      });
      if (mv) {
        if (!fenAfter) fenAfter = replay.fen();
        if (!san) san = mv.san;
        color = mv.color;
        captured = captured ?? mv.captured;
        promotion = (promotion ?? mv.promotion) as 'q' | 'r' | 'b' | 'n' | undefined;
      }
    } catch {
      if (!fenAfter) {
        fenAfter = fenBefore;
      }
    }

    if (!san || !fenAfter) continue;
    rawMoves.push({
      san,
      from: m.from,
      to: m.to,
      promotion,
      captured,
      color,
      fenBefore,
      fenAfter,
    });
  }

  const safePgn = buildSafePgnFromMoves(sourceMoves, game?.pgn);
  const terminalFromBoard = detectTerminalBoardReason(replay, safeWhiteName, safeBlackName, lang);
  const explicitEndReason = typeof game?.endReason === 'string' ? game.endReason.trim() : '';

  return {
    id: (typeof game?.id === 'string' && game.id.trim()) || `game_${Date.now().toString(36)}`,
    source: 'biochess',
    whiteUsername: safeWhiteName,
    blackUsername: safeBlackName,
    whiteElo: typeof game?.white?.elo === 'number' && Number.isFinite(game.white.elo) ? game.white.elo : undefined,
    blackElo: typeof game?.black?.elo === 'number' && Number.isFinite(game.black.elo) ? game.black.elo : undefined,
    playerColor,
    result,
    resultLabel,
    endReason:
      explicitEndReason ||
      (terminalFromBoard.isTerminal ? terminalFromBoard.endReason : '') ||
      (normalizeUiLang(lang) === 'it' ? 'Partita BioChess' : 'BioChess Game'),
    pgn: safePgn,
    rawMoves,
  };
}

export interface StockfishAnalysisConfig {
  depthPreset?: StockfishDepthPreset;
  signal?: AbortSignal;
}

export async function analyzeFullGameWithEngine(
  parsed: ParsedGameInput,
  onProgress?: (completed: number, total: number) => void,
  lang?: string,
  config: StockfishAnalysisConfig = {}
): Promise<FullGameAnalysis> {
  const total = parsed.rawMoves.length;
  const presetKey: StockfishDepthPreset = config.depthPreset || 'balanced';
  const preset = STOCKFISH_PRESETS[presetKey];
  const signal = config.signal;

  await resetStockfishHash();

  const sfEvalCache = new Map<string, StockfishPositionEval | null>();
  let stockfishCount = 0;
  let fallbackCount = 0;
  let maxDepthObserved = preset.depth;

  const getStockfishEval = async (
    fen: string,
    multiPv = 2,
    depthOverride?: number,
    movetimeOverride?: number
  ): Promise<StockfishPositionEval | null> => {
    const cacheKey = `${depthOverride ?? preset.depth}:${multiPv}:${fen}`;
    if (sfEvalCache.has(cacheKey)) {
      return sfEvalCache.get(cacheKey)!;
    }
    const res = await evaluatePositionWithStockfish(fen, {
      depth: depthOverride ?? preset.depth,
      movetimeMs: movetimeOverride ?? preset.movetimeMs,
      multiPv,
      signal,
    });
    if (res) {
      if (res.engineSource === 'stockfish') stockfishCount++;
      else fallbackCount++;
      if (res.reachedDepth > maxDepthObserved) {
        maxDepthObserved = res.reachedDepth;
      }
    }
    sfEvalCache.set(cacheKey, res);
    return res;
  };

  const analyzedMoves: AnalyzedMove[] = [];
  const effectiveInitialFen = parsed.initialFen || parsed.rawMoves[0]?.fenBefore || START_FEN;
  const hasCustomStartFen = effectiveInitialFen !== START_FEN;
  const sans = parsed.rawMoves.map((m) => m.san);
  const opening = hasCustomStartFen
    ? {
        eco: 'FEN',
        name: normalizeUiLang(lang) === 'it' ? 'Posizione personalizzata' : 'Custom position',
      }
    : detectOpeningFromSans(sans, lang);

  for (let i = 0; i < total; i++) {
    if (signal?.aborted) {
      throw new Error('Analysis aborted');
    }

    const raw = parsed.rawMoves[i];
    const prevRaw = i > 0 ? parsed.rawMoves[i - 1] : undefined;

    const single = await analyzeSingleMoveWithStockfish({
      fenBefore: raw.fenBefore,
      fenAfter: raw.fenAfter,
      from: raw.from,
      to: raw.to,
      promotion: raw.promotion,
      captured: raw.captured,
      san: raw.san,
      color: raw.color,
      plyIndex: i,
      lastMove: prevRaw ? { to: prevRaw.to, captured: prevRaw.captured } : undefined,
      preset,
      signal,
      evalPositionFn: (fen, opts) =>
        opts.excludeMove
          ? evaluatePositionWithStockfish(fen, opts)
          : getStockfishEval(fen, opts.multiPv, opts.depth, opts.movetimeMs),
    });
    if (signal?.aborted) {
      throw new Error('Analysis aborted');
    }
    if (!single) {
      continue;
    }

    const {
      unified,
      beforeEval,
      afterEval,
      stalemateSacInfo,
      isTerminalMate,
      isTerminalDraw,
      isTerminalStalemate,
      isTerminalInsufficient,
    } = single;

    const moverSign = raw.color === 'w' ? 1 : -1;
    const evalBeforeWhiteCp = unified.evalBeforeWhiteCp;
    const evalAfterWhiteCp = unified.evalAfterWhiteCp;
    const evalBeforeMoverCp = evalBeforeWhiteCp * moverSign;
    const evalAfterMoverCp = evalAfterWhiteCp * moverSign;

    const bestFrom = unified.bestFrom;
    const bestTo = unified.bestTo;
    const bestPromo = unified.bestPromo;
    const bestMoveSan =
      moveToSan(raw.fenBefore, bestFrom, bestTo, bestPromo) ||
      (beforeEval?.pv.length ? pvUciToSan(raw.fenBefore, [beforeEval.pv[0]])[0] || '' : '');
    const bestPvSan =
      beforeEval && beforeEval.pv.length > 0
        ? pvUciToSan(raw.fenBefore, beforeEval.pv.slice(0, 6))
        : bestMoveSan
          ? [bestMoveSan]
          : [];
    const playedPvSan =
      !isTerminalMate && !isTerminalDraw && afterEval && afterEval.pv.length > 0
        ? pvUciToSan(raw.fenAfter, afterEval.pv.slice(0, 6))
        : [];

    const cpLoss = unified.cpLoss;
    const evalSwingCp = unified.evalSwingCp;
    const phase = getGamePhase(raw.fenBefore, i);
    const classification: CoachMoveClass = unified.classification;

    const tacticalNote = buildTacticalNote({
      color: raw.color,
      san: raw.san,
      bestMoveSan,
      classification,
      cpLoss,
      evalBeforeMoverCp,
      evalAfterMoverCp,
      mateBefore: unified.mateBefore,
      mateAfter: unified.mateAfter,
      bestPvSan,
      playedPvSan,
      isStalemate: isTerminalStalemate,
      isInsufficientMaterial: isTerminalInsufficient,
      isStalemateSacrifice: Boolean(
        stalemateSacInfo?.createsStalemateOnCapture &&
          !stalemateSacInfo.opponentHasCheckmateReply
      ),
      lang,
    });

    const rawFullMove = parseInt((raw.fenBefore.split(' ')[5] || ''), 10);
    const moveNumber = Number.isFinite(rawFullMove) && rawFullMove >= 1 ? rawFullMove : Math.floor(i / 2) + 1;

    analyzedMoves.push({
      ply: i,
      moveNumber,
      color: raw.color,
      san: raw.san,
      from: raw.from,
      to: raw.to,
      promotion: raw.promotion,
      captured: raw.captured,
      fenBefore: raw.fenBefore,
      fenAfter: raw.fenAfter,
      evalBeforeWhiteCp,
      evalAfterWhiteCp,
      mateBefore: unified.mateBefore,
      mateAfter: unified.mateAfter,
      bestMoveSan,
      bestMoveFrom: bestFrom,
      bestMoveTo: bestTo,
      bestMovePromo: bestPromo as 'q' | 'r' | 'b' | 'n' | undefined,
      bestPvSan: bestPvSan.length > 0 ? bestPvSan : [bestMoveSan],
      playedPvSan,
      cpLoss,
      evalSwingCp,
      classification,
      phase,
      isDecisiveMoment: false,
      tacticalNote,
    });

    if (onProgress) {
      onProgress(i + 1, total);
    }
    if (i % 4 === 3) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  // Identify top 5 decisive moments across the game
  const candidates = analyzedMoves
    .filter(
      (m) =>
        m.classification === 'blunder' ||
        m.classification === 'missed_win' ||
        m.classification === 'mistake' ||
        m.classification === 'brilliant' ||
        m.classification === 'great' ||
        m.cpLoss >= 95
    )
    .map((m) => {
      const playerWeight = m.color === parsed.playerColor ? 1.35 : 0.9;
      const severity =
        m.classification === 'blunder'
          ? 420
          : m.classification === 'missed_win'
            ? 360
            : m.classification === 'brilliant'
              ? 320
              : m.classification === 'great'
                ? 240
                : 180;
      return {
        ply: m.ply,
        priority: (severity + Math.min(600, m.cpLoss)) * playerWeight,
      };
    })
    .sort((a, b) => b.priority - a.priority)
    .slice(0, 5)
    .map((c) => c.ply);

  const decisiveSet = new Set(candidates);
  for (const m of analyzedMoves) {
    if (!decisiveSet.has(m.ply)) continue;
    m.isDecisiveMoment = true;
  }

  const decisiveMoments = analyzedMoves.filter((m) => m.isDecisiveMoment);
  const whiteStats = summarizeSide(analyzedMoves, 'w');
  const blackStats = summarizeSide(analyzedMoves, 'b');

  return {
    id: parsed.id,
    source: parsed.source,
    whiteUsername: parsed.whiteUsername,
    blackUsername: parsed.blackUsername,
    whiteElo: parsed.whiteElo,
    blackElo: parsed.blackElo,
    playerColor: parsed.playerColor,
    result: parsed.result,
    resultLabel: parsed.resultLabel,
    endReason: parsed.endReason,
    openingEco: opening.eco,
    openingName: opening.name,
    pgn: parsed.pgn,
    initialFen: effectiveInitialFen,
    moves: analyzedMoves,
    decisiveMoments,
    whiteStats,
    blackStats,
    analyzedAtMs: Date.now(),
    engineSource: stockfishCount >= fallbackCount ? 'stockfish' : 'fallback',
    analysisDepth: maxDepthObserved,
  };
}

export async function getMoveVariationWithStockfish(
  move: AnalyzedMove,
  depth = 13
): Promise<string[]> {
  const validExisting = sanitizePvSan(move.fenBefore, move.bestPvSan);
  if (validExisting.length > 2) {
    move.bestPvSan = validExisting;
    return validExisting;
  }
  const sf = await evaluatePositionWithStockfish(move.fenBefore, {
    depth,
    movetimeMs: 900,
    multiPv: 1,
  });
  if (sf && sf.pv.length > 0) {
    const line = pvUciToSan(move.fenBefore, sf.pv.slice(0, 6));
    if (line.length > 0) {
      move.bestPvSan = line;
      return line;
    }
  }
  move.bestPvSan = validExisting;
  return validExisting;
}

export function getMoveVariationOnDemand(move: AnalyzedMove): string[] {
  const validExisting = sanitizePvSan(move.fenBefore, move.bestPvSan);
  if (validExisting.length > 1) {
    move.bestPvSan = validExisting;
    return validExisting;
  }
  const deep = searchPositionWithPv(
    move.fenBefore,
    { maxDepth: 3, budgetMs: 250, quiescencePlies: 3, deterministic: true, maxNodes: 140000 },
    4
  );
  if (deep && deep.pv.length > 0) {
    const line = pvUciToSan(move.fenBefore, deep.pv);
    if (line.length > 0) {
      move.bestPvSan = line;
      return line;
    }
  }
  move.bestPvSan = validExisting;
  return validExisting;
}

export function analysisToSavedReview(analysis: FullGameAnalysis): SavedGameReview {
  const mySide = analysis.playerColor === 'w' ? analysis.whiteStats : analysis.blackStats;
  const combinedGood =
    (mySide?.good || 0) +
    (mySide?.best || 0) +
    (mySide?.excellent || 0) +
    (mySide?.tricky || 0) +
    (mySide?.forced || 0);
  return {
    id: analysis.id || `rev_${Date.now().toString(36)}`,
    whiteUsername: (analysis.whiteUsername || 'White').slice(0, 32),
    blackUsername: (analysis.blackUsername || 'Black').slice(0, 32),
    playerColor: analysis.playerColor === 'b' ? 'b' : 'w',
    result: analysis.result === 'win' || analysis.result === 'loss' ? analysis.result : 'draw',
    accuracyPct: Number.isFinite(mySide?.accuracyPct) ? mySide.accuracyPct : 0,
    openingName: (analysis.openingName || 'Free Opening').slice(0, 80),
    openingAcc: Number.isFinite(mySide?.openingAcc) ? mySide.openingAcc : 0,
    middlegameAcc: Number.isFinite(mySide?.middlegameAcc) ? mySide.middlegameAcc : 0,
    endgameAcc: Number.isFinite(mySide?.endgameAcc) ? mySide.endgameAcc : 0,
    brilliantCount: Number.isFinite(mySide?.brilliant) ? mySide.brilliant : 0,
    greatCount: Number.isFinite(mySide?.great) ? mySide.great : 0,
    bestCount: Number.isFinite(mySide?.best) ? mySide.best : 0,
    excellentCount: Number.isFinite(mySide?.excellent) ? mySide.excellent : 0,
    trickyCount: Number.isFinite(mySide?.tricky) ? mySide.tricky : 0,
    goodCount: Number.isFinite(combinedGood) ? combinedGood : 0,
    inaccuracyCount: Number.isFinite(mySide?.inaccuracy) ? mySide.inaccuracy : 0,
    mistakeCount: Number.isFinite(mySide?.mistake) ? mySide.mistake : 0,
    blunderCount: Number.isFinite(mySide?.blunder) ? mySide.blunder : 0,
    missedWinCount: Number.isFinite(mySide?.missedWin) ? mySide.missedWin : 0,
    movesCount: Array.isArray(analysis.moves) ? analysis.moves.length : 0,
    source: analysis.source === 'pgn' ? 'pgn' : 'biochess',
    pgn: (typeof analysis.pgn === 'string' ? analysis.pgn : '').slice(0, 8000),
    createdAtMs: Number.isFinite(analysis.analyzedAtMs) ? analysis.analyzedAtMs : Date.now(),
  };
}

function scoreStudentAttemptFromAfterEval(
  moveRes: Move,
  afterFen: string,
  isMate: boolean,
  isDraw: boolean,
  moverColor: PieceColor,
  engineBestSan: string,
  engineBestEvalWhiteCp: number,
  afterRes: {
    scoreCpWhite: number;
    mateIn?: number;
    pv: Array<string | { from: string; to: string; promo?: string }>;
  } | null
): StudentAttemptEvaluation {
  const moverSign = moverColor === 'w' ? 1 : -1;
  const studentEvalWhiteCp = isMate
    ? moverColor === 'w'
      ? 30000
      : -30000
    : isDraw
      ? 0
      : (afterRes?.scoreCpWhite ?? 0);

  const bestMoverCp = engineBestEvalWhiteCp * moverSign;
  const studentMoverCp = studentEvalWhiteCp * moverSign;
  const cpLoss =
    isMate || moveRes.san === engineBestSan
      ? 0
      : Math.max(0, Math.round(bestMoverCp - studentMoverCp));

  const studentWp = (cp: number) => {
    const clamped = Math.max(-2000, Math.min(2000, cp));
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
  };
  const wpBest = bestMoverCp >= 20000 ? 100 : bestMoverCp <= -20000 ? 0 : studentWp(bestMoverCp);
  const studentMateForMover = afterRes?.mateIn ? afterRes.mateIn * moverSign : undefined;
  const wpStudent = isMate
    ? 100
    : isDraw
      ? 50
      : studentMateForMover !== undefined
        ? studentMateForMover > 0
          ? 100
          : 0
        : studentWp(studentMoverCp);
  const wpLoss = isMate || moveRes.san === engineBestSan ? 0 : Math.max(0, wpBest - wpStudent);

  const alreadyLostPos = bestMoverCp <= -20000 || (bestMoverCp <= -550 && wpBest <= 10);
  const stillWinningPos =
    (studentMateForMover !== undefined && studentMateForMover > 0) ||
    (studentMoverCp >= 400 && !(bestMoverCp >= 20000 && studentMoverCp < 150));

  const allowsMate =
    studentMateForMover !== undefined && studentMateForMover < 0 && bestMoverCp > -20000;
  const blewMateToNonWin =
    bestMoverCp >= 20000 &&
    (studentMateForMover === undefined || studentMateForMover <= 0) &&
    studentMoverCp < 150;

  const refutationLineSan = afterRes ? pvUciToSan(afterFen, afterRes.pv.slice(0, 5)) : [];

  let verdict: StudentAttemptEvaluation['verdict'] = 'inaccurate';
  if (moveRes.san === engineBestSan || isMate) {
    verdict = 'exact_best';
  } else if (cpLoss <= 40) {
    verdict = 'strong_alternative';
  } else if (
    !alreadyLostPos &&
    !stillWinningPos &&
    ((allowsMate && wpLoss >= 14) ||
      blewMateToNonWin ||
      (cpLoss >= 220 && wpLoss >= 20) ||
      (cpLoss >= 320 && wpLoss >= 16 && studentMoverCp < 240))
  ) {
    verdict = 'blunder';
  }

  return {
    san: moveRes.san,
    from: moveRes.from,
    to: moveRes.to,
    isBest: moveRes.san === engineBestSan || isMate,
    cpLossVsBest: cpLoss,
    evalWhiteCp: studentEvalWhiteCp,
    mateIn: afterRes?.mateIn,
    refutationLineSan,
    verdict,
  };
}

export async function evaluateStudentMoveWithStockfish(
  fenBefore: string,
  from: string,
  to: string,
  promotion: 'q' | 'r' | 'b' | 'n' | undefined,
  engineBestSan: string,
  engineBestEvalWhiteCp: number,
  depth = 12
): Promise<StudentAttemptEvaluation | null> {
  let chess: Chess;
  try {
    chess = new Chess(fenBefore);
  } catch {
    return null;
  }
  const moverColor = chess.turn();

  let moveRes: Move;
  try {
    moveRes = chess.move({ from, to, promotion: promotion || 'q' });
  } catch {
    return null;
  }

  const afterFen = chess.fen();
  const isMate = chess.isCheckmate();
  const isDraw = chess.isDraw();
  const afterRes =
    isMate || isDraw
      ? null
      : await evaluatePositionWithStockfish(afterFen, {
          depth,
          movetimeMs: 850,
          multiPv: 1,
        });

  return scoreStudentAttemptFromAfterEval(
    moveRes,
    afterFen,
    isMate,
    isDraw,
    moverColor,
    engineBestSan,
    engineBestEvalWhiteCp,
    afterRes
  );
}

export function evaluateStudentMoveOnPosition(
  fenBefore: string,
  from: string,
  to: string,
  promotion: 'q' | 'r' | 'b' | 'n' | undefined,
  engineBestSan: string,
  engineBestEvalWhiteCp: number
): StudentAttemptEvaluation | null {
  let chess: Chess;
  try {
    chess = new Chess(fenBefore);
  } catch {
    return null;
  }
  const moverColor = chess.turn();

  let moveRes: Move;
  try {
    moveRes = chess.move({ from, to, promotion: promotion || 'q' });
  } catch {
    return null;
  }

  const afterFen = chess.fen();
  const isMate = chess.isCheckmate();
  const isDraw = chess.isDraw();
  const afterRes = isMate || isDraw
    ? null
    : searchPositionWithPv(
        afterFen,
        { maxDepth: 4, budgetMs: 350, quiescencePlies: 4, deterministic: true, maxNodes: 180000 },
        4
      );

  return scoreStudentAttemptFromAfterEval(
    moveRes,
    afterFen,
    isMate,
    isDraw,
    moverColor,
    engineBestSan,
    engineBestEvalWhiteCp,
    afterRes
  );
}

// -----------------------------------------------------------------------------
// FEN Import, Validation, Position Builder Serialization & Single-Position Analysis
// -----------------------------------------------------------------------------

export interface BoardPieceSpec {
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  color: PieceColor;
}

export type BoardPieceMap = Record<string, BoardPieceSpec>;

export interface CastlingRightsSpec {
  K: boolean;
  Q: boolean;
  k: boolean;
  q: boolean;
}

export interface ValidatedFenInfo {
  ok: true;
  fen: string;
  placement: string;
  turn: PieceColor;
  castling: string;
  enPassant: string;
  halfmove: number;
  fullmove: number;
  isTerminal: boolean;
  isDraw: boolean;
  winnerColor?: PieceColor;
  endReason: string;
  isInCheck: boolean;
  legalMoveCount: number;
}

export type FenValidationResult =
  | ValidatedFenInfo
  | { ok: false; error: string; code: string };

export interface PositionAnalysisLine {
  multipv: number;
  san: string;
  from: string;
  to: string;
  promo?: 'q' | 'r' | 'b' | 'n';
  evalWhiteCp: number;
  mateIn?: number;
  pvSan: string[];
  fens: string[];
  movesMeta: Array<{ from: string; to: string }>;
}

export interface PositionBoardFacts {
  materialWhite: number;
  materialBlack: number;
  materialDiff: number; // positive = White ahead
  availableChecks: string[];
  hangingWhite: string[];
  hangingBlack: string[];
}

export interface PositionAnalysisResult {
  id: string;
  fen: string;
  placement: string;
  turn: PieceColor;
  castling: string;
  enPassant: string;
  halfmove: number;
  fullmove: number;
  evalWhiteCp: number;
  mateIn?: number;
  bestMoveSan: string;
  bestFrom: string;
  bestTo: string;
  bestPromo?: 'q' | 'r' | 'b' | 'n';
  lines: PositionAnalysisLine[];
  reachedDepth: number;
  engineSource: 'stockfish' | 'fallback';
  status: {
    isTerminal: boolean;
    isDraw: boolean;
    winnerColor?: PieceColor;
    endReason: string;
    isInCheck: boolean;
    legalMoveCount: number;
  };
  boardFacts: PositionBoardFacts;
  analyzedAtMs: number;
}

const ALL_FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const ALL_RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;
const VALID_FEN_PIECE_CHARS = /^[prnbqkPRNBQK1-8]+$/;

const MATERIAL_PAWN_UNITS: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const PIECE_NAME_IT: Record<PieceSymbol, string> = {
  k: 'Re',
  q: 'Donna',
  r: 'Torre',
  b: 'Alfiere',
  n: 'Cavallo',
  p: 'Pedone',
};

const PIECE_NAME_EN: Record<PieceSymbol, string> = {
  k: 'King',
  q: 'Queen',
  r: 'Rook',
  b: 'Bishop',
  n: 'Knight',
  p: 'Pawn',
};

/**
 * Extracts a standalone FEN string if the input represents a single position
 * (bare FEN, quoted FEN, "FEN: ..." prefix, or header-only PGN containing [FEN "..."] and no moves).
 * Returns null if the input appears to be a PGN game with moves.
 */
export function extractFenCandidate(input: string): string | null {
  const trimmed = (input || '').trim();
  if (!trimmed) return null;

  // Header-only PGN containing [FEN "..."] and NO game moves
  if (trimmed.includes('[') && trimmed.includes(']')) {
    const fenHeaderMatch = trimmed.match(/\[FEN\s+"([^"]+)"\]/i);
    if (!fenHeaderMatch) return null;
    const withoutHeaders = trimmed
      .replace(/\[[^\]]*\]/g, ' ')
      .replace(/\{[^}]*\}/g, ' ')
      .replace(/;[^\r\n]*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    // If there are only result tokens (e.g. "*", "1-0", "0-1", "1/2-1/2") or nothing left, treat as single FEN position
    if (!withoutHeaders || /^(\*|1-0|0-1|1\/2-1\/2|½-½)$/.test(withoutHeaders)) {
      return fenHeaderMatch[1].trim();
    }
    // Otherwise it's a PGN with actual moves — keep routing to PGN analyzer!
    return null;
  }

  if (/\b1\.\s*[a-hKQRBNO]/.test(trimmed)) return null;

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length !== 1) return null;

  let candidate = lines[0]
    .replace(/^fen\s*[:=]\s*/i, '')
    .trim();
  if (
    (candidate.startsWith('"') && candidate.endsWith('"')) ||
    (candidate.startsWith("'") && candidate.endsWith("'"))
  ) {
    candidate = candidate.slice(1, -1).trim();
  }

  const parts = candidate.split(/\s+/);
  if (parts.length < 1 || parts.length > 6) return null;
  const ranks = parts[0].split('/');
  if (ranks.length !== 8) return null;
  if (!ranks.every((r) => r.length > 0 && VALID_FEN_PIECE_CHARS.test(r))) return null;
  if (parts.length >= 2 && parts[1] !== 'w' && parts[1] !== 'b') return null;
  return candidate;
}

/**
 * Returns true if the input looks like a standalone FEN string rather than a PGN game.
 */
export function isLikelyFen(input: string): boolean {
  return extractFenCandidate(input) !== null;
}

/**
 * Automatically clears any castling flag whose King or Rook is no longer on its home square.
 */
export function sanitizeCastlingRights(
  pieces: BoardPieceMap,
  rights: CastlingRightsSpec
): CastlingRightsSpec {
  const hasWhiteKing = pieces.e1?.color === 'w' && pieces.e1?.type === 'k';
  const hasBlackKing = pieces.e8?.color === 'b' && pieces.e8?.type === 'k';
  return {
    K: hasWhiteKing && rights.K && pieces.h1?.color === 'w' && pieces.h1?.type === 'r',
    Q: hasWhiteKing && rights.Q && pieces.a1?.color === 'w' && pieces.a1?.type === 'r',
    k: hasBlackKing && rights.k && pieces.h8?.color === 'b' && pieces.h8?.type === 'r',
    q: hasBlackKing && rights.q && pieces.a8?.color === 'b' && pieces.a8?.type === 'r',
  };
}

export function castlingRightsToFenString(rights: CastlingRightsSpec): string {
  const str = `${rights.K ? 'K' : ''}${rights.Q ? 'Q' : ''}${rights.k ? 'k' : ''}${rights.q ? 'q' : ''}`;
  return str || '-';
}

export function parseCastlingRights(castlingStr: string): CastlingRightsSpec {
  const s = castlingStr || '-';
  return {
    K: s.includes('K'),
    Q: s.includes('Q'),
    k: s.includes('k'),
    q: s.includes('q'),
  };
}

/**
 * Parses only the piece placement field of a FEN (leniently) into a square->piece map
 * so the Position Builder can even load partially built positions.
 */
export function fenToBoardMap(fen: string): {
  pieces: BoardPieceMap;
  turn: PieceColor;
  castling: CastlingRightsSpec;
  enPassant: string;
  halfmove: number;
  fullmove: number;
} {
  const trimmed = (fen || '').trim();
  const parts = trimmed.split(/\s+/);
  const placement = parts[0] || '';
  const pieces: BoardPieceMap = {};
  const ranks = placement.split('/');
  if (ranks.length === 8) {
    for (let rIdx = 0; rIdx < 8; rIdx++) {
      const rankStr = ranks[rIdx];
      const rankChar = ALL_RANKS[rIdx];
      let fileIdx = 0;
      for (const ch of rankStr) {
        if (ch >= '1' && ch <= '8') {
          fileIdx += Number(ch);
        } else if (/[prnbqkPRNBQK]/.test(ch) && fileIdx < 8) {
          const sq = `${ALL_FILES[fileIdx]}${rankChar}`;
          const isWhite = ch === ch.toUpperCase();
          pieces[sq] = {
            type: ch.toLowerCase() as BoardPieceSpec['type'],
            color: isWhite ? 'w' : 'b',
          };
          fileIdx += 1;
        }
      }
    }
  }

  const turn: PieceColor = parts[1] === 'b' ? 'b' : 'w';
  const castling = sanitizeCastlingRights(pieces, parseCastlingRights(parts[2] || '-'));
  const rawEp = parts[3] || '-';
  const enPassant = /^[a-h][36]$/.test(rawEp) ? rawEp : '-';
  const parsedHalf = parts[4] !== undefined ? parseInt(parts[4], 10) : 0;
  const parsedFull = parts[5] !== undefined ? parseInt(parts[5], 10) : 1;
  return {
    pieces,
    turn,
    castling,
    enPassant,
    halfmove: Number.isFinite(parsedHalf) && parsedHalf >= 0 ? parsedHalf : 0,
    fullmove: Number.isFinite(parsedFull) && parsedFull >= 1 ? parsedFull : 1,
  };
}

/**
 * Serializes a BoardPieceMap + metadata into a full 6-field FEN string.
 */
export function boardMapToFen(
  pieces: BoardPieceMap,
  options: {
    turn: PieceColor;
    castling?: CastlingRightsSpec;
    enPassant?: string;
    halfmove?: number;
    fullmove?: number;
  }
): string {
  const rankStrings: string[] = [];
  for (const rankChar of ALL_RANKS) {
    let row = '';
    let emptyCount = 0;
    for (const fileChar of ALL_FILES) {
      const sq = `${fileChar}${rankChar}`;
      const p = pieces[sq];
      if (!p) {
        emptyCount += 1;
      } else {
        if (emptyCount > 0) {
          row += String(emptyCount);
          emptyCount = 0;
        }
        row += p.color === 'w' ? p.type.toUpperCase() : p.type;
      }
    }
    if (emptyCount > 0) {
      row += String(emptyCount);
    }
    rankStrings.push(row);
  }

  const sanitizedCastling = sanitizeCastlingRights(
    pieces,
    options.castling || { K: false, Q: false, k: false, q: false }
  );
  const castlingStr = castlingRightsToFenString(sanitizedCastling);
  const epRaw = (options.enPassant || '-').trim().toLowerCase();
  const epValid = /^[a-h][36]$/.test(epRaw) ? epRaw : '-';
  const halfmove =
    typeof options.halfmove === 'number' && Number.isFinite(options.halfmove) && options.halfmove >= 0
      ? Math.floor(options.halfmove)
      : 0;
  const fullmove =
    typeof options.fullmove === 'number' && Number.isFinite(options.fullmove) && options.fullmove >= 1
      ? Math.floor(options.fullmove)
      : 1;

  return `${rankStrings.join('/')} ${options.turn} ${castlingStr} ${epValid} ${halfmove} ${fullmove}`;
}

/**
 * Validates and normalizes a FEN string (preserving all 6 fields: placement, turn, castling,
 * en passant, halfmove, fullmove). Gives clear localized Italian/English error messages.
 */
export function validateAndNormalizeFen(rawFen: string, lang?: string): FenValidationResult {
  const isIt = normalizeUiLang(lang) === 'it';
  const unwrapped = extractFenCandidate(rawFen);
  const cleaned = (unwrapped ?? rawFen ?? '').trim().replace(/\s+/g, ' ');
  if (!cleaned) {
    return {
      ok: false,
      code: 'empty',
      error: isIt
        ? 'Inserisci una FEN valida prima di avviare l’analisi.'
        : 'Enter a valid FEN before starting the analysis.',
    };
  }

  const parts = cleaned.split(' ');
  if (parts.length < 2) {
    return {
      ok: false,
      code: 'format',
      error: isIt
        ? 'Formato FEN incompleto. Specifica almeno disposizione dei pezzi e colore che muove (w/b).'
        : 'Incomplete FEN format. Provide at least piece placement and active color (w/b).',
    };
  }
  if (parts.length > 6) {
    return {
      ok: false,
      code: 'format',
      error: isIt
        ? 'Formato FEN non valido: troppi campi separati da spazi (massimo 6).'
        : 'Invalid FEN format: too many space-separated fields (max 6).',
    };
  }

  const placement = parts[0];
  const turnRaw = parts[1];
  const castlingRaw = parts[2] ?? '-';
  const epRaw = parts[3] ?? '-';
  const halfRaw = parts[4] ?? '0';
  const fullRaw = parts[5] ?? '1';

  const ranks = placement.split('/');
  if (ranks.length !== 8) {
    return {
      ok: false,
      code: 'ranks',
      error: isIt
        ? 'La FEN deve contenere esattamente 8 traverse separate da "/".'
        : 'FEN placement must contain exactly 8 ranks separated by "/".',
    };
  }

  let whiteKings = 0;
  let blackKings = 0;
  let pawnOnEdgeRank = false;
  let whiteKingSq: Square | null = null;
  let blackKingSq: Square | null = null;

  for (let rIdx = 0; rIdx < 8; rIdx++) {
    const rankStr = ranks[rIdx];
    const rankNum = 8 - rIdx;
    let fileCount = 0;
    for (const ch of rankStr) {
      if (ch >= '1' && ch <= '8') {
        fileCount += Number(ch);
      } else if (/[prnbqkPRNBQK]/.test(ch)) {
        const sq = `${ALL_FILES[fileCount]}${rankNum}` as Square;
        if (ch === 'K') {
          whiteKings += 1;
          whiteKingSq = sq;
        } else if (ch === 'k') {
          blackKings += 1;
          blackKingSq = sq;
        } else if ((ch === 'P' || ch === 'p') && (rankNum === 1 || rankNum === 8)) {
          pawnOnEdgeRank = true;
        }
        fileCount += 1;
      } else {
        return {
          ok: false,
          code: 'char',
          error: isIt
            ? `Carattere non valido "${ch}" nella traversa ${rankNum} della FEN.`
            : `Invalid character "${ch}" on rank ${rankNum} in FEN.`,
        };
      }
    }
    if (fileCount !== 8) {
      return {
        ok: false,
        code: 'rank_width',
        error: isIt
          ? `La traversa ${rankNum} nella FEN deve sommare esattamente 8 case (trovate ${fileCount}).`
          : `Rank ${rankNum} in FEN must sum to exactly 8 squares (found ${fileCount}).`,
      };
    }
  }

  if (whiteKings === 0 && blackKings === 0) {
    return {
      ok: false,
      code: 'missing_both_kings',
      error: isIt
        ? 'Posizione non valida: mancano sia il Re bianco sia il Re nero.'
        : 'Invalid position: both White and Black kings are missing.',
    };
  }
  if (whiteKings === 0) {
    return {
      ok: false,
      code: 'missing_white_king',
      error: isIt
        ? 'Posizione non valida: manca il Re bianco sulla scacchiera.'
        : 'Invalid position: White king is missing from the board.',
    };
  }
  if (blackKings === 0) {
    return {
      ok: false,
      code: 'missing_black_king',
      error: isIt
        ? 'Posizione non valida: manca il Re nero sulla scacchiera.'
        : 'Invalid position: Black king is missing from the board.',
    };
  }
  if (whiteKings > 1) {
    return {
      ok: false,
      code: 'duplicate_white_king',
      error: isIt
        ? 'Posizione non valida: è presente più di un Re bianco.'
        : 'Invalid position: more than one White king is present.',
    };
  }
  if (blackKings > 1) {
    return {
      ok: false,
      code: 'duplicate_black_king',
      error: isIt
        ? 'Posizione non valida: è presente più di un Re nero.'
        : 'Invalid position: more than one Black king is present.',
    };
  }
  if (pawnOnEdgeRank) {
    return {
      ok: false,
      code: 'pawn_edge_rank',
      error: isIt
        ? 'Posizione non valida: nessun pedone può trovarsi sulla 1ª o sull’8ª traversa.'
        : 'Invalid position: pawns cannot be placed on the 1st or 8th rank.',
    };
  }
  if (turnRaw !== 'w' && turnRaw !== 'b') {
    return {
      ok: false,
      code: 'turn',
      error: isIt
        ? 'Colore che muove non valido nella FEN: usa "w" (Bianco) o "b" (Nero).'
        : 'Invalid active color in FEN: use "w" (White) or "b" (Black).',
    };
  }

  const normalized = `${placement} ${turnRaw} ${castlingRaw} ${epRaw} ${halfRaw} ${fullRaw}`;

  // Validate with chess.js v1.4.0 for castling, en passant, halfmove, fullmove, etc.
  const libCheck = validateFen(normalized);
  if (!libCheck.ok) {
    return {
      ok: false,
      code: 'chessjs',
      error: isIt
        ? `FEN non valida: ${libCheck.error}`
        : `Invalid FEN: ${libCheck.error}`,
    };
  }

  let chess: Chess;
  try {
    chess = new Chess(normalized);
  } catch (err) {
    return {
      ok: false,
      code: 'load',
      error: isIt
        ? `Impossibile caricare la FEN: ${err instanceof Error ? err.message : 'errore sconosciuto'}`
        : `Unable to load FEN: ${err instanceof Error ? err.message : 'unknown error'}`,
    };
  }

  // Ensure the side NOT to move is not left in check (illegal position where mover could capture king)
  const turn = chess.turn();
  const nonMoverColor: PieceColor = turn === 'w' ? 'b' : 'w';
  const nonMoverKingSq = nonMoverColor === 'w' ? whiteKingSq : blackKingSq;
  if (nonMoverKingSq && chess.isAttacked(nonMoverKingSq, turn)) {
    return {
      ok: false,
      code: 'non_mover_in_check',
      error: isIt
        ? `Posizione illegale: il Re ${nonMoverColor === 'w' ? 'bianco' : 'nero'} è già sotto scacco ma la mossa spetta ${turn === 'w' ? 'al Bianco' : 'al Nero'}.`
        : `Illegal position: the ${nonMoverColor === 'w' ? 'White' : 'Black'} king is in check while it is ${turn === 'w' ? 'White' : 'Black'} to move.`,
    };
  }

  const finalFen = chess.fen();
  const finalParts = finalFen.split(' ');
  const whiteLabel = isIt ? 'Bianco' : 'White';
  const blackLabel = isIt ? 'Nero' : 'Black';
  const terminal = detectTerminalBoardReason(chess, whiteLabel, blackLabel, lang);

  return {
    ok: true,
    fen: finalFen,
    placement: finalParts[0],
    turn,
    castling: finalParts[2],
    enPassant: finalParts[3],
    halfmove: parseInt(finalParts[4], 10) || 0,
    fullmove: parseInt(finalParts[5], 10) || 1,
    isTerminal: terminal.isTerminal,
    isDraw: terminal.isDraw,
    winnerColor: terminal.winnerColor,
    endReason: terminal.endReason,
    isInCheck: chess.isCheck(),
    legalMoveCount: chess.moves().length,
  };
}

function buildPositionBoardFacts(fen: string): PositionBoardFacts {
  const chess = new Chess(fen);
  const board = chess.board();
  let materialWhite = 0;
  let materialBlack = 0;
  const hangingWhite: string[] = [];
  const hangingBlack: string[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const val = MATERIAL_PAWN_UNITS[piece.type] || 0;
      if (piece.color === 'w') materialWhite += val;
      else materialBlack += val;

      if (piece.type !== 'k') {
        const opp: PieceColor = piece.color === 'w' ? 'b' : 'w';
        const attacked = chess.isAttacked(piece.square, opp);
        const defended = chess.isAttacked(piece.square, piece.color);
        if (attacked && !defended) {
          const entry = `${piece.type.toUpperCase()}${piece.square}`;
          if (piece.color === 'w') hangingWhite.push(entry);
          else hangingBlack.push(entry);
        }
      }
    }
  }

  const availableChecks = chess
    .moves({ verbose: true })
    .filter((m) => m.san.includes('+') || m.san.includes('#'))
    .map((m) => m.san)
    .slice(0, 6);

  return {
    materialWhite,
    materialBlack,
    materialDiff: materialWhite - materialBlack,
    availableChecks,
    hangingWhite: hangingWhite.slice(0, 5),
    hangingBlack: hangingBlack.slice(0, 5),
  };
}

function buildLinePlayback(
  startFen: string,
  uciPv: string[],
  fallbackMove?: { from: string; to: string; promo?: string }
): {
  san: string;
  from: string;
  to: string;
  promo?: 'q' | 'r' | 'b' | 'n';
  pvSan: string[];
  fens: string[];
  movesMeta: Array<{ from: string; to: string }>;
} | null {
  try {
    const rawSteps: Array<{ from: string; to: string; promo?: 'q' | 'r' | 'b' | 'n' }> = [];
    for (const u of uciPv) {
      if (typeof u === 'string' && u.length >= 4) {
        const p = u.length >= 5 ? u[4].toLowerCase() : undefined;
        rawSteps.push({
          from: u.slice(0, 2),
          to: u.slice(2, 4),
          promo: p === 'q' || p === 'r' || p === 'b' || p === 'n' ? p : undefined,
        });
      }
    }
    if (rawSteps.length === 0 && fallbackMove?.from && fallbackMove?.to) {
      const p = fallbackMove.promo?.toLowerCase();
      rawSteps.push({
        from: fallbackMove.from,
        to: fallbackMove.to,
        promo: p === 'q' || p === 'r' || p === 'b' || p === 'n' ? p : undefined,
      });
    }
    if (rawSteps.length === 0) return null;

    const chess = new Chess(startFen);
    const pvSan: string[] = [];
    const fens: string[] = [startFen];
    const movesMeta: Array<{ from: string; to: string }> = [];
    let firstMove: Move | null = null;

    for (const step of rawSteps) {
      try {
        const mv = chess.move({
          from: step.from,
          to: step.to,
          ...(step.promo ? { promotion: step.promo } : {}),
        });
        if (!mv) break;
        if (!firstMove) firstMove = mv;
        pvSan.push(mv.san);
        fens.push(chess.fen());
        movesMeta.push({ from: mv.from, to: mv.to });
      } catch {
        break;
      }
    }
    if (!firstMove || pvSan.length === 0) return null;
    const p = firstMove.promotion;
    return {
      san: firstMove.san,
      from: firstMove.from,
      to: firstMove.to,
      promo: p === 'q' || p === 'r' || p === 'b' || p === 'n' ? p : undefined,
      pvSan,
      fens,
      movesMeta,
    };
  } catch {
    return null;
  }
}

/**
 * Analyzes a standalone FEN position with Stockfish 19 (MultiPV up to 3) and validates
 * every returned PV line through chess.js legality rules.
 */
export async function analyzeSinglePositionWithStockfish(
  rawFen: string,
  options?: {
    preset?: StockfishDepthPreset;
    signal?: AbortSignal;
    lang?: string;
  }
): Promise<{ ok: true; analysis: PositionAnalysisResult } | { ok: false; error: string }> {
  const lang = options?.lang;
  const validation = validateAndNormalizeFen(rawFen, lang);
  if (!validation.ok) {
    return { ok: false, error: validation.error };
  }

  const preset = options?.preset || 'balanced';
  const cfg = STOCKFISH_PRESETS[preset];
  const boardFacts = buildPositionBoardFacts(validation.fen);

  let hash = 2166136261;
  for (let i = 0; i < validation.fen.length; i++) {
    hash ^= validation.fen.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const posId = `fen_${(hash >>> 0).toString(36)}`;

  if (validation.isTerminal) {
    const evalWhiteCp = validation.isDraw
      ? 0
      : validation.winnerColor === 'w'
        ? 30000
        : -30000;
    return {
      ok: true,
      analysis: {
        id: posId,
        fen: validation.fen,
        placement: validation.placement,
        turn: validation.turn,
        castling: validation.castling,
        enPassant: validation.enPassant,
        halfmove: validation.halfmove,
        fullmove: validation.fullmove,
        evalWhiteCp,
        mateIn: undefined,
        bestMoveSan: '',
        bestFrom: '',
        bestTo: '',
        lines: [],
        reachedDepth: 0,
        engineSource: 'stockfish',
        status: {
          isTerminal: validation.isTerminal,
          isDraw: validation.isDraw,
          winnerColor: validation.winnerColor,
          endReason: validation.endReason,
          isInCheck: validation.isInCheck,
          legalMoveCount: validation.legalMoveCount,
        },
        boardFacts,
        analyzedAtMs: Date.now(),
      },
    };
  }

  const evalRes = await evaluatePositionWithStockfish(validation.fen, {
    depth: cfg.depth,
    movetimeMs: Math.max(cfg.movetimeMs, 650),
    multiPv: 3,
    signal: options?.signal,
  });

  if (!evalRes) {
    return {
      ok: false,
      error:
        normalizeUiLang(lang) === 'it'
          ? 'Analisi Stockfish interrotta o non disponibile per questa posizione.'
          : 'Stockfish analysis was cancelled or unavailable for this position.',
    };
  }

  const builtLines: PositionAnalysisLine[] = [];
  const seenFirstMoves = new Set<string>();
  for (const sfLine of evalRes.lines) {
    const pb = buildLinePlayback(validation.fen, sfLine.pv, {
      from: sfLine.bestFrom,
      to: sfLine.bestTo,
      promo: sfLine.bestPromo,
    });
    if (!pb || seenFirstMoves.has(pb.san)) continue;
    seenFirstMoves.add(pb.san);
    builtLines.push({
      multipv: builtLines.length + 1,
      san: pb.san,
      from: pb.from,
      to: pb.to,
      promo: pb.promo,
      evalWhiteCp: sfLine.scoreCpWhite,
      mateIn: sfLine.mateIn,
      pvSan: pb.pvSan,
      fens: pb.fens,
      movesMeta: pb.movesMeta,
    });
  }

  if (builtLines.length === 0 && evalRes.bestFrom && evalRes.bestTo) {
    const pb = buildLinePlayback(validation.fen, evalRes.pv, {
      from: evalRes.bestFrom,
      to: evalRes.bestTo,
      promo: evalRes.bestPromo,
    });
    if (pb) {
      builtLines.push({
        multipv: 1,
        san: pb.san,
        from: pb.from,
        to: pb.to,
        promo: pb.promo,
        evalWhiteCp: evalRes.scoreCpWhite,
        mateIn: evalRes.mateIn,
        pvSan: pb.pvSan,
        fens: pb.fens,
        movesMeta: pb.movesMeta,
      });
    }
  }

  const primary = builtLines[0];

  return {
    ok: true,
    analysis: {
      id: posId,
      fen: validation.fen,
      placement: validation.placement,
      turn: validation.turn,
      castling: validation.castling,
      enPassant: validation.enPassant,
      halfmove: validation.halfmove,
      fullmove: validation.fullmove,
      evalWhiteCp: primary ? primary.evalWhiteCp : evalRes.scoreCpWhite,
      mateIn: primary ? primary.mateIn : evalRes.mateIn,
      bestMoveSan: primary?.san || '',
      bestFrom: primary?.from || '',
      bestTo: primary?.to || '',
      bestPromo: primary?.promo,
      lines: builtLines,
      reachedDepth: evalRes.reachedDepth,
      engineSource: evalRes.engineSource,
      status: {
        isTerminal: validation.isTerminal,
        isDraw: validation.isDraw,
        winnerColor: validation.winnerColor,
        endReason: validation.endReason,
        isInCheck: validation.isInCheck,
        legalMoveCount: validation.legalMoveCount,
      },
      boardFacts,
      analyzedAtMs: Date.now(),
    },
  };
}

/**
 * Generates an accurate, chess.js-verified opening Coach summary for a single FEN position.
 */
export function generatePositionCoachSummary(
  pos: PositionAnalysisResult,
  lang?: string
): { message: string; suggestedReplies: string[] } {
  const isIt = normalizeUiLang(lang) === 'it';
  const sideLabel = pos.turn === 'w' ? (isIt ? 'Bianco' : 'White') : (isIt ? 'Nero' : 'Black');

  if (pos.status.isTerminal) {
    return {
      message: isIt
        ? `Posizione terminale rilevata: **${pos.status.endReason}**.\nFEN: \`${pos.fen}\``
        : `Terminal position detected: **${pos.status.endReason}**.\nFEN: \`${pos.fen}\``,
      suggestedReplies: isIt
        ? ['Quali pezzi controllano il centro?', 'Controlla la sicurezza dei Re']
        : ['Which pieces control the center?', 'Check king safety'],
    };
  }

  const evalLabel =
    typeof pos.mateIn === 'number' && pos.mateIn !== 0
      ? pos.mateIn > 0
        ? `M${pos.mateIn}`
        : `-M${Math.abs(pos.mateIn)}`
      : `${pos.evalWhiteCp >= 0 ? '+' : ''}${(pos.evalWhiteCp / 100).toFixed(2)}`;

  const matText =
    pos.boardFacts.materialDiff === 0
      ? isIt
        ? 'materiale pari'
        : 'equal material'
      : pos.boardFacts.materialDiff > 0
        ? isIt
          ? `Bianco avanti di +${pos.boardFacts.materialDiff}`
          : `White up +${pos.boardFacts.materialDiff}`
        : isIt
          ? `Nero avanti di +${Math.abs(pos.boardFacts.materialDiff)}`
          : `Black up +${Math.abs(pos.boardFacts.materialDiff)}`;

  const engineTag =
    pos.engineSource === 'stockfish'
      ? `Stockfish 19 (prof. ${pos.reachedDepth})`
      : isIt
        ? `Motore locale (prof. ${pos.reachedDepth})`
        : `Local search (d${pos.reachedDepth})`;

  const linesText = pos.lines
    .slice(0, 3)
    .map((line, i) => {
      const score =
        typeof line.mateIn === 'number' && line.mateIn !== 0
          ? line.mateIn > 0
            ? `M${line.mateIn}`
            : `-M${Math.abs(line.mateIn)}`
          : `${line.evalWhiteCp >= 0 ? '+' : ''}${(line.evalWhiteCp / 100).toFixed(2)}`;
      return `${i + 1}. **${line.san}** (${score}) — ${line.pvSan.slice(0, 5).join(' ')}`;
    })
    .join('\n');

  const checkNote = pos.status.isInCheck
    ? isIt
      ? `\nIl Re ${pos.turn === 'w' ? 'bianco' : 'nero'} è **sotto scacco**!`
      : `\nThe ${pos.turn === 'w' ? 'White' : 'Black'} king is **in check**!`
    : '';

  const checksAvail =
    pos.boardFacts.availableChecks.length > 0
      ? isIt
        ? `\nScacchi disponibili: ${pos.boardFacts.availableChecks.join(', ')}.`
        : `\nChecks available: ${pos.boardFacts.availableChecks.join(', ')}.`
      : '';

  const hangingPieces =
    pos.turn === 'w' ? pos.boardFacts.hangingWhite : pos.boardFacts.hangingBlack;
  const oppHangingPieces =
    pos.turn === 'w' ? pos.boardFacts.hangingBlack : pos.boardFacts.hangingWhite;
  const hangingNote =
    hangingPieces.length > 0 || oppHangingPieces.length > 0
      ? isIt
        ? `\nPezzi indifesi — ${sideLabel}: ${hangingPieces.length > 0 ? hangingPieces.join(', ') : 'nessuno'} | Avversario: ${oppHangingPieces.length > 0 ? oppHangingPieces.join(', ') : 'nessuno'}.`
        : `\nUndefended pieces — ${sideLabel}: ${hangingPieces.length > 0 ? hangingPieces.join(', ') : 'none'} | Opponent: ${oppHangingPieces.length > 0 ? oppHangingPieces.join(', ') : 'none'}.`
      : '';

  const metaParts: string[] = [];
  if (pos.castling !== '-') {
    metaParts.push(isIt ? `Arrocco: ${pos.castling}` : `Castling: ${pos.castling}`);
  }
  if (pos.enPassant !== '-') {
    metaParts.push(`En passant: ${pos.enPassant}`);
  }
  const metaSuffix = metaParts.length > 0 ? ` · ${metaParts.join(' · ')}` : '';

  const message = isIt
    ? `Analisi posizione (**muove il ${sideLabel}**) · ${engineTag} · Valutazione: **${evalLabel}** (${matText})${metaSuffix}.${checkNote}${checksAvail}${hangingNote}\n\nMigliori mosse candidate:\n${linesText || 'Nessuna linea disponibile.'}`
    : `Position analysis (**${sideLabel} to move**) · ${engineTag} · Eval: **${evalLabel}** (${matText})${metaSuffix}.${checkNote}${checksAvail}${hangingNote}\n\nTop candidate moves:\n${linesText || 'No lines available.'}`;

  const suggestedReplies = isIt
    ? [
        pos.bestMoveSan ? `Perché ${pos.bestMoveSan} è la mossa migliore?` : 'Qual è il piano migliore?',
        'Quali sono le minacce e le tattiche?',
        'Ci sono case attaccate dai pedoni da ricordare?',
      ]
    : [
        pos.bestMoveSan ? `Why is ${pos.bestMoveSan} the best move?` : 'What is the best plan?',
        'What are the threats and tactics?',
        'Are there key pawn-controlled squares?',
      ];

  return { message, suggestedReplies };
}

/**
 * Deterministic chess.js-grounded answerer for single-position Coach questions & follow-ups
 * (used as an instant reliable fallback if the AI route times out or is unavailable).
 */
export function answerPositionCoachQuestion(params: {
  question: string;
  position: PositionAnalysisResult;
  lang?: string;
  chatHistory?: Array<{ role: 'coach' | 'student'; text: string }>;
  liveEval?: {
    fen: string;
    bestMoveSan: string;
    pvSan: string[];
    evalWhiteCp: number;
    mateIn?: number;
  } | null;
}): { message: string; suggestedReplies: string[] } {
  const { question, position, lang, chatHistory, liveEval } = params;
  const isIt = normalizeUiLang(lang) === 'it';
  const qLower = question.toLowerCase();
  const sideLabel = position.turn === 'w' ? (isIt ? 'Bianco' : 'White') : (isIt ? 'Nero' : 'Black');
  const oppLabel = position.turn === 'w' ? (isIt ? 'Nero' : 'Black') : (isIt ? 'Bianco' : 'White');

  const chess = new Chess(position.fen);
  const legalMoves = chess.moves({ verbose: true });

  // 1) Check if the user asks about a specific move mentioned in the question or previous Coach message
  const moveTokenRegex =
    /\b(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?[+#]?|[a-h]x[a-h][1-8](?:=[QRBN])?[+#]?|[a-h][1-8](?:=[QRBN])?[+#]?)\b/g;
  const qTokens = question.match(moveTokenRegex) || [];
  const findLegal = (tokens: string[]) => {
    for (const t of tokens) {
      const base = t.replace(/[+#?!]+$/g, '').toLowerCase();
      const found = legalMoves.find((m) => m.san.replace(/[+#]+$/g, '').toLowerCase() === base);
      if (found) return found;
    }
    return null;
  };
  const mentionedMove = findLegal(qTokens);

  if (mentionedMove) {
    const sim = new Chess(position.fen);
    const played = sim.move({
      from: mentionedMove.from,
      to: mentionedMove.to,
      promotion: mentionedMove.promotion,
    });
    const givesCheck = sim.isCheck();
    const isMate = sim.isCheckmate();
    const isStale = sim.isStalemate();
    const replies = sim.moves({ verbose: true });
    const pieceName = isIt ? PIECE_NAME_IT[played.piece] : PIECE_NAME_EN[played.piece];
    const lineMatch = position.lines.find((l) => l.san === played.san);

    let extra = '';
    if (isMate) {
      extra = isIt ? ' È scacco matto!' : ' It is checkmate!';
    } else if (isStale) {
      extra = isIt ? ' Provoca stallo (patta immediata).' : ' It causes stalemate (immediate draw).';
    } else if (givesCheck) {
      const replyList = replies.slice(0, 6).map((m) => m.san).join(', ');
      extra = isIt
        ? ` Dà scacco al Re ${oppLabel.toLowerCase()}: possibili risposte legali (${replies.length}): ${replyList}.`
        : ` It gives check to the ${oppLabel} king: legal replies (${replies.length}): ${replyList}.`;
    } else if (liveEval && liveEval.bestMoveSan) {
      extra = isIt
        ? ` Dopo ${played.san}, la risposta migliore di Stockfish è **${liveEval.bestMoveSan}** (${liveEval.pvSan.slice(0, 4).join(' ')}).`
        : ` After ${played.san}, Stockfish's best reply is **${liveEval.bestMoveSan}** (${liveEval.pvSan.slice(0, 4).join(' ')}).`;
    } else if (lineMatch) {
      extra = isIt
        ? ` È la linea #${lineMatch.multipv} di Stockfish: **${lineMatch.pvSan.slice(0, 5).join(' ')}**.`
        : ` It is Stockfish line #${lineMatch.multipv}: **${lineMatch.pvSan.slice(0, 5).join(' ')}**.`;
    } else if (replies.length > 0) {
      const capReplies = replies.filter((r) => r.captured).slice(0, 3).map((r) => r.san);
      if (capReplies.length > 0) {
        extra = isIt
          ? ` L’avversario può rispondere con catture come ${capReplies.join(', ')}.`
          : ` The opponent has captures such as ${capReplies.join(', ')}.`;
      }
    }

    const captureNote = played.captured
      ? isIt
        ? ` catturando ${played.captured === 'q' ? 'una donna' : played.captured === 'r' ? 'una torre' : played.captured === 'b' ? 'un alfiere' : `un ${PIECE_NAME_IT[played.captured].toLowerCase()}`}`
        : ` capturing a ${PIECE_NAME_EN[played.captured].toLowerCase()}`
      : '';

    const pieceWithArticle = isIt
      ? played.piece === 'q'
        ? 'la Donna'
        : played.piece === 'r'
          ? 'la Torre'
          : played.piece === 'b'
            ? 'l’Alfiere'
            : `il ${pieceName}`
      : `the ${pieceName}`;

    return {
      message: isIt
        ? `**${played.san}** muove ${pieceWithArticle} da ${played.from} a ${played.to}${captureNote}.${extra}`
        : `**${played.san}** moves ${pieceWithArticle} from ${played.from} to ${played.to}${captureNote}.${extra}`,
      suggestedReplies: isIt
        ? ['Quali sono le alternative?', 'Quali sono le minacce?']
        : ['What are the alternatives?', 'What are the threats?'],
    };
  }

  // 2) Pawn control / attacked squares query
  if (qLower.includes('pedon') || qLower.includes('pawn') || qLower.includes('attacc')) {
    const whitePawnAttacks: string[] = [];
    const blackPawnAttacks: string[] = [];
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p || p.type !== 'p') continue;
        const fileIdx = p.square.charCodeAt(0) - 97;
        const rankNum = Number(p.square[1]);
        const targetRank = p.color === 'w' ? rankNum + 1 : rankNum - 1;
        if (targetRank < 1 || targetRank > 8) continue;
        const targets: string[] = [];
        for (const df of [-1, 1]) {
          const nf = fileIdx + df;
          if (nf >= 0 && nf < 8) {
            targets.push(`${String.fromCharCode(97 + nf)}${targetRank}`);
          }
        }
        const entry = `${p.square}→${targets.join('/')}`;
        if (p.color === 'w') whitePawnAttacks.push(entry);
        else blackPawnAttacks.push(entry);
      }
    }
    const wText = whitePawnAttacks.slice(0, 6).join(', ') || (isIt ? 'nessuno' : 'none');
    const bText = blackPawnAttacks.slice(0, 6).join(', ') || (isIt ? 'nessuno' : 'none');
    return {
      message: isIt
        ? `Case controllate diagonalmente dai pedoni (Bianco verso l’8ª traversa, Nero verso la 1ª):\n- **Bianco**: ${wText}\n- **Nero**: ${bText}\nTutte le catture del Re su case difese da pedoni sono bloccate dalle regole di legalità.`
        : `Squares diagonally controlled by pawns (White attacks toward rank 8, Black toward rank 1):\n- **White**: ${wText}\n- **Black**: ${bText}\nKing captures on pawn-defended squares are strictly illegal.`,
      suggestedReplies: isIt
        ? [
            position.bestMoveSan ? `Perché ${position.bestMoveSan} è forte?` : 'Qual è la mossa migliore?',
            'Quali sono i pezzi indifesi?',
          ]
        : [
            position.bestMoveSan ? `Why is ${position.bestMoveSan} strong?` : 'What is the best move?',
            'Which pieces are undefended?',
          ],
    };
  }

  // 3) Check recent Coach message if user asks a follow-up pronoun question ("perché?", "e poi?")
  const lastCoach = (chatHistory || []).filter((h) => h.role === 'coach').slice(-1)[0]?.text || '';
  const isFollowUp =
    qLower.includes('perché') ||
    qLower.includes('perche') ||
    qLower.includes('rispost') ||
    qLower.includes('why') ||
    qLower.includes('reply') ||
    qLower.includes('poi') ||
    qLower.includes('dopo');

  if (isFollowUp && position.lines[0]) {
    const primary = position.lines[0];
    const altText =
      position.lines[1]
        ? isIt
          ? ` Alternativa #2: **${position.lines[1].san}** (${position.lines[1].pvSan.slice(0, 4).join(' ')}).`
          : ` Alternative #2: **${position.lines[1].san}** (${position.lines[1].pvSan.slice(0, 4).join(' ')}).`
        : '';
    return {
      message: isIt
        ? `Per il **${sideLabel}** la mossa principale di Stockfish 19 è **${primary.san}** con seguito **${primary.pvSan.slice(0, 6).join(' ')}**.${altText}${lastCoach.includes('indifesi') ? ' Inoltre presta attenzione ai pezzi non difesi segnalati sopra.' : ''}`
        : `For **${sideLabel}**, Stockfish 19's top move is **${primary.san}** with line **${primary.pvSan.slice(0, 6).join(' ')}**.${altText}`,
      suggestedReplies: isIt
        ? ['Quali sono le minacce?', 'Ci sono scacchi disponibili?']
        : ['What are the threats?', 'Are there checks available?'],
    };
  }

  // 4) Threats, tactics, checks, or general position summary
  const summary = generatePositionCoachSummary(position, lang);
  return summary;
}

/**
 * Converts a live custom-position play session into a complete ParsedGameInput
 * preserving the custom starting FEN in [SetUp "1"] / [FEN "..."] PGN headers and ALL played moves.
 */
export function buildParsedInputFromCustomSession(params: {
  initialFen: string;
  moves: RawMoveEntry[];
  firstToMove: PieceColor;
  lang?: string;
}): ParsedGameInput {
  const isIt = normalizeUiLang(params.lang) === 'it';
  const whiteName = isIt ? 'Bianco' : 'White';
  const blackName = isIt ? 'Nero' : 'Black';

  const replay = new Chess(params.initialFen);
  const canonicalInitialFen = replay.fen();
  replay.setHeader('Event', isIt ? 'Posizione personalizzata BioChess' : 'BioChess Custom Position');
  replay.setHeader('White', whiteName);
  replay.setHeader('Black', blackName);
  replay.setHeader('SetUp', '1');
  replay.setHeader('FEN', canonicalInitialFen);

  const normalizedMoves: RawMoveEntry[] = [];
  for (const m of params.moves) {
    const fenBefore = replay.fen();
    const played = replay.move({
      from: m.from,
      to: m.to,
      ...(m.promotion ? { promotion: m.promotion } : {}),
    });
    if (!played) break;
    normalizedMoves.push({
      san: played.san,
      from: played.from,
      to: played.to,
      promotion: played.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
      captured: played.captured,
      color: played.color,
      fenBefore,
      fenAfter: replay.fen(),
    });
  }

  const terminal = detectTerminalBoardReason(replay, whiteName, blackName, params.lang);
  let result: 'win' | 'loss' | 'draw' = 'draw';
  let resultLabel = '*';
  let endReason = isIt ? 'Partita terminata per revisione' : 'Session ended for review';

  if (terminal.isTerminal) {
    endReason = terminal.endReason;
    if (terminal.isDraw) {
      result = 'draw';
      resultLabel = '1/2-1/2';
    } else if (terminal.winnerColor) {
      result = terminal.winnerColor === params.firstToMove ? 'win' : 'loss';
      resultLabel = terminal.winnerColor === 'w' ? '1-0' : '0-1';
    }
  }
  replay.setHeader('Result', resultLabel);

  let pgn = replay.pgn();
  if (canonicalInitialFen !== START_FEN && !/\[FEN\s+"/i.test(pgn)) {
    pgn = `[SetUp "1"]\n[FEN "${canonicalInitialFen}"]\n\n${pgn}`;
  }

  let hash = 2166136261;
  for (let i = 0; i < pgn.length; i++) {
    hash ^= pgn.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return {
    id: `custom_${(hash >>> 0).toString(36)}`,
    source: 'pgn',
    whiteUsername: whiteName,
    blackUsername: blackName,
    playerColor: params.firstToMove,
    result,
    resultLabel: resultLabel === '1/2-1/2' ? '½-½' : resultLabel,
    endReason,
    pgn,
    initialFen: canonicalInitialFen,
    rawMoves: normalizedMoves,
  };
}


