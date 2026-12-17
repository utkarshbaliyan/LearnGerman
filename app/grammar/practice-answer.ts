export function joinGrammarTokens(tokens: string[]) {
  return tokens.join(" ").replace(/\s+([,.;:!?])/g, "$1");
}

function normalizeGrammarText(text: string, caseSensitive = false) {
  const cleaned = text.trim().replace(/\s+([,.;:!?])/g, "$1").replace(/[.!?]+$/g, "").replace(/\s+/g, " ");
  return caseSensitive ? cleaned : cleaned.toLocaleLowerCase("de");
}

function foldGermanSpelling(text: string) {
  return normalizeGrammarText(text)
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss");
}

export function acceptsGrammarAnswer(answer: string | string[], value: string, caseSensitive = false) {
  const normalize = (text: string) => normalizeGrammarText(text, caseSensitive);
  return (Array.isArray(answer) ? answer : [answer]).some(item => normalize(item) === normalize(value));
}

/** True when an answer is wrong only by umlaut or ß/ss spelling (for example fur vs. für). */
export function grammarAnswerNearMiss(answer: string | string[], value: string) {
  const foldedValue = foldGermanSpelling(value);
  return (Array.isArray(answer) ? answer : [answer]).some(item => foldGermanSpelling(item) === foldedValue);
}
