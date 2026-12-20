import { isVocabularyLearned, isVocabularyReview, vocabularyReviewDueAt, type VocabularyProgress } from "@/app/lib/progress-sync";
import type { VocabularyWord } from "@/app/vocabulary/data";

export function vocabularyGuessQueue(words: VocabularyWord[], progress: VocabularyProgress) {
  return words.filter((word) => !isVocabularyLearned(progress, word) && !isVocabularyReview(progress, word));
}

/** One queue for the combined flow: due review cards first, then new words. */
export function vocabularyCombinedQueue(words: VocabularyWord[], progress: VocabularyProgress, now: number, lastId?: string) {
  const due = words.filter((word) => vocabularyReviewDueAt(progress, word) <= now)
    .sort((a, b) => vocabularyReviewDueAt(progress, a) - vocabularyReviewDueAt(progress, b));
  const fresh = vocabularyGuessQueue(words, progress);
  const queue = [...due, ...fresh];
  const others = queue.filter((word) => word.id !== lastId);
  return others.length ? others : queue;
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
