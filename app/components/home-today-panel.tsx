'use client';

import { useEffect, useMemo, useState } from 'react';
import { useStoryProgress } from '@/app/hooks/use-story-progress';
import { useVocabularyProgress } from '@/app/hooks/use-vocabulary-progress';
import { useLearningProgress } from '@/app/hooks/use-learning-progress';
import { useLearningClock } from '@/app/hooks/use-review-words';
import { dailyLearningSummary, previouslyCompletedStories } from '@/app/lib/daily-learning';
import { learningPracticeTimes, videoPracticeTimes } from '@/app/lib/activity-sources';
import { grammarOverview, type HomeGrammarLesson } from '@/app/lib/home-progress';
import { recommendStory } from '@/app/lib/learning-state';
import { BOOK_CATALOG, type BookCatalogEntry } from '@/app/lib/book-catalog';
import { BOOK_PAGE_COUNT, readBookBookmark } from '@/app/lib/book-bookmark';
import { readCourseProgress, readGrammarProgress, type GrammarProgress, type StoredCourseProgress } from '@/app/lib/progress-sync';
import { PROGRESS_SYNCED_EVENT } from '@/app/lib/cloud-progress-keys';
import { PUBLISHED_EPISODES, episodePath } from '@/app/video-course/episode-index';
import { onProgressChange, readAllEpisodes, readCourseMeta } from '@/app/video-course/progress';
import { PODCAST_COMPANIONS } from '@/app/lib/podcast-companions';
import { PODCAST_PROGRESS_STORAGE_KEY, podcastEpisodeProgress, readPodcastProgress } from '@/app/lib/podcast-progress';
import type { HomeStorySummary } from '@/app/lib/reading-path';
import { DailyLearning } from './daily-learning';

type ResumeExtras = {
  grammar: GrammarProgress | null;
  course: StoredCourseProgress | null;
  book: { book: BookCatalogEntry; page: number } | null;
  video: { started: boolean; nextEpisode: number | null } | null;
  podcastNext: { slug: string; title: string } | null;
};

function readResumeExtras(): ResumeExtras {
  let grammar: GrammarProgress | null = null, course: StoredCourseProgress | null = null;
  try { grammar = readGrammarProgress(localStorage); course = readCourseProgress(localStorage); } catch { /* optional */ }
  let book: ResumeExtras['book'] = null;
  try {
    const bookmarks = BOOK_CATALOG.map(entry => ({ book: entry, mark: readBookBookmark(localStorage, entry.id) }))
      .filter((entry): entry is { book: BookCatalogEntry; mark: { page: number; updatedAt: number } } => Boolean(entry.mark))
      .sort((a, b) => b.mark.updatedAt - a.mark.updatedAt);
    if (bookmarks[0]) book = { book: bookmarks[0].book, page: bookmarks[0].mark.page };
  } catch { /* optional */ }
  let video: ResumeExtras['video'] = null;
  try {
    const all = readAllEpisodes(), meta = readCourseMeta();
    const passed = new Set(PUBLISHED_EPISODES.filter(e => {
      const test = all[e.n]?.blocks?.test;
      return Boolean(test && test.total > 0 && test.score / test.total >= 0.8);
    }).map(e => e.n));
    const published = new Set(PUBLISHED_EPISODES.map(e => e.n));
    const lastEp = meta.last?.episode;
    const lastTest = lastEp ? all[lastEp]?.blocks?.test : undefined;
    const lastPassed = Boolean(lastTest && lastTest.total > 0 && lastTest.score / lastTest.total >= 0.8);
    const nextEpisode = lastEp && published.has(lastEp) && !lastPassed
      ? lastEp
      : PUBLISHED_EPISODES.find(e => !passed.has(e.n))?.n ?? null;
    const started = passed.size > 0 || meta.activeDays.length > 0 || Boolean(lastEp);
    video = { started, nextEpisode };
  } catch { /* optional */ }
  let podcastNext: ResumeExtras['podcastNext'] = null;
  try {
    const stored = readPodcastProgress(JSON.parse(localStorage.getItem(PODCAST_PROGRESS_STORAGE_KEY) ?? '{}'));
    const episode = PODCAST_COMPANIONS.find(item => podcastEpisodeProgress(stored, item.slug)?.completed);
    const next = PODCAST_COMPANIONS.find(item => !podcastEpisodeProgress(stored, item.slug)?.completed);
    if (episode && next) podcastNext = { slug: next.slug, title: next.title };
  } catch { /* optional */ }
  return { grammar, course, book, video, podcastNext };
}

