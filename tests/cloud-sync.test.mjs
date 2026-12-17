import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

test("cloud sync preserves in-flight edits, receives merged saves, and avoids save loops", async () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const values = new Map();
  const previousStorage = globalThis.localStorage, previousWindow = globalThis.window;
  globalThis.localStorage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: (key) => values.delete(key) };
  globalThis.window = new EventTarget();
  const vite = await createServer({ root, configFile: false, appType: "custom", resolve: { alias: { "@": root } }, server: { middlewareMode: true, ws: false },
    plugins: [{ name: "mock-network", enforce: "pre", transform(code, id) {
      if (id.endsWith("/app/lib/authenticated-fetch.ts")) return "export const authenticatedFetch = (...args) => globalThis.__syncFetch(...args);";
    } }],
  });
  let save;
  try {
    const { mergeProgress } = await vite.ssrLoadModule("/app/lib/progress-merge.ts");
    const p = await vite.ssrLoadModule("/app/lib/progress-sync.ts");
    const keys = await vite.ssrLoadModule("/app/lib/cloud-progress-keys.ts");
    save = await vite.ssrLoadModule("/app/lib/cloud-progress-save.ts");
    const { synchronizeCloudProgress } = await vite.ssrLoadModule("/app/lib/cloud-progress.ts");
    const a = { german: "lernen", english: "to learn" }, b = { german: "gehen", english: "to go" };
    let remote = { vocabulary: p.setVocabularyStatus(p.emptyVocabularyProgress(), a, "learned", 100), stories: ["remote-story"], books: { page: 27, updatedAt: 100 } };
    let injected = false, puts = 0;
    localStorage.setItem(keys.CLOUD_PROGRESS_OWNER_STORAGE_KEY, "alice");
    save.setCloudAuthenticated(false);
    globalThis.__syncFetch = async (_url, init) => {
      if (!init?.method) return Response.json({ userId: "alice", progress: remote });
      puts++;
      const { scope, data } = JSON.parse(init.body);
      assert.equal(init.headers["x-progress-owner"], "alice");
      if (scope === "vocabulary" && !injected) {
        injected = true;
        save.queueCloudProgress("vocabulary", p.setVocabularyStatus(p.emptyVocabularyProgress(), b, "review", 200));
      }
      remote[scope] = mergeProgress(scope, data, remote[scope]);
      return Response.json({ userId: "alice", data: remote[scope], saved: true });
    };
    // Force a vocabulary PUT and introduce another edit while it is in flight.
    localStorage.setItem(keys.PROGRESS_STORAGE_KEYS.vocabulary, JSON.stringify({ ...p.emptyVocabularyProgress(), legacyMigrated: true }));
    assert.equal((await synchronizeCloudProgress()).synced, true);
    await save.flushCloudProgress("vocabulary");
    const synced = JSON.parse(localStorage.getItem(keys.PROGRESS_STORAGE_KEYS.vocabulary));
    assert.equal(p.isVocabularyLearned(synced, a), true);
    assert.equal(p.isVocabularyReview(synced, b), true);
    assert.equal(p.isVocabularyReview(remote.vocabulary, b), true);
    assert.equal(JSON.parse(localStorage.getItem(keys.PROGRESS_STORAGE_KEYS.stories)).entries["remote-story"].completed, true);
    assert.equal(JSON.parse(localStorage.getItem(keys.PROGRESS_STORAGE_KEYS.books)).page, 27);
    save.queueCloudProgress("books", { page: 13, updatedAt: 200 });
    await save.flushCloudProgress("books");
    assert.equal(remote.books.page, 13, "a newer page bookmark syncs to D1");
    const unchanged = JSON.parse(localStorage.getItem(keys.PROGRESS_STORAGE_KEYS.course));
    save.queueCloudProgress("course", unchanged);
    await save.flushCloudProgress("course");
    const before = puts;
    save.queueCloudProgress("course", unchanged);
    await save.flushCloudProgress("course");
    assert.equal(puts, before, "hydrating unchanged data must not trigger an endless save loop");
    const podcasts = await vite.ssrLoadModule('/app/lib/podcast-progress.ts');
    const episode = 'a1-first-24-hours-germany';
    const podProgress = podcasts.markPodcastEpisode(podcasts.readPodcastProgress(null), episode, true, 300);
    save.queueCloudProgress('podcasts', podProgress);
    await save.flushCloudProgress('podcasts');
    assert.equal(remote.podcasts.episodes[episode].completed, true, 'podcast completion syncs in its own progress scope');
    assert.equal(JSON.parse(localStorage.getItem(keys.PROGRESS_STORAGE_KEYS.podcasts)).episodes[episode].completed, true);
    const decks = await vite.ssrLoadModule('/app/lib/recall-decks.ts');
    const deckWords = Array.from({ length: 5 }, (_, i) => ({ german: `Wort ${i}`, english: `word ${i}`, key: `de:wort ${i}`, progressByHeadword: true }));
    const deck = decks.createRecallDeck('alice-deck', 'My words', deckWords, 1000);
    const reviewSession = decks.startRecallDeck(decks.createReviewSession('alice-review', deckWords, 8, 1000), 'alice-review-round', 1001);
    save.queueCloudProgress('learning', { words: {}, recalls: {}, sessions: {}, decks: { [deck.id]: deck }, reviewSession, preferences: { level: 'B1', goal: 'work', minutes: 15, updatedAt: 1000 } });
    await save.flushCloudProgress('learning');
    assert.equal(remote.learning.preferences.level, 'B1', 'learning preferences use the account-owned progress store');
    assert.equal(remote.learning.decks[deck.id].words.length, 5, 'recall decks sync in the same account-owned store');
    assert.equal(remote.learning.reviewSession.run.id, reviewSession.run.id, 'unfinished shared review rounds sync to the owning account');
    // Switching accounts discards the previous account's cached progress.
    globalThis.__syncFetch = async (_url, init) => !init?.method ? Response.json({ userId: "bob", progress: {} })
      : Response.json({ userId: "bob", data: JSON.parse(init.body).data });
    await synchronizeCloudProgress();
    assert.equal(localStorage.getItem(keys.CLOUD_PROGRESS_OWNER_STORAGE_KEY), "bob");
    assert.equal(JSON.parse(localStorage.getItem(keys.PROGRESS_STORAGE_KEYS.learning)).preferences, undefined, 'the previous account learning preferences are cleared');
    assert.deepEqual(JSON.parse(localStorage.getItem(keys.PROGRESS_STORAGE_KEYS.learning)).decks, {}, 'another account cannot receive the previous account decks');
    assert.equal(JSON.parse(localStorage.getItem(keys.PROGRESS_STORAGE_KEYS.learning)).reviewSession, undefined, 'another account cannot receive the previous account flashcards');
    assert.equal(p.isVocabularyLearned(JSON.parse(localStorage.getItem(keys.PROGRESS_STORAGE_KEYS.vocabulary)), a), false);
    assert.equal(JSON.parse(localStorage.getItem(keys.PROGRESS_STORAGE_KEYS.books)).page ?? null, null, "the previous account's bookmark is cleared");
    assert.deepEqual(JSON.parse(localStorage.getItem(keys.PROGRESS_STORAGE_KEYS.podcasts)).episodes, {}, 'another account cannot receive the previous account podcast progress');
  } finally {
    save?.setCloudAuthenticated(false);
    save?.clearPendingProgress();
    await vite.close();
    globalThis.localStorage = previousStorage;
    globalThis.window = previousWindow;
    delete globalThis.__syncFetch;
  }
});
