import Link from 'next/link';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { pageMetadata, breadcrumbs, absoluteUrl, organization } from '@/app/lib/seo';
import { episodePath, youtubeIdFor } from '@/app/video-course/course';
import { VideoCourseGate } from '@/app/video-course/owner-gate';
import { VideoEmbed } from '@/app/video-course/video-embed';
import { PrintButton } from '@/app/video-course/print-button';
import { VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';

export const metadata = {
  ...pageMetadata(
    'Episode 0: German Alphabet, 5 Tricky Sounds & Numbers 0–100 (Start Here)',
    'Master the German alphabet, Ä/Ö/Ü/ß, the 5 tricky sounds (ei vs ie, W vs V, Z, sch, ch), and numbers 0–100 with a free printable cheat sheet.',
    '/video-course/a1/episode-0',
    { url: '/video-course/thumbs/e00.webp', width: 1280, height: 720, alt: 'LeseLaut A1 Episode 0 Start Here: German Alphabet, 5 Tricky Sounds & Numbers 0–100' },
  ),
  ...(VIDEO_COURSE_PUBLIC ? {} : { robots: { index: false, follow: false } }),
};

const E00_CHAPTERS = [
  { t: '0:00', title: 'Fünfzehn oder Fünfzig? (Cold Open)' },
  { t: '0:20', title: 'Szene 1: Im Klassenzimmer — Namen & Nummern' },
  { t: '1:16', title: 'Das deutsche Alphabet (A–Z)' },
  { t: '2:09', title: 'Ä, Ö, Ü & ß — The Four Extras' },
  { t: '2:41', title: '5 Tricky German Sounds (ie vs ei, W/V, Z, sch, ch)' },
  { t: '3:58', title: 'Szene 2: Im Café Özdemir — Preise' },
  { t: '4:37', title: 'Zahlen 0–100 (The Reverse Rule)' },
  { t: '6:11', title: 'Du bist dran! (Numbers & Spelling)' },
  { t: '7:16', title: 'Brain Check — Café Scene (No English)' },
  { t: '7:58', title: 'Shadowing — 4 Day-One Survival Lines' },
  { t: '8:26', title: 'Wortschatz-Blitz (Core Words & Cheat Sheets)' },
  { t: '9:43', title: 'Recap + Next: Episode 1 (Café)' },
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

export default function EpisodeZeroPage() {
  const e00YoutubeId = youtubeIdFor(0);
  const e00VideoSchema = e00YoutubeId ? {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: 'Start Here: How to Learn German A1 from Scratch (Ep 0)',
    description: 'Master the German alphabet, Ä/Ö/Ü/ß, the 5 tricky sounds (ei vs ie, W vs V, Z, sch, ch), and numbers 0–100 in 10 minutes with dual German–English subtitles.',
    uploadDate: '2026-12-16T17:00:03+05:30',
    duration: 'PT10M5S',
    thumbnailUrl: [absoluteUrl('/video-course/thumbs/e00.webp')],
    embedUrl: `https://www.youtube-nocookie.com/embed/${e00YoutubeId}`,
    inLanguage: 'de',
    isAccessibleForFree: true,
    publisher: { '@id': organization['@id'] },
  } : null;

  return (
    <div className="site-shell">
      <SiteHeader active="course" />
      <main className="discovery-page vc-page vc-hub-page">
        <StructuredData
          data={breadcrumbs([
            { name: 'Home', path: '/' },
            { name: 'Video course', path: '/video-course' },
            { name: 'Episode 0 (Start Here)', path: '/video-course/a1/episode-0' },
          ])}
        />
        {e00VideoSchema && <StructuredData data={e00VideoSchema} />}
        <VideoCourseGate>
          <nav className="vc-crumbs" aria-label="Breadcrumb">
            <Link href="/video-course" className="vc-day-link">
              <ArrowLeft size={14} aria-hidden="true" /> Back to A1 Course
            </Link>
          </nav>

          <section id="start-here" className="vc-start-here" aria-labelledby="vc-start-here-heading">
            <div className="vc-head">
              <span className="reading-eyebrow">Prerequisite · Episode 0 · Start Here{e00YoutubeId ? ' · Live on YouTube' : ''}</span>
              <h1 id="vc-start-here-heading">German Alphabet, 5 Tricky Sounds &amp; Numbers 0–100</h1>
              <p>{e00YoutubeId ? 'Watch this 10-minute foundation lesson first, then use' : 'Use'} the free printable cheat sheet below before jumping into Episode 1.</p>
            </div>

            <VideoEmbed
              youtubeId={e00YoutubeId}
              title="Start Here: How to Learn German A1 from Scratch (Ep 0)"
              chapters={E00_CHAPTERS}
              posterUrl="/video-course/thumbs/e00.webp"
              fallbackNote="The cheat sheet below is ready now."
            />

            <div id="cheat-sheet" className="vc-cheat-sheet">
              <div className="vc-cheat-head">
                <div>
                  <h2>Free Alphabet, 5 Sounds &amp; Numbers 0–100 Cheat Sheet</h2>
                  <p>Keep this open while you practise, or print/save it as a PDF for quick reference.</p>
                </div>
                <div className="vc-cheat-actions">
                  <PrintButton />
                  <Link className="vc-btn vc-hero-start" href={episodePath(1)}>
                    Next: Episode 1 (Café) <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="vc-cheat-grid">
                <article className="vc-cheat-card">
                  <span className="vc-cheat-kicker">1 · Das deutsche Alphabet</span>
                  <h3>26 Letters + 4 Special German Letters</h3>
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
                  <h3>5 Tricky German Sounds</h3>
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
                  <h3>Numbers &amp; The German Reverse Rule</h3>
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

          <nav className="vc-pager" aria-label="Course navigation">
            <Link href="/video-course/first-week">← Your First Week (Starter Pack)</Link>
            <Link href={episodePath(1)}>Next: Episode 1 (Im Café) →</Link>
          </nav>
        </VideoCourseGate>
      </main>
    </div>
  );
}
