'use client';
import { authenticatedFetch } from '@/app/lib/authenticated-fetch';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, BookMarked, BookOpen, GraduationCap, Headphones, Languages, PenLine, PlayCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CLOUD_PROGRESS_OWNER_STORAGE_KEY, PROGRESS_SYNCED_EVENT } from '@/app/lib/cloud-progress-keys';
import { readBookBookmark, BOOK_PAGE_COUNT } from '@/app/lib/book-bookmark';
import { BOOK_CATALOG, type BookCatalogEntry } from '@/app/lib/book-catalog';
import { readCourseProgress, readGrammarProgress, VOCABULARY_LEGACY_STORAGE_KEYS, type VocabularyProgress } from '@/app/lib/progress-sync';
import { grammarOverview, type HomeGrammarLesson, type VocabularyOverview } from '@/app/lib/home-progress';
import type { HomeStorySummary } from '@/app/lib/reading-path';
import type { TranslationMemory } from '@/app/lib/translation-memory';
import { ACTIVE_LEARNING_ENABLED, VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';
import { A1_EPISODES, LIVE_VIDEO_COUNT, PUBLISHED_EPISODES, episodePath, hasFullPractice } from '@/app/video-course/episode-index';
import { onProgressChange, readAllEpisodes, readCourseMeta } from '@/app/video-course/progress';
import { PODCAST_COMPANIONS, PODCAST_PAGES } from '@/app/lib/podcast-companions';
import { PODCAST_PROGRESS_STORAGE_KEY, podcastEpisodeProgress, readPodcastProgress } from '@/app/lib/podcast-progress';

const number = (n: number) => n.toLocaleString('en');
function Meter({ value, total, label }: { value: number; total: number; label: string }) {
  return <progress className="home-section-meter" value={value} max={Math.max(1, total)} aria-label={label} />;
}

const hasPodcastAudio = PODCAST_COMPANIONS.length > 0;

export function HomeSections({ stories, completedIds, storiesReady, vocabulary, vocabularyReady, grammarLessons, memory, memoryLoading, memoryError, signedIn, showVideoCourse = VIDEO_COURSE_PUBLIC }: {
  stories: HomeStorySummary[]; completedIds: Set<string>; storiesReady: boolean;
  vocabulary: VocabularyProgress; vocabularyReady: boolean; grammarLessons: HomeGrammarLesson[];
  memory: TranslationMemory | null; memoryLoading: boolean; memoryError: string; signedIn: boolean;
  showVideoCourse?: boolean;
}) {
  const [grammar, setGrammar] = useState<ReturnType<typeof grammarOverview> | null>(null), [grammarError, setGrammarError] = useState(false);
  const [owner, setOwner] = useState<string | null | undefined>(undefined);
  const [words, setWords] = useState<VocabularyOverview | null>(null), [wordError, setWordError] = useState(''), [retry, setRetry] = useState(0);
  const [activeBook, setActiveBook] = useState<{ book: BookCatalogEntry; page: number } | null>(null);
  const [videoCourse, setVideoCourse] = useState<{ passed: number; nextEpisode: number | null; started: boolean } | null>(null);
  const [podcasts, setPodcasts] = useState<{ completed: number; next: { slug: string; title: string } | null } | null>(null);
  useEffect(() => {
    function refresh() {
      try {
        setOwner(localStorage.getItem(CLOUD_PROGRESS_OWNER_STORAGE_KEY));
        setGrammar(grammarOverview(readGrammarProgress(localStorage), readCourseProgress(localStorage), grammarLessons));
        setGrammarError(false);
        const bookmarks = BOOK_CATALOG.map(book => ({ book, mark: readBookBookmark(localStorage, book.id) }))
          .filter((entry): entry is { book: BookCatalogEntry; mark: { page: number; updatedAt: number } } => Boolean(entry.mark))
          .sort((a, b) => b.mark.updatedAt - a.mark.updatedAt);
        setActiveBook(bookmarks[0] ? { book: bookmarks[0].book, page: bookmarks[0].mark.page } : null);
      } catch { setGrammar(null); setGrammarError(true); }
      try {
        const all = readAllEpisodes(), meta = readCourseMeta();
        const passed = PUBLISHED_EPISODES.filter(e => { const t = all[e.n]?.blocks?.test; return t && t.total > 0 && t.score / t.total >= 0.8; });
        const passedSet = new Set(passed.map(e => e.n));
        const lastEp = meta.last?.episode;
        const lastTest = lastEp ? all[lastEp]?.blocks?.test : undefined;
        const lastPassed = Boolean(lastTest && lastTest.total > 0 && lastTest.score / lastTest.total >= 0.8);
        const nextUnpassed = PUBLISHED_EPISODES.find(e => !passedSet.has(e.n))?.n ?? null;
        const nextEpisode = lastEp && !lastPassed ? lastEp : nextUnpassed;
        setVideoCourse({ passed: passed.length, nextEpisode, started: passed.length > 0 || meta.activeDays.length > 0 || Object.keys(all).length > 0 });
      } catch { setVideoCourse(null); }
      try {
        const stored = readPodcastProgress(JSON.parse(localStorage.getItem(PODCAST_PROGRESS_STORAGE_KEY) ?? '{}'));
        const completed = PODCAST_COMPANIONS.filter(episode => podcastEpisodeProgress(stored, episode.slug)?.completed).length;
        const next = PODCAST_COMPANIONS.find(episode => !podcastEpisodeProgress(stored, episode.slug)?.completed) ?? PODCAST_COMPANIONS[0];
        setPodcasts({ completed, next: next ? { slug: next.slug, title: next.title } : null });
      } catch { setPodcasts(null); }
    }
    const frame = requestAnimationFrame(refresh);
    const stopVc = onProgressChange(refresh);
    window.addEventListener('storage', refresh); window.addEventListener(PROGRESS_SYNCED_EVENT, refresh);
    return () => { cancelAnimationFrame(frame); stopVc(); window.removeEventListener('storage', refresh); window.removeEventListener(PROGRESS_SYNCED_EVENT, refresh); };
  }, [grammarLessons]);
  // Keep the full vocabulary catalog on the server, and send only status fields.
  const vocabularyKey = useMemo(() => JSON.stringify({
    learnedKeys: vocabulary.learnedKeys, reviewKeys: vocabulary.reviewKeys, legacyMigrated: vocabulary.legacyMigrated,
    words: vocabulary.words,
    cards: Object.fromEntries(Object.entries(vocabulary.cards ?? {}).map(([key, card]) => [key, { status: card.status, updatedAt: card.updatedAt, dueAt: 0, intervalMinutes: 0 }])),
  }), [vocabulary]);
  useEffect(() => {
    if (!vocabularyReady || owner === undefined) return;
    const controller = new AbortController(), account = localStorage.getItem(CLOUD_PROGRESS_OWNER_STORAGE_KEY);
    setWords(null); setWordError('');
    async function load() {
      try {
        const input = JSON.parse(vocabularyKey) as VocabularyProgress;
        const legacy = input.legacyMigrated ? undefined : Object.fromEntries(VOCABULARY_LEGACY_STORAGE_KEYS.map(key => [key, localStorage.getItem(key)]));
        const response = await authenticatedFetch('/api/learning/overview', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ vocabulary: input, legacy }), signal: controller.signal });
        const data = await response.json() as VocabularyOverview;
        if (!response.ok || ![data.total, data.learned, data.review, data.unlearned].every(n => Number.isSafeInteger(n) && n >= 0) || data.learned + data.review + data.unlearned !== data.total) throw new Error('Progress could not load.');
        if (!controller.signal.aborted && account === localStorage.getItem(CLOUD_PROGRESS_OWNER_STORAGE_KEY)) setWords(data);
      } catch { if (!controller.signal.aborted && account === localStorage.getItem(CLOUD_PROGRESS_OWNER_STORAGE_KEY)) setWordError('Word progress is unavailable.'); }
    }
    void load(); return () => controller.abort();
  }, [vocabularyReady, vocabularyKey, owner, retry]);
  const storyCount = stories.filter(story => completedIds.has(story.id)).length;
  const nextStory = stories.find(story => !completedIds.has(story.id));
  const activity = memory?.activity;
  return <section className="home-sections" aria-labelledby="home-sections-title">
    <header className="home-sections-heading"><div><h2 id="home-sections-title">Your German, at a glance</h2><p>Continue where you left off across stories, books, vocabulary, grammar, video lessons and podcasts.</p></div><Link href="/account#learning-activity">Streak calendar <ArrowUpRight aria-hidden="true" /></Link></header>
    <div className="home-section-grid home-section-grid-featured">
      <article className="home-section-card is-featured" data-area="stories" aria-labelledby="home-stories-title">
        <div className="home-section-art"><img src="/illustrations/home-stories.webp" alt="Editorial illustration of an open German storybook and reading lamp" width="480" height="640" loading="eager" fetchPriority="high" decoding="async" /></div>
        <div className="home-section-copy"><span className="home-section-label"><BookOpen aria-hidden="true" /> Flagship · Read &amp; listen · A1–B2</span><h3 id="home-stories-title">Stories</h3><p>Follow everyday life in German with narration, English translations and comprehension questions.</p></div>
        <div className="home-section-progress"><div className="home-section-stat"><strong>{storiesReady ? number(storyCount) : '…'}</strong><span>of {number(stories.length)} stories completed</span></div><Meter value={storiesReady ? storyCount : 0} total={stories.length} label={`Stories: ${storyCount} of ${stories.length} completed`} /><div className="home-section-footer"><span>{nextStory && storyCount > 0 ? `Next: ${nextStory.title} · ${nextStory.level}` : 'Save useful words as you read.'}</span><Link href={nextStory && storyCount > 0 ? `/stories/${nextStory.id}` : '/stories'}>{nextStory && storyCount > 0 ? 'Continue next story' : 'Explore stories'} <ArrowUpRight aria-hidden="true" /></Link></div></div>
      </article>
      <article className="home-section-card is-featured" data-area="books" aria-labelledby="home-books-title">
        <div className="home-section-art"><img src="/illustrations/home-books.webp" alt="Editorial illustration of a hardcover German novel with headphones and teacup" width="480" height="640" loading="eager" decoding="async" /></div>
        <div className="home-section-copy"><span className="home-section-label"><BookMarked aria-hidden="true" /> Flagship · Graded novels · A1–B1</span><h3 id="home-books-title">Books</h3><p>{activeBook ? `Continue “${activeBook.book.title}” (${activeBook.book.level}) right where you left off.` : 'Three 200-page German readers with audio, English help and tap-to-save words.'}</p></div>
        <div className="home-section-progress"><div className="home-section-stat"><strong>{activeBook ? number(activeBook.page) : '3'}</strong><span>{activeBook ? `of ${BOOK_PAGE_COUNT} pages · ${activeBook.book.level}` : 'full 200-page novels · A1, A2 & B1'}</span></div><Meter value={activeBook ? activeBook.page : 0} total={BOOK_PAGE_COUNT} label={activeBook ? `${activeBook.book.title}: page ${activeBook.page} of ${BOOK_PAGE_COUNT}` : 'Books: 0 of 200 pages'} /><div className="home-section-footer"><span>{activeBook ? activeBook.book.englishTitle : 'About one minute per page.'}</span><Link href={activeBook ? `${activeBook.book.path}/${activeBook.page}` : '/books'}>{activeBook ? `Continue page ${activeBook.page}` : 'Explore books'} <ArrowUpRight aria-hidden="true" /></Link></div></div>
      </article>
    </div>
    <div className="home-section-grid home-section-grid-secondary">
      {showVideoCourse && <article className="home-section-card" data-area="video-course" aria-labelledby="home-video-course-title">
        <div className="home-section-art"><img src="/illustrations/home-video-course.webp" alt="Editorial illustration for the A1 German animated video course" width="480" height="640" loading="lazy" decoding="async" /></div>
        <div className="home-section-copy"><span className="home-section-label"><PlayCircle aria-hidden="true" /> Animated lessons · A1</span><h3 id="home-video-course-title">A1 Video Course</h3><p>Work through story lessons from Frau Weber&apos;s class with exercises and worksheet PDFs. Cartoon videos will be added over time.</p></div>
        <div className="home-section-progress"><div className="home-section-stat"><strong>{videoCourse ? number(videoCourse.passed) : '0'}</strong><span>of {number(PUBLISHED_EPISODES.length)} released lessons passed</span></div><Meter value={videoCourse?.passed ?? 0} total={PUBLISHED_EPISODES.length} label={`A1 Video Course: ${videoCourse?.passed ?? 0} of ${PUBLISHED_EPISODES.length} released lessons passed`} /><div className="home-section-footer"><span>{PUBLISHED_EPISODES.length} full lessons + PDFs{LIVE_VIDEO_COUNT > 0 && ` · ${LIVE_VIDEO_COUNT} ${LIVE_VIDEO_COUNT === 1 ? 'video' : 'videos'} live`}.</span><Link href={videoCourse?.started && videoCourse.nextEpisode ? episodePath(videoCourse.nextEpisode) : '/video-course'}>{videoCourse?.started ? (videoCourse.nextEpisode ? `Continue Episode ${videoCourse.nextEpisode}` : 'All caught up · Review') : 'Open A1 course'} <ArrowUpRight aria-hidden="true" /></Link></div></div>
      </article>}
      <article className="home-section-card" data-area="vocabulary" aria-labelledby="home-vocabulary-title">
        <div className="home-section-art"><img src="/illustrations/home-vocabulary-v2.webp" alt="Editorial illustration of color-coded flashcards and pocket notebook for German vocabulary" width="480" height="640" loading="lazy" decoding="async" /></div>
        <div className="home-section-copy"><span className="home-section-label"><Languages aria-hidden="true" /> Words that stay with you · A1–C1</span><h3 id="home-vocabulary-title">Vocabulary</h3><p>Build your word library and practise the words you save from stories and books.</p></div>
        <div className="home-section-progress">{wordError ? <p className="home-section-error" role="alert">{wordError} <Button variant="outline" size="sm" onClick={() => setRetry(n => n + 1)}>Retry</Button></p> : <>
          <div className="home-section-stat"><strong>{words ? number(words.learned) : '…'}</strong><span>words learned <small>familiar or remembered</small></span></div>
          {words ? <><div className="home-word-meter" role="img" aria-label={`${words.learned} learned, ${words.review} in review, ${words.unlearned} unlearned`}><span className="is-learned" style={{ width: `${words.total ? words.learned / words.total * 100 : 0}%` }} /><span className="is-review" style={{ width: `${words.total ? words.review / words.total * 100 : 0}%` }} /><span className="is-unlearned" style={{ width: `${words.total ? words.unlearned / words.total * 100 : 0}%` }} /></div><dl className="home-word-counts"><div><dt>Learned</dt><dd>{number(words.learned)}</dd></div><div><dt>Review</dt><dd>{number(words.review)}</dd></div><div><dt>Unlearned</dt><dd>{number(words.unlearned)}</dd></div></dl></> : <p role="status">Loading your word progress…</p>}
        </>}<div className="home-section-footer"><span>{words ? `${number(words.review)} in review · ${number(words.learned)} familiar` : 'Loading your word progress…'}</span><Link href={words && words.review > 0 ? '/?view=review' : '/vocabulary'} rel={words && words.review > 0 ? 'nofollow' : undefined}>{words && words.review > 0 ? 'Review saved words' : 'Open word library'} <ArrowUpRight aria-hidden="true" /></Link></div></div>
      </article>
      <article className="home-section-card" data-area="grammar" aria-labelledby="home-grammar-title">
        <div className="home-section-art"><img src="/illustrations/home-grammar-v2.webp" alt="Editorial illustration of geometric blocks and notebook for German grammar" width="480" height="640" loading="lazy" decoding="async" /></div>
        <div className="home-section-copy"><span className="home-section-label"><GraduationCap aria-hidden="true" /> Patterns &amp; practice · A1–C1</span><h3 id="home-grammar-title">Grammar</h3><p>Understand cases, verb forms and word order, then use them in focused exercises.</p></div>
        <div className="home-section-progress"><div className="home-section-stat"><strong>{grammar ? number(grammar.completed) : '…'}</strong><span>{grammarError ? 'Progress unavailable' : `of ${number(grammarLessons.length)} lessons completed`}</span></div><Meter value={grammar?.completed ?? 0} total={grammarLessons.length} label={`Grammar: ${grammar?.completed ?? 0} of ${grammarLessons.length} completed`} /><div className="home-section-footer"><span>{grammar?.next ? `Next: ${grammar.next.title}` : grammar ? 'All lessons completed' : 'Loading your lesson progress…'}</span><Link href={grammar?.next ? `/grammar?lesson=${grammar.next.id}` : '/grammar'} rel={grammar?.next ? 'nofollow' : undefined}>{grammar?.started && grammar.next ? 'Continue next lesson' : grammar ? 'Review grammar' : 'Start grammar'} <ArrowUpRight aria-hidden="true" /></Link></div></div>
      </article>
      <article className="home-section-card" data-area="podcasts" aria-labelledby="home-podcasts-title">
        <div className="home-section-art"><img src="/illustrations/podcast-cover.webp" alt="Editorial illustration of a podcast microphone, headphones and transcript for the LeseLaut Café German podcast" width="1280" height="720" loading="lazy" decoding="async" /></div>
        <div className="home-section-copy"><span className="home-section-label"><Headphones aria-hidden="true" /> {hasPodcastAudio ? <>Listen &amp; follow along · A1</> : <>Read &amp; follow along · A1</>}</span><h3 id="home-podcasts-title">Podcasts</h3><p>Short German conversations with bilingual transcripts, vocabulary and a {hasPodcastAudio ? 'listening quiz' : 'quiz'}.</p></div>
        <div className="home-section-progress">{hasPodcastAudio ? <><div className="home-section-stat"><strong>{podcasts ? number(podcasts.completed) : '…'}</strong><span>of {number(PODCAST_COMPANIONS.length)} {PODCAST_COMPANIONS.length === 1 ? 'episode' : 'episodes'} listened</span></div><Meter value={podcasts?.completed ?? 0} total={PODCAST_COMPANIONS.length} label={`Podcasts: ${podcasts?.completed ?? 0} of ${PODCAST_COMPANIONS.length} episodes listened`} /></> : <div className="home-section-stat"><strong>{number(PODCAST_PAGES.length)}</strong><span>episodes to read</span></div>}<div className="home-section-footer"><span>{podcasts?.next ? `Next: ${podcasts.next.title}` : 'Transcript · vocabulary · quiz'}</span><Link href={podcasts?.next ? `/podcasts/${podcasts.next.slug}` : '/podcasts'}>{podcasts && podcasts.completed > 0 ? 'Continue podcast' : 'Explore podcasts'} <ArrowUpRight aria-hidden="true" /></Link></div></div>
      </article>
      {ACTIVE_LEARNING_ENABLED && <article className="home-section-card" data-area="active" aria-labelledby="home-active-title">
        <div className="home-section-art"><img src="/illustrations/home-active-learning.webp" alt="Illustrated notebook for German active translation practice" width="640" height="640" loading="lazy" decoding="async" /></div>
        <div className="home-section-copy"><span className="home-section-label"><PenLine aria-hidden="true" /> Put German to use · A1–C1</span><h3 id="home-active-title">Active Learning</h3><p>Translate fresh sentences by typing, speaking or handwriting. Check your work and revise with AI feedback.</p></div>
        <div className="home-section-progress">{memoryLoading ? <p role="status">Loading your saved practice…</p> : !signedIn ? <p className="home-active-empty"><Link href="/account">Sign in</Link> to see saved translation practice and feedback.</p> : memoryError || !activity ? <p className="home-section-error">Practice progress is unavailable. Open Active Learning to reload your history.</p> : <>
          <div className="home-section-stat"><strong>{number(activity.checkedSets)}</strong><span>of {number(activity.savedSets)} saved sets checked</span></div><Meter value={activity.checkedSets} total={activity.savedSets} label={`Active Learning: ${activity.checkedSets} of ${activity.savedSets} saved sets checked`} /><div className="home-active-counts"><span><b>{number(activity.checkedSentences)}</b> sentences checked</span><span><b>{number(memory?.due ?? 0)}</b> mistake reviews due</span></div><p className="home-activity-note">Recent saved practice, up to 200 sets. Activity counts include helped attempts.</p>
        </>}<div className="home-section-footer"><span>Turn feedback into another attempt.</span><Link href="/active-learning">Practise German <ArrowUpRight aria-hidden="true" /></Link></div></div>
      </article>}
    </div>
  </section>;
}
