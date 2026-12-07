import Link from 'next/link';
import { ArrowRight, BookOpen, CheckCircle2, Headphones, PlayCircle, Sparkles } from 'lucide-react';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { pageMetadata, breadcrumbs, faqPage, absoluteUrl, organization } from '@/app/lib/seo';
import { PODCAST_COMPANIONS } from '@/app/lib/podcast-companions';

export const metadata = pageMetadata(
  'German Podcasts with Dual Subtitles (A1–B1)',
  'Listen to real-life German survival podcasts at A1, A2, and B1 levels with dual subtitles, interactive transcripts, Germany evidence cards, and quizzes.',
  '/podcasts',
  { url: '/video-course/thumbs/a1-p01.webp', width: 1280, height: 720, alt: 'LeseLaut Café German Video Podcasts — A1, A2 & B1' },
);

const PODCAST_THUMBS: Record<string, string> = {
  'a1-first-24-hours-germany': '/video-course/thumbs/a1-p01.webp',
  'a2-german-landlord-trap': '/video-course/thumbs/a2-p01.webp',
  'b1-brutto-vs-netto-2027': '/video-course/thumbs/b1-p01.webp',
};

const PODCAST_FAQS = [
  {
    question: 'What levels do LeseLaut Café German podcasts cover?',
    answer: 'LeseLaut Café rotates across CEFR A1 (Beginner), A2 (Elementary), and B1 (Intermediate) so you can listen to real everyday life in Germany at the right speed and vocabulary level.',
  },
  {
    question: 'What is included on each podcast companion page?',
    answer: 'Every episode companion includes the full scene-by-scene German and English transcript, a Spot the Mistake challenge, Real Germany Evidence Cards, a dilemma vote, and a comprehension quiz.',
  },
  {
    question: 'Are the LeseLaut German podcasts free?',
    answer: 'Yes. New LeseLaut Café episodes drop every Thursday on YouTube for free, and you can practise with the interactive companion transcript, vocabulary cards, evidence cards, and quiz right here on leselaut.com.',
  },
];

export default function PodcastsPage() {
  const firstPod = PODCAST_COMPANIONS[0];
  const podcastSeriesSchema = {
    '@context': 'https://schema.org',
    '@type': 'PodcastSeries',
    name: 'LeseLaut Café — Real-Life German Podcasts',
    description: 'Animated dual-subtitle German podcasts at A1, A2, and B1 levels covering real survival situations in Germany with interactive transcripts and quizzes.',
    url: absoluteUrl('/podcasts'),
    image: absoluteUrl('/video-course/thumbs/a1-p01.webp'),
    inLanguage: ['de', 'en'],
    author: { '@id': organization['@id'] },
    publisher: { '@id': organization['@id'] },
  };
  const episodeListSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'LeseLaut Café Podcast Episodes',
    itemListElement: PODCAST_COMPANIONS.map((pod, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absoluteUrl(`/stories/${pod.slug}`),
      name: `${pod.level} ${pod.id}: ${pod.title}`,
    })),
  };

  return (
    <div className="site-shell">
      <SiteHeader active="podcasts" />
      <main className="discovery-page vc-page vc-hub-page">
        <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Podcasts', path: '/podcasts' }])} />
        <StructuredData data={podcastSeriesSchema} />
        <StructuredData data={episodeListSchema} />
        <StructuredData data={faqPage(PODCAST_FAQS)} />

        <section className="vc-showcase-hero" aria-labelledby="podcasts-hub-heading">
          <div className="vc-showcase-copy">
            <span className="reading-eyebrow">LeseLaut Café · A1 · A2 · B1 · Dual Subtitles</span>
            <h1 id="podcasts-hub-heading">Real-life German podcasts you can actually follow.</h1>
            <p className="vc-showcase-lead">
              Survive real Germany — cash-only bakeries, Munich landlord traps, and Brutto vs. Netto payslips — with animated dual-subtitle episodes, interactive transcripts, evidence cards, and quizzes.
            </p>
            <ul className="vc-showcase-pills" aria-label="Podcast features">
              <li><Headphones size={16} aria-hidden="true" /> A1, A2 &amp; B1 levels</li>
              <li><BookOpen size={16} aria-hidden="true" /> Dual DE/EN transcripts</li>
              <li><Sparkles size={16} aria-hidden="true" /> Real Germany evidence cards</li>
              <li><CheckCircle2 size={16} aria-hidden="true" /> Interactive quizzes</li>
            </ul>
            <div className="vc-hero-actions">
              {firstPod && (
                <Link className="vc-btn vc-hero-start" href={`/stories/${firstPod.slug}`}>
                  Start A1 Podcast <ArrowRight size={16} aria-hidden="true" />
                </Link>
              )}
              <Link className="vc-btn-ghost vc-download-ghost" href="/video-course">
                Explore A1 Video Course
              </Link>
            </div>
          </div>
          {firstPod && (
            <Link href={`/stories/${firstPod.slug}`} className="vc-showcase-card" aria-label={`Open ${firstPod.title}`}>
              <img
                src={PODCAST_THUMBS[firstPod.slug] ?? '/video-course/thumbs/a1-p01.webp'}
                alt={firstPod.youtubeTitle}
                width={1280}
                height={720}
                loading="eager"
                fetchPriority="high"
                decoding="async"
              />
              <span className="vc-showcase-play"><PlayCircle size={52} aria-hidden="true" /></span>
            </Link>
          )}
        </section>

        <section className="vc-podcast-section" aria-labelledby="podcasts-list-heading">
          <div className="vc-section-head">
            <div>
              <h2 id="podcasts-list-heading">All LeseLaut Café episodes ({PODCAST_COMPANIONS.length})</h2>
              <p>Choose your level to watch, read the interactive dual-language transcript, and test your listening comprehension.</p>
            </div>
          </div>
          <div className="vc-thumb-grid vc-podcast-grid">
            {PODCAST_COMPANIONS.map(pod => (
              <Link key={pod.slug} href={`/stories/${pod.slug}`} className="vc-thumb-card">
                <div className="vc-thumb-media">
                  {PODCAST_THUMBS[pod.slug] && (
                    <img
                      src={PODCAST_THUMBS[pod.slug]}
                      alt={pod.youtubeTitle}
                      width={1280}
                      height={720}
                      loading="lazy"
                      decoding="async"
                    />
                  )}
                  {pod.youtubeId && <span className="vc-thumb-live">▶ Watch</span>}
                </div>
                <div className="vc-thumb-body">
                  <span className="vc-thumb-kicker">{pod.level} Podcast · {pod.id} · ~{Math.max(1, Math.round(pod.durationSec / 60))} min</span>
                  <strong>{pod.title}</strong>
                  <span className="vc-thumb-sub">{pod.grammarFocus.replace(/^[abc][12]-\d+-\d+\s+/i, '')}</span>
                  <div className="vc-thumb-foot">
                    <span><BookOpen size={14} aria-hidden="true" /> Transcript, evidence &amp; quiz</span>
                    <span>Open →</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <section className="discovery-guide vc-faq-section" aria-labelledby="podcasts-faq-heading">
          <h2 id="podcasts-faq-heading">Frequently asked questions</h2>
          {PODCAST_FAQS.map(item => (
            <div key={item.question} className="vc-faq-item">
              <h3>{item.question}</h3>
              <p>{item.answer}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
