// Titles and release state only. Browser components use this instead of course.ts,
// which bundles every episode's words and exercises. tests/page-weight.test.mjs keeps the two in step.
import index from '@/app/video-course/data/episode-index.json';
import youtubeIds from '@/app/video-course/data/youtube-ids.json';

const VIDEO_IDS: Record<string, string> = youtubeIds;
export const A1_EPISODES = index;
export const PUBLISHED_EPISODES = index.filter(episode => episode.practice);
export const VIDEO_READY_EPISODES = index.filter(episode => VIDEO_IDS[String(episode.n)]);
/** Every published video, including the Episode 0 prerequisite, which is not in A1_EPISODES. */
export const LIVE_VIDEO_COUNT = VIDEO_READY_EPISODES.length + (VIDEO_IDS['0'] ? 1 : 0);
export const episodePath = (n: number) => `/video-course/a1/episode-${n}`;
export const hasFullPractice = (n: number) => PUBLISHED_EPISODES.some(episode => episode.n === n);
