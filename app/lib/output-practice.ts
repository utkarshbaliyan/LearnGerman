import { getChapterOutputTask, type ChapterOutputTask } from './chapter-output-tasks';

export const OUTPUT_LEVELS = ['A2', 'B1'] as const;
export type OutputLevel = typeof OUTPUT_LEVELS[number];
export const outputTaskPath = (id: string) => `/writing-speaking/${id}`;

/** Task IDs match grammar lesson IDs, so every task practises one lesson. A1 has its own video-course tasks. */
export const OUTPUT_TASKS: ChapterOutputTask[] = OUTPUT_LEVELS.flatMap(level =>
  Array.from({ length: 24 }, (_, i) => getChapterOutputTask(`${level.toLowerCase()}-${Math.floor(i / 6) + 1}-${i % 6 + 1}`)!));

export function hasOutputTask(id: string) { return OUTPUT_TASKS.some(task => task.id === id); }
