import type { PieceColor } from './types';
import type { BoardArrow, BoardHighlight } from '@/components/ChessBoard';

export type AcademyLevelId = 'principiante' | 'intermedio' | 'avanzato' | 'esperto';

export interface AcademyLevelMeta {
  id: AcademyLevelId;
  order: number;
  title: string;
  subtitle: string;
  eloRange: string;
  accentHex: string;
}

export interface AcademyMoveExpectation {
  from: string;
  to: string;
  promotion?: 'q' | 'r' | 'b' | 'n';
  reply?: {
    from: string;
    to: string;
    promotion?: 'q' | 'r' | 'b' | 'n';
  };
}

export interface AcademyStep {
  id: string;
  kind: 'concept' | 'practice' | 'final_exam';
  title: string;
  explanation: string;
  prompt: string;
  fen: string;
  orientation: PieceColor;
  interaction: 'move' | 'select_square';
  expectedMoves?: AcademyMoveExpectation[];
  alternativeFirstMoves?: Array<{
    from: string;
    to: string;
    promotion?: 'q' | 'r' | 'b' | 'n';
  }>;
  allowAnyCheckmate?: boolean;
  expectedSquares?: string[];
  arrows?: BoardArrow[];
  highlights?: BoardHighlight[];
  hintText: string;
  hintArrow?: BoardArrow;
  commentedSequence?: string;
  commonMistake?: string;
  solutionExplanation?: string;
  successFeedback: string;
  wrongFeedback: string;
  specificWrongFeedback?: Record<string, string>;
}

export interface AcademyLesson {
  id: string;
  levelId: AcademyLevelId;
  order: number;
  title: string;
  objective: string;
  keyTakeaway: string;
  themeTag: string;
  steps: AcademyStep[];
}

export interface AcademyProgressState {
  completedLessonIds: string[];
  lastVisitedLessonId?: string;
}

export const ACADEMY_LEVELS: AcademyLevelMeta[] = [
  {
    id: 'principiante',
    order: 1,
    title: 'Livello 1 · Principiante',
    subtitle: 'Regole fondamentali, movimento dei pezzi, matto, stallo, arrocco, en passant e basi di apertura.',
    eloRange: '0 – 800 ELO',
    accentHex: '#81B64C',
  },
  {
    id: 'intermedio',
    order: 2,
    title: 'Livello 2 · Intermedio',
    subtitle: 'Motivi tattici essenziali, attacco al re, controllo del centro, strutture pedonali e primi finali.',
    eloRange: '800 – 1400 ELO',
    accentHex: '#5C8BB0',
  },
  {
    id: 'avanzato',
    order: 3,
    title: 'Livello 3 · Avanzato',
    subtitle: 'Calcolo delle varianti, sacrifici posizionali e tattici, colonne aperte, finali di torre e pianificazione.',
    eloRange: '1400 – 1900 ELO',
    accentHex: '#E6912C',
  },
  {
    id: 'esperto',
    order: 4,
    title: 'Livello 4 · Esperto',
    subtitle: 'Calcolo profondo, posizioni complesse, preparazione di repertorio, transizioni e tecnica agonistica.',
    eloRange: '1900+ ELO',
    accentHex: '#CA3431',
  },
];

const ACADEMY_PROGRESS_STORAGE_KEY = 'biochess_academy_progress_v1';

export function loadAcademyProgress(uid?: string | null): AcademyProgressState {
  if (typeof window === 'undefined') {
    return { completedLessonIds: [] };
  }
  const key = uid ? `${ACADEMY_PROGRESS_STORAGE_KEY}_${uid}` : ACADEMY_PROGRESS_STORAGE_KEY;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      // Fallback to shared key if user recently logged in after practicing offline
      if (uid) {
        const guestRaw = window.localStorage.getItem(ACADEMY_PROGRESS_STORAGE_KEY);
        if (guestRaw) {
          const parsedGuest = JSON.parse(guestRaw) as Partial<AcademyProgressState>;
          return {
            completedLessonIds: Array.isArray(parsedGuest.completedLessonIds)
              ? parsedGuest.completedLessonIds.filter((v): v is string => typeof v === 'string')
              : [],
            lastVisitedLessonId:
              typeof parsedGuest.lastVisitedLessonId === 'string'
                ? parsedGuest.lastVisitedLessonId
                : undefined,
          };
        }
      }
      return { completedLessonIds: [] };
    }
    const parsed = JSON.parse(raw) as Partial<AcademyProgressState>;
    const completed = Array.isArray(parsed.completedLessonIds)
      ? parsed.completedLessonIds.filter((v): v is string => typeof v === 'string')
      : [];
    return {
      completedLessonIds: Array.from(new Set(completed)),
      lastVisitedLessonId:
        typeof parsed.lastVisitedLessonId === 'string' ? parsed.lastVisitedLessonId : undefined,
    };
  } catch {
    return { completedLessonIds: [] };
  }
}

export function saveAcademyProgress(
  next: AcademyProgressState,
  uid?: string | null
): AcademyProgressState {
  const normalized: AcademyProgressState = {
    completedLessonIds: Array.from(new Set(next.completedLessonIds)),
    lastVisitedLessonId: next.lastVisitedLessonId,
  };
  if (typeof window !== 'undefined') {
    const key = uid ? `${ACADEMY_PROGRESS_STORAGE_KEY}_${uid}` : ACADEMY_PROGRESS_STORAGE_KEY;
    try {
      window.localStorage.setItem(key, JSON.stringify(normalized));
    } catch {
      // ignore storage quota errors
    }
  }
  return normalized;
}
