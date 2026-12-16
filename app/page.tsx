import { headers } from 'next/headers';
import { hasLearningAccess } from './lib/learning-access';
import { SiteHeader } from './components/site-header';
import { LearningHub } from './components/learning-hub';
import { READING_STORIES, homeStorySummary } from './lib/reading-path';
import { ALL_GRAMMAR_LESSONS, LIVE_GRAMMAR_LESSONS } from './grammar/course';
import { pageMetadata, SITE_DESCRIPTION, website } from './lib/seo';
import { StructuredData } from './components/structured-data';
import { storyPreview } from './lib/story-preview';

export const metadata = pageMetadata('Learn German with Stories, Audio & Practice', SITE_DESCRIPTION, '/');

export default async function HomePage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  if (!await hasLearningAccess(await headers())) {
    return <div className="site-shell" data-guest-home="">
      <StructuredData data={website} /><SiteHeader active="today" />
      <main className="discovery-page vc-page">
        <section className="vc-showcase-hero">
          <div className="vc-showcase-copy">
            <span className="reading-eyebrow">Free German practice · A1–B2</span>
            <h1>Learn German, one story at a time.</h1>
            <p className="vc-showcase-lead">Create a free account to listen to podcasts, read stories and practise vocabulary. Pick up where you left off on any device.</p>
            <div className="vc-hero-actions">
              <a className="vc-btn vc-hero-start" href="/account?next=/">Create free account</a>
              <a className="vc-btn-ghost vc-download-ghost" href="/account?mode=signin&amp;next=/">Sign in</a>
            </div>
          </div>
          <img src="/illustrations/home-stories.webp" alt="" width="480" height="360" style={{ width: '100%', height: 'auto' }} />
        </section>
      </main>
    </div>;
  }
  const { view } = await searchParams;
  const grammarLessons = ALL_GRAMMAR_LESSONS.filter(l => l.released).map(l => ({ id: l.id, title: l.title, requiredSets: [...new Set(LIVE_GRAMMAR_LESSONS[l.id].exercises.map(e => e.group ?? 'Core practice'))] }));
  return <div className="site-shell"><link rel="preload" as="image" href="/illustrations/home-stories.webp" fetchPriority="high" /><StructuredData data={website} /><SiteHeader active="today" /><LearningHub preview={storyPreview(READING_STORIES[0], READING_STORIES.length)} initialView={view === 'review' ? 'review' : 'today'} stories={READING_STORIES.map(homeStorySummary)} grammarLessons={grammarLessons} /></div>;
}
