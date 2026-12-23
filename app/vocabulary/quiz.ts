import {
  vocabularyWordClass,
  type VocabularyWord,
} from "@/app/vocabulary/model";

export const VOCABULARY_QUIZ_STORAGE_KEY = "leselaut:vocabulary-quiz:v1";

export type VocabularyQuizCursor = {
  seed: number;
  round: number;
};

type QuizStorage = Pick<Storage, "getItem" | "setItem">;

function positiveModulo(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor;
}

function isCursor(value: unknown): value is VocabularyQuizCursor {
  if (!value || typeof value !== "object") return false;
  const cursor = value as Partial<VocabularyQuizCursor>;
  return Number.isSafeInteger(cursor.seed) && Number.isSafeInteger(cursor.round) && cursor.round! >= 0;
}

function saveCursor(storage: QuizStorage, cursor: VocabularyQuizCursor) {
  storage.setItem(VOCABULARY_QUIZ_STORAGE_KEY, JSON.stringify(cursor));
  return cursor;
}

/**
 * The catalogue stores rich glosses ("regard, aspect, respect" or
 * "prime minister (of a state; federal state)"). A quiz prompt should show the
 * first, usable meaning rather than the whole dictionary entry.
 */
export function vocabularyQuizPrompt(word: Pick<VocabularyWord, "english">) {
  const text = word.english.trim();
  if (!text) return text;
  // Some C1 entries lead with a qualifier, e.g. "(female) blue one", or put a
  // parenthetical inside the phrase, e.g. "to (have a) look". Drop those
  // qualifiers before taking the first meaning so the prompt reads naturally.
  const withoutQualifier = text.replace(/\([^)]*\)/gu, " ").replace(/\s+/gu, " ").trim() || text;
  const primary = withoutQualifier.split(/\s*(?:;|\/|,|:|\(|\))\s*/u)[0]?.trim();
  return (primary || withoutQualifier).replace(/[.;:,]+$/u, "").trim() || withoutQualifier;
}

function promptKey(word: Pick<VocabularyWord, "english">) {
  return vocabularyQuizPrompt(word).toLocaleLowerCase("en").replace(/\s+/gu, " ");
}

function germanKey(word: Pick<VocabularyWord, "german">) {
  return word.german.trim().toLocaleLowerCase("de").replace(/\s+/gu, " ");
}

export function startVocabularyQuiz(storage: QuizStorage, createSeed: () => number): VocabularyQuizCursor {
  try {
    const stored = JSON.parse(storage.getItem(VOCABULARY_QUIZ_STORAGE_KEY) ?? "null") as unknown;
    if (isCursor(stored)) return saveCursor(storage, { ...stored, round: stored.round + 1 });
  } catch {
    // Replace malformed device-local quiz state with a fresh cursor.
  }

  return saveCursor(storage, { seed: Math.abs(Math.trunc(createSeed())), round: 0 });
}

export function advanceVocabularyQuiz(storage: QuizStorage, cursor: VocabularyQuizCursor) {
  return saveCursor(storage, { ...cursor, round: cursor.round + 1 });
}

const ambiguousIdsByCatalogue = new WeakMap<object, Set<string>>();

/** Words whose English prompt also fits another word, e.g. "at" for an, um and bei. */
export function ambiguousVocabularyIds(catalogue: VocabularyWord[]): Set<string> {
  let ids = ambiguousIdsByCatalogue.get(catalogue);
  if (!ids) {
    ids = new Set(vocabularyQuizPromptDuplicates(catalogue).flat().map((word) => word.id));
    ambiguousIdsByCatalogue.set(catalogue, ids);
  }
  return ids;
}

export type VocabularyQuizDirection = "en-de" | "de-en";

