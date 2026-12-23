import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
const vite = await createServer({ configFile: false, resolve: { alias: { '@': process.cwd() } }, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, ws: false, watch: null } });
after(() => vite.close());
const d = await vite.ssrLoadModule('/app/lib/daily-learning.ts');
const s = await vite.ssrLoadModule('/app/lib/story-progress.ts');
const v = { ...await vite.ssrLoadModule('/app/lib/progress-sync.ts'), ...await vite.ssrLoadModule('/app/lib/flashcard-progress.ts') };
const learning = await vite.ssrLoadModule('/app/lib/learning-state.ts');
const sync = await vite.ssrLoadModule('/app/lib/cloud-progress.ts');
const activities = await vite.ssrLoadModule('/app/lib/activity-sources.ts');
const emptyStories = () => ({ entries: {} });
const at = date => Date.parse(date);
const settings = { timeZone: 'UTC', startedAt: at('2026-10-29T00:00:00Z') };
const summary = (stories = emptyStories(), words = v.emptyVocabularyProgress(), now = at('2026-10-29T12:00:00Z'), daily = settings) => d.dailyLearningSummary(stories, words, daily, now);
const word = german => ({ german, english: german, progressByHeadword: true });
const fiveWords = (now, count = 5) => ['Haus', 'Baum', 'Brot', 'Zeit', 'Buch'].slice(0, count).reduce((p, german) => v.setVocabularyStatus(p, word(german), 'learned', now), v.emptyVocabularyProgress());

test('one first story completion earns a day; rereading and toggling cannot move it to tomorrow', () => {
  const now = at('2026-10-29T11:00:00Z');
  let stories = s.markStory(emptyStories(), 'new-story', false, now);
  assert.equal(summary(stories).todayComplete, false);
  stories = s.markStory(stories, 'new-story', true, now + 1);
  assert.equal(summary(stories).streak, 1);
  stories = s.markStory(stories, 'new-story', false, now + 2);
  stories = s.markStory(stories, 'new-story', true, now + 86_400_000);
  const tomorrow = summary(stories, undefined, now + 86_400_001);
  assert.equal(tomorrow.stories, 0); assert.equal(tomorrow.todayComplete, false); assert.equal(tomorrow.streak, 1);
  assert.equal(stories.entries['new-story'].firstCompletedAt, now + 1);
});

test('five distinct newly familiar words earn a day; four words, duplicate aliases and imports do not', () => {
  const now = at('2026-10-29T11:00:00Z');
  assert.equal(summary(undefined, fiveWords(now, 4)).todayComplete, false);
  let words = fiveWords(now);
  assert.equal(summary(undefined, words).todayComplete, true);
  words = v.setVocabularyStatus(words, word('Haus'), 'unlearned', now + 1);
  words = v.setVocabularyStatus(words, word('Haus'), 'learned', now + 86_400_000);
  assert.equal(summary(undefined, words, now + 86_400_001).words, 0);
  const card = fiveWords(now, 1).cards['de:haus'];
  assert.equal(summary(undefined, { ...v.emptyVocabularyProgress(), cards: { 'de:haus': card, 'de:haeuser': card } }).words, 1);
  const duplicated = { ...fiveWords(now), cards: { ...fiveWords(now).cards } };
  for (const [key, entry] of Object.entries(duplicated.cards)) duplicated.cards[`${key} alias`] = { ...entry, firstLearned: { ...entry.firstLearned, at: now + 86_400_000 } };
  assert.equal(summary(undefined, duplicated, now + 86_400_001).words, 0, 'aliases with later timestamps cannot count a word again tomorrow');
  const imported = ['Haus', 'Baum', 'Brot', 'Zeit', 'Buch'].reduce((p, german) => v.setVocabularyStatus(p, word(german), 'learned', now, false), v.emptyVocabularyProgress());
  assert.equal(summary(undefined, imported).words, 0);
});

