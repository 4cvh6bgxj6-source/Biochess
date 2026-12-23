import { ACADEMY_LESSONS } from './academy-curriculum';
import { ACADEMY_LEVELS, type AcademyProgressState } from './academy-types';
import { DAILY_PUZZLES } from './puzzles';
import type { PlayerSummary, PublicProfileStats, SavedGameReview, SolvedPuzzleRecord } from './types';

export function computeAcademyProgressSummary(progress: AcademyProgressState): {
  levelTitle: string;
  levelOrder: number;
  lessonsCompleted: number;
  lessonsTotal: number;
  stepsCompleted: number;
  stepsTotal: number;
  overallPct: number;
} {
  const completedSet = new Set(progress.completedLessonIds || []);
  const lessonsTotal = ACADEMY_LESSONS.length;
  let lessonsCompleted = 0;
  let stepsTotal = 0;
  let stepsCompleted = 0;
  let highestCompletedOrder = 0;

  const levelMap = new Map(ACADEMY_LEVELS.map((l) => [l.id, l]));

  for (const lesson of ACADEMY_LESSONS) {
    const lessonStepCount = Array.isArray(lesson.steps) ? lesson.steps.length : 0;
    stepsTotal += lessonStepCount;
    if (completedSet.has(lesson.id)) {
      lessonsCompleted += 1;
      stepsCompleted += lessonStepCount;
      const meta = levelMap.get(lesson.levelId);
      if (meta && meta.order > highestCompletedOrder) {
        highestCompletedOrder = meta.order;
      }
    }
  }

  // Highest level unlocked/reached (defaults to Level 1 if none completed yet)
  const reachedOrder = Math.max(1, Math.min(ACADEMY_LEVELS.length, highestCompletedOrder || 1));
  const reachedMeta =
    ACADEMY_LEVELS.find((l) => l.order === reachedOrder) || ACADEMY_LEVELS[0];

  const overallPct =
    stepsTotal > 0 ? Math.round((stepsCompleted / stepsTotal) * 100) : 0;

  return {
    levelTitle: reachedMeta?.title || 'Livello 1',
    levelOrder: reachedOrder,
    lessonsCompleted,
    lessonsTotal,
    stepsCompleted,
    stepsTotal,
    overallPct,
  };
}

export function computePublicProfileStats(params: {
  uid: string;
  profile: PlayerSummary;
  reviews: SavedGameReview[];
  solvedPuzzles: SolvedPuzzleRecord[];
  academyProgress: AcademyProgressState;
}): PublicProfileStats {
  const { uid, profile, reviews, solvedPuzzles, academyProgress } = params;

  // Deduplicate reviews by id so moves are never double-counted
  const uniqueReviews = new Map<string, SavedGameReview>();
  for (const r of reviews) {
    if (r?.id) uniqueReviews.set(r.id, r);
  }
  const dedupedReviews = Array.from(uniqueReviews.values());

  let accSum = 0;
  let openSum = 0;
  let midSum = 0;
  let endSum = 0;
  let brilliantCount = 0;
  let greatCount = 0;
  let bestCount = 0;
  let excellentCount = 0;
  let goodCount = 0;
  let trickyCount = 0;
  let inaccuracyCount = 0;
  let mistakeCount = 0;
  let blunderCount = 0;
  let hasSplitQualityCounts = false;

  for (const r of dedupedReviews) {
    accSum += r.accuracyPct || 0;
    openSum += r.openingAcc || 0;
    midSum += r.middlegameAcc || 0;
    endSum += r.endgameAcc || 0;
    brilliantCount += r.brilliantCount || 0;
    greatCount += r.greatCount || 0;
    goodCount += r.goodCount || 0;
    inaccuracyCount += r.inaccuracyCount || 0;
    mistakeCount += r.mistakeCount || 0;
    blunderCount += r.blunderCount || 0;
    if (
      typeof r.bestCount === 'number' ||
      typeof r.excellentCount === 'number' ||
      typeof r.trickyCount === 'number'
    ) {
      hasSplitQualityCounts = true;
      bestCount += r.bestCount || 0;
      excellentCount += r.excellentCount || 0;
      trickyCount += r.trickyCount || 0;
    }
  }

  const rCount = dedupedReviews.length;

  // Deduplicate puzzles by puzzleId
  const uniquePuzzles = new Map<string, SolvedPuzzleRecord>();
  for (const p of solvedPuzzles) {
    if (p?.puzzleId) uniquePuzzles.set(p.puzzleId, p);
  }
  const puzzleArr = Array.from(uniquePuzzles.values());
  const puzzlesSolvedCount = puzzleArr.length;
  const puzzlesFirstTryCount = puzzleArr.filter((p) => (p.attempts || 1) <= 1).length;
  const puzzlesTotalAttempts = puzzleArr.reduce((s, p) => s + Math.max(1, p.attempts || 1), 0);

  const academy = computeAcademyProgressSummary(academyProgress);
  const peakElo = Math.max(profile.elo, profile.peakElo || profile.elo);

  return {
    uid,
    peakElo: Math.max(100, Math.min(10000, Math.round(peakElo))),
    reviewsCount: rCount,
    avgAccuracyPct: rCount > 0 ? Math.round(accSum / rCount) : 0,
    openingAcc: rCount > 0 ? Math.round(openSum / rCount) : 0,
    middlegameAcc: rCount > 0 ? Math.round(midSum / rCount) : 0,
    endgameAcc: rCount > 0 ? Math.round(endSum / rCount) : 0,
    brilliantCount,
    greatCount,
    bestCount,
    excellentCount,
    goodCount,
    trickyCount,
    inaccuracyCount,
    mistakeCount,
    blunderCount,
    hasSplitQualityCounts,
    puzzlesSolvedCount,
    puzzlesTotalCount: DAILY_PUZZLES.length,
    puzzlesFirstTryCount,
    puzzlesTotalAttempts,
    academyLevelTitle: academy.levelTitle,
    academyLevelOrder: academy.levelOrder,
    academyLessonsCompleted: academy.lessonsCompleted,
    academyLessonsTotal: academy.lessonsTotal,
    academyStepsCompleted: academy.stepsCompleted,
    academyStepsTotal: academy.stepsTotal,
    updatedAtMs: Date.now(),
  };
}
