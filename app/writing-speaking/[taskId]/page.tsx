import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SiteHeader } from '@/app/components/site-header';
import { ALL_GRAMMAR_LESSONS } from '@/app/grammar/course';
import { grammarLessonPath } from '@/app/grammar/seo';
import { OUTPUT_TASKS, outputTaskPath } from '@/app/lib/output-practice';
import { OUTPUT_EXAMPLES } from '@/app/lib/output-practice-content';
import { pageMetadata, PRIVATE_PAGE_METADATA } from '@/app/lib/seo';
import { OutputPractice } from '../output-practice';

type Props = { params: Promise<{ taskId: string }> };

export async function generateMetadata({ params }: Props) {
  const { taskId } = await params, task = OUTPUT_TASKS.find(item => item.id === taskId);
  if (!task) return { title: 'Task not found', ...PRIVATE_PAGE_METADATA };
  // Tasks are short, so only the overview page is indexed.
  return { ...pageMetadata(`${task.title}: ${task.level} German Writing and Speaking`, task.writing, outputTaskPath(task.id)), ...PRIVATE_PAGE_METADATA };
}

export default async function OutputTaskPage({ params }: Props) {
  const { taskId } = await params, index = OUTPUT_TASKS.findIndex(item => item.id === taskId);
  if (index < 0) notFound();
  const task = OUTPUT_TASKS[index], next = OUTPUT_TASKS[index + 1], lesson = ALL_GRAMMAR_LESSONS.find(item => item.id === taskId);
  const { id, writing, writingSize, speakingSize, questions } = task;
  return <div className="site-shell"><SiteHeader active="output" /><main className="discovery-page wsp-page wsp-task-page">
    <Link href={`/writing-speaking#${task.level.toLowerCase()}`}>← All {task.level} tasks</Link>
    <header className="discovery-intro">
      <h1>{task.title}</h1>
      <p>{task.level}, task {task.chapter} of 24.{lesson && <> Grammar to use: <Link href={grammarLessonPath(lesson.id)}>{lesson.title}</Link>.</>}</p>
    </header>
    <OutputPractice key={id} task={{ id, writing, writingSize, speakingSize, questions }} example={OUTPUT_EXAMPLES[id]} />
    {next && <nav className="discovery-actions" aria-label="Next task"><Link href={outputTaskPath(next.id)}>Next: {next.title} ({next.level})</Link></nav>}
  </main></div>;
}