test('existing learned marks and story completions remain intact without inventing past activity', () => {
  const now = at('2026-10-29T11:00:00Z');
  const old = s.readStoryProgress(['old-story']);
  const reread = s.markStory(old, 'old-story', true, now);
  assert.equal(reread.entries['old-story'].completed, true); assert.equal(summary(reread).streak, 0);
  let words = { learnedKeys: ['de:haus'], reviewKeys: [], legacyMigrated: true };
  words = v.setVocabularyStatus(words, word('Haus'), 'unlearned', now);
  words = v.markVocabularyRead(words, word('Haus'), now + 1);
  assert.equal(v.isVocabularyLearned(words, word('Haus')), true); assert.equal(summary(undefined, words).words, 0);
  assert.equal(summary(old).streak, 0);
  const unmarked = s.markStory(reread, 'old-story', false, now + 1);
  const neverCompleted = s.markStory(unmarked, 'new-story', false, now + 2);
  const completedBefore = d.previouslyCompletedStories(neverCompleted);
  assert.deepEqual([...completedBefore], ['old-story']);
  const catalog = ['old-story', 'new-story'].map((id, i) => ({ id, level: 'A1', number: i, topics: [] }));
  assert.equal(learning.recommendStory(catalog, { level: 'A1', goal: 'everyday' }, completedBefore, []).id, 'new-story');
});

test('a quiz answer counts a new word once, right or wrong; saving or rating a review does not earn credit', () => {
  const now = at('2026-10-29T11:00:00Z'), w = word('Haus');
  let words = v.setVocabularyStatus(v.emptyVocabularyProgress(), w, 'review', now);
  assert.equal(summary(undefined, v.rateVocabularyFlashcard(words, w, 3, now)).words, 0);
  words = v.recordVocabularyGuess(words, w, false, now + 1);
  assert.equal(summary(undefined, words).words, 1);
  words = v.recordVocabularyGuess(words, w, true, now + 2);
  assert.equal(summary(undefined, words).words, 1);
  words = v.scheduleVocabularyReview(words, w, 60, now + 3);
  assert.equal(summary(undefined, words).words, 1);
  const known = v.recordVocabularyGuess({ learnedKeys: ['de:haus'], reviewKeys: [], legacyMigrated: true }, w, false, now);
  assert.equal(summary(undefined, known).words, 0, 'a word learned before tracking began is not new again');
});

test('different goals sustain consecutive days, allow today to remain pending, and reset after a missed day', () => {
  let stories = emptyStories();
  for (const [i, date] of ['2026-10-26', '2026-10-28'].entries()) stories = s.markStory(stories, `story-${i}`, true, at(`${date}T12:00:00Z`));
  const words = fiveWords(at('2026-10-27T12:00:00Z'));
  assert.equal(summary(stories, words).streak, 3); assert.equal(summary(stories, words).best, 3);
  const missed = summary(stories, words, at('2026-10-30T00:00:00Z'));
  assert.equal(missed.streak, 0); assert.equal(missed.best, 3);
  stories = s.markStory(stories, 'new-run', true, at('2026-10-30T01:00:00Z'));
  assert.equal(summary(stories, words, at('2026-10-30T02:00:00Z')).streak, 1);
});

test('days reset at midnight in the saved timezone, including both DST transitions', () => {
  let stories = s.markStory(emptyStories(), 'before', true, at('2026-10-28T18:29:59Z'));
  stories = s.markStory(stories, 'after', true, at('2026-10-28T18:30:01Z'));
  const india = summary(stories, undefined, at('2026-10-28T18:31:00Z'), { ...settings, timeZone: 'Asia/Kolkata' });
  assert.equal(india.streak, 2); assert.equal(india.stories, 1); assert.equal(india.week.at(-1).date, '2026-10-29');
  for (const dates of [['2026-03-28T22:30:00Z', '2026-03-29T21:30:00Z', '2026-03-30T21:30:00Z'], ['2026-10-24T21:30:00Z', '2026-10-25T22:30:00Z', '2026-10-26T22:30:00Z']]) {
    const state = dates.reduce((p, date, i) => s.markStory(p, `story-${i}`, true, at(date)), emptyStories());
    const result = summary(state, undefined, at(dates.at(-1)) + 1, { ...settings, timeZone: 'Europe/Berlin' });
    assert.equal(result.streak, 3); assert.equal(result.week.filter(day => day.complete).length, 3);
  }
});

