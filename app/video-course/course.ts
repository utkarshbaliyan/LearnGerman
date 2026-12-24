import data from '@/app/video-course/data/a1-episodes.json';
import youtubeIds from '@/app/video-course/data/youtube-ids.json';
import e01 from '@/app/video-course/data/a1-e01.json';
import e02 from '@/app/video-course/data/a1-e02.json';
import e03 from '@/app/video-course/data/a1-e03.json';
import e04 from '@/app/video-course/data/a1-e04.json';
import e05 from '@/app/video-course/data/a1-e05.json';
import e06 from '@/app/video-course/data/a1-e06.json';
import e07 from '@/app/video-course/data/a1-e07.json';
import e08 from '@/app/video-course/data/a1-e08.json';
import { A1_GRAMMAR_EXERCISES } from '@/app/video-course/data/a1-grammar-exercises';
import type { Block, Episode, EpisodeContent } from '@/app/video-course/types';

export const A1_EPISODES = data.episodes as Episode[];
export const A1_MOCKS = data.mocks as { id: string; afterEpisode: number }[];
const CONTENT: Record<number, EpisodeContent> = { 1: e01 as EpisodeContent, 2: e02 as EpisodeContent, 3: e03 as EpisodeContent, 4: e04 as EpisodeContent, 5: e05 as EpisodeContent, 6: e06 as EpisodeContent, 7: e07 as EpisodeContent, 8: e08 as EpisodeContent };

export type EpisodeReleaseState = {
  hasVideo: boolean;
  practice: 'full' | 'partial';
  hasWorksheet: boolean;
  indexable: boolean;
};

export const episodePath = (n: number) => `/video-course/a1/episode-${n}`;
export const youtubeIdFor = (n: number) => (youtubeIds as Record<string, string>)[String(n)] ?? '';
export const hasPlayableVideo = (n: number) => Boolean(youtubeIdFor(n));
export const getEpisode = (slug: string) => A1_EPISODES.find(e => e.slug === slug);
export const hasFullPractice = (n: number) => !!CONTENT[n];
export const episodeReleaseState = (n: number, isPublic = true): EpisodeReleaseState => ({
  hasVideo: hasPlayableVideo(n),
  practice: hasFullPractice(n) ? 'full' : 'partial',
  hasWorksheet: hasFullPractice(n),
  indexable: isPublic && (n === 0 || hasFullPractice(n)),
});
export const episodeThumbnail = (n: number) =>
  (hasFullPractice(n) || hasPlayableVideo(n)) ? `/video-course/thumbs/e${String(n).padStart(2, '0')}.webp` : null;
export const PUBLISHED_EPISODES = A1_EPISODES.filter(e => hasFullPractice(e.n));
export const VIDEO_READY_EPISODES = A1_EPISODES.filter(e => hasPlayableVideo(e.n));
/** Every published video, including the Episode 0 prerequisite, which is not in A1_EPISODES. */
export const LIVE_VIDEO_COUNT = VIDEO_READY_EPISODES.length + (hasPlayableVideo(0) ? 1 : 0);
export const isEpisodeIndexable = (n: number, isPublic: boolean) => episodeReleaseState(n, isPublic).indexable;
// Public hubs, the prerequisite episode and every episode with full practice.
export const videoCourseSitemapPaths = (isPublic: boolean) =>
  isPublic
    ? ['/video-course', '/video-course/first-week', episodePath(0), ...PUBLISHED_EPISODES.map(e => episodePath(e.n))]
    : [];
export const flashcardWords = (e: Episode) => e.vocab.filter(v => ['core', 'topic', 'sentence'].includes(v.section));
export const bonusWords = (e: Episode) => e.vocab.filter(v => v.section === 'website');

/** The practice files are written for episodes with a video. Without one, drop the lines that point to it. */
const withoutVideoWording = (block: Block): Block => ({
  ...block,
  intro: block.intro?.replace(/ Got one wrong\? Rewatch the part of the video[^.]*\./, ''),
  sections: block.sections.map(section => ({ ...section, title: section.title.replace(' · not in the video', '') })),
});

/** Full hand-written practice when available, otherwise vocabulary sets generated from the word list. */
export function blocksFor(e: Episode): Block[] {
  if (CONTENT[e.n]) return hasPlayableVideo(e.n) ? CONTENT[e.n].blocks : CONTENT[e.n].blocks.map(withoutVideoWording);
  const blocks: Block[] = [{ id: 'words', title: 'Words', intro: 'Learn the words with the flashcards, then test yourself.', flashcards: true, sections: [
    { id: 'articles', title: 'der, die or das?', instructions: 'Choose the article for each noun.', items:
      e.exercises.articles.map(a => ({ type: 'choice' as const, prompt: `___ ${a.word}`, options: ['der', 'die', 'das'], answer: a.answer, note: a.en })) },
    { id: 'meanings', title: 'What does it mean?', instructions: 'Choose the English meaning.', items:
      e.exercises.meanings.map(m => ({ type: 'choice' as const, prompt: m.de, options: m.options, answer: m.answer })) },
  ].filter(s => s.items.length) }];
  const grammar = A1_GRAMMAR_EXERCISES[e.n];
  if (grammar?.length) blocks.push({ id: 'grammar', title: 'Grammar', intro: e.grammarTitle, sections: grammar });
  return blocks;
}
