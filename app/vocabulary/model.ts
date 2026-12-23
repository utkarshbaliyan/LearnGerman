// Vocabulary types, labels and classification without the word lists, so pages can use them
// before (or without) downloading the full catalogue in data.ts.

export const VOCABULARY_CATEGORIES = [
  "Grundlagen & Kommunikation",
  "Familie & Menschen",
  "Zuhause & Wohnen",
  "Essen & Trinken",
  "Einkaufen & Kleidung",
  "Schule & Lernen",
  "Arbeit & Beruf",
  "Stadt & Verkehr",
  "Reisen & Unterkunft",
  "Gesundheit & Körper",
  "Freizeit, Kultur & Sport",
  "Natur, Wetter & Umwelt",
  "Zeit, Zahlen & Mengen",
  "Medien & Digitales",
  "Dienstleistungen & Behörden",
  "Verben",
  "Adjektive & Adverbien",
] as const;

export type VocabularyCategory = (typeof VOCABULARY_CATEGORIES)[number];

export type VocabularyWord = {
  id: string;
  english: string;
  german: string;
  category: VocabularyCategory;
  level: "A1" | "A2" | "B1" | "B2" | "C1";
  sourceUrl?: string;
  progressByHeadword?: boolean;
  wordClass?: VocabularyWordClass;
  progressAliases?: { id: string; german: string; english: string }[];
};

export const VOCABULARY_WORD_CLASSES = [
  "noun",
  "pronoun",
  "verb",
  "adjective",
  "adverb",
  "preposition",
  "conjunction",
  "number-time",
  "phrase-other",
] as const;

export type VocabularyWordClass = (typeof VOCABULARY_WORD_CLASSES)[number];

export const VOCABULARY_WORD_CLASS_LABELS: Record<VocabularyWordClass, string> = {
  noun: "Nouns",
  pronoun: "Pronouns",
  verb: "Verbs",
  adjective: "Adjectives",
  adverb: "Adverbs",
  preposition: "Prepositions",
  conjunction: "Conjunctions",
  "number-time": "Numbers & time",
  "phrase-other": "Other words",
};

export const VOCABULARY_VERB_TYPES = ["modal", "separable", "reflexive", "strong-irregular", "regular-other"] as const;
export type VocabularyVerbType = (typeof VOCABULARY_VERB_TYPES)[number];

export const VOCABULARY_VERB_TYPE_LABELS: Record<VocabularyVerbType, string> = {
  modal: "Modal verbs",
  separable: "Separable verbs",
  reflexive: "Reflexive verbs",
  "strong-irregular": "Strong & irregular",
  "regular-other": "Regular & other",
};

const PRONOUN_WORDS = new Set([
  "alle", "beide", "dein", "deine", "du", "einander", "er", "es", "etwas", "ich", "ihr", "ihre", "ihm", "ihnen",
  "jemand", "jeder", "jede", "jedem", "jeden", "man", "mein", "meine", "niemand", "nichts", "sie", "uns", "unser",
  "unsere", "was", "welche", "wer", "wir",
]);

export const PREPOSITION_WORDS = new Set([
  "an", "auf", "aus", "bei", "bis", "durch", "für", "gegen", "hinter", "in", "mit", "nach", "neben", "ohne", "seit",
  "über", "um", "unter", "von", "vor", "während", "wegen", "zu", "zwischen",
]);

const CONJUNCTION_WORDS = new Set([
  "aber", "als", "bevor", "bis", "da", "damit", "dass", "denn", "falls", "nachdem", "ob", "obwohl", "oder", "seitdem",
  "sobald", "sondern", "und", "während", "weil", "wenn", "wohingegen",
]);

const MODAL_VERB_FORMS = new Set([
  "dürfen", "darf", "durfte", "können", "kann", "konnte", "mögen", "mag", "möchte", "müssen", "muss", "musst", "musste",
  "sollen", "soll", "sollte", "wollen", "will", "wollte",
]);

