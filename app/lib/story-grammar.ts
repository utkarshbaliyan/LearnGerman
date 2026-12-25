import { READING_STORIES, type ReadingStory } from './reading-path';
import { GRAMMAR_SEO } from '../grammar/seo';

// Stories link to lessons of their own level, and lessons link back to stories of that level.
// The graded path stories were written one per lesson: story n of a level practises its nth lesson.
const isPath = (story: ReadingStory) => story.level !== 'B2' && story.number <= 24;
const lessonsOf = (level: string) => Object.keys(GRAMMAR_SEO).filter(id => id.startsWith(`${level.toLowerCase()}-`));

// Other stories: the story's own grammar note, where it names the topic of a lesson of that level.
const TOPICS: Record<string, string[]> = {
  'Comparisons': ['a2-2-2'],
  'Concession and contrast': ['b1-3-3'],
  'Conversational past': ['a2-3-1'],
  'Dative in context': ['a1-4-1', 'a2-1-1'],
  'Earlier past': ['b1-2-2'],
  'Genitive and noun phrases': ['b1-1-2'],
  'Hypothetical choices': ['b1-2-6'],
  'Location and direction': ['a1-4-3', 'a2-1-2'],
  'Modal verbs': ['a1-3-1'],
  'Negation in context': ['a1-1-6'],
  'Objects in context': ['a1-2-5'],
  'Passive voice': ['b1-2-4'],
  'Past narration': ['a2-3-2'],
  'Plans': ['a2-3-3'],
  'Possession and reference': ['a1-2-6'],
  'Questions and clarification': ['a1-1-5'],
  'Requests and instructions': ['a1-3-3'],
  'Separable verbs': ['a1-3-2'],
  'Singular and plural': ['a1-2-3'],
  'Time and conditions': ['a2-3-5'],
  'Time expressions': ['a1-4-4'],
};

/** One lesson where the data names one; otherwise two, rotated so every lesson gets links. */
export function lessonsForStory(storyId: string): string[] {
  const story = READING_STORIES.find(item => item.id === storyId);
  if (!story) return [];
  const lessons = lessonsOf(story.level);
  if (isPath(story)) return [lessons[story.number - 1]];
  const prefix = `${story.level.toLowerCase()}-`;
  const topic = TOPICS[String(story.grammar).split(':')[0]]?.find(id => id.startsWith(prefix));
  if (topic) return [topic];
  return [0, Math.floor(lessons.length / 2)].map(offset => lessons[(story.number + offset) % lessons.length]);
}

/** Three stories of the lesson's level, different for each lesson. C1 has no stories yet. */
export function storiesForLesson(lessonId: string): ReadingStory[] {
  const level = lessonId.split('-')[0].toUpperCase(), lessons = lessonsOf(level), index = lessons.indexOf(lessonId);
  const stories = READING_STORIES.filter(item => item.level === level);
  if (index < 0 || !stories.length) return [];
  const own = stories.filter(item => isPath(item) && item.number === index + 1);
  const pool = stories.filter(item => !isPath(item));
  const stride = Math.max(1, Math.floor(pool.length / (lessons.length * 3)));
  return [...own, ...[0, 1, 2].map(offset => pool[(index * 3 + offset) * stride % pool.length])].slice(0, 3);
}
