'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, CalendarDays, RotateCcw, Sparkles } from 'lucide-react';
import { localDay, onProgressChange, readAllEpisodes, readCourseMeta, selectReviewDue, type CourseMeta, type EpisodeProgress } from '@/app/video-course/progress';

type EpisodeLite = { n: number; slug: string; title: string; english: string; hasFull: boolean };
const BLOCK_LABELS: Record<string, string> = { words: 'Words', grammar: 'Grammar', skills: 'Exam skills', test: 'Test' };
const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

export function CourseDashboard({ episodes }: { episodes: EpisodeLite[] }) {
  const [saved, setStore] = useState<Record<string, EpisodeProgress> | null>(null);
  const [today, setToday] = useState<Date | null>(null);
  const [meta, setMeta] = useState<CourseMeta>({ activeDays: [] });

  useEffect(() => {
    const sync = () => { setToday(new Date()); setStore(readAllEpisodes()); setMeta(readCourseMeta()); };
    sync();
    return onProgressChange(sync);
  }, []);

  // The server sends the same layout, hidden, so the lessons below do not jump when saved progress loads.
  const store = saved ?? {};

  const releasedEps = episodes.filter(e => e.hasFull);
  const denominator = Math.max(1, releasedEps.length);
  const passedEps = releasedEps.filter(e => {
    const t = store[e.n]?.blocks?.test;
    return t && t.total > 0 && t.score / t.total >= 0.8;
  });
  const totalMistakes = episodes.reduce((acc, e) => acc + Object.keys(store[e.n]?.mistakes ?? {}).length, 0);
  const mistakeEp = episodes.find(e => Object.keys(store[e.n]?.mistakes ?? {}).length > 0);
  const hasStarted = passedEps.length > 0 || meta.activeDays.length > 0 || Object.keys(store).length > 0;

  // Pick best "Resume" target: last visited unfinished episode, else first unpassed released episode.
  const lastEp = meta.last ? episodes.find(e => e.n === meta.last!.episode) : undefined;
  const lastTest = lastEp ? store[lastEp.n]?.blocks?.test : undefined;
  const lastPassed = Boolean(lastTest && lastTest.total > 0 && lastTest.score / lastTest.total >= 0.8);
  const nextUnpassed = releasedEps.find(e => !passedEps.some(p => p.n === e.n));
  const allCaughtUp = hasStarted && releasedEps.length > 0 && passedEps.length >= releasedEps.length && !(!lastPassed && lastEp);
  const nextEp = (!lastPassed && lastEp) ? lastEp : nextUnpassed;
  const nextBlock = !lastPassed && lastEp && meta.last?.block ? meta.last.block : 'words';

  // Spaced review nudge: oldest passed episode whose last review (or first pass) was >= 2 days ago.
  const reviewDue = selectReviewDue(passedEps, store, today?.getTime() ?? 0, TWO_DAYS_MS);

  // 14-day consistency dots (quiet, never punishes missed days).
  const days = Array.from({ length: 14 }, (_, idx) => {
    const d = today ? new Date(today) : new Date(0);
    d.setDate(d.getDate() - (13 - idx));
    const key = localDay(d);
    return { key, label: d.toLocaleDateString('en', { weekday: 'short', month: 'short', day: 'numeric' }), active: meta.activeDays.includes(key) };
  });
  const activeIn14 = days.filter(d => d.active).length;

  return <section className="vc-dash" aria-label="Your A1 progress" aria-busy={!saved} style={saved ? undefined : { visibility: 'hidden' }}>
    <div className="vc-dash-main">
      <div className="vc-dash-resume">
        {!hasStarted ? (
          <>
            <span className="vc-dash-eyebrow">Start your A1 path</span>
            <strong>Absolute Beginner Starter Pack</strong>
            <p>Alphabet, numbers &amp; survival phrases before Episode 1 · Progress saves in this browser.</p>
            <Link href="/video-course/first-week" className="vc-btn vc-dash-cta">
              Start here (free) <ArrowRight aria-hidden="true" />
            </Link>
          </>
        ) : allCaughtUp || !nextEp ? (
          <>
            <span className="vc-dash-eyebrow">All released lessons passed</span>
            <strong>You&apos;re caught up ({passedEps.length} / {releasedEps.length})</strong>
            <p>{reviewDue ? `Episode ${reviewDue.n} is ready for a 2-minute flashcard refresh.` : 'Review flashcards or clear saved mistakes while the next lesson releases.'} · Saved in this browser.</p>
            <Link href={reviewDue ? `/video-course/a1/${reviewDue.slug}#words` : `/video-course/a1/${releasedEps[releasedEps.length - 1]?.slug ?? 'episode-1'}#words`} className="vc-btn vc-dash-cta">
              {reviewDue ? `Refresh Episode ${reviewDue.n}` : 'Review flashcards'} <ArrowRight aria-hidden="true" />
            </Link>
          </>
        ) : (
          <>
            <span className="vc-dash-eyebrow">Pick up where you left off</span>
            <strong>Episode {nextEp.n}: {nextEp.title}</strong>
            <p>{nextEp.english}{!lastPassed && lastEp ? ` · Next step: ${BLOCK_LABELS[nextBlock] ?? 'Words'}` : ''} · Saved in this browser.</p>
            <Link href={`/video-course/a1/${nextEp.slug}#${nextBlock}`} className="vc-btn vc-dash-cta">
              Continue lesson <ArrowRight aria-hidden="true" />
            </Link>
          </>
        )}
      </div>
      <div className="vc-dash-stats">
        <div className="vc-stat">
          <span className="vc-stat-val">{passedEps.length} / {releasedEps.length}</span>
          <span className="vc-stat-label">Released lessons passed</span>
          <div className="vc-stat-bar"><span style={{ width: `${Math.round((passedEps.length / denominator) * 100)}%` }} /></div>
        </div>
        <div className="vc-stat">
          <span className="vc-stat-val">{totalMistakes}</span>
          <span className="vc-stat-label">Saved mistakes</span>
          {mistakeEp ? <Link href={`/video-course/a1/${mistakeEp.slug}#review`} className="vc-stat-link"><RotateCcw aria-hidden="true" /> Clear E{mistakeEp.n}</Link>
            : <span className="vc-stat-sub">All clear</span>}
        </div>
        <div className="vc-stat vc-stat-days">
          <span className="vc-stat-label"><CalendarDays aria-hidden="true" /> Last 14 days · {activeIn14} active</span>
          <div className="vc-dots" role="img" aria-label={`Studied on ${activeIn14} of the last 14 days`}>
            {days.map(d => <span key={d.key} title={d.label} className={`vc-dot ${d.active ? 'is-on' : ''}`} />)}
          </div>
        </div>
      </div>
    </div>
    {reviewDue && <div className="vc-dash-nudge" role="status">
      <Sparkles aria-hidden="true" />
      <span><strong>2-minute refresh:</strong> Episode {reviewDue.n} ({reviewDue.title}) is due for review — redo its flashcards to lock the words in long-term memory.</span>
      <Link href={`/video-course/a1/${reviewDue.slug}#words`}>Refresh E{reviewDue.n} →</Link>
    </div>}
  </section>;
}
