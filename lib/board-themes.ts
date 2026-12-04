export type BoardThemeId =
  | 'green'
  | 'brown'
  | 'walnut'
  | 'blue'
  | 'icy_sea'
  | 'slate'
  | 'marble'
  | 'purple'
  | 'red'
  | 'bubblegum'
  | 'emerald'
  | 'sand'
  | 'obsidian'
  | 'ocean'
  | 'forest'
  | 'cherry'
  | 'midnight'
  | 'sky';

export type PieceSetId =
  | 'neo'
  | 'classic'
  | 'alpha'
  | 'wood'
  | 'icy'
  | 'metal'
  | 'glass'
  | 'marble'
  | 'royal'
  | 'sandstone';

export type SoundProfileId =
  | 'neo'
  | 'classic'
  | 'alpha'
  | 'wood'
  | 'icy'
  | 'metal'
  | 'marble'
  | 'glass'
  | 'sand';

export const SOUND_PROFILE_LABELS: Record<SoundProfileId, { it: string; en: string }> = {
  neo: { it: 'Torneo Classic', en: 'Tournament Classic' },
  classic: { it: 'Legno Staunton', en: 'Staunton Wood' },
  alpha: { it: 'Club Rapido', en: 'Club Blitz' },
  wood: { it: 'Legno Intagliato', en: 'Carved Wood' },
  icy: { it: 'Ghiaccio & Cristallo', en: 'Ice & Crystal' },
  metal: { it: 'Metallo & Acciaio', en: 'Metal & Steel' },
  marble: { it: 'Marmo & Pietra', en: 'Marble & Stone' },
  glass: { it: 'Vetro Lucido', en: 'Polished Glass' },
  sand: { it: 'Pietra & Sabbia', en: 'Sandstone' },
};

export interface BoardThemeDef {
  id: BoardThemeId;
  name: string;
  light: string;
  dark: string;
  highlightLight: string;
  highlightDark: string;
  /** Optional subtle surface texture applied via CSS background-image */
  lightTexture?: string;
  darkTexture?: string;
}

export interface PieceSetDef {
  id: PieceSetId;
  name: string;
  soundProfile: SoundProfileId;
  whiteFill: string;
  whiteFillAlt: string;
  whiteStroke: string;
  whiteDetail: string;
  blackFill: string;
  blackFillAlt: string;
  blackStroke: string;
  blackDetail: string;
  strokeWidth: number;
  detailedInnerLines: boolean;
}

