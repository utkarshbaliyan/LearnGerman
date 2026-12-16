import { notFound } from 'next/navigation';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { breadcrumbs, pageMetadata, PRIVATE_PAGE_METADATA } from '@/app/lib/seo';
import { getPodcastCompanion, PODCAST_COMPANIONS } from '@/app/lib/podcast-companions';
import { PodcastCompanionView } from '../podcast-companion-view';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const episode = getPodcastCompanion((await params).slug);
  if (!episode) return PRIVATE_PAGE_METADATA;
  return pageMetadata(episode.title,
    `Practise ${episode.level} German with this LeseLaut Café podcast, bilingual transcript, vocabulary and listening quiz.`,
    `/podcasts/${episode.slug}`);
}

export default async function PodcastPage({ params }: Props) {
  const episode = getPodcastCompanion((await params).slug);
  if (!episode) notFound();
  const others = PODCAST_COMPANIONS.filter(ep => ep.slug !== episode.slug);
  return (
    <div className="site-shell">
      <SiteHeader active="podcasts" />
      <StructuredData data={breadcrumbs([
        { name: 'Home', path: '/' },
        { name: 'Podcasts', path: '/podcasts' },
        { name: episode.title, path: `/podcasts/${episode.slug}` },
      ])} />
      <PodcastCompanionView key={episode.slug} companion={episode}
        otherEpisodes={others.map(({ slug, title, level }) => ({ slug, title, level }))} />
    </div>
  );
}
