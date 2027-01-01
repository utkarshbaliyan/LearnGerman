import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { pageMetadata, breadcrumbs, absoluteUrl, organization } from '@/app/lib/seo';
import { A1_EPISODES, A1_MOCKS, LIVE_VIDEO_COUNT, PUBLISHED_EPISODES, episodePath, hasFullPractice, youtubeIdFor } from '@/app/video-course/course';
import { EpisodeProgressBadge } from '@/app/video-course/episode-progress';
import { CourseDashboard } from '@/app/video-course/course-dashboard';
import { VideoCourseGate } from '@/app/video-course/owner-gate';
import { VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';
import firstWeekStarter from '@/app/video-course/data/first-week-starter.json';

export const metadata = {
  ...pageMetadata(
    'Free German A1 Video Course — Animated Lessons',
    'Learn German A1 from zero with our interactive Starter Course, animated lessons in Frau Weber’s class, audio flashcards and printable PDF worksheets.',
    '/video-course',
    { url: '/video-course/thumbs/e00.webp', width: 1280, height: 720, alt: 'LeseLaut A1 German Cartoon Video Course — Episode 0 Start Here' },
  ),
  ...(VIDEO_COURSE_PUBLIC ? {} : { robots: { index: false, follow: false } }),
};

const CAST = ['weber', 'oezdemir', 'arjun', 'amara', 'mateo', 'yuki', 'schulz'] as const;
const TOTAL_STARTER_WORDS = firstWeekStarter.vocabGroups.reduce((sum, g) => sum + g.words.length, 0);
const MODULES = [
  { id: 'm1', title: 'Module 1 · First steps & daily life', range: [1, 8] as const, open: true },
  { id: 'm2', title: 'Module 2 · Routines, friends & work', range: [9, 16] as const, open: false },
  { id: 'm3', title: 'Module 3 · Home, travel & full A1', range: [17, 24] as const, open: false },
];

export default function VideoCoursePage() {
  const dashEpisodes = A1_EPISODES.map(e => ({ n: e.n, slug: e.slug, title: e.title, english: e.english, hasFull: hasFullPractice(e.n) }));
  const e00YoutubeId = youtubeIdFor(0);
  const courseSchema = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: 'LeseLaut German A1 Video Course',
    description: 'Learn German A1 in Frau Weber’s class, starting with the Absolute Beginner Starter Pack and Episode 0 (Alphabet, Sounds & Numbers), then practise vocabulary, grammar, listening, reading, writing and speaking with instant feedback and downloadable worksheet PDFs.',
    url: absoluteUrl('/video-course'),
    image: absoluteUrl('/video-course/thumbs/e00.webp'),
    inLanguage: ['de', 'en'],
    educationalLevel: 'CEFR A1',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', availability: 'https://schema.org/InStock', category: 'Free' },
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'online',
      courseWorkload: 'PT12H',
    },
    provider: { '@id': organization['@id'] },
  };
  const episodeListSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'LeseLaut A1 German Lessons',
    itemListElement: [
      { '@type': 'ListItem', position: 1, url: absoluteUrl('/video-course/first-week'), name: 'Your First Week of Learning German (Absolute Beginner Starter Pack)' },
      { '@type': 'ListItem', position: 2, url: absoluteUrl('/video-course/a1/episode-0'), name: 'A1 Episode 0: German Alphabet, 5 Tricky Sounds & Numbers 0–100' },
      ...PUBLISHED_EPISODES.map((e, i) => ({
        '@type': 'ListItem',
        position: i + 3,
        url: absoluteUrl(episodePath(e.n)),
        name: `A1 Episode ${e.n}: ${e.title} (${e.english})`,
      })),
    ],
  };

  return (
    <div className="site-shell">
      <SiteHeader active="course" />
      <main className="discovery-page vc-page vc-hub-page">
        <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Video course', path: '/video-course' }])} />
        <StructuredData data={courseSchema} />
        <StructuredData data={episodeListSchema} />
        <VideoCourseGate>
          <CourseDashboard episodes={dashEpisodes} />

          <section id="vc-curriculum" className="vc-curriculum-section" aria-labelledby="vc-curriculum-heading">
            <div className="vc-head">
              <h1 id="vc-curriculum-heading">A1 German course ({PUBLISHED_EPISODES.length} interactive lessons)</h1>
              <p>Follow the story-driven lessons in order from your first greeting to everyday life in Germany. Each full-practice lesson includes interactive exercises and a printable PDF. {LIVE_VIDEO_COUNT > 0 ? 'Lessons marked ▶ Video also have a cartoon video, and more videos are on the way.' : 'Cartoon videos are on the way.'}</p>
              <p className="exam-hint">Preparing for an exam? Try the <Link href="/exams/a1">Goethe A1 mock exam</Link> or the <Link href="/exams/a2">Goethe A2 mock exam</Link>.</p>
            </div>

            <div className="vc-modules">
              <section className="vc-module">
                <h2>
                  Prerequisites · For absolute beginners
                  <small>Start here before Episode 1</small>
                </h2>
                <ol className="vc-episode-list">
                  <li>
                    <Link href="/video-course/first-week" className="vc-episode-card vc-prereq-card">
                      <span className="vc-ep-avatar vc-ep-icon" aria-hidden="true">
                        <BookOpen size={20} />
                      </span>
                      <span className="vc-ep-num">0A</span>
                      <span className="vc-ep-body">
                        <strong>Absolute Beginner Starter Course</strong>
                        <span>Alphabet, numbers, {firstWeekStarter.survivalPhrases.length} phrases, {TOTAL_STARTER_WORDS} A1 words, exercises &amp; free PDF</span>
                      </span>
                      <span className="vc-ep-meta">
                        <span className="vc-tag">Interactive</span>
                        <span>Free PDF</span>
                      </span>
                    </Link>
                  </li>
                  <li>
                    <Link href="/video-course/a1/episode-0" className="vc-episode-card vc-prereq-card">
                      <img className="vc-ep-avatar" src="/video-course/img/weber.webp" alt="" width={44} height={44} loading="eager" />
                      <span className="vc-ep-num">00</span>
                      <span className="vc-ep-body">
                        <strong lang="de">Alphabet, 5 Tricky Sounds &amp; Zahlen 0–100</strong>
                        <span>Start Here · Foundation lesson &amp; printable cheat sheet</span>
                      </span>
                      <span className="vc-ep-meta">
                        <span className="vc-tag">Cheat sheet</span>
                        {e00YoutubeId ? <span>▶ Video</span> : null}
                      </span>
                    </Link>
                  </li>
                </ol>
              </section>

              {MODULES.map(mod => {
                const eps = A1_EPISODES.filter(e => e.n >= mod.range[0] && e.n <= mod.range[1]);
                const readyCount = eps.filter(e => hasFullPractice(e.n)).length;
                const list = (
                  <ol className="vc-episode-list">
                    {eps.map(e => (
                      <li key={e.n}>
                        <Link href={episodePath(e.n)} className="vc-episode-card">
                          <img className="vc-ep-avatar" src={`/video-course/img/${CAST[(e.n - 1) % CAST.length]}.webp`} alt="" width={44} height={44} loading="lazy" />
                          <span className="vc-ep-num">{String(e.n).padStart(2, '0')}</span>
                          <span className="vc-ep-body">
                            <strong lang="de">{e.title}</strong>
                            <span>{e.english} · {e.location}</span>
                          </span>
                          <span className="vc-ep-meta">
                            {hasFullPractice(e.n) ? <span className="vc-tag">Full practice</span> : <span className="vc-tag">Preview</span>}
                            {youtubeIdFor(e.n) ? <span>▶ Video</span> : null}
                            <EpisodeProgressBadge episode={e.n} />
                          </span>
                        </Link>
                        {A1_MOCKS.filter(m => m.afterEpisode === e.n).map(m => (
                          <div key={m.id} className="vc-episode-card vc-mock">
                            <span className="vc-ep-num">{m.id.toUpperCase()}</span>
                            <span className="vc-ep-body">
                              <strong>Practice exam {m.id.slice(1)}</strong>
                              <span>Exam prep · episodes {e.n - 7}–{e.n}</span>
                            </span>
                            <span className="vc-ep-meta">Coming soon</span>
                          </div>
                        ))}
                      </li>
                    ))}
                  </ol>
                );
                return mod.open
                  ? <section key={mod.id} className="vc-module"><h2>{mod.title} <small>{readyCount > 0 ? `${readyCount} of ${eps.length} lessons with full practice` : `Episodes ${mod.range[0]}–${mod.range[1]}`}</small></h2>{list}</section>
                  : <details key={mod.id} className="vc-module vc-module-toggle"><summary><span>{mod.title}</span><small>Episodes {mod.range[0]}–{mod.range[1]} · {readyCount > 0 ? `${readyCount} with full practice` : 'Preview lessons'}</small></summary>{list}</details>;
              })}
            </div>
          </section>
        </VideoCourseGate>
      </main>
    </div>
  );
}
