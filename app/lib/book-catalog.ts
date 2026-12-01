import { A1_BOOK_ID } from './book-bookmark';
import { A2_BOOK_INFO, A2_BOOK_PATH } from './a2-book-info';
import { B1_BOOK_INFO, B1_BOOK_PATH } from './b1-book-info';
import { absoluteUrl, organization } from './seo';

export type BookCatalogEntry = {
  id: string;
  level: 'A1' | 'A2' | 'B1';
  title: string;
  englishTitle: string;
  path: string;
  artKind: 'home' | 'technology' | 'work';
  hook: string;
  synopsis: string;
  metaDescription: string;
  readerGuide: {
    audience: string;
    howToRead: string;
    languageFocus: string;
  };
  pages: number;
  chapters: number;
};

export const BOOK_CATALOG: readonly BookCatalogEntry[] = [
  {
    id: A1_BOOK_ID,
    level: 'A1',
    title: 'Der Schlüssel im blauen Korb',
    englishTitle: 'The Key in the Blue Basket',
    path: '/books/a1/der-schluessel-im-blauen-korb',
    artKind: 'home',
    hook: 'A young baker moves from a village to Lindenstadt and discovers a mysterious key.',
    synopsis: 'Follow Mila as she starts a new bakery job in Lindenstadt, finds a small allotment garden, and uncovers the story behind a key left in a blue basket. Written in clear A1 German, about one minute per page, with synced audio and English help.',
    metaDescription: 'Read "Der Schlüssel im blauen Korb", a free 200-page A1 German graded reader with audio narration, English help, and tap-to-save words.',
    readerGuide: {
      audience: 'Designed for beginner German learners working at CEFR A1 who want sustained reading beyond short dialogues. Each page takes roughly one minute and recaps key moments from the previous page.',
      howToRead: 'Listen to the German narration once while following the text, tap any unfamiliar word to see its English meaning and save it to your review deck, and toggle the English translation only when a sentence feels unclear.',
      languageFocus: 'Reinforces core present-tense verbs, everyday bakery and neighborhood vocabulary, polite requests, basic time expressions, and simple main-clause word order across 10 connected chapters.',
    },
    pages: 200,
    chapters: 10,
  },
  {
    id: A2_BOOK_INFO.id,
    level: 'A2',
    title: A2_BOOK_INFO.title,
    englishTitle: 'Not Just a Profile',
    path: A2_BOOK_PATH,
    artKind: 'technology',
    hook: 'Modern dating, missed signals, and real friendship in a new city.',
    synopsis: 'Follow Ben as he navigates dating apps, a cooking class, and everyday conversations while looking for genuine connection in Lindenstadt. Built for A2 learners with multi-voice narration, tap-to-translate words, and paragraph-by-paragraph English.',
    metaDescription: 'Read "Nicht nur ein Profil", a free 200-page A2 German graded novel with audio narration, English translations, and vocabulary saving.',
    readerGuide: {
      audience: 'Built for elementary CEFR A2 learners ready to move from short beginner texts to a full-length German novel with natural dialogue and recurring characters.',
      howToRead: 'Read a few pages a day with multi-voice audio narration, tap individual words to inspect meanings and build your personal flashcard deck, and bookmark your page automatically as you progress.',
      languageFocus: 'Practises Perfekt past tense, modal verbs, separable verbs, common conjunctions (weil, dass, wenn), and everyday conversational phrasing around friendships, hobbies, and city life.',
    },
    pages: 200,
    chapters: 10,
  },
  {
    id: B1_BOOK_INFO.id,
    level: 'B1',
    title: B1_BOOK_INFO.title,
    englishTitle: 'Between Lecture Hall and Work',
    path: B1_BOOK_PATH,
    artKind: 'work',
    hook: 'An international Master’s student balances rent, German student jobs, and exams.',
    synopsis: 'Follow Amir as he applies for student jobs, learns German workplace culture, and juggles university exams with making ends meet. Natural B1 German with character voices, full word meanings, and toggleable English translations.',
    metaDescription: 'Read "Zwischen Hörsaal und Arbeitswelt", a free 200-page B1 German graded reader with audio, English help, and tap-to-save vocabulary.',
    readerGuide: {
      audience: 'Written for intermediate CEFR B1 learners preparing to follow longer connected narratives about university life, job applications, and everyday responsibilities in Germany.',
      howToRead: 'Listen at your preferred playback speed, click any paragraph to seek narration, save useful expressions directly to your spaced-repetition review deck, and check English translations on demand.',
      languageFocus: 'Strengthens subordinate clauses, Konjunktiv II polite forms, Präteritum narrative verbs, workplace and academic vocabulary, and idiomatic spoken German across 200 pages.',
    },
    pages: 200,
    chapters: 10,
  },
] as const;

export function bookForLevel(level: string): BookCatalogEntry | undefined {
  return BOOK_CATALOG.find(book => book.level === level);
}

export function bookStructuredData(entry: BookCatalogEntry) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: entry.title,
    alternateName: entry.englishTitle,
    description: entry.synopsis,
    url: absoluteUrl(entry.path),
    inLanguage: 'de',
    educationalLevel: entry.level,
    learningResourceType: 'Graded reader',
    bookFormat: 'https://schema.org/EBook',
    numberOfPages: entry.pages,
    isAccessibleForFree: true,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock',
    },
    publisher: organization,
  };
}

export function readingMinutes(wordCount: number) {
  return Math.max(1, Math.round(wordCount / 130));
}
