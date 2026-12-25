import { headers } from 'next/headers';
import { hasLearningAccess } from '@/app/lib/learning-access';
import { learningSignIn } from '@/app/lib/learning-path';
import { currentReadingEditionId } from '@/app/lib/reading-progress';
import { RECEPTION_CATALOG } from '@/app/lib/reception-catalog';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SiteHeader } from '@/app/components/site-header';
import { ReadingText, ReadingCheck } from '@/app/components/reading-experience';
import { ReadingAudio, ReadingNarrationProvider } from '@/app/components/reading-narration';
import { getReadingContent } from '@/app/lib/reading-content';
import { FREE_AUDIO_STORIES_PER_LEVEL, READING_STORIES, READING_SECTIONS, isFreeAudioStory, readingWordCount } from '@/app/lib/reading-path';
import { pageMetadata, PRIVATE_PAGE_METADATA, absoluteUrl, breadcrumbs, clampDescription, organization } from '@/app/lib/seo';
import { storyLevelPath } from '@/app/lib/story-levels';
import { readingMinutes } from '@/app/lib/book-catalog';
import { StructuredData } from '@/app/components/structured-data';
import { StoryStudyNotes } from '@/app/components/story-study-notes';
import { storyKeyWords } from '@/app/lib/story-key-words';
import { lessonsForStory } from '@/app/lib/story-grammar';
import { GRAMMAR_SEO, grammarLessonPath } from '@/app/grammar/seo';
import { getPodcastCompanion } from '@/app/lib/podcast-companions';
import { resolvePodcastSlug } from '@/app/lib/podcast-aliases';

const LEVEL_ART: Record<string, string> = {
  A1: '/illustrations/stories-level-a1.webp',
  A2: '/illustrations/stories-level-a2.webp',
  B1: '/illustrations/stories-level-b1.webp',
  B2: '/illustrations/stories-level-b2.webp',
};

function storyMetaTitle(title: string, level: string, number?: number) {
  const hasDuplicate = READING_STORIES.filter(item => item.level === level && item.title === title).length > 1;
  const baseTitle = hasDuplicate && number ? `${title} (#${number})` : title;
  const full = `${baseTitle} — ${level} German Story`;
  if (full.length <= 49) return full;
  const compact = `${baseTitle} (${level} Story)`;
  if (compact.length <= 49) return compact;
  return `${baseTitle.slice(0, 49 - level.length - 5).trimEnd()}… (${level})`;
}