test('cloud merges keep first achievements even when a newer device changes status or omits the new fields', () => {
  const now = at('2026-10-29T11:00:00Z');
  const story = s.markStory(emptyStories(), 'story', true, now);
  const later = { entries: { story: { completed: false, updatedAt: now + 100 } } };
  const a = sync.mergeProgress('stories', story, later), b = sync.mergeProgress('stories', later, story);
  assert.deepEqual(a, b); assert.equal(a.entries.story.completed, false); assert.equal(summary(a).streak, 1);
  assert.equal(summary(sync.mergeProgress('stories', story, { entries: { story: { completed: true, updatedAt: now + 100 } } })).streak, 1, 'a newer legacy client cannot erase an existing first achievement');
  const words = fiveWords(now, 1), oldClient = { cards: { 'de:haus': { status: 'review', updatedAt: now + 100, dueAt: now + 200, intervalMinutes: 1 } } };
  const x = sync.mergeProgress('vocabulary', words, oldClient), y = sync.mergeProgress('vocabulary', oldClient, words);
  assert.deepEqual(x.cards, y.cards); assert.equal(x.cards['de:haus'].status, 'review'); assert.equal(summary(undefined, x).words, 1);
  const previouslyLearned = { cards: { 'de:haus': { status: 'learned', updatedAt: now - 100, dueAt: now, intervalMinutes: 0 } } };
  const laterLearned = { cards: { 'de:haus': { ...previouslyLearned.cards['de:haus'], updatedAt: now + 100 } } };
  assert.equal(summary(undefined, sync.mergeProgress('vocabulary', words, laterLearned)).words, 1);
  const anotherFirst = fiveWords(now + 200, 1);
  const merge = v.mergeVocabularyProgress;
  assert.deepEqual(merge(merge(words, laterLearned), anotherFirst).cards, merge(words, merge(laterLearned, anotherFirst)).cards, 'achievement merges are independent of arrival order across three devices');
  const olderFirst = v.setVocabularyStatus(v.emptyVocabularyProgress(), word('Haus'), 'learned', now - 50);
  assert.equal(v.mergeVocabularyProgress(words, olderFirst).cards['de:haus'].firstLearned.at, now - 50);
  const laterSettings = { timeZone: 'Europe/Berlin', startedAt: settings.startedAt + 100 };
  assert.deepEqual(sync.mergeProgress('learning', { daily: settings }, { daily: laterSettings }).daily, settings);
  assert.deepEqual(sync.mergeProgress('learning', { daily: laterSettings }, { daily: settings }).daily, settings);
});

test('normalization, personal-word migration and catalog aliases retain achievements without duplicating them', async () => {
  const now = at('2026-10-29T11:00:00Z'), original = fiveWords(now, 1), key = 'de:haus';
  const w = { ...word('Haus'), progressAliases: [word('Haeuser')] };
  const stored = { ...original, cards: { [key]: original.cards[key], 'de:haeuser': { status: 'review', updatedAt: now + 100, dueAt: now, intervalMinutes: 0 } } };
  const storage = { getItem: name => name === v.VOCABULARY_PROGRESS_STORAGE_KEY ? JSON.stringify(stored) : null };
  const normalized = v.readVocabularyProgress(storage, [w]);
  assert.equal(normalized.cards[key].status, 'review'); assert.equal(summary(undefined, normalized).words, 1);
  const migration = await vite.ssrLoadModule('/app/lib/saved-vocabulary.ts');
  const personal = { words: { 'word:haus': { german: 'Haus', english: 'house', context: '', storyId: 'reading-a1-01-v1', createdAt: 1, updatedAt: now + 200, dueAt: now + 300 } } };
  assert.equal(summary(undefined, migration.migrateReadingVocabulary(original, personal)).words, 1);
  const invalid = v.readReviewCards({ [key]: { ...original.cards[key], firstLearned: { at: 'today', key } } });
  assert.equal(invalid[key].status, 'learned'); assert.equal(invalid[key].firstLearned, undefined);
  assert.equal(learning.readLearningProgress({ daily: { timeZone: 'invalid/zone', startedAt: now } }).daily, undefined);
  assert.equal(summary(undefined, { ...original, cards: { [key]: { ...original.cards[key], firstLearned: { key, at: now + 86_400_000 } } } }).words, 0);
});