export function buildVocabularyQuiz(words: VocabularyWord[], cursor: VocabularyQuizCursor, target?: VocabularyWord) {
  if (!words.length) return null;

  const word = target ?? words[positiveModulo(cursor.seed + cursor.round * 47, words.length)];
  const targetPrompt = promptKey(word);
  const promptCounts = new Map<string, number>();
  for (const candidate of words) promptCounts.set(promptKey(candidate), (promptCounts.get(promptKey(candidate)) ?? 0) + 1);
  // If two words share an English gloss ("an", "um" and "bei" can all be
  // "at"), an English-to-German prompt has more than one right answer. Ask the
  // reverse direction for those words so every catalogue entry gets a fair,
  // unambiguous question.
  const direction: VocabularyQuizDirection = (promptCounts.get(targetPrompt) ?? 0) > 1 ? "de-en" : "en-de";
  const choices = [word];
  const seenGerman = new Set([germanKey(word)]);
  const seenPrompt = new Set([targetPrompt]);
  const wordClass = vocabularyWordClass(word);

  // Try the closest, most useful distractors first, then widen the pool. A
  // distractor is never another valid answer: both the German word and its
  // visible English prompt must be different from every choice already shown.
  const pools = [
    words.filter((candidate) => candidate.id !== word.id && candidate.category === word.category && vocabularyWordClass(candidate) === wordClass),
    words.filter((candidate) => candidate.id !== word.id && vocabularyWordClass(candidate) === wordClass),
    words.filter((candidate) => candidate.id !== word.id && candidate.level === word.level),
    words,
  ];

  for (const pool of pools) {
    for (let offset = 0; choices.length < 4 && offset < pool.length; offset += 1) {
      const index = positiveModulo(cursor.seed * 31 + cursor.round * 17 + offset, pool.length);
      const candidate = pool[index];
      const candidateGerman = germanKey(candidate);
      const candidatePrompt = promptKey(candidate);
      if (seenGerman.has(candidateGerman) || seenPrompt.has(candidatePrompt)) continue;
      seenGerman.add(candidateGerman);
      seenPrompt.add(candidatePrompt);
      choices.push(candidate);
    }
    if (choices.length >= 4) break;
  }

  const rotation = positiveModulo(cursor.seed + cursor.round, choices.length);
  return { word, direction, choices: [...choices.slice(rotation), ...choices.slice(0, rotation)] };
}

export type VocabularyQuizIssue = {
  wordId: string;
  german: string;
  english: string;
  issue: string;
};

/**
 * Fast catalogue-wide check used by the audit script and tests. Every prompt is
 * inspected; generated choice sets are sampled deterministically because each
 * full question scans the catalogue for distractors.
 */
export function auditVocabularyQuiz(words: VocabularyWord[], sampleSize = 240): VocabularyQuizIssue[] {
  const issues: VocabularyQuizIssue[] = [];
  const add = (word: VocabularyWord, issue: string) => issues.push({ wordId: word.id, german: word.german, english: word.english, issue });

  for (const word of words) {
    const prompt = vocabularyQuizPrompt(word);
    if (!prompt) add(word, "Empty English prompt");
    else if (/[;/,()]/u.test(prompt)) add(word, `Prompt still contains a separator: ${prompt}`);
  }

  const step = Math.max(1, Math.floor(words.length / Math.max(1, sampleSize)));
  for (let index = 0; index < words.length; index += step) {
    const word = words[index];
    const question = buildVocabularyQuiz(words, { seed: 7919, round: index }, word);
    if (!question) {
      add(word, "No question could be built");
      continue;
    }
    if (question.word.id !== word.id) add(word, "Question target changed");
    if (question.choices.length !== Math.min(4, words.length)) add(word, `Expected 4 choices, found ${question.choices.length}`);
    if (new Set(question.choices.map(germanKey)).size !== question.choices.length) add(word, "Duplicate German choice");
    const targetPrompt = promptKey(word);
    if (question.direction === "de-en") {
      if (question.choices.filter((choice) => promptKey(choice) === targetPrompt).length !== 1) add(word, "Reverse answer is missing or repeated");
    } else if (question.choices.filter((choice) => germanKey(choice) === germanKey(word)).length !== 1) {
      add(word, "Target answer is missing or repeated");
    }
    if (question.choices.some((choice) => choice.id !== word.id && promptKey(choice) === targetPrompt)) add(word, "A distractor is also a valid answer");
  }

  return issues;
}

export function vocabularyQuizPromptDuplicates(words: VocabularyWord[]) {
  const groups = new Map<string, VocabularyWord[]>();
  for (const word of words) {
    const key = promptKey(word);
    const group = groups.get(key);
    if (group) group.push(word);
    else groups.set(key, [word]);
  }
  return [...groups.values()].filter((group) => group.length > 1);
}
