import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
const vite = await createServer({ configFile: false, resolve: { alias: { '@': process.cwd() } }, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, ws: false, watch: null } });
try {
  const p = await vite.ssrLoadModule('/app/lib/podcast-progress.ts');
  const { mergeProgress } = await vite.ssrLoadModule('/app/lib/progress-merge.ts');
  const keys = await vite.ssrLoadModule('/app/lib/cloud-progress-keys.ts');
  const { clearAccountStorage } = await vite.ssrLoadModule('/app/lib/account-storage.ts');
  const slug = 'a1-first-24-hours-germany';

  assert.equal(keys.PROGRESS_STORAGE_KEYS.podcasts, p.PODCAST_PROGRESS_STORAGE_KEY);
  const empty = p.readPodcastProgress(null);
  assert.deepEqual(empty, { episodes: {} });
  assert.deepEqual(p.markPodcastEpisode(empty, '../bad'), empty);
  assert.deepEqual(p.markPodcastEpisode(empty, '__proto__'), empty);

  const first = p.markPodcastEpisode(empty, slug, true, 1000);
  let summary = p.podcastProgressSummary(first, [{ slug }], 2000);
  assert.equal(summary.completed, 1);
  assert.deepEqual(summary.completedTimes, [1000]);

  // Unmarking on one device does not erase when the episode was first completed.
  const reopened = p.markPodcastEpisode(first, slug, false, 2000);
  assert.equal(reopened.episodes[slug].completed, false);
  assert.equal(reopened.episodes[slug].firstCompletedAt, 1000);
  assert.equal(p.podcastProgressSummary(reopened, [{ slug }], 3000).completed, 0);
  const again = p.markPodcastEpisode(reopened, slug, true, 4000);
  assert.equal(again.episodes[slug].firstCompletedAt, 1000);
  assert.equal(p.podcastProgressSummary(again, [{ slug }], 5000).completed, 1);

  // Merging is symmetric and preserves the earliest completion timestamp.
  assert.deepEqual(mergeProgress('podcasts', first, reopened), mergeProgress('podcasts', reopened, first));
  assert.deepEqual(mergeProgress('podcasts', first, reopened), reopened);
  const newerComplete = p.markPodcastEpisode(p.markPodcastEpisode(empty, slug, true, 7000), slug, true, 7000);
  const merged = mergeProgress('podcasts', first, newerComplete);
  assert.equal(merged.episodes[slug].completed, true);
  assert.equal(merged.episodes[slug].firstCompletedAt, 1000);
  assert.equal(p.readPodcastProgress(JSON.parse(JSON.stringify(merged))).episodes[slug].firstCompletedAt, 1000);
  assert.deepEqual(p.readPodcastProgress({ episodes: { [slug]: { completed: true, updatedAt: 'later' } } }), { episodes: {} });

  // Retired companion slugs keep learner progress through the alias helper.
  const current = 'a1-karte-ab-10-euro-baeckerei';
  assert.equal(p.podcastEpisodeProgress(first, current).completed, true);
  assert.equal(p.podcastEpisodeProgress(first, current).firstCompletedAt, 1000);
  assert.equal(p.podcastProgressSummary(first, [{ slug: current }], 2000).completed, 1);
  assert.equal(p.podcastEpisodeProgress(empty, current), undefined);
  const currentReopened = p.markPodcastEpisode(empty, current, false, 5000);
  const mergedAlias = p.podcastEpisodeProgress(p.readPodcastProgress({ episodes: { ...first.episodes, ...currentReopened.episodes } }), current);
  assert.equal(mergedAlias.completed, false);
  assert.equal(mergedAlias.updatedAt, 5000);
  assert.equal(mergedAlias.firstCompletedAt, 1000);
  const currentReopenedAt = p.markPodcastEpisode(first, current, true, 1500);
  assert.equal(p.podcastEpisodeProgress(p.readPodcastProgress({ episodes: { ...first.episodes, ...currentReopenedAt.episodes } }), current).completed, true);
  assert.equal(p.podcastEpisodeProgress(p.readPodcastProgress({ episodes: currentReopenedAt.episodes }), current).firstCompletedAt, 1000, 'earliest completion survives across the retired alias');

  const values = new Map([[keys.PROGRESS_STORAGE_KEYS.podcasts, JSON.stringify(again)]]);
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key), key: index => [...values.keys()][index] ?? null, get length() { return values.size; } };
  clearAccountStorage(storage, 'account-a');
  assert.equal(storage.getItem(keys.PROGRESS_STORAGE_KEYS.podcasts), null);
} finally {
  await vite.close();
}
