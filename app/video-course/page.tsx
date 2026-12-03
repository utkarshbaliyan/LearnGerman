import Link from 'next/link';
import { ArrowRight, CheckCircle2, FileText, Headphones, PlayCircle } from 'lucide-react';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { pageMetadata, breadcrumbs, faqPage, absoluteUrl, organization } from '@/app/lib/seo';
import { A1_EPISODES, A1_MOCKS, PUBLISHED_EPISODES, episodePath, hasFullPractice, youtubeIdFor } from '@/app/video-course/course';
import { EpisodeProgressBadge } from '@/app/video-course/episode-progress';
import { CourseDashboard } from '@/app/video-course/course-dashboard';
import { VideoCourseGate } from '@/app/video-course/owner-gate';
import { VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';

export const metadata = {
  ...pageMetadata(
    'Free German A1 Video Course — Animated Lessons',
    'Learn German A1 from zero with 24 animated video lessons in Frau Weber’s class, interactive exercises, audio flashcards, and printable PDF worksheets.',
    '/video-course',
    { url: '/video-course/thumbs/e01.webp', width: 1280, height: 720, alt: 'LeseLaut A1 German Cartoon Video Course — Episode 1' },
  ),
  ...(VIDEO_COURSE_PUBLIC ? {} : { robots: { index: false, follow: false } }),
};

const CAST = ['weber', 'oezdemir', 'arjun', 'amara', 'mateo', 'yuki', 'schulz'] as const;
const MODULES = [
  { id: 'm1', title: 'Module 1 · First steps & daily life', range: [1, 8] as const, open: true },
  { id: 'm2', title: 'Module 2 · Routines, friends & work', range: [9, 16] as const, open: false },
  { id: 'm3', title: 'Module 3 · Home, travel & full A1', range: [17, 24] as const, open: false },
];

const VIDEO_COURSE_FAQS = [
  {
    question: 'Is the LeseLaut German A1 video course free?',
    answer: 'Yes. All animated A1 video lessons on YouTube are 100% free, and you can start Episode 1 on leselaut.com with full interactive exercises, audio flashcards, and a printable worksheet PDF without creating an account.',
  },
  {
    question: 'Do I need any prior German before starting Episode 1?',
    answer: 'No. Episode 1 starts from absolute zero with greetings, introductions, and du vs. Sie. Every cartoon episode uses dual German–English subtitles, slow clear pronunciation, and step-by-step practice.',
  },
  {
    question: 'How does the Watch, Then Practise method work?',
    answer: 'Watch the 16–19 minute animated lesson in Frau Weber’s class, drill the lesson vocabulary with native audio flashcards, complete instant-feedback grammar and listening exercises, and pass the episode test at 80% before moving on.',
  },
  {
    question: 'What levels does the LeseLaut video library cover?',
    answer: 'The flagship animated course builds a complete CEFR A1 foundation across 24 episodes and 3 practice exams, alongside LeseLaut Café real-life German video podcasts at A1, A2, and B1 levels.',
  },
];

export default function VideoCoursePage() {
  const dashEpisodes = A1_EPISODES.map(e => ({ n: e.n, slug: e.slug, title: e.title, english: e.english, hasFull: hasFullPractice(e.n) }));
  const courseSchema = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: 'LeseLaut German A1 Video Course',
    description: 'Watch animated German A1 cartoon lessons in Frau Weber’s class, then practise vocabulary, grammar, listening, reading, writing and speaking with instant feedback and downloadable worksheet PDFs.',
    url: absoluteUrl('/video-course'),
    image: absoluteUrl('/video-course/thumbs/e01.webp'),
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
    name: 'LeseLaut A1 German Video Lessons',
    itemListElement: PUBLISHED_EPISODES.map((e, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absoluteUrl(episodePath(e.n)),
      name: `A1 Episode ${e.n}: ${e.title} (${e.english})`,
    })),
  };

  return <div className="site-shell"><SiteHeader active="course" /><main className="discovery-page vc-page vc-hub-page">
    <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Video course', path: '/video-course' }])} />
    <StructuredData data={courseSchema} />
    <StructuredData data={episodeListSchema} />
    <StructuredData data={faqPage(VIDEO_COURSE_FAQS)} />
    <VideoCourseGate>

    <section className="vc-showcase-hero" aria-labelledby="vc-hub-heading">
      <div className="vc-showcase-copy">
        <span className="reading-eyebrow">Flagship Course · CEFR A1 · 24 Episodes + 3 Exams</span>
        <h1 id="vc-hub-heading">Learn German A1 with animated video lessons.</h1>
        <p className="vc-showcase-lead">
          Join Frau Weber&apos;s class for story-driven cartoon lessons, then lock in every word and grammar rule right here with interactive exercises, native audio flashcards, and printable PDF worksheets.
        </p>
        <ul className="vc-showcase-pills" aria-label="Course highlights">
          <li><PlayCircle size={16} aria-hidden="true" /> {PUBLISHED_EPISODES.length} full lessons ready now</li>
          <li><Headphones size={16} aria-hidden="true" /> Native audio flashcards</li>
          <li><FileText size={16} aria-hidden="true" /> Printable PDF worksheets</li>
          <li><CheckCircle2 size={16} aria-hidden="true" /> 80% mastery test per episode</li>
        </ul>
        <div className="vc-hero-actions">
          <Link className="vc-btn vc-hero-start" href={episodePath(1)}>Start Episode 1 free <ArrowRight size={16} aria-hidden="true" /></Link>
          <a className="vc-btn-ghost vc-download-ghost" href="#vc-curriculum">Browse all 24 episodes</a>
          <Link className="vc-btn-ghost vc-download-ghost" href="/podcasts">LeseLaut Café Podcasts</Link>
        </div>
      </div>
      <Link href={episodePath(1)} className="vc-showcase-card" aria-label="Start Episode 1: Hallo! Wie heißt du?">
        <img src="/video-course/thumbs/e01.webp" alt="Episode 1: Gute Nacht at 8 a.m. — German A1 greetings and introductions" width={1280} height={720} loading="eager" fetchPriority="high" decoding="async" />
        <span className="vc-showcase-play"><PlayCircle size={52} aria-hidden="true" /></span>
      </Link>
    </section>

    <CourseDashboard episodes={dashEpisodes} />

    <section id="vc-curriculum" className="vc-curriculum-section" aria-labelledby="vc-curriculum-heading">
      <div className="vc-section-head">
        <div>
          <h2 id="vc-curriculum-heading">Full A1 course (24 episodes + 3 exams)</h2>
          <p>Follow the lessons in order from your very first greeting to handling hotels, travel, and everyday life in Germany.</p>
        </div>
      </div>
      <div className="vc-modules">{MODULES.map(mod => {
        const eps = A1_EPISODES.filter(e => e.n >= mod.range[0] && e.n <= mod.range[1]);
        const readyCount = eps.filter(e => hasFullPractice(e.n)).length;
        const list = <ol className="vc-episode-list">
          {eps.map(e => <li key={e.n}>
            <Link href={episodePath(e.n)} className="vc-episode-card">
              <img className="vc-ep-avatar" src={`/video-course/img/${CAST[(e.n - 1) % CAST.length]}.webp`} alt="" width={44} height={44} loading="lazy" />
              <span className="vc-ep-num">{String(e.n).padStart(2, '0')}</span>
              <span className="vc-ep-body"><strong lang="de">{e.title}</strong><span>{e.english} · {e.location}</span></span>
              <span className="vc-ep-meta">{hasFullPractice(e.n) && <span className="vc-tag">Full practice</span>}{youtubeIdFor(e.n) ? <span>▶ Video</span> : null}<EpisodeProgressBadge episode={e.n} /></span>
            </Link>
            {A1_MOCKS.filter(m => m.afterEpisode === e.n).map(m => <div key={m.id} className="vc-episode-card vc-mock">
              <span className="vc-ep-num">{m.id.toUpperCase()}</span><span className="vc-ep-body"><strong>Practice exam {m.id.slice(1)}</strong><span>Exam prep · episodes {e.n - 7}–{e.n}</span></span><span className="vc-ep-meta">Coming soon</span>
            </div>)}
          </li>)}
        </ol>;
        return mod.open
          ? <section key={mod.id} className="vc-module"><h3>{mod.title} <small>{readyCount > 0 ? `${readyCount} of ${eps.length} full practice ready` : `Episodes ${mod.range[0]}–${mod.range[1]}`}</small></h3>{list}</section>
          : <details key={mod.id} className="vc-module vc-module-toggle"><summary><span>{mod.title}</span><small>Episodes {mod.range[0]}–{mod.range[1]} · {readyCount > 0 ? `${readyCount} ready` : 'Coming soon'}</small></summary>{list}</details>;
      })}</div>
    </section>

    <section className="discovery-guide vc-faq-section" aria-labelledby="vc-faq-heading">
      <h2 id="vc-faq-heading">Frequently asked questions</h2>
      {VIDEO_COURSE_FAQS.map(item => (
        <div key={item.question} className="vc-faq-item">
          <h3>{item.question}</h3>
          <p>{item.answer}</p>
        </div>
      ))}
    </section>

    </VideoCourseGate>
  </main></div>;
}