test('daily goals provide separate accessible progress bars, a seven-day history and a clear either-task rule', async () => {
  const { DailyLearning } = await vite.ssrLoadModule('/app/components/daily-learning.tsx');
  const markup = renderToStaticMarkup(React.createElement(DailyLearning, { summary: summary(), level: 'A1', signedIn: false }));
  assert.match(markup, /Complete either task/); assert.match(markup, /href="\/vocabulary\?level=A1&amp;goal=daily"/);
  assert.equal((markup.match(/<progress /g) ?? []).length, 2); assert.equal((markup.match(/goal not complete/g) ?? []).length, 7);
  assert.match(markup, /Your next completed goal starts your streak/);
});

test('account cleanup removes every source of a streak before another account is loaded', async () => {
  const { clearAccountStorage } = await vite.ssrLoadModule('/app/lib/account-storage.ts');
  const { PROGRESS_STORAGE_KEYS, CLOUD_PROGRESS_OWNER_STORAGE_KEY } = await vite.ssrLoadModule('/app/lib/cloud-progress-keys.ts');
  const values = new Map(Object.entries({
    [PROGRESS_STORAGE_KEYS.learning]: JSON.stringify({ daily: settings }),
    [PROGRESS_STORAGE_KEYS.stories]: JSON.stringify(s.markStory(emptyStories(), 'story', true, at('2026-10-29T11:00:00Z'))),
    [PROGRESS_STORAGE_KEYS.vocabulary]: JSON.stringify(fiveWords(at('2026-10-29T11:00:00Z'))),
    [CLOUD_PROGRESS_OWNER_STORAGE_KEY]: 'account-a',
  }));
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key), key: index => [...values.keys()][index] ?? null, get length() { return values.size; } };
  clearAccountStorage(storage, 'account-a');
  for (const key of [PROGRESS_STORAGE_KEYS.learning, PROGRESS_STORAGE_KEYS.stories, PROGRESS_STORAGE_KEYS.vocabulary, CLOUD_PROGRESS_OWNER_STORAGE_KEY]) assert.equal(storage.getItem(key), null);
  assert.equal(summary(s.readStoryProgress(JSON.parse(storage.getItem(PROGRESS_STORAGE_KEYS.stories))), v.readVocabularyProgress(storage)).streak, 0);
});

