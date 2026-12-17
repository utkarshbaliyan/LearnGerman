import { CheckCircle2, Play } from 'lucide-react';
import { readingMinutes } from '@/app/lib/book-catalog';
import type { ReadingSummary } from '@/app/lib/reading-path';

type StoryRowSummary = Pick<ReadingSummary, 'id' | 'number' | 'title' | 'goal' | 'hasAudio' | 'wordCount'>;

export function StoryRow({ story, completed = false }: { story: StoryRowSummary; completed?: boolean }) {
  const href = '/stories/' + story.id;

  // Open a new document so the reader resolves narration access for the current session.
  return <li className="story-row">
    <a className="story-row-read" href={href}>
      <span className="story-row-number">
        {completed ? <CheckCircle2 aria-label="Completed" size={18} /> : <span aria-hidden="true">{story.number}</span>}
      </span>
      <span className="story-row-copy">
        <strong lang="de">{story.title}</strong>
        <span className="story-row-goal">{story.goal}</span>
        <span className="story-row-length">~{readingMinutes(story.wordCount)} min · {story.wordCount} words</span>
      </span>
    </a>
    {story.hasAudio && <a className="story-row-listen" href={href + '#story-audio'} aria-label={'Listen to ' + story.title}>
      <Play size={16} aria-hidden="true" />
      <span>Listen</span>
    </a>}
  </li>;
}
