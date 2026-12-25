'use client';
import Link from 'next/link';
import { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { SiteHeader } from '@/app/components/site-header';
import { useStoryProgress } from '@/app/hooks/use-story-progress';
import type { ReadingLevel, ReadingSummary } from '@/app/lib/reading-path';
import { filterReadingStories } from '@/app/lib/reading-library';
import topicLabels from '@/app/lib/reading-topics.json';
import { STORY_LEVELS } from '@/app/lib/story-levels';
import { readingMinutes } from '@/app/lib/book-catalog';

const topicLabel = (topic: string) => (topicLabels as Record<string, string>)[topic] ?? topic.replaceAll('-', ' ');

export function ReadingPath({ stories, initialLevel }: {
  stories: ReadingSummary[]; sections: Record<ReadingLevel, string[]>; goals: Record<ReadingLevel, string[]>; initialLevel: ReadingLevel;
}) {
  const level = initialLevel;
  const [topic, setTopic] = useState('all');
  const [query, setQuery] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const { completedIds } = useStoryProgress();
  const selected = stories.filter(story => story.level === level);
  const matched = filterReadingStories(stories, level, topic, query);
  const visible = unreadOnly ? matched.filter(story => !completedIds.has(story.id)) : matched;
  const topicCounts = new Map<string, number>();
  for (const story of selected) for (const item of story.topics) topicCounts.set(item, (topicCounts.get(item) ?? 0) + 1);
  const topics = [...topicCounts.keys()].sort((a, b) => topicLabel(a).localeCompare(topicLabel(b)));
  const popularTopics = [...topicCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([key]) => key);
  const filtering = topic !== 'all' || !!query.trim() || unreadOnly;
  return <div className="site-shell"><SiteHeader active="stories" /><main className="reading-path level-library">
    <div className="level-intro">
      <header className="reading-heading"><p className="reading-breadcrumb"><Link href="/stories">German stories</Link> <span aria-hidden="true">›</span> {level}</p><h1>{level} German stories with audio</h1><p>{STORY_LEVELS[level].introduction}</p><p>{stories.length} free {level} stories with narration, English translations, word meanings and comprehension quizzes.</p>{(level === 'A1' || level === 'A2') && <p className="exam-hint">Preparing for an exam? Try the <Link href={`/exams/${level.toLowerCase()}`}>Goethe {level} mock exam</Link>.</p>}</header>
      <figure className="reading-level-banner"><img src={`/illustrations/stories-level-${level.toLowerCase()}.webp`} alt={`${level} German stories illustration`} width="1200" height="900" loading="eager" decoding="async" /></figure>
    </div>
    <div className="reading-filters" role="search" aria-label="Find a story">
      <label>Search {level} stories<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Title, topic or situation…" /></label>
      <label>Topic<select value={topic} onChange={event => setTopic(event.target.value)}><option value="all">All topics</option>{topics.map(item => <option key={item} value={item}>{topicLabel(item)}</option>)}</select></label>
      <label className="reading-unread-toggle"><input type="checkbox" checked={unreadOnly} onChange={event => setUnreadOnly(event.target.checked)} />Unread only</label>
      {filtering && <button type="button" onClick={() => { setQuery(''); setTopic('all'); setUnreadOnly(false); }}>Clear filters</button>}
    </div>
    {popularTopics.length > 0 && <div className="reading-topic-chips" aria-label="Popular topics">
      <button type="button" aria-pressed={topic === 'all'} onClick={() => setTopic('all')}>All</button>
      {popularTopics.map(item => <button key={item} type="button" aria-pressed={topic === item} onClick={() => setTopic(current => current === item ? 'all' : item)}>{topicLabel(item)}</button>)}
    </div>}
    <p className="reading-filter-count" role="status">{filtering ? `${visible.length} of ${selected.length} ${level} stories match your filters.` : `${selected.length} ${level} stories.`} Every story includes narration.</p>
    {!visible.length && <p className="reading-empty">No matching {level} stories. Try another word or topic, or clear the filters.</p>}
    <ol className="reading-gallery reading-gallery-list">{visible.map(story => <li key={story.id}><Link className={completedIds.has(story.id) ? 'reading-story-card is-completed' : 'reading-story-card'} href={`/stories/${story.id}`}><span className="reading-card-copy"><span className="reading-card-meta"><span>Story {story.number}</span><span>{completedIds.has(story.id) && <CheckCircle2 aria-label="Completed" size={17} />}</span></span><strong lang="de">{story.title}</strong><small>{story.goal}</small><span className="reading-item-length">~{readingMinutes(story.wordCount)} min · {story.wordCount} words · {story.hasAudio ? 'Audio' : 'Reading'}</span></span></Link></li>)}</ol>
  </main></div>;
}
