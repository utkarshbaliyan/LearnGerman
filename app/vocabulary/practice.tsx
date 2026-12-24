"use client";

import { useEffect, useMemo, useState } from "react";
import { Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isVocabularyReview, vocabularyCardKey, vocabularyReviewDueAt, type VocabularyProgress } from "@/app/lib/progress-sync";
import { FLASHCARD_RATINGS, flashcardOptions, flashcardInterval, type FlashcardRating } from "@/app/lib/flashcard-scheduler";
import type { VocabularyWord } from "@/app/vocabulary/model";
import {
  ambiguousVocabularyIds,
  buildVocabularyQuiz,
  startVocabularyQuiz,
  advanceVocabularyQuiz,
  vocabularyQuizPrompt,
  type VocabularyQuizCursor,
} from "@/app/vocabulary/quiz";
import { filterVocabularyByLevel, nextPracticeWord, type PracticeLevelFilter } from "@/app/vocabulary/review-queue";

type Props = {
  words: VocabularyWord[];
  /** Full word list used to spot prompts with several right answers. Defaults to `words`. */
  catalogue?: VocabularyWord[];
  progress: VocabularyProgress;
  hydrated: boolean;
  recordGuess: (word: VocabularyWord, correct: boolean) => void | Promise<void>;
  rateFlashcard: (word: VocabularyWord, rating: FlashcardRating) => void | Promise<void>;
  pronounce: (word: VocabularyWord) => void;
  compact?: boolean;
};

type PracticeQuestion = NonNullable<ReturnType<typeof buildVocabularyQuiz>> & { reviewing: boolean };

/**
 * One combined practice flow: due review words appear as recall cards, while
 * new words are multiple-choice questions. There are no separate "guess" and
 * "flashcard" boxes to choose between.
 */
export function VocabularyPractice(props: Props) {
  return <PracticeCard {...props} />;
}

