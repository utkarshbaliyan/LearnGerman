import { notFound, permanentRedirect } from 'next/navigation';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { absoluteUrl, breadcrumbs, organization, pageMetadata, PRIVATE_PAGE_METADATA } from '@/app/lib/seo';
import { getPodcastCompanion, PODCAST_COMPANIONS, podcastRedirectTarget } from '@/app/lib/podcast-companions';
import { PodcastCompanionView } from '../podcast-companion-view';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const slug = (await params).slug;
  const episode = getPodcastCompanion(podcastRedirectTarget(slug) ?? slug);
  if (!episode) return PRIVATE_PAGE_METADATA;
  return pageMetadata(episode.title,
    `Practise ${episode.level} German with this LeseLaut Café podcast, bilingual transcript, vocabulary and listening quiz.`,
    `/podcasts/${episode.slug}`);
}

export default async function PodcastPage({ params }: Props) {
  const slug = (await params).slug;
  const redirect = podcastRedirectTarget(slug);
  if (redirect) permanentRedirect(absoluteUrl(`/podcasts/${redirect}`));
  const episode = getPodcastCompanion(slug);
  if (!episode) notFound();
  const others = PODCAST_COMPANIONS.filter(ep => ep.slug !== episode.slug);
  const episodeSchema = {
    '@context': 'https://schema.org',
    '@type': 'PodcastEpisode',
    name: episode.title,
    description: `Practise ${episode.level} German with this LeseLaut Café podcast, bilingual transcript, vocabulary and listening quiz.`,
    url: absoluteUrl(`/podcasts/${episode.slug}`),
    inLanguage: 'de',
    timeRequired: `PT${Math.max(1, Math.round(episode.durationSec / 60))}M`,
    partOfSeries: {
      '@type': 'PodcastSeries',
      name: 'LeseLaut Café',
      url: absoluteUrl('/podcasts'),
    },
    publisher: organization,
  };
  return (
    <div className="site-shell">
      <SiteHeader active="podcasts" />
      <StructuredData data={breadcrumbs([
        { name: 'Home', path: '/' },
        { name: 'Podcasts', path: '/podcasts' },
        { name: episode.title, path: `/podcasts/${episode.slug}` },
      ])} />
      <StructuredData data={episodeSchema} />
      <PodcastCompanionView key={episode.slug} companion={episode}
        otherEpisodes={others.map(({ slug, title, level }) => ({ slug, title, level }))} />
    </div>
  );
}
