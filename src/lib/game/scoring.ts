import type { QuestionRecord } from "./types";
import { getRevealedTileCount } from "./reveal-order";

export interface GradeAnswerParams {
  question: QuestionRecord;
  selectedOptionIds: string[];
  responseTimeMs: number;
  currentStreak: number;
}

export interface GradeAnswerOutput {
  isCorrect: boolean;
  pointsAwarded: number;
  correctOptionIds: string[];
  tilesRemaining: number | null;
  newStreak: number;
}

export function gradeAnswer({
  question,
  selectedOptionIds,
  responseTimeMs,
  currentStreak,
}: GradeAnswerParams): GradeAnswerOutput {
  const cfg = question.config as {
    options?: Array<{ id: string; text: string; isCorrect: boolean }>;
    partialCredit?: boolean;
    gridSize?: 3 | 4 | 5;
  };

  const options = cfg.options ?? [];
  const correctOptionIds = options.filter((o) => o.isCorrect).map((o) => o.id);
  const correctSet = new Set(correctOptionIds);
  const uniqueSelected = Array.from(new Set(selectedOptionIds));

  const timeLimitMs = Math.max(1000, question.time_limit * 1000);
  const clampedElapsed = Math.min(timeLimitMs, Math.max(0, responseTimeMs));
  // Speed factor from 0.50 (answered at last instant) to 1.00 (answered immediately)
  const speedFactor = 0.5 + 0.5 * (1 - clampedElapsed / timeLimitMs);

  let isCorrect = false;
  let accuracyRatio = 0;

  if (question.type === "multi_select") {
    const selectedCorrect = uniqueSelected.filter((id) => correctSet.has(id)).length;
    const selectedWrong = uniqueSelected.filter((id) => !correctSet.has(id)).length;

    if (selectedCorrect === correctSet.size && selectedWrong === 0 && correctSet.size > 0) {
      isCorrect = true;
      accuracyRatio = 1;
    } else if (cfg.partialCredit && selectedCorrect > 0 && selectedWrong === 0) {
      // Partial credit when player picked subset of correct answers with zero wrong picks
      isCorrect = false;
      accuracyRatio = (selectedCorrect / Math.max(1, correctSet.size)) * 0.65;
    }
  } else {
    const picked = uniqueSelected[0];
    if (picked && correctSet.has(picked)) {
      isCorrect = true;
      accuracyRatio = 1;
    }
  }

  // Tile bonus for image_reveal: earlier guesses with more hidden tiles earn higher points
  let tilesRemaining: number | null = null;
  let tileMultiplier = 1;
  if (question.type === "image_reveal") {
    const gridSize = cfg.gridSize ?? 4;
    const totalTiles = gridSize * gridSize;
    const revealed = getRevealedTileCount(clampedElapsed, question.time_limit, totalTiles);
    tilesRemaining = Math.max(0, totalTiles - revealed);
    // Up to +30% extra bonus when guessing while most tiles are still hidden
    tileMultiplier = 1 + 0.3 * (tilesRemaining / totalTiles);
  }

  const newStreak = isCorrect ? currentStreak + 1 : 0;
  // Streak bonus: +100 per consecutive streak starting from streak 2, capped at +400
  const streakBonus = isCorrect && newStreak >= 2 ? Math.min(400, (newStreak - 1) * 100) : 0;

  const baseAward =
    accuracyRatio > 0
      ? Math.round(question.points * accuracyRatio * speedFactor * tileMultiplier)
      : 0;

  const pointsAwarded = baseAward > 0 ? baseAward + streakBonus : 0;

  return {
    isCorrect,
    pointsAwarded,
    correctOptionIds,
    tilesRemaining,
    newStreak,
  };
}