function PracticeCard({ words, catalogue = words, progress, hydrated, recordGuess, rateFlashcard, pronounce, compact = false }: Props) {
  const [now, setNow] = useState(0);
  const [cursor, setCursor] = useState<VocabularyQuizCursor | null>(null);
  const [question, setQuestion] = useState<PracticeQuestion | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [ratingPending, setRatingPending] = useState(false);
  const [ratingError, setRatingError] = useState(false);
  const [lastId, setLastId] = useState<string>();
  const [guessPending, setGuessPending] = useState(false);
  const [guessError, setGuessError] = useState(false);
  const [levelFilter, setLevelFilter] = useState<PracticeLevelFilter>("all");

  const practiceLevels = useMemo(
    () => [...new Set(words.map((word) => word.level))].sort((left, right) => ["A1", "A2", "B1", "B2", "C1"].indexOf(left) - ["A1", "A2", "B1", "B2", "C1"].indexOf(right)),
    [words],
  );
  const activeWords = useMemo(
    () => (compact ? filterVocabularyByLevel(words, levelFilter) : words),
    [compact, levelFilter, words],
  );

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setNow(Date.now());
      setCursor(startVocabularyQuiz(localStorage, () => crypto.getRandomValues(new Uint32Array(1))[0]));
    });
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => { cancelAnimationFrame(frame); clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!hydrated || !cursor || !now || question) return;
    const target = nextPracticeWord(activeWords, progress, now, cursor.seed + cursor.round, lastId);
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      const built = buildVocabularyQuiz(activeWords, cursor, target);
      const reviewing = isVocabularyReview(progress, target);
      // A review card has no choices to rule out other valid answers.
      setQuestion(built ? { ...built, reviewing, ...(reviewing ? { direction: ambiguousVocabularyIds(catalogue).has(target.id) ? "de-en" : "en-de" } : {}) } : null);
    });
    return () => cancelAnimationFrame(frame);
  }, [activeWords, catalogue, cursor, hydrated, lastId, now, progress, question]);

  const reviews = activeWords.filter((word) => isVocabularyReview(progress, word));
  const due = reviews.filter((word) => vocabularyReviewDueAt(progress, word) <= now);
  const nextDue = Math.min(...reviews.map((word) => vocabularyReviewDueAt(progress, word)).filter((time) => time > now));
  const reviewing = Boolean(question?.reviewing);
  const answeredChoice = question && answer ? question.choices.find((choice) => choice.id === answer) : undefined;
  const correctAnswer = question
    ? question.direction === "en-de" ? question.word.german : vocabularyQuizPrompt(question.word)
    : "";
  const answeredCorrectly = Boolean(question && answeredChoice && (
    question.direction === "en-de"
      ? answeredChoice.german === question.word.german
      : vocabularyQuizPrompt(answeredChoice) === vocabularyQuizPrompt(question.word)
  ));
  const finished = reviewing ? revealed : Boolean(answer);
  const options = reviewing && question && revealed
    ? flashcardOptions(progress.cards?.[vocabularyCardKey(question.word)], now)
    : null;

  function next() {
    setLastId(question?.word.id);
    setQuestion(null);
    setAnswer(null);
    setRevealed(false);
    setRatingError(false);
    setGuessError(false);
    setCursor((current) => current ? advanceVocabularyQuiz(localStorage, current) : current);
  }

  async function guess(choice: VocabularyWord) {
    if (!question || answer) return;
    setAnswer(choice.id);
    const correct = question.direction === "en-de"
      ? choice.german === question.word.german
      : vocabularyQuizPrompt(choice) === vocabularyQuizPrompt(question.word);
    setGuessPending(true);
    try { await recordGuess(question.word, correct); }
    catch { setGuessError(true); }
    finally { setGuessPending(false); }
  }

  function chooseLevel(level: PracticeLevelFilter) {
    if (level === levelFilter || guessPending) return;
    setLevelFilter(level);
    setGuessError(false);
    setQuestion(null);
    setAnswer(null);
    setRevealed(false);
    setRatingError(false);
  }

  async function rate(rating: FlashcardRating) {
    if (!question || !finished || ratingPending) return;
    setRatingPending(true);
    setRatingError(false);
    try {
      await rateFlashcard(question.word, rating);
      next();
    } catch { setRatingError(true); }
    finally { setRatingPending(false); }
  }

  return <section className={`vocabulary-practice${compact ? " is-compact" : ""}`} aria-label="Practice and review">
    <div className="practice-controls">
      <div className="practice-controls-copy">
        <span className="reading-eyebrow">{compact ? "Vocabulary · Quick practice" : "Vocabulary · One practice flow"}</span>
        <h2>{compact ? "Practise a word" : "Quick quiz & review"}</h2>
        <p className="practice-description">{compact
          ? "Pick a level and answer one quick question. Due review cards come first, then new words; every word you answer comes back for review."
          : "Quiz new words and revisit due cards in the same flow. Every word you answer joins spaced review; missed words come back sooner."}</p>
        {compact && practiceLevels.length > 1 && <div className="practice-level-filter" role="group" aria-label="Practice level">
          <button type="button" className={levelFilter === "all" ? "is-active" : ""} aria-pressed={levelFilter === "all"} onClick={() => chooseLevel("all")}>All</button>
          {practiceLevels.map((level) => <button key={level} type="button" className={levelFilter === level ? "is-active" : ""} aria-pressed={levelFilter === level} onClick={() => chooseLevel(level)}>{level}</button>)}
        </div>}
      </div>
      <dl className="guess-streaks practice-stats" aria-live="polite">
        <div><dt>Current streak</dt><dd>{hydrated ? progress.guessStreak?.current ?? 0 : "—"}</dd></div>
        <div><dt>Best streak</dt><dd>{hydrated ? progress.guessStreak?.best ?? 0 : "—"}</dd></div>
        <div><dt>Due now</dt><dd>{hydrated ? due.length : "—"}</dd></div>
        <div><dt>In review</dt><dd>{hydrated ? reviews.length : "—"}</dd></div>
      </dl>
    </div>

    {!hydrated || !cursor ? <p role="status">Loading your progress…</p> : !question ? <div className="practice-empty" role="status">
      <strong>{reviews.length ? "You’re all caught up." : "You’ve practised every word in this selection."}</strong>
      {Number.isFinite(nextDue) && <p>Next review: {new Date(nextDue).toLocaleString()}.</p>}
      <p>{reviews.length
        ? "Words you have practised come back here when they are due."
        : "Change the level or topic filters, or add words to Review from the word library."}</p>
    </div> : <div className="vocabulary-quiz">
      <div className="vocabulary-quiz-heading">
        <span>{reviewing ? "Review" : "Practice"} · {question.word.level}{reviewing ? " · Recall before revealing" : ""}</span>
        <h2>{question.direction === "en-de"
          ? <>What is <strong lang="en">{vocabularyQuizPrompt(question.word)}</strong> in German?</>
          : <>What does <strong lang="de">{question.word.german}</strong> mean in English?</>}</h2>
      </div>

      {reviewing ? <div className="practice-flashcard">
        {revealed ? <strong lang={question.direction === "en-de" ? "de" : "en"}>{correctAnswer}</strong> : <Button onClick={() => setRevealed(true)}>Show answer</Button>}
      </div> : <div className="vocabulary-quiz-answers" role="group" aria-label="Choose the answer">
        {question.choices.map((choice) => <button key={choice.id} lang={question.direction === "en-de" ? "de" : "en"} disabled={Boolean(answer)}
          className={answer ? choice.id === answer
            ? answeredCorrectly ? "is-correct" : "is-wrong"
            : choice.id !== answer && (question.direction === "en-de" ? choice.german === correctAnswer : vocabularyQuizPrompt(choice) === correctAnswer) ? "is-correct" : ""
            : ""}
          onClick={() => void guess(choice)}>{question.direction === "en-de" ? choice.german : vocabularyQuizPrompt(choice)}</button>)}
      </div>}

      {finished && <div className="practice-feedback">
        <p role="status">{reviewing
          ? "The answer is shown. Rate how well you remembered it."
          : answeredCorrectly
            ? "Correct. You’ll see it again soon to check it stuck."
            : `The answer is ${correctAnswer}. It will come back in a minute.`}</p>
        <div className="practice-actions">
          <Button variant="outline" onClick={() => pronounce(question.word)}><Volume2 /> Listen</Button>
          {!reviewing && <Button disabled={guessPending} onClick={next}>Next word</Button>}
        </div>
        {options && <div className="practice-ratings" role="group" aria-label="Rate your recall">
          {FLASHCARD_RATINGS.map(({ rating, label, hint }) => <Button variant="outline" key={rating} title={hint} disabled={ratingPending} onClick={() => void rate(rating)}>
            <span>{label}</span><small>{flashcardInterval(options[rating].card.due.getTime(), now)}</small>
          </Button>)}
        </div>}
        {guessError && <p role="alert">This answer could not be saved. Check that browser storage is enabled.</p>}
        {ratingError && <p role="alert">Could not update this card. Please try again.</p>}
      </div>}
    </div>}
  </section>;
}