export const CHESS_BOARD_THEMES: BoardThemeDef[] = [
  {
    id: 'green',
    name: 'Green',
    light: '#EEEED2',
    dark: '#769656',
    highlightLight: '#F5F682',
    highlightDark: '#BACA44',
  },
  {
    id: 'brown',
    name: 'Brown',
    light: '#F0D9B5',
    dark: '#B58863',
    highlightLight: '#F7EC74',
    highlightDark: '#DAC34B',
  },
  {
    id: 'walnut',
    name: 'Walnut',
    light: '#D7B48E',
    dark: '#8B5E3C',
    highlightLight: '#EAD16F',
    highlightDark: '#BA943E',
    lightTexture:
      'repeating-linear-gradient(12deg, rgba(110,66,30,0.04) 0px, rgba(110,66,30,0.04) 2px, transparent 2px, transparent 9px)',
    darkTexture:
      'repeating-linear-gradient(12deg, rgba(38,18,6,0.08) 0px, rgba(38,18,6,0.08) 2px, transparent 2px, transparent 9px)',
  },
  {
    id: 'blue',
    name: 'Blue',
    light: '#EAE9D2',
    dark: '#4B7399',
    highlightLight: '#F5F682',
    highlightDark: '#8DA968',
  },
  {
    id: 'icy_sea',
    name: 'Icy Sea',
    light: '#EDF2F7',
    dark: '#7094B5',
    highlightLight: '#CBE6FF',
    highlightDark: '#599AD1',
  },
  {
    id: 'slate',
    name: 'Dark Slate',
    light: '#B4B7BA',
    dark: '#64676A',
    highlightLight: '#DCE384',
    highlightDark: '#959F52',
  },
  {
    id: 'marble',
    name: 'Marble',
    light: '#F0F0F0',
    dark: '#8C9298',
    highlightLight: '#F4F580',
    highlightDark: '#B7BC58',
    lightTexture:
      'linear-gradient(135deg, rgba(255,255,255,0.45) 0%, rgba(200,206,212,0.22) 50%, rgba(255,255,255,0.35) 100%)',
    darkTexture:
      'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(45,52,58,0.14) 55%, rgba(255,255,255,0.08) 100%)',
  },
  {
    id: 'purple',
    name: 'Purple',
    light: '#EFEFEF',
    dark: '#8877B7',
    highlightLight: '#F6F18D',
    highlightDark: '#B799CF',
  },
  {
    id: 'red',
    name: 'Red',
    light: '#F3DFD6',
    dark: '#AD534B',
    highlightLight: '#F6E37E',
    highlightDark: '#CA8C47',
  },
  {
    id: 'bubblegum',
    name: 'Bubblegum',
    light: '#F5E2EB',
    dark: '#D179A0',
    highlightLight: '#F7EE89',
    highlightDark: '#E3A96A',
  },
  {
    id: 'emerald',
    name: 'Dash',
    light: '#E6EDE6',
    dark: '#4E7E63',
    highlightLight: '#DCE876',
    highlightDark: '#82AE54',
  },
  {
    id: 'sand',
    name: 'Sand',
    light: '#E3D4B7',
    dark: '#B3946B',
    highlightLight: '#F1DF79',
    highlightDark: '#C8AC4E',
    lightTexture:
      'radial-gradient(rgba(120,90,45,0.05) 1px, transparent 1px)',
    darkTexture:
      'radial-gradient(rgba(45,30,10,0.07) 1px, transparent 1px)',
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    light: '#8E959E',
    dark: '#3B4047',
    highlightLight: '#DFC76B',
    highlightDark: '#A88E3C',
  },
  {
    id: 'ocean',
    name: 'Ocean',
    light: '#D9EFF4',
    dark: '#3C84A6',
    highlightLight: '#DDF28D',
    highlightDark: '#6DB38D',
  },
  {
    id: 'forest',
    name: 'Forest',
    light: '#DCE7D3',
    dark: '#3E6B48',
    highlightLight: '#EBF07E',
    highlightDark: '#7FA854',
  },
  {
    id: 'cherry',
    name: 'Cherry',
    light: '#F2DBCE',
    dark: '#96473D',
    highlightLight: '#F4DF79',
    highlightDark: '#C38A47',
    lightTexture:
      'repeating-linear-gradient(8deg, rgba(120,40,30,0.03) 0px, rgba(120,40,30,0.03) 2px, transparent 2px, transparent 10px)',
    darkTexture:
      'repeating-linear-gradient(8deg, rgba(38,10,8,0.08) 0px, rgba(38,10,8,0.08) 2px, transparent 2px, transparent 10px)',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    light: '#CFD6E6',
    dark: '#3F4C7A',
    highlightLight: '#DCE688',
    highlightDark: '#7A8CB4',
  },
  {
    id: 'sky',
    name: 'Sky',
    light: '#EEF6FC',
    dark: '#6DA2D4',
    highlightLight: '#F2EE88',
    highlightDark: '#7FB79A',
  },
];

