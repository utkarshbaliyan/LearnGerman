import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { pageMetadata, absoluteUrl, organization } from '@/app/lib/seo';
import { PODCAST_COMPANIONS, PODCAST_PAGES } from '@/app/lib/podcast-companions';
import { PodcastCompanionView } from './podcast-companion-view';

export const metadata = pageMetadata(
  'LeseLaut Café German Podcasts',
  PODCAST_COMPANIONS.length > 0
    ? 'Listen to everyday German in LeseLaut Café podcasts and practise with bilingual transcripts, key vocabulary, cultural notes and listening quizzes.'
    : 'Read everyday German conversations from LeseLaut Café episodes and practise with bilingual transcripts, key vocabulary, cultural notes and quizzes.',
  '/podcasts',
);

export default function PodcastsPage() {
  const latest = PODCAST_COMPANIONS[0] ?? PODCAST_PAGES[0];
  const others = PODCAST_PAGES.filter(ep => ep.slug !== latest?.slug);
  return (
    <div className="site-shell">
      <SiteHeader active="podcasts" />
      <StructuredData data={{
        '@context': 'https://schema.org',
        '@type': 'PodcastSeries',
        name: 'LeseLaut Café',
        url: absoluteUrl('/podcasts'),
        inLanguage: 'de',
        publisher: organization,
        episode: PODCAST_PAGES.map(ep => ({
          '@type': 'PodcastEpisode',
          name: ep.title,
          url: absoluteUrl(`/podcasts/${ep.slug}`),
        })),
      }} />
      {latest ? (
        <PodcastCompanionView key={latest.slug} companion={latest}
          episodePermalink={`/podcasts/${latest.slug}`}
          otherEpisodes={others.map(({ slug, title, level }) => ({ slug, title, level }))} />
      ) : (
        <main className="pod-companion"><h1>LeseLaut Café</h1><p>No episodes available.</p></main>
      )}
    </div>
  );
}
