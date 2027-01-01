import Link from 'next/link';
import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, Headphones, Languages, PlayCircle } from 'lucide-react';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { pageMetadata, breadcrumbs, creator, organization, absoluteUrl } from '@/app/lib/seo';
import { READING_STORIES } from '@/app/lib/reading-path';
import { ALL_GRAMMAR_LESSONS } from '@/app/grammar/course';
import { A1_EPISODES, LIVE_VIDEO_COUNT, PUBLISHED_EPISODES } from '@/app/video-course/course';
import { PODCAST_COMPANIONS, PODCAST_PAGES } from '@/app/lib/podcast-companions';

export const metadata = pageMetadata(
  'About — German Stories, Video Course & Podcasts',
  'Learn German for free on LeseLaut with an animated A1 video course, survival podcasts, 654 leveled stories, spaced-repetition vocabulary and grammar.',
  '/about',
);

const aboutSchema = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'AboutPage',
      '@id': `${absoluteUrl('/about')}#webpage`,
      url: absoluteUrl('/about'),
      name: 'About LeseLaut',
      isPartOf: { '@id': `${absoluteUrl('/')}#website` },
      about: { '@id': organization['@id'] },
      author: { '@id': creator['@id'] },
    },
    organization,
    creator,
  ],
};

export default function AboutPage() {
  const storyCount = READING_STORIES.length;
  const grammarCount = ALL_GRAMMAR_LESSONS.filter(l => l.released).length;
  const episodeCount = A1_EPISODES.length;
  const readyEpisodeCount = PUBLISHED_EPISODES.length;
  const hasPodcastAudio = PODCAST_COMPANIONS.length > 0;
  const podcastCount = hasPodcastAudio ? PODCAST_COMPANIONS.length : PODCAST_PAGES.length;

  return (
    <div className="site-shell">
      <SiteHeader active="info" />
      <main className="discovery-page vc-page">
        <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'About', path: '/about' }])} />
        <StructuredData data={aboutSchema} />

        <section className="vc-showcase-hero" aria-labelledby="about-heading">
          <div className="vc-showcase-copy">
            <span className="reading-eyebrow">About LeseLaut · Free German · A1 to C1</span>
            <h1 id="about-heading">Learn real German through stories, video, and audio.</h1>
            <p className="vc-showcase-lead">
              LeseLaut turns everyday German into a daily habit you actually enjoy — combining interactive A1 lessons, real-life survival podcasts, leveled stories, and smart spaced repetition with zero paywall.
            </p>
            <ul className="vc-showcase-pills" aria-label="LeseLaut highlights">
              <li><PlayCircle size={16} aria-hidden="true" /> {episodeCount}-episode A1 video course</li>
              <li><Headphones size={16} aria-hidden="true" /> Bilingual podcast transcripts</li>
              <li><BookOpen size={16} aria-hidden="true" /> {storyCount} leveled stories</li>
              <li><CheckCircle2 size={16} aria-hidden="true" /> Free to browse</li>
            </ul>
            <div className="vc-hero-actions">
              <Link className="vc-btn vc-hero-start" href="/video-course/first-week">
                Start A1 Starter Course free <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link className="vc-btn-ghost vc-download-ghost" href="/stories">
                Explore {storyCount} stories
              </Link>
            </div>
          </div>
          <Link href="/stories" className="vc-showcase-card" aria-label="Explore the LeseLaut reading room">
            <img
              src="/illustrations/reading-room.webp"
              alt="LeseLaut reading room illustration for German stories and listening practice"
              width={1200}
              height={800}
              loading="eager"
              fetchPriority="high"
              decoding="async"
            />
          </Link>
        </section>

        <section aria-labelledby="about-study-heading">
          <div className="vc-section-head">
            <div>
              <h2 id="about-study-heading">Everything you need in one connected place</h2>
              <p>Move seamlessly from watching and listening to reading, saving words, and mastering German grammar.</p>
            </div>
          </div>
          <div className="discovery-levels">
            <article className="discovery-level">
              <h3><Link href="/video-course"><PlayCircle size={18} aria-hidden="true" className="ll-inline-icon" /> A1 Animated Video Course</Link></h3>
              <p>Start from zero with Episode 0 (Alphabet, Sounds &amp; Numbers) and a plan of {episodeCount} story-driven episodes in Frau Weber&apos;s class. {readyEpisodeCount} are ready now with full interactive practice, audio flashcards and printable PDF worksheets{LIVE_VIDEO_COUNT > 0 ? `; ${LIVE_VIDEO_COUNT} cartoon ${LIVE_VIDEO_COUNT === 1 ? 'video is' : 'videos are'} live so far` : '; cartoon videos will follow'}.</p>
              <Link className="discovery-more" href="/video-course">Open A1 Video Course →</Link>
            </article>
            <article className="discovery-level">
              <h3><Link href="/podcasts"><Headphones size={18} aria-hidden="true" className="ll-inline-icon" /> LeseLaut Café Podcasts</Link></h3>
              <p>{hasPodcastAudio ? 'Listen to' : 'Read'} everyday German in {podcastCount} {podcastCount === 1 ? 'episode' : 'episodes'} with German and English transcripts, vocabulary and quizzes.</p>
              <Link className="discovery-more" href="/podcasts">Open Podcasts →</Link>
            </article>
            <article className="discovery-level">
              <h3><Link href="/stories"><BookOpen size={18} aria-hidden="true" className="ll-inline-icon" /> Leveled Stories &amp; Novels</Link></h3>
              <p>Read and listen to {storyCount} CEFR-guided stories from A1 to B2 plus longer chapter books, with instant English support and comprehension checks right on the page.</p>
              <Link className="discovery-more" href="/stories">Browse Stories →</Link>
            </article>
            <article className="discovery-level">
              <h3><Link href="/vocabulary"><Languages size={18} aria-hidden="true" className="ll-inline-icon" /> Vocabulary &amp; Grammar</Link></h3>
              <p>Save any unfamiliar word with one tap into a spaced-repetition (FSRS) review deck with noun genders (<em>der / die / das</em>), and reinforce patterns across {grammarCount} interactive grammar lessons.</p>
              <Link className="discovery-more" href="/grammar">Practice Grammar →</Link>
            </article>
          </div>
        </section>

        <section aria-labelledby="about-method-heading" className="ll-section-block">
          <h2 id="about-method-heading">How the LeseLaut learning loop works</h2>
          <div className="ll-steps-grid">
            <article className="ll-step-card">
              <span className="ll-step-num">1</span>
              <h3>Watch or listen first</h3>
              <p>Absorb natural phrasing and pronunciation through animated lessons, survival podcasts, and narrated stories.</p>
            </article>
            <article className="ll-step-card">
              <span className="ll-step-num">2</span>
              <h3>Read with instant context</h3>
              <p>Follow dual German–English support only when you need it, then test your understanding with quick quizzes.</p>
            </article>
            <article className="ll-step-card">
              <span className="ll-step-num">3</span>
              <h3>Lock it in with FSRS</h3>
              <p>Review saved words right before you forget them and practice one clear grammar pattern at a time.</p>
            </article>
          </div>
        </section>

        <section className="discovery-guide" aria-labelledby="about-creator-heading">
          <h2 id="about-creator-heading">Creator and editorial process</h2>
          <p>
            LeseLaut is independently designed and maintained by <strong>Utkarsh Baliyan</strong> to make structured, enjoyable German self-study freely accessible to learners everywhere. Every video episode, podcast, story, and grammar lesson is organized around practical CEFR milestones from A1 fundamentals through B2 reading and C1 reference.
          </p>
          <p>
            Level labels are designed as practical self-study guides rather than official exam certification. You can inspect our dictionary attributions in the <Link href="/vocabulary/sources">vocabulary source notes</Link> and explore linguistic references in the <Link href="/grammar/reference">grammar reference guide</Link>.
          </p>
          <h3 id="content-review">Not yet reviewed by a German teacher</h3>
          <p>
            Our stories, quizzes and translations were written with AI assistance and checked by software. No qualified German teacher has reviewed them yet, so some sentences may be unnatural or wrong. If you find a mistake, please <Link href="/support">tell us</Link>.
          </p>
          <div className="discovery-actions">
            <Link className="discovery-action-primary" href="/course"><GraduationCap size={16} aria-hidden="true" className="ll-inline-icon" /> View self-study roadmap</Link>
            <Link href="/support">Help &amp; contact</Link>
            <Link href="/privacy">Privacy &amp; your data</Link>
          </div>
        </section>
      </main>
    </div>
  );
}