test('calendar marks goal days and lighter practice days without counting visits, toggles or imports', () => {
  const settings = { timeZone: 'UTC', startedAt: at('2026-10-01T00:00:00Z') };
  let stories = s.readStoryProgress(['old-story']);
  stories = s.markStory(stories, 'old-story', false, at('2026-10-24T10:00:00Z'));
  stories = s.markStory(stories, 'old-story', true, at('2026-10-24T11:00:00Z'));
  stories = s.markStory(stories, 'goal-story', true, at('2026-10-27T10:00:00Z'));
  const words = fiveWords(at('2026-10-28T10:00:00Z'));
  const recallOnly = v.recordVocabularyGuess(v.setVocabularyStatus(v.emptyVocabularyProgress(), word('Baum'), 'review', at('2026-10-25T10:00:00Z')), word('Baum'), true, at('2026-10-25T11:00:00Z'));
  let act = learning.addLearningActivity(learning.emptyLearningProgress(), 'grammar', 'a1-lesson:set:1', at('2026-10-26T09:00:00Z'));
  act = learning.addLearningActivity(act, 'review', 'unrelated', at('2026-10-29T09:00:00Z'));
  act = { ...act, sessions: { s1: { id: 's1', startedAt: at('2026-10-23T09:00:00Z'), updatedAt: at('2026-10-23T09:20:00Z'), day: '2026-10-23', level: 'A1', goal: 'everyday', minutes: 10, storyId: 'goal-story', step: 4, reviewKeys: [], reviewIndex: 0, finishedAt: at('2026-10-23T09:20:00Z') } } };
  const now = at('2026-10-29T12:00:00Z');
  const result = d.dailyLearningSummary(stories, words, settings, now, { practiceTimes: activities.learningPracticeTimes(act) });
  // Recall attempts from vocabulary are included by the summary itself.
  const resultWithVocab = d.dailyLearningSummary(stories, recallOnly, settings, at('2026-10-25T12:00:00Z'));
  assert.equal(resultWithVocab.todayPractice, true); assert.equal(resultWithVocab.todayComplete, false);
  assert.equal(result.activityDays['2026-10-23'].practice, true);
  assert.equal(result.activityDays['2026-10-23'].goalComplete, false, 'a finished session alone does not complete the daily goal');
  assert.equal(result.activityDays['2026-10-24'], undefined, 'marking a story complete then incomplete leaves no first completion');
  assert.equal(result.activityDays['2026-10-26'].goalComplete, false);
  assert.equal(result.activityDays['2026-10-26'].practice, true, 'grammar practice marks an active day');
  assert.equal(result.activityDays['2026-10-27'].goalComplete, true);
  assert.equal(result.activityDays['2026-10-28'].goalComplete, true);
  assert.equal(result.activityDays['2026-10-29'].goalComplete, false);
  assert.equal(result.activityDays['2026-10-29'].practice, true);
  assert.equal(result.todayComplete, false); assert.equal(result.todayPractice, true);
  assert.equal(result.streak, 2); assert.equal(result.goalDays, 2); assert.equal(result.practiceDays, 5);

  const untouched = d.dailyLearningSummary(emptyStories(), v.emptyVocabularyProgress(), settings, now);
  assert.equal(untouched.todayPractice, false);
  assert.deepEqual(untouched.activityDays, {}, 'opening the site or browsing creates no activity');

  const october = d.calendarMonth(result.activityDays, 2026, 10);
  assert.equal(october.label, 'October 2026');
  assert.equal(october.offset, 3, 'October 2026 starts on Thursday in a Monday-first grid');
  assert.equal(october.days.length, 31);
  assert.equal(october.goalDays, 2); assert.equal(october.activeDays, 5);
  assert.equal(october.days[26].goalComplete, true);
  assert.equal(october.days[25].practice, true); assert.equal(october.days[25].goalComplete, false);
  const november = d.calendarMonth(result.activityDays, 2026, 11);
  assert.equal(november.days.length, 30); assert.equal(november.goalDays, 0);
  const clamped = d.calendarMonth(result.activityDays, 2026, 14);
  assert.equal(clamped.month, 12);
});

test('practice timestamps follow the saved timezone across midnight and DST', () => {
  const india = { timeZone: 'Asia/Kolkata', startedAt: at('2026-10-01T00:00:00Z') };
  const summaryIndia = d.dailyLearningSummary(emptyStories(), v.emptyVocabularyProgress(), india, at('2026-10-29T12:00:00Z'), {
    practiceTimes: [at('2026-10-28T18:29:59Z'), at('2026-10-28T18:30:01Z')],
  });
  assert.deepEqual(Object.keys(summaryIndia.activityDays).sort(), ['2026-10-28', '2026-10-29']);
  assert.equal(summaryIndia.activityDays['2026-10-29'].practice, true);
  const berlin = { timeZone: 'Europe/Berlin', startedAt: at('2026-03-01T00:00:00Z') };
  const spring = d.dailyLearningSummary(emptyStories(), v.emptyVocabularyProgress(), berlin, at('2026-03-30T12:00:00Z'), {
    practiceTimes: [at('2026-03-28T22:59:59Z'), at('2026-03-28T23:00:01Z'), at('2026-03-29T21:59:59Z'), at('2026-03-29T22:00:01Z')],
  });
  assert.deepEqual(Object.keys(spring.activityDays).sort(), ['2026-03-28', '2026-03-29', '2026-03-30']);
  assert.equal(spring.week.filter(day => day.practice).length, 3);
  // Zero and future timestamps are never invented as activity.
  const ignored = d.dailyLearningSummary(emptyStories(), v.emptyVocabularyProgress(), { ...berlin, startedAt: 0 }, at('2026-03-30T12:00:00Z'), { practiceTimes: [0, at('2026-04-01T00:00:00Z')] });
  assert.equal(Object.keys(ignored.activityDays).length, 0);
});

