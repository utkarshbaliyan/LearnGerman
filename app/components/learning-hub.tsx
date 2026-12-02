'use client';
import type { HomeStorySummary } from '@/app/lib/reading-path';
import type { HomeGrammarLesson } from '@/app/lib/home-progress';
import { VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';
import { A1_EPISODES } from '@/app/video-course/course';
import { TodayDashboard } from './today-dashboard';
import Link from 'next/link';
import type { StoryPreviewData } from './story-preview';

export function LearningHub({ stories, initialView, grammarLessons, preview, showVideoCourse = VIDEO_COURSE_PUBLIC }: { preview: StoryPreviewData; stories: HomeStorySummary[]; initialView: 'today' | 'review'; grammarLessons: HomeGrammarLesson[]; showVideoCourse?: boolean }) {
  return <main className="learning-page learning-hub"><header className="home-welcome"><span className="reading-eyebrow">{showVideoCourse ? 'Animated video course & stories · A1 to B2' : 'German through stories · A1 to B2'}</span><h1>Learn German, one story at a time.</h1><p>Watch animated A1 cartoon lessons in Frau Weber&apos;s class, read and listen to {stories.length} free German stories, and lock in vocabulary with interactive exercises and PDFs.</p><ul className="home-facts" aria-label="What LeseLaut includes">{showVideoCourse && <li><strong>{A1_EPISODES.length}</strong> A1 video lessons</li>}<li><strong>{stories.length}</strong> stories with audio</li><li><strong>3</strong> graded books</li><li><strong>{grammarLessons.length}</strong> grammar lessons</li><li><strong>Free</strong> · no sign-up needed</li></ul><nav className="discovery-actions" aria-label="Start learning German">{showVideoCourse && <Link className="discovery-action-primary" href="/video-course">Watch A1 video course →</Link>}<Link className={showVideoCourse ? undefined : 'discovery-action-primary'} href="/stories">Explore German stories →</Link><Link href="/course">Follow the German course →</Link></nav></header>
    <TodayDashboard preview={preview} stories={stories} grammarLessons={grammarLessons} initialReview={initialView === 'review'} />
  </main>;
}
