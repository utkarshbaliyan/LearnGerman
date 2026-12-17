import type { LearningProgress } from './learning-state';
import type { VocabularyProgress } from './progress-sync';
import type { StoryProgress } from './story-progress';

export const DAILY_WORD_GOAL = 5;
const DAY = 86_400_000;
export type DailyLearningSettings = { timeZone: string; startedAt: number };
export type FirstWordLearning = { key: string; at: number };
export function validActivityTime(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 8_640_000_000_000_000;
}
export function firstCompletion(...values: unknown[]) {
  const times = values.filter(validActivityTime);
  return times.length ? Math.min(...times) : undefined;
}
export function readFirstWordLearning(value: unknown): FirstWordLearning | undefined {
  if (!value || typeof value !== 'object') return;
  const v = value as FirstWordLearning;
  if (typeof v.key === 'string' && v.key.startsWith('de:') && v.key.length > 3 && v.key.length <= 200 && validActivityTime(v.at)) return { key: v.key, at: v.at };
}
export function firstWordLearning(...values: unknown[]): FirstWordLearning | undefined {
  return values.map(readFirstWordLearning).filter(v => v !== undefined).sort((a, b) => a.at - b.at || (a.key === b.key ? 0 : a.key < b.key ? -1 : 1))[0];
}
export function readDailyLearningSettings(value: unknown): DailyLearningSettings | undefined {
  if (!value || typeof value !== 'object') return;
  const v = value as DailyLearningSettings;
  if (typeof v.timeZone !== 'string' || v.timeZone.length > 100 || !validActivityTime(v.startedAt)) return;
  try { new Intl.DateTimeFormat('en', { timeZone: v.timeZone }); return { timeZone: v.timeZone, startedAt: v.startedAt }; } catch { return; }
}
export function mergeDailyLearningSettings(a: unknown, b: unknown) {
  return [readDailyLearningSettings(a), readDailyLearningSettings(b)].filter(v => v !== undefined).sort((x, y) => x.startedAt - y.startedAt || (x.timeZone === y.timeZone ? 0 : x.timeZone < y.timeZone ? -1 : 1))[0];
}
/** A later unmark changes status, but does not make a story new again. */
export function previouslyCompletedStories(progress: StoryProgress) {
  return new Set(Object.entries(progress.entries).filter(([, entry]) => entry.completed || validActivityTime(entry.firstCompletedAt)).map(([id]) => id));
}
function calendarDay(at: number, formatter: Intl.DateTimeFormat) {
  const parts = formatter.formatToParts(at);
  const part = (name: string) => Number(parts.find(p => p.type === name)?.value);
  return Date.UTC(part('year'), part('month') - 1, part('day')) / DAY;
}
function dayDate(day: number) {
  return new Date(day * DAY).toISOString().slice(0, 10);
}
export type DailyActivityDay = {
  date: string;
  goalComplete: boolean;
  practice: boolean;
  stories: number;
  words: number;
};
export type DailyExtraSources = {
  /** Timestamps of meaningful practice events (sessions, grammar, video, podcasts). */
  practiceTimes?: Iterable<number>;
};
export type CalendarMonthDay = DailyActivityDay & { day: number };
export type CalendarMonth = {
  year: number;
  month: number;
  label: string;
  /** Monday-first leading empty cells before the first day. */
  offset: number;
  days: CalendarMonthDay[];
  goalDays: number;
  activeDays: number;
};
export function dailyLearningSummary(
  stories: StoryProgress,
  vocabulary: VocabularyProgress,
  settings: LearningProgress['daily'],
  now = Date.now(),
  extras: DailyExtraSources = {},
) {
  const timeZone = readDailyLearningSettings(settings)?.timeZone ?? 'UTC';
  const formatter = new Intl.DateTimeFormat('en', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const today = calendarDay(now, formatter);
  const days = new Map<number, { stories: Set<string>; words: Set<string>; practice: boolean }>();
  function entry(day: number) {
    const value = days.get(day) ?? { stories: new Set<string>(), words: new Set<string>(), practice: false };
    days.set(day, value);
    return value;
  }
  function add(at: number | undefined, kind: 'stories' | 'words', key: string) {
    // Zero means a pre-existing/imported achievement, not a new learning event.
    if (!validActivityTime(at) || at === 0 || at > now) return;
    const value = entry(calendarDay(at, formatter));
    value[kind].add(key);
    value.practice = true;
  }
  function addPractice(at: number | undefined) {
    if (!validActivityTime(at) || at === 0 || at > now) return;
    entry(calendarDay(at, formatter)).practice = true;
  }
  for (const [id, story] of Object.entries(stories.entries)) add(story.firstCompletedAt, 'stories', id);
  const firstWords = new Map<string, number>();
  for (const card of Object.values(vocabulary.cards ?? {})) {
    const first = readFirstWordLearning(card.firstLearned);
    if (first) firstWords.set(first.key, Math.min(firstWords.get(first.key) ?? Infinity, first.at));
  }
  for (const [key, at] of firstWords) add(at, 'words', key);
  // Flashcard recall attempts are practice even when no new word was learned.
  for (const recall of Object.values(vocabulary.recalls ?? {})) addPractice(recall.at);
  for (const at of extras.practiceTimes ?? []) addPractice(at);
  const complete = (day: number) => (days.get(day)?.stories.size ?? 0) >= 1 || (days.get(day)?.words.size ?? 0) >= DAILY_WORD_GOAL;
  const practice = (day: number) => complete(day) || days.get(day)?.practice === true;
  const completedDays = [...days.keys()].filter(complete).sort((a, b) => a - b);
  let best = 0, run = 0, previous = -Infinity;
  for (const day of completedDays) { run = day === previous + 1 ? run + 1 : 1; best = Math.max(best, run); previous = day; }
  let streak = 0, end = complete(today) ? today : today - 1;
  while (complete(end--)) streak++;
  const activityDays: Record<string, DailyActivityDay> = Object.fromEntries([...days.keys()].sort((a, b) => a - b).map(day => {
    const value = days.get(day)!;
    const date = dayDate(day);
    return [date, {
      date,
      goalComplete: complete(day),
      practice: practice(day),
      stories: value.stories.size,
      words: value.words.size,
    }];
  }));
  const practiceDays = Object.values(activityDays).filter(day => day.practice).length;
  const goalDays = Object.values(activityDays).filter(day => day.goalComplete).length;
  return {
    timeZone, today: dayDate(today), todayComplete: complete(today), todayPractice: practice(today), streak, best,
    stories: days.get(today)?.stories.size ?? 0, words: days.get(today)?.words.size ?? 0,
    goalDays, practiceDays, activityDays,
    week: Array.from({ length: 7 }, (_, i) => {
      const day = today - 6 + i, date = new Date(day * DAY);
      return { date: date.toISOString().slice(0, 10), label: new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' }).format(date), complete: complete(day), practice: practice(day), today: day === today };
    }),
  };
}
/** Build one Monday-first calendar month from the local activity days map. */
export function calendarMonth(activityDays: Record<string, DailyActivityDay>, year: number, month: number): CalendarMonth {
  const safeYear = Math.trunc(year), safeMonth = Math.min(12, Math.max(1, Math.trunc(month)));
  const first = new Date(Date.UTC(safeYear, safeMonth - 1, 1));
  const total = new Date(Date.UTC(safeYear, safeMonth, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  const pad = (value: number) => String(value).padStart(2, '0');
  const days = Array.from({ length: total }, (_, index) => {
    const day = index + 1;
    const date = `${safeYear}-${pad(safeMonth)}-${pad(day)}`;
    const data = activityDays[date];
    return {
      date, day,
      goalComplete: data?.goalComplete === true,
      practice: data?.practice === true,
      stories: data?.stories ?? 0,
      words: data?.words ?? 0,
    };
  });
  return {
    year: safeYear, month: safeMonth,
    label: new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first),
    offset, days,
    goalDays: days.filter(day => day.goalComplete).length,
    activeDays: days.filter(day => day.practice).length,
  };
}
