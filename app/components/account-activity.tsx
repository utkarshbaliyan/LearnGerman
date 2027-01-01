'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight, BookMarked, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight,
  Flame, GraduationCap, Headphones, Languages, PlayCircle, Trophy,
} from 'lucide-react';
import { useStoryProgress } from '@/app/hooks/use-story-progress';
import { useVocabularyProgress } from '@/app/hooks/use-vocabulary-progress';
import { useLearningProgress } from '@/app/hooks/use-learning-progress';
import { useLearningClock } from '@/app/hooks/use-review-words';
import { calendarMonth, dailyLearningSummary } from '@/app/lib/daily-learning';
import { learningPracticeTimes, videoPracticeTimes } from '@/app/lib/activity-sources';
import { isRememberedCard, readGrammarProgress } from '@/app/lib/progress-sync';
import { readAllEpisodes } from '@/app/video-course/progress';
import { PUBLISHED_EPISODES } from '@/app/video-course/episode-index';
import { VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';
import { PODCAST_COMPANIONS, PODCAST_PAGES } from '@/app/lib/podcast-companions';
import { PODCAST_PROGRESS_STORAGE_KEY, podcastProgressSummary, readPodcastProgress } from '@/app/lib/podcast-progress';
import { BOOK_CATALOG, type BookCatalogEntry } from '@/app/lib/book-catalog';
import { BOOK_PAGE_COUNT, readBookBookmark } from '@/app/lib/book-bookmark';
import { PROGRESS_SYNCED_EVENT } from '@/app/lib/cloud-progress-keys';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const dateFormatter = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

type ExtraProgress = {
  grammar: number;
  videoPassed: number;
  podcasts: number;
  book: { book: BookCatalogEntry; page: number } | null;
};

function readExtraProgress(): ExtraProgress {
  let grammar = 0;
  try { grammar = readGrammarProgress(localStorage).completed.length; } catch { /* progress stays optional */ }
  let videoPassed = 0;
  try {
    const all = readAllEpisodes();
    videoPassed = PUBLISHED_EPISODES.filter(episode => {
      const test = all[episode.n]?.blocks?.test;
      return Boolean(test && test.total > 0 && test.score / test.total >= 0.8);
    }).length;
  } catch { /* progress stays optional */ }
  let podcasts = 0;
  try {
    const stored = readPodcastProgress(JSON.parse(localStorage.getItem(PODCAST_PROGRESS_STORAGE_KEY) ?? '{}'));
    podcasts = podcastProgressSummary(stored, PODCAST_COMPANIONS).completed;
  } catch { /* progress stays optional */ }
  let book: ExtraProgress['book'] = null;
  try {
    const marks = BOOK_CATALOG.map(entry => ({ book: entry, mark: readBookBookmark(localStorage, entry.id) }))
      .filter((entry): entry is { book: BookCatalogEntry; mark: { page: number; updatedAt: number } } => Boolean(entry.mark))
      .sort((a, b) => b.mark.updatedAt - a.mark.updatedAt);
    if (marks[0]) book = { book: marks[0].book, page: marks[0].mark.page };
  } catch { /* progress stays optional */ }
  return { grammar, videoPassed, podcasts, book };
}

export function AccountActivity() {
  const { progress: storyProgress, completedIds, hydrated: storiesReady } = useStoryProgress();
  const { progress: vocabulary, hydrated: vocabularyReady } = useVocabularyProgress();
  const { progress: learning, hydrated: learningReady } = useLearningProgress();
  const now = useLearningClock(true);
  const [extra, setExtra] = useState<ExtraProgress | null>(null);
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number } | null>(null);

  useEffect(() => {
    const refresh = () => setExtra(readExtraProgress());
    const frame = requestAnimationFrame(refresh);
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === PODCAST_PROGRESS_STORAGE_KEY || event.key.startsWith('leselaut:')) refresh();
    };
    window.addEventListener(PROGRESS_SYNCED_EVENT, refresh);
    window.addEventListener('vc-progress', refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener(PROGRESS_SYNCED_EVENT, refresh);
      window.removeEventListener('vc-progress', refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const summary = useMemo(() => dailyLearningSummary(storyProgress, vocabulary, learning.daily, now, {
    practiceTimes: [...learningPracticeTimes(learning), ...videoPracticeTimes(now)],
  }), [storyProgress, vocabulary, learning, now]);

  if (!storiesReady || !vocabularyReady || !learningReady || !extra) {
    return <section className="account-activity" id="learning-activity" aria-labelledby="account-activity-title">
      <div className="account-activity-heading"><div><span className="reading-eyebrow">Your progress</span><h2 id="account-activity-title">Your learning activity</h2></div></div>
      <p role="status">Loading your learning activity…</p>
    </section>;
  }

  const todayParts = summary.today.split('-').map(Number);
  const cursor = monthCursor ?? { year: todayParts[0], month: todayParts[1] };
  const calendar = calendarMonth(summary.activityDays, cursor.year, cursor.month);
  const atCurrentMonth = cursor.year === todayParts[0] && cursor.month === todayParts[1];
  function moveMonth(delta: number) {
    const next = new Date(Date.UTC(cursor.year, cursor.month - 1 + delta, 1));
    setMonthCursor({ year: next.getUTCFullYear(), month: next.getUTCMonth() + 1 });
  }
  const familiar = Object.keys(vocabulary.cards ?? {}).length
    ? Object.values(vocabulary.cards ?? {}).filter(card => card.status === 'learned' || isRememberedCard(card)).length
    : vocabulary.learnedKeys.length;
  const review = Object.keys(vocabulary.cards ?? {}).length
    ? Object.values(vocabulary.cards ?? {}).filter(card => card.status === 'review' && !isRememberedCard(card)).length
    : vocabulary.reviewKeys.length;
  const streakMessage = summary.todayComplete
    ? 'Today’s daily goal is complete. Your streak is safe until tomorrow.'
    : summary.streak
      ? 'Complete one daily task today to keep your streak going.'
      : 'Complete one small task today to start a new streak.';

  return <section className="account-activity" id="learning-activity" aria-labelledby="account-activity-title">
    <div className="account-activity-heading">
      <div>
        <span className="reading-eyebrow">Your progress</span>
        <h2 id="account-activity-title">Your learning activity</h2>
        <p>Streaks follow your daily goal: finish <strong>one new story</strong> or practise <strong>5 new words</strong>. Other practice keeps the calendar active without changing the streak rule.</p>
      </div>
    </div>

    <div className="account-activity-stats">
      <article className="account-stat account-stat--streak">
        <span className="account-stat-icon"><Flame aria-hidden="true" /></span>
        <div><strong>{summary.streak}</strong><span>day{summary.streak === 1 ? '' : 's'} current streak</span></div>
      </article>
      <article className="account-stat">
        <span className="account-stat-icon"><Trophy aria-hidden="true" /></span>
        <div><strong>{summary.best}</strong><span>best streak</span></div>
      </article>
      <article className="account-stat">
        <span className="account-stat-icon"><CalendarDays aria-hidden="true" /></span>
        <div><strong>{summary.goalDays}</strong><span>goal day{summary.goalDays === 1 ? '' : 's'}</span></div>
      </article>
      <article className="account-stat">
        <span className="account-stat-icon"><Check aria-hidden="true" /></span>
        <div><strong>{summary.practiceDays}</strong><span>active day{summary.practiceDays === 1 ? '' : 's'}</span></div>
      </article>
    </div>

    <div className="account-calendar">
      <div className="account-calendar-head">
        <div>
          <h3 id="account-calendar-title">{calendar.label}</h3>
          <p>{plural(calendar.goalDays, 'goal day')} · {plural(calendar.activeDays, 'active day')}</p>
        </div>
        <div className="account-calendar-nav" role="group" aria-label="Change month">
          <button type="button" onClick={() => moveMonth(-1)} aria-label="Previous month"><ChevronLeft aria-hidden="true" /></button>
          <button type="button" onClick={() => moveMonth(1)} aria-label="Next month" disabled={atCurrentMonth}><ChevronRight aria-hidden="true" /></button>
        </div>
      </div>
      <div className="account-calendar-weekdays" aria-hidden="true">{WEEKDAYS.map(day => <span key={day}>{day}</span>)}</div>
      <div className="account-calendar-grid" role="list" aria-labelledby="account-calendar-title">
        {Array.from({ length: calendar.offset }, (_, index) => <span key={`empty-${index}`} className="account-calendar-empty" aria-hidden="true" />)}
        {calendar.days.map(day => {
          const isToday = day.date === summary.today;
          const status = day.goalComplete ? 'daily goal complete' : day.practice ? 'learning activity' : 'no learning activity';
          const spelled = dateFormatter.format(new Date(`${day.date}T00:00:00Z`));
          return <span
            key={day.date}
            role="listitem"
            className={`account-calendar-day${day.goalComplete ? ' is-goal' : day.practice ? ' is-practice' : ''}${isToday ? ' is-today' : ''}`}
            aria-label={`${spelled}${isToday ? ', today' : ''}: ${status}`}
            aria-current={isToday ? 'date' : undefined}
            title={status}
          >
            <span aria-hidden="true">{day.day}</span>
            {day.goalComplete ? <Check className="account-calendar-mark" aria-hidden="true" /> : day.practice ? <span className="account-calendar-dot" aria-hidden="true" /> : null}
          </span>;
        })}
      </div>
      <div className="account-calendar-legend" aria-label="Calendar legend">
        <span><i className="is-goal" aria-hidden="true"><Check /></i> Daily goal complete</span>
        <span><i className="is-practice" aria-hidden="true"><b /></i> Learning activity</span>
        <span><i className="is-today" aria-hidden="true" /> Today</span>
      </div>
      <p className="account-calendar-note">{streakMessage} Days reset at midnight ({summary.timeZone.replaceAll('_', ' ')}). Page visits and sign-ins never count as activity.</p>
    </div>

    <div className="account-progress-grid" aria-label="Progress across LeseLaut">
      <Link className="account-progress-card" href="/stories">
        <span className="account-progress-icon"><BookOpen aria-hidden="true" /></span>
        <div><span>Stories</span><strong>{completedIds.size} completed</strong><small>Read, listen and check a new story.</small></div>
        <ArrowUpRight aria-hidden="true" />
      </Link>
      <Link className="account-progress-card" href="/vocabulary">
        <span className="account-progress-icon"><Languages aria-hidden="true" /></span>
        <div><span>Vocabulary</span><strong>{familiar} familiar · {review} in review</strong><small>Recall your saved words.</small></div>
        <ArrowUpRight aria-hidden="true" />
      </Link>
      <Link className="account-progress-card" href="/grammar">
        <span className="account-progress-icon"><GraduationCap aria-hidden="true" /></span>
        <div><span>Grammar</span><strong>{extra.grammar} lessons completed</strong><small>Practise a rule and finish a set.</small></div>
        <ArrowUpRight aria-hidden="true" />
      </Link>
      {VIDEO_COURSE_PUBLIC && <Link className="account-progress-card" href="/video-course">
        <span className="account-progress-icon"><PlayCircle aria-hidden="true" /></span>
        <div><span>Video course</span><strong>{extra.videoPassed} of {PUBLISHED_EPISODES.length} lessons passed</strong><small>Continue the next A1 episode.</small></div>
        <ArrowUpRight aria-hidden="true" />
      </Link>}
      <Link className="account-progress-card" href={extra.book ? `${extra.book.book.path}/${extra.book.page}` : '/books'}>
        <span className="account-progress-icon"><BookMarked aria-hidden="true" /></span>
        <div><span>Books</span><strong>{extra.book ? `Page ${extra.book.page} of ${BOOK_PAGE_COUNT}` : 'Start a graded novel'}</strong><small>{extra.book ? extra.book.book.title : 'Read one page at a time with audio.'}</small></div>
        <ArrowUpRight aria-hidden="true" />
      </Link>
      <Link className="account-progress-card" href={PODCAST_COMPANIONS[0] ? `/podcasts/${PODCAST_COMPANIONS[0].slug}` : '/podcasts'}>
        <span className="account-progress-icon"><Headphones aria-hidden="true" /></span>
        <div><span>Podcasts</span><strong>{PODCAST_COMPANIONS.length > 0 ? `${extra.podcasts} of ${PODCAST_COMPANIONS.length} episodes listened` : `${PODCAST_PAGES.length} episodes to read`}</strong><small>Follow a transcript and check the quiz.</small></div>
        <ArrowUpRight aria-hidden="true" />
      </Link>
    </div>
    {process.env.NODE_ENV !== 'production' && <span hidden data-account-activity="ready" />}
  </section>;
}
