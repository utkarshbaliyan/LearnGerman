'use client';
import type { HomeStorySummary } from '@/app/lib/reading-path';
import type { HomeGrammarLesson } from '@/app/lib/home-progress';
import { VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';
import { PUBLISHED_EPISODES } from '@/app/video-course/episode-index';
import { TodayDashboard } from './today-dashboard';
import { HomeTodayPanel } from './home-today-panel';
import Link from 'next/link';
import { StoryPreview, type StoryPreviewData } from './story-preview';
import { HomeWordPractice } from './home-word-practice';
import type { VocabularyWord } from '@/app/vocabulary/data';
import { ArrowRight, BookOpen, CalendarDays, Flame } from 'lucide-react';

const HOME_LEVELS = [
  { level: 'A1', label: 'Beginner', description: 'Everyday situations with short sentences and plenty of support.' },
  { level: 'A2', label: 'Elementary', description: 'Requests, plans and personal experiences with connected events.' },
  { level: 'B1', label: 'Intermediate', description: 'Opinions, decisions and longer stories with different viewpoints.' },
  { level: 'B2', label: 'Upper intermediate', description: 'Nuanced arguments, implied meaning and richer vocabulary.' },
] as const;

export type HomeCatalogCounts = {
  books: number;
  podcasts: number;
  vocabulary: number;
  stories?: number;
  grammar?: number;
  storyLevels?: Record<'A1' | 'A2' | 'B1' | 'B2', number>;
};

export function LearningHub({ stories, initialView, grammarLessons, preview, member, showVideoCourse = VIDEO_COURSE_PUBLIC, catalogCounts, practiceWords }: { member: boolean; preview: StoryPreviewData; stories: HomeStorySummary[]; initialView: 'today' | 'review'; grammarLessons: HomeGrammarLesson[]; showVideoCourse?: boolean; catalogCounts: HomeCatalogCounts; practiceWords: VocabularyWord[] }) {
  const storiesCount = catalogCounts.stories ?? stories.length;
  const grammarCount = catalogCounts.grammar ?? grammarLessons.length;
  return <main className="learning-page learning-hub">
    <section className={`home-hero${member ? ' home-hero--member' : ''}`} aria-labelledby="home-title">
      <header className="home-welcome">
        <span className="reading-eyebrow">German through stories · A1–B2</span>
        <h1 id="home-title">Learn German, one story at a time.</h1>
        <p className="home-lead">Read short German stories, listen along, tap words for instant meaning, and lock them in with quick practice.</p>
        <ul className="home-facts" aria-label="What LeseLaut includes">
          {showVideoCourse && <li><strong>{PUBLISHED_EPISODES.length}</strong> A1 interactive lessons</li>}
          <li><strong>{storiesCount}</strong> stories with audio</li>
          <li><strong>{grammarCount}</strong> grammar lessons</li>
          <li><strong>Free</strong> to use</li>
        </ul>
        <div className="home-hero-actions">
          <Link className="home-primary-cta" href="/stories">Start with a story <ArrowRight aria-hidden="true" /></Link>
          <Link className="home-secondary-link" href="/stories#level-finder">Find your level</Link>
        </div>
      </header>
      {member ? <HomeTodayPanel stories={stories} grammarLessons={grammarLessons} /> : <div className="home-hero-demo"><StoryPreview preview={preview} /></div>}
    </section>
    {member ? (
      <>
        <TodayDashboard preview={preview} stories={stories} grammarLessons={grammarLessons} initialReview={initialView === 'review'} practiceWords={practiceWords} />
        <OutputNote />
        <ExamNote />
        <StudyNote />
      </>
    ) : (
      <>
        <HomeWordPractice words={practiceWords} member={false} />
        <ExploreFormats showVideoCourse={showVideoCourse} storiesCount={storiesCount} grammarCount={grammarCount} catalogCounts={catalogCounts} />
        <LevelPath stories={stories} storyLevels={catalogCounts.storyLevels} />
        <OutputNote />
        <ExamNote />
        <StudyNote />
        <HowItWorks />
        <DailyHabit />
        <SignInNote />
      </>
    )}
  </main>;
}

function ExploreFormats({ showVideoCourse, storiesCount, grammarCount, catalogCounts }: { showVideoCourse: boolean; storiesCount: number; grammarCount: number; catalogCounts: HomeCatalogCounts }) {
  const formats = [
    { href: '/stories', title: 'Stories', description: 'Short stories from A1 to B2 with audio, English help and a quick quiz.', meta: `${storiesCount} stories · A1–B2`, image: '/illustrations/home-resource-stories.webp', width: 1200, height: 750 },
    { href: '/books', title: 'Books', description: 'Graded novels and chapter books you can follow one chapter at a time.', meta: `${catalogCounts.books} graded novels · A1–B1`, image: '/illustrations/home-resource-books.webp', width: 1200, height: 750 },
    { href: '/video-course', title: 'Video course', description: 'Animated A1 lessons with practice, audio and printable PDFs.', meta: `${PUBLISHED_EPISODES.length} full A1 lessons`, image: '/illustrations/home-resource-video-course.webp', width: 1200, height: 750 },
    { href: '/podcasts', title: 'Podcasts', description: 'Everyday German episodes with bilingual transcripts and quick checks.', meta: `${catalogCounts.podcasts} episode${catalogCounts.podcasts === 1 ? '' : 's'} · transcript & quiz`, image: '/illustrations/home-resource-podcasts.webp', width: 1200, height: 750 },
    { href: '/vocabulary', title: 'Vocabulary', description: 'Browse words by level and topic, then review the ones you save.', meta: `${catalogCounts.vocabulary.toLocaleString('en')} words · A1–C1`, image: '/illustrations/home-resource-vocabulary.webp', width: 1200, height: 750 },
    { href: '/grammar', title: 'Grammar', description: 'Clear rules, examples and practice from A1 to C1.', meta: `${grammarCount} lessons · A1–C1`, image: '/illustrations/home-resource-grammar.webp', width: 1200, height: 750 },
  ];
  return <section className="home-block home-formats" aria-labelledby="home-formats-title">
    <header className="home-block-head">
      <span className="reading-eyebrow">Every way to learn</span>
      <h2 id="home-formats-title">Explore German resources</h2>
      <p>Read, listen and practise at your level. All free to browse.</p>
    </header>
    <div className="home-format-grid">
      {formats.filter(format => showVideoCourse || format.href !== '/video-course').map((format, index) =>
        <Link key={format.href} className="home-format-card" data-area={format.href.slice(1)} href={format.href}>
          <div className="home-format-art">
            <img src={format.image} alt="" width={format.width} height={format.height} loading={index === 0 ? 'eager' : 'lazy'} decoding="async" />
          </div>
          <div className="home-format-copy">
            <h3>{format.title}</h3>
            <p>{format.description}</p>
            <span className="home-format-meta">{format.meta}</span>
            <span className="home-format-cta">Open {format.title} <ArrowRight aria-hidden="true" /></span>
          </div>
        </Link>
      )}
    </div>
  </section>;
}

function LevelPath({ stories, storyLevels }: { stories: HomeStorySummary[]; storyLevels?: Record<'A1' | 'A2' | 'B1' | 'B2', number> }) {
  return <section className="home-block home-levels" aria-labelledby="home-levels-title">
    <header className="home-block-head">
      <span className="reading-eyebrow">Choose your starting point</span>
      <h2 id="home-levels-title">Pick your level</h2>
      <p>Every story includes English help, tap-to-translate words and a short comprehension check.</p>
    </header>
    <div className="home-level-grid">
      {HOME_LEVELS.map(item => {
        const count = storyLevels?.[item.level] ?? stories.filter(story => story.level === item.level).length;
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
  </section>;
}

function OutputNote() {
  return <section className="home-signin" aria-labelledby="home-output-title">
    <div className="home-signin-copy">
      <h2 id="home-output-title">Write and speak your own German</h2>
      <p>Try short A2 and B1 tasks, record your answers and compare them with examples.</p>
    </div>
    <Link className="home-signin-cta" href="/writing-speaking">Choose a task <ArrowRight aria-hidden="true" /></Link>
  </section>;
}

function ExamNote() {
  return <section className="home-signin" aria-labelledby="home-exam-title">
    <div className="home-signin-copy">
      <h2 id="home-exam-title">Preparing for a Goethe exam?</h2>
      <p>See the exam format, try sample tasks and take free A1 and A2 practice tests.</p>
    </div>
    <div className="home-signin-actions">
      <Link className="home-signin-cta" href="/exams/a1">A1 mock exam <ArrowRight aria-hidden="true" /></Link>
      <Link className="home-signin-cta" href="/exams/a2">A2 mock exam <ArrowRight aria-hidden="true" /></Link>
    </div>
  </section>;
}

function StudyNote() {
  return <section className="home-signin" aria-labelledby="home-study-title">
    <div className="home-signin-copy">
      <h2 id="home-study-title">Planning to study in Germany?</h2>
      <p>Follow the path from A1 to B2, then see which German exams universities accept.</p>
    </div>
    <Link className="home-signin-cta" href="/study-in-germany">See the study path <ArrowRight aria-hidden="true" /></Link>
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

function DailyHabit() {
  return <section className="home-block home-habit" aria-labelledby="home-habit-title">
    <header className="home-block-head">
      <span className="reading-eyebrow">Build a habit</span>
      <h2 id="home-habit-title">A little German, every day</h2>
      <p>Sign in and LeseLaut keeps your place: a daily goal, a streak, a learning calendar and a clear next step.</p>
    </header>
    <div className="home-habit-grid">
      <article className="home-habit-card">
        <span className="home-habit-icon"><Flame aria-hidden="true" /></span>
        <div><h3>One small daily goal</h3><p>Finish one new story or practise five new words. Either task keeps your streak going.</p></div>
      </article>
      <article className="home-habit-card">
        <span className="home-habit-icon"><CalendarDays aria-hidden="true" /></span>
        <div><h3>A real learning calendar</h3><p>Goal days and practice days are marked in your timezone. Page visits and sign-ins never count.</p></div>
      </article>
      <article className="home-habit-card">
        <span className="home-habit-icon"><BookOpen aria-hidden="true" /></span>
        <div><h3>Continue where you left off</h3><p>Stories, book pages, vocabulary, grammar and video lessons remember your last step.</p></div>
      </article>
    </div>
  </section>;
}

function SignInNote() {
  return <section className="home-signin" aria-labelledby="home-signin-title">
    <div className="home-signin-copy">
      <h2 id="home-signin-title">Free to use. Sign in to keep your progress.</h2>
      <p>Save words, keep your daily streak and place in every book, story and lesson, and sync everything across your devices. No paywall.</p>
    </div>
    <Link className="home-signin-cta" href="/account">Sign in or create account <ArrowRight aria-hidden="true" /></Link>
  </section>;
}
