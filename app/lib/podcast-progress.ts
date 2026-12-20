import { firstCompletion, validActivityTime } from './daily-learning';
import { PODCAST_SLUG_ALIASES } from './podcast-aliases';

export const PODCAST_PROGRESS_STORAGE_KEY = 'leselaut:podcast-progress:v1';
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export type PodcastEpisodeProgress = { completed: boolean; updatedAt: number; firstCompletedAt?: number };
export type PodcastProgress = { episodes: Record<string, PodcastEpisodeProgress> };

const validSlug = (slug: string) => slug.length <= 120 && SLUG.test(slug) && !UNSAFE_KEYS.has(slug);

export function readPodcastProgress(raw: unknown): PodcastProgress {
  const entries = (raw as Partial<PodcastProgress> | null)?.episodes;
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) return { episodes: {} };
  return {
    episodes: Object.fromEntries(Object.entries(entries).flatMap(([slug, item]) => {
      if (!validSlug(slug) || !item || typeof item.completed !== 'boolean'
        || !Number.isSafeInteger(item.updatedAt) || item.updatedAt < 0) return [];
      return [[slug, {
        completed: item.completed,
        updatedAt: item.updatedAt,
        ...(validActivityTime(item.firstCompletedAt) ? { firstCompletedAt: item.firstCompletedAt } : {}),
      }]];
    })),
  };
}

export function mergePodcastProgress(local: unknown, remote: unknown): PodcastProgress {
  const entries = { ...readPodcastProgress(remote).episodes };
  for (const [slug, item] of Object.entries(readPodcastProgress(local).episodes)) {
    const old = Object.hasOwn(entries, slug) ? entries[slug] : undefined;
    const winner = !old || item.updatedAt > old.updatedAt || (item.updatedAt === old.updatedAt && !item.completed) ? item : old;
    const firstCompletedAt = firstCompletion(item.firstCompletedAt, old?.firstCompletedAt);
    entries[slug] = { ...winner, ...(firstCompletedAt !== undefined ? { firstCompletedAt } : {}) };
  }
  return { episodes: entries };
}

export function podcastEpisodeProgress(progress: PodcastProgress, slug: string): PodcastEpisodeProgress | undefined {
  const direct = Object.hasOwn(progress.episodes, slug) ? progress.episodes[slug] : undefined;
  const legacySlug = Object.keys(PODCAST_SLUG_ALIASES).find(old => PODCAST_SLUG_ALIASES[old] === slug);
  const legacy = legacySlug && Object.hasOwn(progress.episodes, legacySlug) ? progress.episodes[legacySlug] : undefined;
  if (!legacy) return direct;
  if (!direct) return legacy;
  const winner = direct.updatedAt >= legacy.updatedAt ? direct : legacy;
  const firstCompletedAt = firstCompletion(direct.firstCompletedAt, legacy.firstCompletedAt);
  return { ...winner, ...(firstCompletedAt !== undefined ? { firstCompletedAt } : {}) };
}

export function markPodcastEpisode(progress: PodcastProgress, slug: string, completed = true, now = Date.now()): PodcastProgress {
  if (!validSlug(slug)) return progress;
  const previous = Object.hasOwn(progress.episodes, slug) ? progress.episodes[slug] : undefined;
  const firstCompletedAt = firstCompletion(previous?.firstCompletedAt) ?? (previous?.completed ? 0 : completed ? now : undefined);
  return {
    episodes: {
      ...progress.episodes,
      [slug]: {
        completed,
        updatedAt: Math.max(now, (previous?.updatedAt ?? 0) + 1),
        ...(firstCompletedAt !== undefined ? { firstCompletedAt } : {}),
      },
    },
  };
}

export function podcastProgressSummary(progress: PodcastProgress, episodes: readonly { slug: string }[], now = Date.now()) {
  const completed = episodes.filter(episode => podcastEpisodeProgress(progress, episode.slug)?.completed);
  const next = episodes.find(episode => !podcastEpisodeProgress(progress, episode.slug)?.completed) ?? episodes[0];
  const completedTimes = Object.values(progress.episodes)
    .map(entry => entry.firstCompletedAt)
    .filter((at): at is number => validActivityTime(at) && at > 0 && at <= now);
  return { completed: completed.length, total: episodes.length, next, completedTimes };
}