export async function generateMetadata({ params }: { params: Promise<{ storyId: string }> }) {
  const { storyId } = await params;
  const content = getReadingContent(currentReadingEditionId(storyId));
  if (!content) {
    return { title: 'Story not found', ...PRIVATE_PAGE_METADATA };
  }
  const cover = LEVEL_ART[content.story.level];
  return pageMetadata(
    storyMetaTitle(content.story.title, content.story.level, content.story.number),
    clampDescription(`${content.story.level} German short story with audio, English translations and a comprehension quiz. ${content.story.goal}`),
    `/stories/${content.story.id}`,
    cover ? { url: cover, width: 1200, height: 900, alt: `${content.story.level} German stories illustration` } : undefined,
  );
}
export default async function StoryPage({ params }: { params: Promise<{ storyId: string }> }) {
  const { storyId } = await params;
  const currentId = currentReadingEditionId(storyId);
  const content = getReadingContent(currentId);
  if (content && currentId !== storyId) permanentRedirect(absoluteUrl(`/stories/${currentId}`));
  if (!content) {
    const podcast = getPodcastCompanion(resolvePodcastSlug(storyId));
    if (!podcast) notFound();
    permanentRedirect(absoluteUrl(`/podcasts/${podcast.slug}`));
  }
  const { story, glosses, sentenceTranslations } = content;
  const member = await hasLearningAccess(await headers());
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
  const lessonIds = lessonsForStory(story.id);
  const exam = story.level === 'A1' || story.level === 'A2' ? story.level : null;
  const nextHint = next ? { id: next.id, title: next.title, level: next.level, wordCount: readingWordCount(next.text) } : undefined;
  return <div className="site-shell"><SiteHeader active="stories" /><main className="reading-reader" key={story.id}>
    <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: `${story.level} German stories`, path: storyLevelPath(story.level) }, { name: story.title, path: `/stories/${story.id}` }])} />
    <StructuredData data={{ '@context': 'https://schema.org', '@type': 'LearningResource', name: story.title, description: story.goal, url: absoluteUrl(`/stories/${story.id}`), inLanguage: 'de', educationalLevel: story.level, learningResourceType: 'Reading and listening practice', isAccessibleForFree: true, publisher: organization }} />
    <Link className="reading-back" href={storyLevelPath(story.level)}><ArrowLeft size={17} />{story.level} stories</Link>
    <header><span className="reading-eyebrow">{story.level} · {READING_SECTIONS[story.level][story.section - 1]} · {story.number}/{total}</span><h1 lang="de">{story.title}</h1><p>{story.goal} <span className="reading-length">~{readingMinutes(words)} min · {words} words</span></p></header>
    <ReadingNarrationProvider key={`narration-${story.id}`}>
    <div id="story-audio" data-member-content={member ? "" : undefined}>
      {member || isFreeAudioStory(story) ? <ReadingAudio storyId={story.id} asset={content.audio} /> : content.audio && (
        <div data-guest-audio=""><div className="discovery-actions">
          <a className="discovery-action-primary" href={learningSignIn(`/stories/${story.id}#story-audio`)} rel="nofollow">Sign in to listen</a>
        </div><p>Free account. The first {FREE_AUDIO_STORIES_PER_LEVEL} stories of each level play without one.</p></div>
      )}
    </div>
    <ReadingText story={story} glosses={glosses} sentenceTranslations={sentenceTranslations} />
    </ReadingNarrationProvider>
    <ReadingCheck key={`check-${story.id}`} story={story} nextStory={nextHint} />
    <StoryStudyNotes title={story.title} words={storyKeyWords(story.text, glosses)} translations={sentenceTranslations} english={story.english} />
    <section className="reception-teaser" aria-labelledby="story-grammar"><h2 id="story-grammar">{story.level} German grammar to practise</h2>
      <ul>{lessonIds.map(id => <li key={id}><Link href={grammarLessonPath(id)}>{GRAMMAR_SEO[id].title}</Link></li>)}</ul>
      {exam && <Link href={`/exams/${exam.toLowerCase()}`}>Try the Goethe {exam} mock exam →</Link>}
    </section>
    {companion && <section className="reception-teaser"><h2>Use this in everyday life</h2><Link href={`/stories/practice/${companion.id}`}>Try a practical reading and listening task →</Link></section>}
    {related.length > 0 && <section className="reception-teaser" aria-labelledby="related-stories">
      <h2 id="related-stories">More from {READING_SECTIONS[story.level][story.section - 1]}</h2>
      <ul>{related.map(item => <li key={item.id}><Link href={`/stories/${item.id}`} lang="de">{item.title}</Link></li>)}</ul>
    </section>}
    <nav className="reading-reader-next" aria-label="Continue learning"><Link href={storyLevelPath(story.level)}>More {story.level} German stories <ArrowRight size={17} /></Link>{story.level !== 'B2' ? <Link href={`/vocabulary/${story.level.toLowerCase()}`}>{story.level} German vocabulary list</Link> : <Link href="/grammar/cheat-sheets">German cases cheat sheet</Link>}{next && <Link className="reading-primary" href={`/stories/${next.id}`}>{next.level !== story.level ? `Try the first ${next.level} story` : next.section !== story.section ? 'Start the next section' : 'Next story'} <ArrowRight size={17} /></Link>}</nav>
  </main></div>;
}
