'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useStoryProgress } from '@/app/hooks/use-story-progress';
import { PROGRESS_SYNCED_EVENT } from '@/app/lib/cloud-progress-keys';
import { readCourseProgress, readGrammarProgress, type GrammarProgress, type StoredCourseProgress } from '@/app/lib/progress-sync';
import { studyPathProgress, type StudyStage } from '@/app/lib/study-path';

type Saved = { grammar: GrammarProgress; course: StoredCourseProgress };

export function StudyPathProgress({ stages }: { stages: StudyStage[] }) {
  const { progress: stories, hydrated, storageError } = useStoryProgress();
  const [saved, setSaved] = useState<Saved | null>(null), [failed, setFailed] = useState(false);
  useEffect(() => {
    const refresh = () => {
      try { setSaved({ grammar: readGrammarProgress(localStorage), course: readCourseProgress(localStorage) }); setFailed(false); }
      catch { setSaved(null); setFailed(true); }
    };
    const frame = requestAnimationFrame(refresh);
    window.addEventListener('storage', refresh); window.addEventListener(PROGRESS_SYNCED_EVENT, refresh);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('storage', refresh); window.removeEventListener(PROGRESS_SYNCED_EVENT, refresh); };
  }, []);
  const path = useMemo(() => saved && hydrated ? studyPathProgress(stages, stories, saved.grammar, saved.course) : null, [stages, stories, saved, hydrated]);

  return <section className="study-progress" aria-labelledby="study-progress-title">
    <h2 id="study-progress-title">Your next step</h2>
    {failed || storageError ? <p role="status">Your progress could not load. You can still use every stage below.</p>
      : !path ? <p role="status">Loading your progress…</p>
      : <>
        <p>{path.started ? `Continue at ${path.current.level}. This follows your latest finished story or grammar lesson.` : <>New here? Start with A1. If you already know some German, use the <Link href="/stories">level finder</Link> first.</>}</p>
        <nav className="discovery-actions" aria-label="Your next step">
          {path.current.nextLesson && <Link className="discovery-action-primary" href={`/grammar?lesson=${path.current.nextLesson.id}`} rel="nofollow">Grammar: {path.current.nextLesson.title}</Link>}
          {path.current.nextStory && <Link href={`/stories/${path.current.nextStory}`}>Next {path.current.level} story</Link>}
          {!path.current.nextLesson && !path.current.nextStory && <a className="discovery-action-primary" href="#exams">Choose your exam</a>}
        </nav>
        <ul className="study-progress-levels">{path.levels.map(item => {
          const done = item.storiesDone + item.grammarDone, total = item.storiesTotal + item.grammarTotal;
          return <li key={item.level}>
            <a href={`#${item.level.toLowerCase()}`}>{item.level}</a>
            <progress value={done} max={Math.max(1, total)} aria-label={`${item.level}: ${done} of ${total} stories and grammar lessons finished`} />
            <span>{item.storiesDone}/{item.storiesTotal} stories</span><span>{item.grammarDone}/{item.grammarTotal} grammar lessons</span>
          </li>;
        })}</ul>
        <p className="study-note">You don&apos;t have to finish everything to move on. These numbers show practice done, not a certified level.</p>
      </>}
  </section>;
}
