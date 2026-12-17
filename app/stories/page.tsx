import Link from 'next/link';
import { grammarLessonPath } from '@/app/grammar/seo';
import { permanentRedirect } from 'next/navigation';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { LevelFinder } from '@/app/components/level-finder';
import { READING_STORIES, READING_LEVELS } from '@/app/lib/reading-path';
import { STORY_LEVELS, storyLevelPath } from '@/app/lib/story-levels';
import { absoluteUrl, pageMetadata, breadcrumbs } from '@/app/lib/seo';
export const metadata = pageMetadata('Free German Stories with Audio (A1–B2)',
  `Explore ${READING_STORIES.length} free German short stories from A1 to B2. Read and listen at your level, check English translations, learn words and test your understanding.`, '/stories');
export default async function StoriesPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const requested = (await searchParams).level?.toUpperCase();
  const level = READING_LEVELS.find(item => item === requested);
  if (level) permanentRedirect(absoluteUrl(storyLevelPath(level)));
  return <div className="site-shell"><SiteHeader active="stories" /><main className="discovery-page">
    <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'German stories', path: '/stories' }])} />
    <StructuredData data={{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'Free German Stories with Audio (A1–B2)', url: absoluteUrl('/stories'), mainEntity: { '@type': 'ItemList', itemListElement: READING_LEVELS.map((lvl, idx) => ({ '@type': 'ListItem', position: idx + 1, name: `${lvl} German stories`, url: absoluteUrl(storyLevelPath(lvl)) })) } }} />
    <header className="discovery-intro"><h1>German stories with audio and English translations</h1><p>Explore {READING_STORIES.length} free German short stories about everyday life. Choose a level, listen to the narration and use the English translation or word meanings when you need help.</p></header>
    <p className="stories-start-hint">New to German? Start with <Link href={storyLevelPath('A1')}>A1</Link>. Every story has audio, tap-to-translate words and a short quiz.</p>
    <LevelFinder />
    <div className="stories-level-cards">{READING_LEVELS.map(level => {
      const count = READING_STORIES.filter(story => story.level === level).length, info = STORY_LEVELS[level], slug = level.toLowerCase();
      return <Link className="stories-level-card" href={storyLevelPath(level)} data-level={slug} key={level}>
        <span className="stories-level-art"><img src={`/illustrations/stories-level-${slug}.webp`} alt={`${level} German stories — an editorial illustration of a calm reading scene`} width="1200" height="900" loading={level === 'A1' ? 'eager' : 'lazy'} decoding="async" /></span>
        <span className="stories-level-body">
          <span className="stories-level-top"><span className="stories-level-tag">{level}</span><span className="stories-level-count">{count} stories</span></span>
          <strong>{info.label}</strong>
          <span className="stories-level-desc">{info.introduction}</span>
          <span className="stories-level-cta">Open {level} stories <span aria-hidden="true">→</span></span>
        </span>
      </Link>;
    })}</div>
    <section className="discovery-guide" aria-labelledby="listening-challenge">
      <h2 id="listening-challenge">Choose a story by listening task</h2>
      <p>Read the question first. Play the story once, then check your answer against the German text.</p>
      <ul>
        <li><Link href="/stories/reading-a1-19-v1">A1 · Calling in sick</Link> — Why does Sam miss training, and what does he ask for when he calls the doctor’s office?</li>
        <li><Link href="/stories/reading-a2-72-v1">A2 · Ordering coffee in German</Link> — What does Mara ask the waiter to leave out? Listen for <span lang="de">ohne</span> and the noun that follows.</li>
        <li><Link href="/stories/reading-b1-18-v2">B1 · Two opinions about a concert</Link> — What did Mia enjoy, and why did Lea struggle to follow the lyrics? Notice <Link href={grammarLessonPath('a2-3-4')}>where the verb goes after <span lang="de">weil</span></Link>.</li>
      </ul>
      <p>For more sentence patterns, try the <Link href="/grammar">German grammar exercises</Link>.</p>
    </section>
    <section className="discovery-guide"><h2>How to practise German with a short story</h2><ol><li>Listen once without the translation and notice the situation and main idea.</li><li>Read the German text. Open a word meaning or English translation when a sentence is unclear.</li><li>Listen again while following the text, then answer the comprehension questions.</li><li>Save useful words for review and try describing the story in your own German.</li></ol><p>Start at A1 if you are new to German. If you can follow everyday conversations, try A2 or B1; B2 adds more detailed arguments and implied meaning. The level labels guide practice and are not an exam or certificate.</p><p>For a study routine, follow the <Link href="/course">German self-study course</Link>. For everyday messages and dialogues, try <Link href="/stories/practice">reading and listening practice</Link>. For a longer read, explore our <Link href="/books">German books with audio</Link>.</p></section>
  </main></div>;
}
