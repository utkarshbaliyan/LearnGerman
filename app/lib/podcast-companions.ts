import a1P01 from '@/app/stories/podcast-data/a1-first-24-hours-germany.json';
import a2P01 from '@/app/stories/podcast-data/a2-german-landlord-trap.json';
import b1P01 from '@/app/stories/podcast-data/b1-brutto-vs-netto-2027.json';

export type PodcastLevel = 'A1' | 'A2' | 'B1';

export interface PodcastEvidenceCard {
  id: string;
  type: string;
  badge?: string;
  title: string;
  subtitle?: string;
  rows?: string[][];
  accent?: string;
}

export interface PodcastVocabItem {
  de: string;
  article: string;
  en: string;
  example_de?: string;
  example_en?: string;
}

export interface PodcastTranscriptLine {
  scene: string;
  location: string;
  who: string;
  speaker: string;
  de: string;
  en: string;
}

export interface PodcastDilemma {
  prompt_en: string;
  options: string[];
  best_index: number;
  reveal_lines?: { who: string; lang: string; de: string; en?: string }[];
}

export interface PodcastBreakdownItem {
  phrase_de: string;
  phrase_en: string;
  note?: string;
  lines?: { who: string; lang: string; de: string; en?: string }[];
}

export interface PodcastGrammarTakeaway {
  title: string;
  summary: string;
  examples?: string[][];
}

export interface PodcastFact {
  title: string;
  detail: string;
}

export interface PodcastQuizQuestion {
  question: string;
  options: string[];
  answerIndex: number;
}

export interface PodcastCompanion {
  id: string;
  slug: string;
  kind: 'podcast';
  level: PodcastLevel;
  publishDate: string;
  title: string;
  youtubeTitle: string;
  youtubeId?: string;
  thumbHook: string;
  pillar: string;
  grammarFocus: string;
  hosts: string[];
  guests: string[];
  durationSec: number;
  storySpeed: number;
  dualSubtitles: boolean;
  chapters: { t: string; title: string }[];
  spotTheMistake: { prompt: string; reveal: string };
  evidenceCards: PodcastEvidenceCard[];
  vocab: PodcastVocabItem[];
  wordGlosses: Record<string, string>;
  storyText: string;
  transcript: PodcastTranscriptLine[];
  dilemma: PodcastDilemma | null;
  breakdown: PodcastBreakdownItem[];
  grammarTakeaway: PodcastGrammarTakeaway | null;
  germanyFacts: PodcastFact[];
  quiz: PodcastQuizQuestion[];
  listenerQuestion: string;
  aiTutorPrompt: string;
}

export const PODCAST_COMPANIONS: PodcastCompanion[] = [
  a1P01 as PodcastCompanion,
  a2P01 as PodcastCompanion,
  b1P01 as PodcastCompanion,
];

const BY_SLUG = new Map<string, PodcastCompanion>(
  PODCAST_COMPANIONS.map((item) => [item.slug, item]),
);

export function getPodcastCompanion(slug: string): PodcastCompanion | undefined {
  return BY_SLUG.get(slug);
}

export function podcastCompanionPaths(): string[] {
  return PODCAST_COMPANIONS.map((item) => `/stories/${item.slug}`);
}
