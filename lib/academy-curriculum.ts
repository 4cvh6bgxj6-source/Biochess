import { ACADEMY_LEVEL_1_LESSONS } from './academy-level-1';
import { ACADEMY_LEVEL_2_LESSONS } from './academy-level-2';
import { ACADEMY_LEVEL_3_LESSONS } from './academy-level-3';
import { ACADEMY_LEVEL_4_LESSONS } from './academy-level-4';
import type { AcademyLesson, AcademyLevelId } from './academy-types';

export const ACADEMY_LESSONS: AcademyLesson[] = [
  ...ACADEMY_LEVEL_1_LESSONS,
  ...ACADEMY_LEVEL_2_LESSONS,
  ...ACADEMY_LEVEL_3_LESSONS,
  ...ACADEMY_LEVEL_4_LESSONS,
];

export function getLessonsByLevel(levelId: AcademyLevelId): AcademyLesson[] {
  return ACADEMY_LESSONS.filter((lesson) => lesson.levelId === levelId).sort(
    (a, b) => a.order - b.order
  );
}

export function getLessonById(lessonId: string | null | undefined): AcademyLesson | null {
  if (!lessonId) return null;
  return ACADEMY_LESSONS.find((lesson) => lesson.id === lessonId) || null;
}

export function getNextLesson(currentLessonId: string): AcademyLesson | null {
  const index = ACADEMY_LESSONS.findIndex((lesson) => lesson.id === currentLessonId);
  if (index < 0 || index + 1 >= ACADEMY_LESSONS.length) return null;
  return ACADEMY_LESSONS[index + 1] || null;
}
