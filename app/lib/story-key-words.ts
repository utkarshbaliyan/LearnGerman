export type StoryKeyWord = { german: string; english: string };

const WORD = /[\p{L}]+(?:[-’'][\p{L}]+)*/gu;
// Pronouns and articles change with case, so a single English meaning would mislead.
const FUNCTION_WORD = /^(?:ihr|sein|mein|dein|unser|eur|dies|jed|jen|welch|kein|ein|all|ander)(?:e|er|es|en|em)?$/;
const glossKey = (word: string) => word.toLowerCase().replace(/[^a-zäöüßé]/g, '');

/**
 * Words worth learning from a story, in reading order, as they appear in the text.
 * Sentence-initial words are skipped: their capital letter would look like a noun's.
 * Short function words and names (which have no gloss, or gloss to themselves) are left out.
 */
export function storyKeyWords(text: string, glosses: Record<string, string>, limit = 14): StoryKeyWord[] {
  const found = new Map<string, StoryKeyWord>(), meanings = new Set<string>();
  for (const match of text.matchAll(WORD)) {
    const german = match[0], key = glossKey(german), english = glosses[key];
    if (!english || german.length < 5 || FUNCTION_WORD.test(key) || found.has(key) || meanings.has(english.toLowerCase())) continue;
    if (english.toLowerCase() === german.toLowerCase()) continue;
    if (/(?:^|[.!?:…„“"»«\n–—])[\s„“"»«]*$/u.test(text.slice(0, match.index))) continue;
    found.set(key, { german, english });
    meanings.add(english.toLowerCase());
  }
  const words = [...found.values()];
  if (words.length <= limit) return words;
  // Spread the choice over the whole story instead of taking only its opening lines.
  return Array.from({ length: limit }, (_, i) => words[Math.floor(i * words.length / limit)]);
}