/** Signed-in hero companion: today's streak, daily tasks and concrete resume shortcut. */
export function HomeTodayPanel({ stories, grammarLessons }: { stories: HomeStorySummary[]; grammarLessons: HomeGrammarLesson[] }) {
  const { progress: storyProgress, completedIds, hydrated: storiesReady } = useStoryProgress();
  const { progress: vocabulary, hydrated: vocabularyReady } = useVocabularyProgress();
  const { progress: learning, hydrated: learningReady } = useLearningProgress();
  const now = useLearningClock(true);
  const [extras, setExtras] = useState<ResumeExtras | null>(null);

  useEffect(() => {
    const refresh = () => setExtras(readResumeExtras());
    const frame = requestAnimationFrame(refresh);
    const stopVc = onProgressChange(refresh);
    const onStorage = (event: StorageEvent) => { if (event.key === null || event.key.startsWith('leselaut')) refresh(); };
    window.addEventListener(PROGRESS_SYNCED_EVENT, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      cancelAnimationFrame(frame); stopVc();
      window.removeEventListener(PROGRESS_SYNCED_EVENT, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const summary = useMemo(() => dailyLearningSummary(storyProgress, vocabulary, learning.daily, now, {
    practiceTimes: [...learningPracticeTimes(learning), ...videoPracticeTimes(now)],
  }), [storyProgress, vocabulary, learning, now]);

  const resume = useMemo(() => {
    const sessions = Object.values(learning.sessions).sort((a, b) => b.startedAt - a.startedAt);
    const unfinished = sessions.find(s => !s.finishedAt && stories.some(story => story.id === s.storyId));
    if (unfinished) return { href: '#today', label: 'Continue where you left off', detail: 'Your unfinished learning session is ready below.' };
    if (extras?.book) return {
      href: `${extras.book.book.path}/${extras.book.page}`,
      label: 'Continue where you left off',
      detail: `${extras.book.book.title} · page ${extras.book.page} of ${BOOK_PAGE_COUNT}`,
    };
    const reviewDue = Object.values(vocabulary.cards ?? {}).filter(card => card.status !== 'unlearned' && card.dueAt > 0 && card.dueAt <= now).length;
    if (reviewDue > 0) return {
      href: '/?view=review',
      label: 'Continue where you left off',
      detail: `${reviewDue} saved word${reviewDue === 1 ? '' : 's'} due for review.`,
    };
    const grammar = extras?.grammar && extras?.course ? grammarOverview(extras.grammar, extras.course, grammarLessons) : null;
    if (grammar?.started && grammar.next) return {
      href: `/grammar?lesson=${grammar.next.id}`,
      label: 'Continue where you left off',
      detail: `Grammar · ${grammar.next.title}`,
    };
    if (extras?.video?.started && extras.video.nextEpisode) return {
      href: episodePath(extras.video.nextEpisode),
      label: 'Continue where you left off',
      detail: `A1 Video Course · Episode ${extras.video.nextEpisode}`,
    };
    if (extras?.podcastNext) return {
      href: `/podcasts/${extras.podcastNext.slug}`,
      label: 'Continue where you left off',
      detail: `Podcasts · ${extras.podcastNext.title}`,
    };
    const completedBefore = previouslyCompletedStories(storyProgress);
    const nextStory = learning.preferences
      ? recommendStory(stories, learning.preferences, completedBefore, sessions)
      : stories.find(story => story.level === 'A1' && !completedBefore.has(story.id)) ?? stories[0];
    if (nextStory) return {
      href: `/stories/${nextStory.id}`,
      label: 'Start your next story',
      detail: `${nextStory.title} · ${nextStory.level}`,
    };
    return { href: '/stories', label: 'Start with a story', detail: 'Choose a story at your level.' };
  }, [learning, vocabulary, storyProgress, stories, grammarLessons, extras, now]);

  const ready = storiesReady && vocabularyReady && learningReady && extras !== null;
  if (!ready) return <aside className="home-today home-today--loading" aria-label="Today on LeseLaut"><p role="status">Loading today’s plan…</p></aside>;

  const dailyStory = (() => {
    const completedBefore = previouslyCompletedStories(storyProgress);
    const sessions = Object.values(learning.sessions).sort((a, b) => b.startedAt - a.startedAt);
    return learning.preferences
      ? recommendStory(stories, learning.preferences, completedBefore, sessions)
      : stories.find(story => story.level === 'A1' && !completedBefore.has(story.id));
  })();

  return <aside className="home-today" aria-label="Today on LeseLaut">
    <DailyLearning
      summary={summary}
      story={dailyStory && !completedIds.has(dailyStory.id) ? dailyStory : undefined}
      level={learning.preferences?.level ?? 'A1'}
      signedIn
      variant="hero"
      continueAction={resume}
    />
  </aside>;
}
