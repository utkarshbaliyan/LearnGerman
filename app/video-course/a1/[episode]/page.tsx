import Link from 'next/link';
import { ArrowDown, Download } from 'lucide-react';
import { notFound } from 'next/navigation';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { pageMetadata, breadcrumbs, clampDescription, absoluteUrl, organization } from '@/app/lib/seo';
import { getReadingStory } from '@/app/lib/reading-path';
import { A1_EPISODES, blocksFor, episodePath, episodeThumbnail, getEpisode, hasFullPractice, hasPlayableVideo, isEpisodeIndexable, youtubeIdFor } from '@/app/video-course/course';
import { courseWords } from '@/app/video-course/course-vocab';
import { LessonWords } from '@/app/video-course/lesson-words';
import { VideoEmbed } from '@/app/video-course/video-embed';
import { EpisodeBlocks } from '@/app/video-course/episode-blocks';
import { Flashcards } from '@/app/video-course/flashcards';
import { MistakesReview } from '@/app/video-course/mistakes';
import { VideoCourseGate } from '@/app/video-course/owner-gate';
import { VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';
import type { Episode } from '@/app/video-course/types';

type Props = { params: Promise<{ episode: string }> };

export async function generateMetadata({ params }: Props) {
  const e = getEpisode((await params).episode);
  if (!e) return {};
  const robots = !VIDEO_COURSE_PUBLIC
    ? { index: false, follow: false }
    : isEpisodeIndexable(e.n, VIDEO_COURSE_PUBLIC)
      ? undefined
      : { index: false, follow: true };
  const thumb = episodeThumbnail(e.n);
  const video = hasPlayableVideo(e.n);
  return {
    ...pageMetadata(
      `A1 Episode ${e.n}: ${e.title} — German ${video ? 'Video' : 'Interactive'} Lesson`,
      clampDescription(`${e.goal} ${video ? 'Watch the A1 German video lesson, then practise' : 'Practise A1 German'} vocabulary and grammar (${e.grammarTitle}).`, 155),
      episodePath(e.n),
      thumb ? { url: thumb, width: 1280, height: 720, alt: `LeseLaut A1 Episode ${e.n}: ${e.title}` } : undefined,
    ),
    ...(robots ? { robots } : {}),
  };
}

// Upload date and length for VideoObject markup. Add an entry when an episode's video is public.
const VIDEO_META: Record<number, { uploadDate: string; duration: string }> = {};

function GrammarCard({ e }: { e: Episode }) {
  return <div className="vc-grammar-card">
    <h3>{e.grammarTitle}</h3>
    {e.board.length > 0 && <ul className="vc-board" lang="de">{e.board.map(b => <li key={b}>{b}</li>)}</ul>}
    {e.mistake && <p className="vc-mistake">Typical mistake: <span className="vc-wrong" lang="de">{e.mistake.wrong}</span> → <strong lang="de">{e.mistake.right}</strong></p>}
    {e.examples.length > 0 && <ul className="vc-examples">{e.examples.map(x => <li key={x.de}><span lang="de">{x.de}</span><em>{x.en}</em></li>)}</ul>}
  </div>;
}

export default async function EpisodePage({ params }: Props) {
  const e = getEpisode((await params).episode);
  if (!e) notFound();
  const prev = A1_EPISODES.find(x => x.n === e.n - 1), next = A1_EPISODES.find(x => x.n === e.n + 1);
  const matchingStory = getReadingStory(`reading-a1-${String(e.n).padStart(2, '0')}-v1`);
  const blocks = blocksFor(e);
  const source = { episode: e.n, title: e.title, href: episodePath(e.n) };
  const main = courseWords(e, ['core', 'topic', 'sentence']), bonus = courseWords(e, ['website']);
  // scripts/build-video-course-pdf.py writes one PDF per episode with full practice.
  const pdf = hasFullPractice(e.n) ? `/video-course/pdf/a1-episode-${e.n}.pdf` : null;
  const ytId = youtubeIdFor(e.n);
  const extras = {
    words: <>
      <Flashcards episode={e.n} words={main} source={source} />
      <p className="vc-vocab-link">Words you add to review are saved in your <Link href="/vocabulary">Vocabulary</Link>.</p>
      <details className="vc-wordlist-toggle"><summary>Word list · {main.length + bonus.length} words in this lesson</summary><LessonWords words={[...main, ...bonus]} source={source} /></details>
      {bonus.length > 0 && <details className="vc-bonus"><summary>Bonus flashcards: {bonus.length} extra words{ytId ? ' (not in the video)' : ''}</summary><Flashcards episode={e.n} words={bonus} source={source} track={false} /></details>}
    </>,
    grammar: <GrammarCard e={e} />,
  };

  const thumb = episodeThumbnail(e.n);
  const lessonSchema = {
    '@context': 'https://schema.org',
    '@type': 'LearningResource',
    name: `A1 Episode ${e.n}: ${e.title}`,
    description: `${e.english}. ${e.goal}`,
    url: absoluteUrl(episodePath(e.n)),
    ...(thumb ? { image: absoluteUrl(thumb) } : {}),
    inLanguage: ['de', 'en'],
    educationalLevel: 'CEFR A1',
    learningResourceType: [...(ytId ? ['Video lesson'] : []), 'Interactive exercises', ...(pdf ? ['Worksheet'] : [])],
    isAccessibleForFree: true,
    provider: { '@id': organization['@id'] },
  };
  const videoMeta = VIDEO_META[e.n];
  const videoSchema = ytId ? {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    name: `LeseLaut German A1 Episode ${e.n}: ${e.title} (${e.english})`,
    description: `${e.goal} Includes dual German–English subtitles, vocabulary flashcards, and interactive practice.`,
    thumbnailUrl: [thumb ? absoluteUrl(thumb) : `https://i.ytimg.com/vi/${ytId}/maxresdefault.jpg`],
    uploadDate: videoMeta?.uploadDate,
    duration: videoMeta?.duration,
    embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}`,
    inLanguage: 'de',
    isAccessibleForFree: true,
    publisher: { '@id': organization['@id'] },
  } : null;

  return <div className="site-shell"><SiteHeader active="course" /><main className="discovery-page vc-page">
    <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Video course', path: '/video-course' }, { name: `Episode ${e.n}`, path: episodePath(e.n) }])} />
    <StructuredData data={lessonSchema} />
    {videoSchema && <StructuredData data={videoSchema} />}
    <VideoCourseGate>
    <nav className="vc-crumbs"><Link href="/video-course">← A1 video course</Link></nav>
    <header className="vc-head vc-hero"><span className="reading-eyebrow">A1 · Episode {e.n} · {e.location}</span><h1 lang="de">{e.title}</h1>
      <p>{/[.!?]$/.test(e.english) ? e.english : `${e.english}.`} <strong>After this episode you can:</strong> {e.goal.charAt(0).toLowerCase() + e.goal.slice(1)}</p>
      <div className="vc-hero-actions">
        <a className="vc-btn vc-hero-start" href="#vc-blocks">Start practice <ArrowDown aria-hidden="true" /></a>
        {pdf && <a className="vc-btn-ghost vc-download-ghost" href={pdf} download><Download aria-hidden="true" /> Worksheet PDF</a>}
      </div></header>

    <VideoEmbed
      youtubeId={ytId}
      title={`LeseLaut A1 Episode ${e.n}: ${e.title}`}
      chapters={e.chapters}
      posterUrl={thumb}
      fallbackNote={pdf ? 'Interactive exercises, audio flashcards & PDF worksheet below are ready now.' : 'Interactive practice activities below are ready now.'}
    />

    <EpisodeBlocks episode={e.n} blocks={blocks} extras={extras} playable={Boolean(ytId)}
      next={next ? { href: episodePath(next.n), title: `Episode ${next.n}: ${next.title}` } : undefined}
      story={matchingStory ? { href: `/stories/${matchingStory.id}`, title: matchingStory.title } : undefined} />
    {!hasFullPractice(e.n) && <p className="vc-note">Full practice for this episode ({ytId ? 'video questions, ' : ''}grammar, listening, reading, writing, speaking and the test) is coming soon.</p>}

    <section id="review" className="vc-block vc-review" aria-label="Your mistakes"><h2>Review</h2><MistakesReview episode={e.n} playable={Boolean(ytId)} /></section>

    <nav className="vc-pager">{prev ? <Link href={episodePath(prev.n)}>← {prev.n}. {prev.title}</Link> : <span />}{next && <Link href={episodePath(next.n)}>{next.n}. {next.title} →</Link>}</nav>
    </VideoCourseGate>
  </main></div>;
}
