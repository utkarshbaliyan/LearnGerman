import { isVocabularyLearned, isVocabularyReview, vocabularyReviewDueAt, type VocabularyProgress } from "@/app/lib/progress-sync";
import type { VocabularyWord } from "@/app/vocabulary/model";

export function vocabularyGuessQueue(words: VocabularyWord[], progress: VocabularyProgress) {
  return words.filter((word) => !isVocabularyLearned(progress, word) && !isVocabularyReview(progress, word));
}

/**
 * Pick the next word for the combined flow. Any due card is shown before a new
 * word, longest overdue first. `offset` only varies which new word comes up.
 */
export function nextPracticeWord(words: VocabularyWord[], progress: VocabularyProgress, now: number, offset: number, lastId?: string): VocabularyWord | undefined {
  const due = vocabularyPracticeQueue(words, progress, now, true);
  const fresh = vocabularyGuessQueue(words, progress);
  const freshOthers = fresh.filter((word) => word.id !== lastId);
  return due.find((word) => word.id !== lastId)
    ?? (freshOthers.length ? freshOthers[offset % freshOthers.length] : undefined)
    ?? due[0] ?? fresh[0];
}

export function vocabularyPracticeQueue(words: VocabularyWord[], progress: VocabularyProgress, now: number, reviewOnly: boolean, lastId?: string) {
  const due = words.filter((word) => vocabularyReviewDueAt(progress, word) <= now)
    .sort((a, b) => vocabularyReviewDueAt(progress, a) - vocabularyReviewDueAt(progress, b));
  const candidates = due.length || reviewOnly ? due
    : words.filter((word) => !isVocabularyLearned(progress, word) && !isVocabularyReview(progress, word));
  const others = candidates.filter((word) => word.id !== lastId);
  return others.length ? others : candidates;
}

export type PracticeLevelFilter = "all" | VocabularyWord["level"];

/** Restrict the quick-practice pool to one CEFR level, preserving catalogue order. */
export function filterVocabularyByLevel(words: VocabularyWord[], level: PracticeLevelFilter) {
  return level === "all" ? words : words.filter((word) => word.level === level);
}
