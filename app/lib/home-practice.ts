import { ALL_VOCABULARY, vocabularyWordClass, type VocabularyWord } from "@/app/vocabulary/data";
import { ambiguousVocabularyIds, vocabularyQuizPrompt } from "@/app/vocabulary/quiz";

const PRACTICE_LEVELS = ["A1", "A2", "B1"] as const;
const PRACTICE_CLASSES = new Set(["noun", "verb", "adjective", "adverb"]);
const PER_LEVEL = { A1: 20, A2: 16, B1: 12 } as const;

/**
 * A small, stable, hand-quality slice of the catalogue for the home-page quiz.
 * Prompts are clean single meanings and unique, so the sample is quick to load
 * and every question reads naturally.
 */
export function homePracticeWords(): VocabularyWord[] {
  const seen = new Set<string>();
  // Review cards have no answer choices, so a prompt must fit one word only.
  const ambiguous = ambiguousVocabularyIds(ALL_VOCABULARY);
  const byLevel = new Map<string, VocabularyWord[]>();
  for (const word of ALL_VOCABULARY) {
    if (!(PRACTICE_LEVELS as readonly string[]).includes(word.level)) continue;
    if (!PRACTICE_CLASSES.has(vocabularyWordClass(word))) continue;
    if (ambiguous.has(word.id)) continue;
    const prompt = vocabularyQuizPrompt(word);
    if (prompt.length < 2 || prompt.length > 26) continue;
    if (/[;/,()]/u.test(prompt)) continue;
    const key = prompt.toLocaleLowerCase("en");
    if (seen.has(key)) continue;
    seen.add(key);
    const list = byLevel.get(word.level) ?? [];
    list.push(word);
    byLevel.set(word.level, list);
  }

  const picked: VocabularyWord[] = [];
  for (const level of PRACTICE_LEVELS) {
    const list = byLevel.get(level) ?? [];
    const target = PER_LEVEL[level];
    const step = Math.max(1, Math.floor(list.length / target));
    for (let index = 0; index < list.length && picked.filter((word) => word.level === level).length < target; index += step) {
      picked.push(list[index]);
    }
  }
  return picked;
}