export const CHESS_PIECE_SETS: PieceSetDef[] = [
  {
    id: 'neo',
    name: 'Neo',
    soundProfile: 'neo',
    whiteFill: '#F9F9F7',
    whiteFillAlt: '#DCDCD6',
    whiteStroke: '#2E2B28',
    whiteDetail: '#5A5651',
    blackFill: '#494542',
    blackFillAlt: '#262321',
    blackStroke: '#141210',
    blackDetail: '#D7D4CE',
    strokeWidth: 1.45,
    detailedInnerLines: false,
  },
  {
    id: 'classic',
    name: 'Classic',
    soundProfile: 'classic',
    whiteFill: '#FBF8F1',
    whiteFillAlt: '#EAE3D2',
    whiteStroke: '#1E232A',
    whiteDetail: '#1E232A',
    blackFill: '#242930',
    blackFillAlt: '#15181D',
    blackStroke: '#11151A',
    blackDetail: '#E2E8F0',
    strokeWidth: 1.55,
    detailedInnerLines: true,
  },
  {
    id: 'alpha',
    name: 'Alpha',
    soundProfile: 'alpha',
    whiteFill: '#FFFFFF',
    whiteFillAlt: '#EBEBEB',
    whiteStroke: '#171717',
    whiteDetail: '#171717',
    blackFill: '#1D1D1D',
    blackFillAlt: '#111111',
    blackStroke: '#0A0A0A',
    blackDetail: '#F0F0F0',
    strokeWidth: 1.85,
    detailedInnerLines: true,
  },
  {
    id: 'wood',
    name: 'Wood',
    soundProfile: 'wood',
    whiteFill: '#F3D7A8',
    whiteFillAlt: '#CFA168',
    whiteStroke: '#5C3718',
    whiteDetail: '#7A4C25',
    blackFill: '#8B4F28',
    blackFillAlt: '#562D13',
    blackStroke: '#2A1306',
    blackDetail: '#E2B486',
    strokeWidth: 1.55,
    detailedInnerLines: true,
  },
  {
    id: 'icy',
    name: 'Icy',
    soundProfile: 'icy',
    whiteFill: '#F3FAFF',
    whiteFillAlt: '#C8E4FB',
    whiteStroke: '#285780',
    whiteDetail: '#3E79AB',
    blackFill: '#2E6291',
    blackFillAlt: '#173A5C',
    blackStroke: '#0D2238',
    blackDetail: '#BAE0FF',
    strokeWidth: 1.5,
    detailedInnerLines: true,
  },
  {
    id: 'metal',
    name: 'Metal',
    soundProfile: 'metal',
    whiteFill: '#F1F4F7',
    whiteFillAlt: '#BCC5CE',
    whiteStroke: '#2A3138',
    whiteDetail: '#49535E',
    blackFill: '#4D5660',
    blackFillAlt: '#2B3239',
    blackStroke: '#161A1F',
    blackDetail: '#DCE3EA',
    strokeWidth: 1.5,
    detailedInnerLines: true,
  },
  {
    id: 'glass',
    name: 'Glass',
    soundProfile: 'glass',
    whiteFill: '#F4FBFF',
    whiteFillAlt: '#D0EAFA',
    whiteStroke: '#1D4E6E',
    whiteDetail: '#3B7EA1',
    blackFill: '#1E3446',
    blackFillAlt: '#0F1C26',
    blackStroke: '#091118',
    blackDetail: '#9FD6F5',
    strokeWidth: 1.45,
    detailedInnerLines: true,
  },
  {
    id: 'marble',
    name: 'Marble',
    soundProfile: 'marble',
    whiteFill: '#F6F5F0',
    whiteFillAlt: '#D5D2CA',
    whiteStroke: '#2C2F33',
    whiteDetail: '#5A5F66',
    blackFill: '#3D4249',
    blackFillAlt: '#202428',
    blackStroke: '#0F1114',
    blackDetail: '#CFD4DA',
    strokeWidth: 1.55,
    detailedInnerLines: true,
  },
  {
    id: 'royal',
    name: 'Royal',
    soundProfile: 'classic',
    whiteFill: '#FFF9E8',
    whiteFillAlt: '#EAD9AE',
    whiteStroke: '#5E420C',
    whiteDetail: '#9E731A',
    blackFill: '#222026',
    blackFillAlt: '#111014',
    blackStroke: '#B88E28',
    blackDetail: '#E9C86B',
    strokeWidth: 1.6,
    detailedInnerLines: true,
  },
  {
    id: 'sandstone',
    name: 'Sandstone',
    soundProfile: 'sand',
    whiteFill: '#FBF1DB',
    whiteFillAlt: '#E6CFA3',
    whiteStroke: '#593A1A',
    whiteDetail: '#7D5428',
    blackFill: '#8C5230',
    blackFillAlt: '#5B3119',
    blackStroke: '#2E1609',
    blackDetail: '#F0CFA0',
    strokeWidth: 1.75,
    detailedInnerLines: true,
  },
];

export function getBoardTheme(id?: BoardThemeId | string | null): BoardThemeDef {
  return CHESS_BOARD_THEMES.find((t) => t.id === id) || CHESS_BOARD_THEMES[0];
}

export function getPieceSet(id?: PieceSetId | string | null): PieceSetDef {
  return CHESS_PIECE_SETS.find((p) => p.id === id) || CHESS_PIECE_SETS[0];
}

export function getSoundProfile(id?: SoundProfileId | string | null): SoundProfileId {
  if (id && id in SOUND_PROFILE_LABELS) {
    return id as SoundProfileId;
  }
  return 'neo';
}
