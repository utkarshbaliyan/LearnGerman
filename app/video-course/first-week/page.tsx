import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { pageMetadata, breadcrumbs } from '@/app/lib/seo';
import { FirstWeekStarter } from '@/app/video-course/first-week-starter';
import { VideoCourseGate } from '@/app/video-course/owner-gate';
import { VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';
import { episodePath } from '@/app/video-course/course';
import starter from '@/app/video-course/data/first-week-starter.json';

export const metadata = {
  ...pageMetadata(
    'Your First Week of Learning German — Absolute Beginner Starter Pack',
    'New to German? Download the free 224-word A1 Starter Pack PDF (alphabet, tricky sounds, numbers 0–1,000, survival phrases) and follow a calm 7-day beginner roadmap.',
    '/video-course/first-week',
  ),
  ...(VIDEO_COURSE_PUBLIC ? {} : { robots: { index: false, follow: false } }),
};

export default function FirstWeekPage() {
  return (
    <div className="site-shell">
      <SiteHeader active="course" />
      <main className="discovery-page vc-page vc-hub-page">
        <StructuredData
          data={breadcrumbs([
            { name: 'Home', path: '/' },
            { name: 'Video course', path: '/video-course' },
            { name: 'Your First Week', path: '/video-course/first-week' },
          ])}
        />
        <VideoCourseGate>
          <nav className="vc-crumbs" aria-label="Breadcrumb">
            <Link href="/video-course" className="vc-day-link">
              <ArrowLeft size={14} aria-hidden="true" /> Back to A1 Course
            </Link>
          </nav>

          <div className="vc-head">
            <span className="reading-eyebrow">For Absolute Beginners · Day 1 to Day {starter.days.length}</span>
            <h1 id="vc-first-week-heading">{starter.title}</h1>
            <p>
              Starting German from zero? Grab the free printable starter PDF, follow this calm 15-minute-a-day plan,
              and pair it with our free audio and interactive tools on leselaut.com.
            </p>
          </div>

          <FirstWeekStarter showHeader={false} />

          <nav className="vc-pager" aria-label="Course navigation">
            <Link href="/video-course">← Full A1 Course</Link>
            <Link href="/video-course/a1/episode-0">
              Next: Episode 0 (Alphabet &amp; Numbers) <ArrowRight size={15} aria-hidden="true" style={{ display: 'inline', verticalAlign: 'text-bottom' }} />
            </Link>
          </nav>
          <p className="vc-note" style={{ marginTop: '0.6rem', fontSize: '0.88rem' }}>
            Already know the alphabet and numbers? Jump straight to <Link href={episodePath(1)}>Episode 1 (Im Café)</Link>.
          </p>
        </VideoCourseGate>
      </main>
    </div>
  );
}
