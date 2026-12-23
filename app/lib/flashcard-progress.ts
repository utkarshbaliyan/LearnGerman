import { flashcardOptions, serializeFlashcard } from "./flashcard-scheduler";
import type { FlashcardRating } from "./flashcard-memory";
import { vocabularyCardKey, setVocabularyStatus, readVocabularyRecalls, readGuessStreak, type VocabularyProgress, type VocabularyIdentity, type VocabularyRecallAttempt } from "./progress-sync";
export function rateVocabularyFlashcard(current: VocabularyProgress, word: VocabularyIdentity, rating: FlashcardRating, now = Date.now(), recall?: VocabularyRecallAttempt): VocabularyProgress {
  if (![1, 2, 3, 4].includes(rating)) throw new Error("Invalid flashcard rating.");
  const key = vocabularyCardKey(word);
  const card = flashcardOptions(current.cards?.[key], now)[rating].card;
  const next = setVocabularyStatus(current, word, "review", now);
  if (recall && (!readVocabularyRecalls({ [recall.id]: recall })[recall.id] || recall.key !== key)) throw new Error('Invalid recall record.');
  return { ...next, ...(recall ? { recalls: readVocabularyRecalls({ ...next.recalls, [recall.id]: recall }) } : {}), cards: { ...next.cards, [key]: { ...next.cards![key], dueAt: card.due.getTime(),
    intervalMinutes: (card.due.getTime() - now) / 60000, memory: serializeFlashcard(card) } } };
}

/**
 * A multiple-choice answer introduces a word; it never proves the word is known.
 * Right or wrong, the word joins spaced review: a correct answer is rated Good,
 * a miss Again. The first answer to a new word counts once towards the daily goal.
 */
export function recordVocabularyGuess(current: VocabularyProgress, word: VocabularyIdentity, correct: boolean, now = Date.now()): VocabularyProgress {
  const next = rateVocabularyFlashcard(current, word, correct ? 3 : 1, now);
  const key = vocabularyCardKey(word), card = next.cards![key];
  const previous = readGuessStreak(current.guessStreak) ?? { current: 0, best: 0, updatedAt: 0 };
  const streak = correct ? previous.current + 1 : 0;
  return { ...next, cards: { ...next.cards, [key]: { ...card, firstLearned: card.firstLearned ?? { key, at: now } } },
    guessStreak: { current: streak, best: Math.max(previous.best, streak), updatedAt: Math.max(now, previous.updatedAt + 1) } };
}
