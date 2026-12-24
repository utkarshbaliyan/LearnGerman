'use client';
import { useMemo } from 'react';
import Link from 'next/link';
import { useDraftOwner } from '@/app/hooks/use-draft-owner';
import { readOutputDraft } from '@/app/lib/output-drafts';

export type TaskSummary = { id: string; title: string; href: string; grammar: string };
export type TaskLevel = { level: string; goal: string; tasks: TaskSummary[] };

export function TaskList({ levels }: { levels: TaskLevel[] }) {
  const owner = useDraftOwner();
  const status = useMemo(() => {
    const next: Record<string, 'Done' | 'Draft'> = {};
    if (owner) for (const { id } of levels.flatMap(item => item.tasks)) {
      const draft = readOutputDraft(localStorage, owner, id);
      if (draft.done) next[id] = 'Done'; else if (draft.text) next[id] = 'Draft';
    }
    return next;
  }, [owner, levels]);

  return levels.map(({ level, goal, tasks }) => <section key={level} id={level.toLowerCase()} className="wsp-level" aria-labelledby={`${level}-title`}>
    <h2 id={`${level}-title`}>{level} tasks</h2>
    <p>{goal} <span className="wsp-note">{tasks.filter(task => status[task.id] === 'Done').length} of {tasks.length} done</span></p>
    <ol className="wsp-list">{tasks.map((task, index) => <li key={task.id}><Link href={task.href} prefetch={false}>
      <span className="wsp-number" aria-hidden="true">{index + 1}</span>
      <span><strong>{task.title}</strong><small>{task.grammar}</small></span>
      {status[task.id] && <span className="wsp-status" data-status={status[task.id]}>{status[task.id]}</span>}
    </Link></li>)}</ol>
  </section>);
}
