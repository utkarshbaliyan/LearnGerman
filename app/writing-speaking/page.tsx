import Link from 'next/link';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { ALL_GRAMMAR_LESSONS } from '@/app/grammar/course';
import { OUTPUT_LEVELS, OUTPUT_TASKS, outputTaskPath } from '@/app/lib/output-practice';
import { breadcrumbs, pageMetadata } from '@/app/lib/seo';
import { TaskList, type TaskLevel } from './task-list';

export const metadata = pageMetadata('German Writing and Speaking Practice A2–B1',
  `${OUTPUT_TASKS.length} free German writing and speaking tasks for A2 and B1, with useful phrases, example answers and checklists. Record yourself and compare.`, '/writing-speaking');

const GOALS = { A2: 'Write short messages and answer everyday questions.', B1: 'Write connected texts, explain reasons and give your opinion.' };
const lessonTitles = new Map(ALL_GRAMMAR_LESSONS.map(lesson => [lesson.id, lesson.title]));
const levels: TaskLevel[] = OUTPUT_LEVELS.map(level => ({
  level, goal: GOALS[level],
  tasks: OUTPUT_TASKS.filter(task => task.level === level).map(task => ({ id: task.id, title: task.title, href: outputTaskPath(task.id), grammar: lessonTitles.get(task.id) ?? '' })),
}));

export default function WritingSpeakingPage() {
  return <div className="site-shell"><SiteHeader active="output" /><main className="discovery-page wsp-page">
    <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Writing and speaking', path: '/writing-speaking' }])} />
    <header className="discovery-intro">
      <h1>Write and speak German</h1>
      <p>Each task has one short text to write and a few questions to answer aloud. Try it yourself first, then compare with an example answer.</p>
      <p className="wsp-note">Nobody marks your answers here. The examples are our own and have not been checked by a teacher. If one looks wrong, <Link href="/support">tell us</Link>.</p>
      <nav className="discovery-actions" aria-label="Choose a level">{OUTPUT_LEVELS.map(level => <a key={level} href={`#${level.toLowerCase()}`}>{level} tasks</a>)}</nav>
    </header>
    <TaskList levels={levels} />
  </main></div>;
}
