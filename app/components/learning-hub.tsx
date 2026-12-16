'use client';
import type { HomeStorySummary } from '@/app/lib/reading-path';
import type { HomeGrammarLesson } from '@/app/lib/home-progress';
import { VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';
import { A1_EPISODES } from '@/app/video-course/course';
import { TodayDashboard } from './today-dashboard';
import Link from 'next/link';
import { StoryPreview, type StoryPreviewData } from './story-preview';
import { ArrowRight, BookMarked, BookOpen, GraduationCap, Headphones, Languages, PlayCircle } from 'lucide-react';

const HOME_LEVELS = [
  { level: 'A1', label: 'Beginner', description: 'Everyday situations with short sentences and plenty of support.' },
  { level: 'A2', label: 'Elementary', description: 'Requests, plans and personal experiences with connected events.' },
  { level: 'B1', label: 'Intermediate', description: 'Opinions, decisions and longer stories with different viewpoints.' },
  { level: 'B2', label: 'Upper intermediate', description: 'Nuanced arguments, implied meaning and richer vocabulary.' },
] as const;

export function LearningHub({ stories, initialView, grammarLessons, preview, member, showVideoCourse = VIDEO_COURSE_PUBLIC }: { member: boolean; preview: StoryPreviewData; stories: HomeStorySummary[]; initialView: 'today' | 'review'; grammarLessons: HomeGrammarLesson[]; showVideoCourse?: boolean }) {
  return <main className="learning-page learning-hub">
    <section className={`home-hero${member ? ' home-hero--solo' : ''}`} aria-labelledby="home-title">
      <header className="home-welcome">
        <span className="reading-eyebrow">German through stories · A1–B2</span>
        <h1 id="home-title">Learn German, one story at a time.</h1>
        <p className="home-lead">Read short German stories, listen along, tap words for instant meaning, and lock them in with quick practice.</p>
        <ul className="home-facts" aria-label="What LeseLaut includes">
          {showVideoCourse && <li><strong>{A1_EPISODES.length}</strong> A1 video lessons</li>}
          <li><strong>{stories.length}</strong> stories with audio</li>
          <li><strong>{grammarLessons.length}</strong> grammar lessons</li>
          <li><strong>Free</strong> to use</li>
        </ul>
        <div className="home-hero-actions">
          <Link className="home-primary-cta" href="/stories">Start with a story <ArrowRight aria-hidden="true" /></Link>
          <Link className="home-secondary-link" href="/stories#level-finder">Find your level</Link>
        </div>
      </header>
      {!member && <div className="home-hero-demo"><StoryPreview preview={preview} /></div>}
    </section>
    {member ? (
      <TodayDashboard preview={preview} stories={stories} grammarLessons={grammarLessons} initialReview={initialView === 'review'} />
    ) : (
      <>
        <LevelPath stories={stories} showVideoCourse={showVideoCourse} />
        <HowItWorks />
        <SignInNote />
      </>
    )}
  </main>;
}

function LevelPath({ stories, showVideoCourse }: { stories: HomeStorySummary[]; showVideoCourse: boolean }) {
  return <section className="home-block home-levels" aria-labelledby="home-levels-title">
    <header className="home-block-head">
      <span className="reading-eyebrow">Choose your starting point</span>
      <h2 id="home-levels-title">Pick your level</h2>
      <p>Every story includes English help, tap-to-translate words and a short comprehension check.</p>
    </header>
    <div className="home-level-grid">
      {HOME_LEVELS.map(item => {
        const count = stories.filter(story => story.level === item.level).length;
        return <Link key={item.level} className="home-level-card" data-level={item.level.toLowerCase()} href={`/stories/${item.level.toLowerCase()}`}>
          <span className="home-level-top">
            <span className="home-level-tag">{item.level}</span>
            <span className="home-level-count">{count} {count === 1 ? 'story' : 'stories'}</span>
          </span>
          <strong>{item.label}</strong>
          <p>{item.description}</p>
          <span className="home-level-cta">Start {item.level} <ArrowRight aria-hidden="true" /></span>
        </Link>;
      })}
    </div>
    <nav className="home-more" aria-label="More ways to learn">
      <Link href="/stories"><BookOpen aria-hidden="true" />All stories</Link>
      <Link href="/books"><BookMarked aria-hidden="true" />Books</Link>
      {showVideoCourse && <Link href="/video-course"><PlayCircle aria-hidden="true" />Video course</Link>}
      <Link href="/podcasts"><Headphones aria-hidden="true" />Podcasts</Link>
      <Link href="/vocabulary"><Languages aria-hidden="true" />Vocabulary</Link>
      <Link href="/grammar"><GraduationCap aria-hidden="true" />Grammar</Link>
    </nav>
  </section>;
}

function HowItWorks() {
  return <section className="home-block home-method" aria-labelledby="home-method-title">
    <header className="home-block-head">
      <span className="reading-eyebrow">A simple routine</span>
      <h2 id="home-method-title">Read, tap, remember</h2>
    </header>
    <ol className="home-method-grid">
      <li className="home-method-step">
        <span className="home-method-num" aria-hidden="true">1</span>
        <div><h3>Read a short story</h3><p>Pick a level and follow an everyday German story at your own pace.</p></div>
      </li>
      <li className="home-method-step">
        <span className="home-method-num" aria-hidden="true">2</span>
        <div><h3>Tap words you don&apos;t know</h3><p>See the English meaning instantly and save useful words for later.</p></div>
      </li>
      <li className="home-method-step">
        <span className="home-method-num" aria-hidden="true">3</span>
        <div><h3>Lock it in</h3><p>Listen to the narration, answer the quick quiz and review your saved words.</p></div>
      </li>
    </ol>
  </section>;
}

function SignInNote() {
  return <section className="home-signin" aria-labelledby="home-signin-title">
    <div className="home-signin-copy">
      <h2 id="home-signin-title">Free to use. Sign in to keep your progress.</h2>
      <p>Save words, track completed stories and sync everything across your devices. No paywall.</p>
    </div>
    <Link className="home-signin-cta" href="/account">Sign in or create account <ArrowRight aria-hidden="true" /></Link>
  </section>;
}
