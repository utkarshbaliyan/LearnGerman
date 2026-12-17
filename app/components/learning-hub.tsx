'use client';
import type { HomeStorySummary } from '@/app/lib/reading-path';
import type { HomeGrammarLesson } from '@/app/lib/home-progress';
import { VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';
import { A1_EPISODES } from '@/app/video-course/course';
import { TodayDashboard } from './today-dashboard';
import Link from 'next/link';
import { StoryPreview, type StoryPreviewData } from './story-preview';

export function LearningHub({ stories, initialView, grammarLessons, preview, member, showVideoCourse = VIDEO_COURSE_PUBLIC }: { member: boolean; preview: StoryPreviewData; stories: HomeStorySummary[]; initialView: 'today' | 'review'; grammarLessons: HomeGrammarLesson[]; showVideoCourse?: boolean }) {
  return <main className="learning-page learning-hub">
    <header className="home-welcome">
      <span className="reading-eyebrow">German through stories · A1–B2 stories · A1–C1 grammar &amp; vocabulary</span>
      <h1>Learn German, one story at a time.</h1>
      <p>Explore {stories.length} German stories, graded books, animated lessons and practice at your level.</p>
      <ul className="home-facts" aria-label="What LeseLaut includes">
        {showVideoCourse && <li><strong>{A1_EPISODES.length}</strong> A1 video lessons</li>}
        <li><strong>{stories.length}</strong> stories with audio</li>
        <li><strong>{grammarLessons.length}</strong> grammar lessons</li>
        <li><strong>Free</strong> to browse</li>
      </ul>
      <nav className="discovery-actions" aria-label="Start learning German">
        <Link className="discovery-action-primary" href="/stories">Explore German stories →</Link>
        {showVideoCourse && <Link href="/video-course">Browse A1 video course →</Link>}
        <Link href="/course">Follow the German course →</Link>
      </nav>
    </header>
    {member ? (
      <TodayDashboard preview={preview} stories={stories} grammarLessons={grammarLessons} initialReview={initialView === 'review'} />
    ) : (
      <>
        <BrowseLearningCards showVideoCourse={showVideoCourse} />
        <StoryPreview preview={preview} />
      </>
    )}
  </main>;
}


const browseSections = [
  { href: '/stories', title: 'Stories', description: 'Read short German stories from A1 to B2.', image: '/illustrations/home-stories.webp' },
  { href: '/books', title: 'Books', description: 'Explore graded German novels and their chapters.', image: '/illustrations/home-books.webp' },
  { href: '/video-course', title: 'A1 Video Course', description: 'Explore animated German lessons for beginners.', image: '/illustrations/home-video-course.webp' },
  { href: '/podcasts', title: 'Podcasts', description: 'Listen to everyday German and follow the bilingual transcript.', image: '/video-course/thumbs/a1-p01.webp', width: 1280, height: 720 },
  { href: '/vocabulary', title: 'Vocabulary', description: 'Browse German words by level and topic.', image: '/illustrations/home-vocabulary-v2.webp' },
  { href: '/grammar', title: 'Grammar', description: 'Find explanations, examples and practice by level.', image: '/illustrations/home-grammar-v2.webp' },
];

function BrowseLearningCards({ showVideoCourse }: { showVideoCourse: boolean }) {
  return <section className="home-sections" aria-labelledby="browse-learning">
    <header className="home-sections-heading"><h2 id="browse-learning">Explore German resources</h2></header>
    <div className="home-section-grid">
      {browseSections.filter(section => showVideoCourse || section.href !== '/video-course').map(section =>
        <article key={section.href}>
          <Link href={section.href} className="home-section-card home-browse-link" data-area={section.href.slice(1)}>
          <div className="home-section-art"><img src={section.image} alt="" width={section.width ?? 480} height={section.height ?? 640} loading={section.href === '/stories' ? 'eager' : 'lazy'} /></div>
          <div className="home-section-copy"><h3>{section.title}</h3><p>{section.description}</p></div>
          </Link>
        </article>
      )}
    </div>
  </section>;
}
