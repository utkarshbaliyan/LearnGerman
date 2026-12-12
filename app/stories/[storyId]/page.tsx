import { currentReadingEditionId } from '@/app/lib/reading-progress';
import { RECEPTION_CATALOG } from '@/app/lib/reception-catalog';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SiteHeader } from '@/app/components/site-header';
import { ReadingText, ReadingCheck } from '@/app/components/reading-experience';
import { ReadingAudio, ReadingNarrationProvider } from '@/app/components/reading-narration';
import { getReadingContent } from '@/app/lib/reading-content';
import { READING_STORIES, READING_SECTIONS, readingWordCount } from '@/app/lib/reading-path';
import { pageMetadata, PRIVATE_PAGE_METADATA, absoluteUrl, breadcrumbs, clampDescription, organization } from '@/app/lib/seo';
import { storyLevelPath } from '@/app/lib/story-levels';
import { readingMinutes } from '@/app/lib/book-catalog';
import { StructuredData } from '@/app/components/structured-data';
import artwork from '@/content/illustrations/story-art-manifest.json';
import { getPodcastCompanion, PODCAST_COMPANIONS } from '@/app/lib/podcast-companions';
import { PodcastCompanionView } from './podcast-companion-view';

type Cover = { url: string };

function storyMetaTitle(title: string, level: string) {
  const full = `${title} — ${level} German Story`;
  if (full.length <= 49) return full;
  const compact = `${title} (${level} Story)`;
  if (compact.length <= 49) return compact;
  return `${title.slice(0, 49 - level.length - 5).trimEnd()}… (${level})`;
}

export async function generateMetadata({ params }: { params: Promise<{ storyId: string }> }) {
  const { storyId } = await params;
  const content = getReadingContent(currentReadingEditionId(storyId));
  if (!content) {
    const podcast = getPodcastCompanion(storyId);
    if (podcast) {
      return pageMetadata(
        `${podcast.title} — ${podcast.level} German Podcast`,
        clampDescription(`Interactive ${podcast.level} German podcast companion for ${podcast.title}: dual-subtitle transcript, ${podcast.vocab.length} color-coded vocabulary words, real Germany survival rules, and Kiki's listening quiz.`),
        `/stories/${podcast.slug}`,
      );
    }
    return { title: 'Story not found', ...PRIVATE_PAGE_METADATA };
  }
  const cover = (artwork as Record<string, Cover>)[content.story.id];
  return pageMetadata(
    storyMetaTitle(content.story.title, content.story.level),
    clampDescription(`${content.story.level} German short story with audio, English translations and a comprehension quiz. ${content.story.goal}`),
    `/stories/${content.story.id}`,
    cover ? { url: cover.url, width: 1024, height: 1024, alt: `${content.story.title} — ${content.story.level} German story` } : undefined,
  );
}
export default async function StoryPage({ params }: { params: Promise<{ storyId: string }> }) {
  const { storyId } = await params;
  const currentId = currentReadingEditionId(storyId);
  const content = getReadingContent(currentId);
  if (content && currentId !== storyId) permanentRedirect(absoluteUrl(`/stories/${currentId}`));
  if (!content) {
    const podcast = getPodcastCompanion(storyId);
    if (!podcast) notFound();
    const others = PODCAST_COMPANIONS.filter((ep) => ep.slug !== podcast.slug);
    return (
      <div className="site-shell">
        <SiteHeader active="stories" />
        <StructuredData
          data={breadcrumbs([
            { name: 'Home', path: '/' },
            { name: 'German stories & podcasts', path: '/stories' },
            { name: podcast.title, path: `/stories/${podcast.slug}` },
          ])}
        />
        <StructuredData
          data={{
            '@context': 'https://schema.org',
            '@type': 'LearningResource',
            name: podcast.title,
            description: `${podcast.level} German podcast companion with dual-subtitle transcript, vocabulary, real Germany rules, and quiz.`,
            url: absoluteUrl(`/stories/${podcast.slug}`),
            inLanguage: 'de',
            educationalLevel: podcast.level,
            learningResourceType: 'Podcast transcript and listening practice',
            isAccessibleForFree: true,
            publisher: organization,
          }}
        />
        <PodcastCompanionView companion={podcast} otherEpisodes={others} />
      </div>
    );
  }
  const { story, glosses, sentenceTranslations } = content;
  const companion = RECEPTION_CATALOG.find(item => item.level === story.level && item.chapter === story.courseChapter);
  const next = READING_STORIES[READING_STORIES.findIndex(item => item.id === story.id) + 1];
  const levelStories = READING_STORIES.filter(item => item.level === story.level);
  const total = levelStories.length;
  const section = levelStories.filter(item => item.section === story.section);
  const position = section.findIndex(item => item.id === story.id);
  // Rotate within the section so the same few titles never monopolise recommendations.
  const related = [...section.slice(position + 1), ...section.slice(0, position)]
    .filter(item => section.length === 2 || item.id !== next?.id).slice(0, 2);
  const words = readingWordCount(story.text);
  const nextHint = next ? { id: next.id, title: next.title, level: next.level, wordCount: readingWordCount(next.text) } : undefined;
  return <div className="site-shell"><SiteHeader active="stories" /><main className="reading-reader" key={story.id}>
    <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: `${story.level} German stories`, path: storyLevelPath(story.level) }, { name: story.title, path: `/stories/${story.id}` }])} />
    <StructuredData data={{ '@context': 'https://schema.org', '@type': 'LearningResource', name: story.title, description: story.goal, url: absoluteUrl(`/stories/${story.id}`), inLanguage: 'de', educationalLevel: story.level, learningResourceType: 'Reading and listening practice', isAccessibleForFree: true, publisher: organization }} />
    <Link className="reading-back" href={storyLevelPath(story.level)}><ArrowLeft size={17} />{story.level} stories</Link>
    <header><span className="reading-eyebrow">{story.level} · {READING_SECTIONS[story.level][story.section - 1]} · {story.number}/{total}</span><h1 lang="de">{story.title}</h1><p>{story.goal} <span className="reading-length">~{readingMinutes(words)} min · {words} words</span></p></header>
    <ReadingNarrationProvider key={story.id}>
    <ReadingAudio storyId={story.id} asset={content.audio} />
    <ReadingText story={story} glosses={glosses} sentenceTranslations={sentenceTranslations} />
    </ReadingNarrationProvider>
    <ReadingCheck key={story.id} story={story} nextStory={nextHint} />
    {companion && <section className="reception-teaser"><h2>Use this in everyday life</h2><Link href={`/stories/practice/${companion.id}`}>Try a practical reading and listening task →</Link></section>}
    {related.length > 0 && <section className="reception-teaser" aria-labelledby="related-stories">
      <h2 id="related-stories">More from {READING_SECTIONS[story.level][story.section - 1]}</h2>
      <ul>{related.map(item => <li key={item.id}><Link href={`/stories/${item.id}`} lang="de">{item.title}</Link></li>)}</ul>
    </section>}
    <nav className="reading-reader-next" aria-label="Continue learning"><Link href={storyLevelPath(story.level)}>More {story.level} German stories <ArrowRight size={17} /></Link>{story.level !== 'B2' ? <Link href={`/vocabulary/${story.level.toLowerCase()}`}>{story.level} German vocabulary list</Link> : <Link href="/grammar/cheat-sheets">German cases cheat sheet</Link>}{next && <Link className="reading-primary" href={`/stories/${next.id}`}>{next.level !== story.level ? `Try the first ${next.level} story` : next.section !== story.section ? 'Start the next section' : 'Next story'} <ArrowRight size={17} /></Link>}</nav>
  </main></div>;
}
