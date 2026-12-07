import Link from 'next/link';
import { ArrowRight, FileText, Headphones, PlayCircle, Sparkles } from 'lucide-react';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { pageMetadata, breadcrumbs, faqPage, absoluteUrl, organization } from '@/app/lib/seo';
import { A1_EPISODES, A1_MOCKS, PUBLISHED_EPISODES, episodePath, hasFullPractice, youtubeIdFor } from '@/app/video-course/course';
import { EpisodeProgressBadge } from '@/app/video-course/episode-progress';
import { CourseDashboard } from '@/app/video-course/course-dashboard';
import { VideoCourseGate } from '@/app/video-course/owner-gate';
import { VideoEmbed } from '@/app/video-course/video-embed';
import { PrintButton } from '@/app/video-course/print-button';
import { VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';

export const metadata = {
  ...pageMetadata(
    'Free German A1 Video Course — Animated Lessons',
    'Learn German A1 from zero with Episode 0 (Alphabet & Numbers) plus 24 animated video lessons in Frau Weber’s class, interactive exercises, audio flashcards, and printable PDF worksheets.',
    '/video-course',
    { url: '/video-course/thumbs/e00.webp', width: 1280, height: 720, alt: 'LeseLaut A1 German Cartoon Video Course — Episode 0 Start Here' },
  ),
  ...(VIDEO_COURSE_PUBLIC ? {} : { robots: { index: false, follow: false } }),
};

const CAST = ['weber', 'oezdemir', 'arjun', 'amara', 'mateo', 'yuki', 'schulz'] as const;
const MODULES = [
  { id: 'm1', title: 'Module 1 · First steps & daily life', range: [1, 8] as const, open: true },
  { id: 'm2', title: 'Module 2 · Routines, friends & work', range: [9, 16] as const, open: false },
  { id: 'm3', title: 'Module 3 · Home, travel & full A1', range: [17, 24] as const, open: false },
];

const E00_CHAPTERS = [
  { t: '0:00', title: 'Fünfzehn oder Fünfzig? (Cold Open)' },
  { t: '0:20', title: 'Szene 1: Namen & Nummern' },
  { t: '1:18', title: 'Das deutsche Alphabet + Ä Ö Ü ß' },
  { t: '2:41', title: '5 Tricky German Sounds (Aussprache)' },
  { t: '3:59', title: 'Szene 2: Zahlen im Café Özdemir' },
  { t: '4:37', title: 'Zahlen 0–100 (The Reverse Rule)' },
  { t: '6:13', title: 'Du bist dran! (Spelling & Numbers Exam)' },
  { t: '7:16', title: 'No-English Brain Check + Shadowing' },
  { t: '8:29', title: 'Wortschatz-Blitz (Core Words & Cheat Sheets)' },
  { t: '10:13', title: 'Recap + Next: Episode 1 (Café)' },
];

const SPECIAL_LETTERS = [
  { letter: 'Ä ä', cue: 'like "e" in bed', example: 'Bäckerei, Ärztin' },
  { letter: 'Ö ö', cue: 'say "e" with rounded lips', example: 'Özdemir, zwölf' },
  { letter: 'Ü ü', cue: 'say "ee" with rounded lips', example: 'fünf, München' },
  { letter: 'ß', cue: 'sharp "ss" after long vowel', example: 'heißen, Straße' },
];

const TRICKY_SOUNDS = [
  { pair: 'ie vs. ei', rule: 'Always pronounce the SECOND letter', example: 'Wien ("ee" = Vienna) · Wein ("eye" = wine)' },
  { pair: 'W vs. V', rule: 'W sounds like English V; V usually sounds like F', example: 'Wasser ("Vasser") · vier ("feer")' },
  { pair: 'Z', rule: 'Always sharp "ts" (never English Z)', example: 'zwei ("tsvei") · zehn ("tsayn")' },
  { pair: 'sch', rule: 'Soft "sh" sound', example: 'Schule, sprechen, tschüss' },
  { pair: 'ch', rule: 'Soft hiss after i/e/ä/ö/ü; throat sound after a/o/u', example: 'ich, Milch · acht, Nacht, Buch' },
];

const NUMBER_ROWS = [
  { group: '0–10', items: '0 null · 1 eins · 2 zwei · 3 drei · 4 vier · 5 fünf · 6 sechs · 7 sieben · 8 acht · 9 neun · 10 zehn' },
  { group: '11–19 (-zehn)', items: '11 elf · 12 zwölf · 13 dreizehn · 14 vierzehn · 15 fünfzehn · 16 sechzehn · 17 siebzehn · 18 achtzehn · 19 neunzehn' },
  { group: '20–100 (-zig)', items: '20 zwanzig · 30 dreißig · 40 vierzig · 50 fünfzig · 60 sechzig · 70 siebzig · 80 achtzig · 90 neunzig · 100 hundert' },
  { group: 'Reverse Rule (21–99)', items: 'Say ones + und + tens: 21 einundzwanzig · 35 fünfunddreißig · 48 achtundvierzig · Watch out: 15 fünfzehn vs. 50 fünfzig!' },
];

const VIDEO_COURSE_FAQS = [
  {
    question: 'Is the LeseLaut German A1 video course free?',
    answer: 'Yes. Episode 0 (Start Here) and all animated A1 video lessons on YouTube are 100% free, and you can practise right here on leselaut.com with full interactive exercises, audio flashcards, and printable worksheet PDFs without creating an account.',
  },
  {
    question: 'Do I need any prior German before starting?',
    answer: 'No. Start with Episode 0 (Alphabet, 5 Tricky Sounds & Numbers 0–100) and then move straight into Episode 1 (greetings, introductions, and du vs. Sie). Every animated episode includes dual German–English subtitles, slow clear pronunciation, and active speaking drills.',
  },
  {
    question: 'How does the Watch, Then Practise method work?',
    answer: 'Watch the short animated story lesson in Frau Weber’s class (complete with an Active Speaking Drill, No-English Brain Check, and Wortschatz-Blitz), then drill the vocabulary with native audio flashcards, complete instant-feedback exercises, and pass the episode test at 80%.',
  },
  {
    question: 'When do new YouTube episodes and podcasts release?',
    answer: 'New animated A1 Course episodes release every Tuesday and Saturday on YouTube, alongside LeseLaut Café real-life German survival podcasts (A1, A2, and B1) every Thursday — all paired with free interactive practice right here on leselaut.com.',
  },
];

export default function VideoCoursePage() {
  const dashEpisodes = A1_EPISODES.map(e => ({ n: e.n, slug: e.slug, title: e.title, english: e.english, hasFull: hasFullPractice(e.n) }));
  const e00YoutubeId = youtubeIdFor(0);
  const courseSchema = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: 'LeseLaut German A1 Video Course',
    description: 'Watch animated German A1 cartoon lessons in Frau Weber’s class starting with Episode 0 (Alphabet & Numbers), then practise vocabulary, grammar, listening, reading, writing and speaking with instant feedback and downloadable worksheet PDFs.',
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
  const e00VideoSchema = e00YoutubeId ? {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: 'START HERE: German Alphabet, 5 Tricky Sounds & Numbers 0–100 (A1 Ep 0)',
    description: 'Master the German alphabet, Ä/Ö/Ü/ß, the 5 tricky sounds (ei vs ie, W vs V, Z, sch, ch), and numbers 0–100 in 11 minutes with dual German–English subtitles.',
    uploadDate: '2026-12-07T17:00:00+05:30',
    duration: 'PT11M',
    thumbnailUrl: [absoluteUrl('/video-course/thumbs/e00.webp')],
    embedUrl: `https://www.youtube-nocookie.com/embed/${e00YoutubeId}`,
    contentUrl: `https://www.youtube.com/watch?v=${e00YoutubeId}`,
    inLanguage: 'de',
    isAccessibleForFree: true,
    publisher: { '@id': organization['@id'] },
  } : null;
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
    {e00VideoSchema && <StructuredData data={e00VideoSchema} />}
    <StructuredData data={episodeListSchema} />
    <StructuredData data={faqPage(VIDEO_COURSE_FAQS)} />
    <VideoCourseGate>

    <section className="vc-showcase-hero" aria-labelledby="vc-hub-heading">
      <div className="vc-showcase-copy">
        <span className="reading-eyebrow">Flagship Course · CEFR A1 · Start Here + {A1_EPISODES.length} Episodes</span>
        <h1 id="vc-hub-heading">Learn German A1 with animated video lessons.</h1>
        <p className="vc-showcase-lead">
          Start with Episode 0 (Alphabet, 5 Tricky Sounds &amp; Numbers 0–100), then join Frau Weber&apos;s Munich class for story-driven animated lessons with interactive exercises, native audio flashcards, and printable PDF worksheets.
        </p>
        <ul className="vc-showcase-pills" aria-label="Course highlights">
          <li><PlayCircle size={16} aria-hidden="true" /> {e00YoutubeId ? 'Episode 0 live on YouTube now' : 'Episode 0 Start Here included'}</li>
          <li><Sparkles size={16} aria-hidden="true" /> {PUBLISHED_EPISODES.length} full practice packs ready</li>
          <li><Headphones size={16} aria-hidden="true" /> Native audio flashcards</li>
          <li><FileText size={16} aria-hidden="true" /> Printable PDF worksheets</li>
        </ul>
        <div className="vc-hero-actions">
          <a className="vc-btn vc-hero-start" href="#start-here">Watch Episode 0 (Start Here) <ArrowRight size={16} aria-hidden="true" /></a>
          <Link className="vc-btn-ghost vc-download-ghost" href={episodePath(1)}>Start Episode 1 free</Link>
          <Link className="vc-btn-ghost vc-download-ghost" href="/podcasts">LeseLaut Café Podcasts</Link>
        </div>
      </div>
      <a href="#start-here" className="vc-showcase-card">
        <img src="/video-course/thumbs/e00.webp" alt="Episode 0 Start Here: German Alphabet, 5 Tricky Sounds & Numbers 0–100" width={1280} height={720} loading="eager" fetchPriority="high" decoding="async" />
        <span className="vc-showcase-play"><PlayCircle size={52} aria-hidden="true" /></span>
        <span className="vc-showcase-caption"><strong><span aria-hidden="true">▶ </span>Episode 0 · Start Here{e00YoutubeId ? ' (Live now)' : ''}</strong><span>11 min · Alphabet, 5 tricky sounds &amp; numbers 0–100</span></span>
      </a>
    </section>

    <section id="start-here" className="vc-start-here" aria-labelledby="vc-start-here-heading">
      <div className="vc-section-head">
        <div>
          <span className="reading-eyebrow">Episode 0 · Start Here{e00YoutubeId ? ' · Live on YouTube' : ''}</span>
          <h2 id="vc-start-here-heading">German Alphabet, 5 Tricky Sounds &amp; Numbers 0–100</h2>
          <p>Watch this 11-minute foundation lesson first, then use the free printable cheat sheet below before jumping into Episode 1.</p>
        </div>
      </div>
      <VideoEmbed
        youtubeId={e00YoutubeId}
        title="START HERE: German Alphabet, 5 Tricky Sounds & Numbers 0–100 (A1 Ep 0)"
        chapters={E00_CHAPTERS}
        posterUrl="/video-course/thumbs/e00.webp"
      />

      <div id="cheat-sheet" className="vc-cheat-sheet">
        <div className="vc-cheat-head">
          <div>
            <h3>Free Alphabet, 5 Sounds &amp; Numbers 0–100 Cheat Sheet</h3>
            <p>Keep this open while watching Episode 0 or save it as a PDF for quick reference.</p>
          </div>
          <div className="vc-cheat-actions">
            <PrintButton />
            <Link className="vc-btn vc-hero-start" href={episodePath(1)}>Next: Episode 1 (Café) <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
        </div>

        <div className="vc-cheat-grid">
          <article className="vc-cheat-card">
            <span className="vc-cheat-kicker">1 · Das deutsche Alphabet</span>
            <h4>26 Letters + 4 Special German Letters</h4>
            <p className="vc-alpha-strip" lang="de">A B C D E F G H I J K L M N O P Q R S T U V W X Y Z · Ä Ö Ü ß</p>
            <dl className="vc-cheat-list">
              {SPECIAL_LETTERS.map(item => (
                <div key={item.letter}>
                  <dt lang="de">{item.letter}</dt>
                  <dd><span>{item.cue}</span> <em lang="de">{item.example}</em></dd>
                </div>
              ))}
            </dl>
          </article>

          <article className="vc-cheat-card">
            <span className="vc-cheat-kicker">2 · Aussprache</span>
            <h4>5 Tricky German Sounds</h4>
            <dl className="vc-cheat-list">
              {TRICKY_SOUNDS.map(item => (
                <div key={item.pair}>
                  <dt lang="de">{item.pair}</dt>
                  <dd><span>{item.rule}</span> <em lang="de">{item.example}</em></dd>
                </div>
              ))}
            </dl>
          </article>

          <article className="vc-cheat-card vc-cheat-card-wide">
            <span className="vc-cheat-kicker">3 · Zahlen 0–100</span>
            <h4>Numbers &amp; The German Reverse Rule</h4>
            <dl className="vc-cheat-list">
              {NUMBER_ROWS.map(row => (
                <div key={row.group}>
                  <dt>{row.group}</dt>
                  <dd lang="de">{row.items}</dd>
                </div>
              ))}
            </dl>
          </article>
        </div>
      </div>
    </section>

    <CourseDashboard episodes={dashEpisodes} />

    <section id="vc-curriculum" className="vc-curriculum-section" aria-labelledby="vc-curriculum-heading">
      <div className="vc-section-head">
        <div>
          <h2 id="vc-curriculum-heading">Full A1 course ({A1_EPISODES.length} episodes + 3 exams)</h2>
          <p>Follow the story-driven lessons in order from your very first greeting to handling hotels, travel, and everyday life in Germany. New episodes drop every Tuesday &amp; Saturday on YouTube.</p>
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
