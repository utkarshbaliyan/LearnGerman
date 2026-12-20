import a1Current from '@/app/stories/podcast-data/a1-karte-ab-10-euro-baeckerei.json';
import a1Legacy from '@/app/stories/podcast-data/a1-first-24-hours-germany.json';
import { resolvePodcastSlug } from '@/app/lib/podcast-aliases';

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
  spotTheMistake?: { prompt: string; reveal: string };
  evidenceCards: PodcastEvidenceCard[];
  vocab: PodcastVocabItem[];
  wordGlosses: Record<string, string>;
  storyText: string;
  transcript: PodcastTranscriptLine[];
  dilemma: PodcastDilemma | null;
  breakdown?: PodcastBreakdownItem[];
  grammarTakeaway?: PodcastGrammarTakeaway | null;
  germanyFacts: PodcastFact[];
  quiz: PodcastQuizQuestion[];
  listenerQuestion: string;
  aiTutorPrompt: string;
}

// Add only confirmed public YouTube releases. Keep scheduled material out of the bundle.
export type PublishedPodcast = PodcastCompanion & { youtubeId: string };
// Kept for compatibility with existing learner progress and archived links; never published.
export const LEGACY_PODCAST_COMPANIONS = ([a1Legacy] as PodcastCompanion[]);
export const PODCAST_COMPANIONS = ([a1Current] as PodcastCompanion[])
  .filter((item): item is PublishedPodcast => item.slug !== 'a1-first-24-hours-germany' && !!item.youtubeId && /^[a-zA-Z0-9_-]{11}$/.test(item.youtubeId))
  .sort((a, b) => b.publishDate.localeCompare(a.publishDate));

export function getPodcastCompanion(slug: string) {
  return PODCAST_COMPANIONS.find(item => item.slug === slug);
}

export function podcastRedirectTarget(slug: string): string | null {
  const target = resolvePodcastSlug(slug);
  return target !== slug && getPodcastCompanion(target) ? target : null;
}

export function podcastCompanionPaths(): string[] {
  return PODCAST_COMPANIONS.map((item) => `/podcasts/${item.slug}`);
}
