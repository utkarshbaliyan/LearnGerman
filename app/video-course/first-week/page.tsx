import Link from 'next/link';
import { ArrowLeft, ArrowRight, Download } from 'lucide-react';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { pageMetadata, breadcrumbs } from '@/app/lib/seo';
import { VideoCourseGate } from '@/app/video-course/owner-gate';
import { StarterCourse } from '@/app/video-course/starter-course';
import { starterCourseWords } from '@/app/video-course/course-vocab';
import { VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';
import { episodePath } from '@/app/video-course/course';
import starter from '@/app/video-course/data/first-week-starter.json';

const TOTAL_WORDS = starter.vocabGroups.reduce((sum, g) => sum + g.words.length, 0);

export const metadata = {
  ...pageMetadata(
    'Absolute Beginner German Starter Course (A1) — Interactive + Free PDF',
    `Learn the German alphabet, numbers 0–1,000, ${starter.survivalPhrases.length} survival phrases, and ${TOTAL_WORDS} core A1 words with audio, interactive exercises, vocabulary sync, and a free printable PDF.`,
    '/video-course/first-week',
  ),
  ...(VIDEO_COURSE_PUBLIC ? {} : { robots: { index: false, follow: false } }),
};

export default function FirstWeekPage() {
  const flatWords = starter.vocabGroups.flatMap(g =>
    g.words.map(w => ({ de: w.de, en: w.en, art: 'art' in w ? w.art : undefined, groupId: g.id })),
  );
  const syncedWords = starterCourseWords(flatWords);

  return (
    <div className="site-shell">
      <SiteHeader active="course" />
      <main className="discovery-page vc-page vc-hub-page">
        <StructuredData
          data={breadcrumbs([
            { name: 'Home', path: '/' },
            { name: 'Video course', path: '/video-course' },
            { name: 'Absolute Beginner Starter Course', path: '/video-course/first-week' },
          ])}
        />
        <VideoCourseGate>
          <nav className="vc-crumbs" aria-label="Breadcrumb">
            <Link href="/video-course" className="vc-day-link">
              <ArrowLeft size={14} aria-hidden="true" /> Back to A1 Course
            </Link>
          </nav>

          <header className="vc-starter-top">
            <div className="vc-head">
              <span className="reading-eyebrow">Prerequisite · Absolute Beginners · Free Interactive Course</span>
              <h1>Absolute Beginner Starter Course</h1>
              <p>Alphabet, numbers, {starter.survivalPhrases.length} survival phrases, and {TOTAL_WORDS} core A1 words — with audio, exercises, and progress synced to your vocabulary library.</p>
            </div>
            <div className="vc-starter-top-actions">
              <a className="vc-btn-ghost vc-download-ghost" href={starter.pdfPath} download={starter.pdfFileName}>
                <Download size={15} aria-hidden="true" /> Free PDF
              </a>
            </div>
          </header>

          <StarterCourse words={syncedWords} />

          <nav className="vc-pager" aria-label="Course navigation">
            <Link href="/video-course">← Full A1 Course</Link>
            <Link href="/video-course/a1/episode-0">
              Next: Episode 0 (Cheat sheet) <ArrowRight size={15} aria-hidden="true" style={{ display: 'inline', verticalAlign: 'text-bottom' }} />
            </Link>
          </nav>
          <p className="vc-note" style={{ marginTop: '0.5rem', fontSize: '0.88rem' }}>
            Ready for lessons? Jump straight to <Link href={episodePath(1)}>Episode 1 (Im Café)</Link>.
          </p>
        </VideoCourseGate>
      </main>
    </div>
  );
}