const STRONG_IRREGULAR_VERBS = new Set([
  "beginnen", "begann", "bleiben", "blieb", "bringen", "brachte", "denken", "dachte", "essen", "fahren", "finden", "fand",
  "geben", "gehen", "ging", "haben", "heißen", "helfen", "kommen", "kam", "kennen", "kannte", "lesen", "liegen", "nehmen",
  "rufen", "sah", "schlafen", "schreiben", "schrieb", "sehen", "sein", "sprechen", "sprach", "stehen", "tragen", "treffen",
  "tun", "werden", "wissen", "ziehen",
]);

const SEPARABLE_PREFIXES = [
  "ab", "an", "auf", "aus", "bei", "ein", "fest", "fort", "her", "hin", "los", "mit", "nach", "statt", "teil", "vor",
  "weg", "weiter", "wieder", "zu", "zurück", "zusammen",
];

const ADVERB_ENGLISH_PREFIXES = [
  "afterwards", "apparently", "at first", "at least", "at most", "at the same time", "basically", "consequently", "currently",
  "especially", "eventually", "first", "for this reason", "furthermore", "however", "in any case", "in comparison", "in contrast",
  "in general", "in practice", "in the long run", "in the meantime", "lastly", "moreover", "nevertheless", "on average",
  "otherwise", "partly", "probably", "regardless", "relatively", "therefore", "ultimately", "under no circumstances",
];

const GENERATED_VERB_ADVERBS = "erfolgreich|selbstständig|konsequent";
const GENERATED_VERB_SUFFIXES = "regelmäßig|gemeinsam|sorgfältig|in der praxis";

export function containsGermanInfinitive(german: string) {
  return german
    .toLowerCase()
    .split(/[^a-zäöüß]+/)
    .some((token) => token === "sein" || token === "tun" || /(?:en|eln|ern)$/.test(token));
}

export function vocabularyVerbLemmaKey(word: VocabularyWord) {
  return word.german
    .toLowerCase()
    .trim()
    .replace(new RegExp(`^sich\\s+(?:${GENERATED_VERB_ADVERBS})\\s+`), "sich ")
    .replace(new RegExp(`^(?:${GENERATED_VERB_ADVERBS})\\s+`), "")
    .replace(new RegExp(`\\s+(?:${GENERATED_VERB_SUFFIXES})$`), "")
    .replace(/\s+/g, " ");
}

function verbHeadword(word: VocabularyWord) {
  return word.german
    .toLowerCase()
    .replace(/^(erfolgreich|selbstständig|konsequent)\s+/, "")
    .replace(/\s+(gemeinsam|sorgfältig|in der praxis)$/, "")
    .replace(/^sich\s+/, "")
    .split(/\s+/)[0];
}

export function vocabularyWordClass(word: VocabularyWord): VocabularyWordClass {
  if (word.wordClass) return word.wordClass;
  const german = word.german.toLowerCase().split(",")[0].trim();
  const english = word.english.toLowerCase();
  if (word.category === "Verben") return "verb";
  if (PRONOUN_WORDS.has(german)) return "pronoun";
  if (PREPOSITION_WORDS.has(german)) return "preposition";
  if (CONJUNCTION_WORDS.has(german)) return "conjunction";
  if (english.startsWith("to ") && containsGermanInfinitive(german)) return "verb";
  if (/^(der|die|das|der\/die|die\/der)\s/.test(german) || /^[A-ZÄÖÜ][A-Za-zÄÖÜäöüß-]*$/.test(word.german)) return "noun";
  if (word.category === "Adjektive & Adverbien") {
    if (english.endsWith("ly") || ADVERB_ENGLISH_PREFIXES.some((prefix) => english.startsWith(prefix))) return "adverb";
    return "adjective";
  }
  if (word.category === "Zeit, Zahlen & Mengen") return "number-time";
  return "phrase-other";
}

export function vocabularyVerbType(word: VocabularyWord): VocabularyVerbType | null {
  if (vocabularyWordClass(word) !== "verb") return null;
  const german = word.german.toLowerCase();
  const headword = verbHeadword(word);
  if (MODAL_VERB_FORMS.has(headword)) return "modal";
  if (german.includes("sich ")) return "reflexive";
  if (SEPARABLE_PREFIXES.some((prefix) => headword.startsWith(prefix) && headword.length > prefix.length + 3)) return "separable";
  if (STRONG_IRREGULAR_VERBS.has(headword)) return "strong-irregular";
  return "regular-other";
}