test('timestamped practice events merge across devices and invalid activity is ignored', () => {
  const empty = learning.emptyLearningProgress();
  const a = learning.addLearningActivity(empty, 'grammar', 'lesson-a:set', at('2026-10-29T09:00:00Z'));
  const b = learning.addLearningActivity(empty, 'video', '1:test', at('2026-10-29T10:00:00Z'));
  const ab = learning.mergeLearningProgress(a, b), ba = learning.mergeLearningProgress(b, a);
  assert.deepEqual(ab.activity, ba.activity);
  assert.equal(Object.keys(ab.activity).length, 2);
  assert.equal(learning.addLearningActivity(a, 'grammar', 'lesson-a:set', at('2026-10-29T09:00:00Z')), a, 'repeating the same event is idempotent');
  assert.equal(learning.addLearningActivity(empty, 'grammar', '', 1000), empty);
  assert.equal(learning.addLearningActivity(empty, 'grammar', 'x', 0), empty);
  const read = learning.readLearningProgress({ activity: { 'grammar:lesson:1': { kind: 'grammar', id: 'lesson', at: 1000 }, 'bad key!': { kind: 'grammar', id: 'x', at: 1 }, 'video:1': { kind: 'video', id: '1', at: 'today' } } });
  assert.deepEqual(Object.keys(read.activity ?? {}), ['grammar:lesson:1']);
  const safe = learning.addLearningActivity(empty, 'podcast', '__proto__/../../bad slug', 1000);
  assert.equal(Object.keys(safe.activity).length, 1);
  assert.ok(Object.keys(safe.activity)[0].startsWith('podcast:'));
});

test('hero daily panel shows a concrete continue action and calendar link', async () => {
  const { DailyLearning } = await vite.ssrLoadModule('/app/components/daily-learning.tsx');
  const markup = renderToStaticMarkup(React.createElement(DailyLearning, {
    summary: summary(),
    level: 'A1',
    signedIn: true,
    variant: 'hero',
    continueAction: { href: '/books/a1/der-schluessel-im-blauen-korb/12', label: 'Continue where you left off', detail: 'Der Schlüssel im blauen Korb · page 12 of 200' },
  }));
  assert.match(markup, /daily-learning--hero/);
  assert.match(markup, /Continue where you left off/);
  assert.match(markup, /href="\/books\/a1\/der-schluessel-im-blauen-korb\/12"/);
  assert.match(markup, /href="\/account#learning-activity"/);
  assert.match(markup, /Activity calendar/);
  assert.equal((markup.match(/<progress /g) ?? []).length, 2);
});

test('video practice timestamps follow saved lesson activity and ignore future or zero values', () => {
  const previous = globalThis.localStorage;
  const now = at('2026-10-29T12:00:00Z');
  const past = at('2026-10-28T10:00:00Z');
  const future = at('2026-10-30T10:00:00Z');
  const store = {
    '1': { blocks: { test: { score: 4, total: 4 } }, updatedAt: past, firstPassedAt: past },
    '2': { blocks: {}, updatedAt: future, lastReviewedAt: 0 },
  };
  globalThis.localStorage = {
    getItem: key => key === 'leselaut.videoCourse.v3' ? JSON.stringify(store) : null,
    setItem() {}, removeItem() {},
  };
  try {
    const times = activities.videoPracticeTimes(now);
    assert.ok(times.includes(past));
    assert.ok(!times.includes(0));
    assert.ok(!times.includes(future));
  } finally {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  }
});
