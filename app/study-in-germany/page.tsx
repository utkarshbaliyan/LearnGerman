import Link from 'next/link';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { StudyPathProgress } from '@/app/components/study-path-progress';
import { GRAMMAR_MODULES, LIVE_GRAMMAR_LESSONS } from '@/app/grammar/course';
import { bookForLevel } from '@/app/lib/book-catalog';
import { VIDEO_COURSE_PUBLIC } from '@/app/lib/feature-availability';
import { listExamSummaries } from '@/app/lib/mock-exams/registry';
import { OUTPUT_TASKS } from '@/app/lib/output-practice';
import { READING_STORIES } from '@/app/lib/reading-path';
import { breadcrumbs, pageMetadata } from '@/app/lib/seo';
import { storyLevelPath } from '@/app/lib/story-levels';
import { EXAM_FACTS_CHECKED, EXAM_GUIDES, FRAMEWORK_SOURCE, STUDY_LEVELS, STUDY_STAGE_COPY, UNI_ASSIST_SOURCE, type ExamGuide, type StudyStage } from '@/app/lib/study-path';
import { PUBLISHED_EPISODES } from '@/app/video-course/course';
import { VOCABULARY_LEVEL_COUNTS } from '@/app/vocabulary/data';

export const metadata = pageMetadata('German for Study in Germany: A1 to B2 and Exams',
  'A free German path from A1 to B2 for future students in Germany, with honest guides to Goethe, telc and TestDaF and links to official practice tests.', '/study-in-germany');

const stages: StudyStage[] = STUDY_LEVELS.map(level => ({
  level,
  storyIds: READING_STORIES.filter(story => story.level === level).map(story => story.id),
  grammar: GRAMMAR_MODULES.filter(module => module.level === level).flatMap(module => module.lessons).filter(lesson => lesson.released)
    .map(lesson => ({ id: lesson.id, title: lesson.title, requiredSets: [...new Set(LIVE_GRAMMAR_LESSONS[lesson.id].exercises.map(e => e.group ?? 'Core practice'))] })),
}));

const mockExams = listExamSummaries();

function ExamCard({ exam }: { exam: ExamGuide }) {
  return <article className="discovery-level study-exam" id={exam.id}>
    <h4>{exam.name}</h4>
    <p>{exam.use}</p>
    <dl>{exam.parts.map(part => <div key={part.name}><dt>{part.name}</dt><dd>{part.time}</dd></div>)}</dl>
    <p>{exam.result}</p>
    <p><a className="discovery-more" href={exam.practice.href} target="_blank" rel="noreferrer">{exam.practice.label}</a></p>
    <p className="study-note">Source: {exam.sources.map(source => <a key={source.href} href={source.href} target="_blank" rel="noreferrer">{source.label}</a>)}</p>
  </article>;
}

export default function StudyInGermanyPage() {
  return <div className="site-shell"><SiteHeader active="info" /><main className="discovery-page study-page">
    <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Study in Germany', path: '/study-in-germany' }])} />
    <header className="discovery-intro">
      <h1>Learn German to study in Germany</h1>
      <p>Work through four stages from A1 to B2, then prepare for the exam your university accepts.</p>
      <p className="study-warning"><strong>B2 is usually not the finish line.</strong> For a degree taught in German, universities normally ask for more than a general B2 certificate. Each university sets its own rule for each course, so check that before you book an exam.</p>
    </header>
    <StudyPathProgress stages={stages} />
    <section aria-labelledby="stages-title">
      <h2 id="stages-title">The four stages</h2>
      <ol className="study-stages">{stages.map(({ level, storyIds, grammar }) => {
        const book = bookForLevel(level), copy = STUDY_STAGE_COPY[level], mocks = mockExams.filter(exam => exam.level === level).length, tasks = OUTPUT_TASKS.filter(task => task.level === level).length;
        return <li className="discovery-level" id={level.toLowerCase()} key={level}>
          <h3>{level}: {copy.title}</h3>
          <p>{copy.goal}</p>
          <ul>
            {level === 'A1' && VIDEO_COURSE_PUBLIC && <li><Link href="/video-course">A1 course</Link><span>{PUBLISHED_EPISODES.length} interactive lessons with worksheets</span></li>}
            <li><Link href={`/grammar/lessons#${level.toLowerCase()}`}>{level} grammar</Link><span>{grammar.length} lessons with exercises</span></li>
            <li><Link href={storyLevelPath(level)}>{level} stories</Link><span>{storyIds.length} stories with audio and a quiz</span></li>
            <li><Link href={`/vocabulary?level=${level}`}>{level} vocabulary</Link><span>{VOCABULARY_LEVEL_COUNTS[level].toLocaleString('en')} words to practise</span></li>
            {book ? <li><Link href={book.path}>{book.title}</Link><span>{book.pages}-page {level} book: {book.englishTitle}</span></li>
              : <li>No {level} book yet<span>Use the stories for longer reading.</span></li>}
            {tasks > 0 && <li><Link href={`/writing-speaking#${level.toLowerCase()}`}>{level} writing and speaking</Link><span>{tasks} tasks with example answers to compare</span></li>}
            {mocks > 0 && <li><Link href={`/exams#exam-level-${level.toLowerCase()}`}>{level} mock exams</Link><span>{mocks} Goethe-style tests to check your level (free account needed)</span></li>}
          </ul>
        </li>;
      })}</ol>
      <p>After B2, LeseLaut has C1 <Link href="/grammar/lessons#c1">grammar</Link> and <Link href="/vocabulary?level=C1">vocabulary</Link>, but no C1 stories or books. Add university texts and lectures from other sources.</p>
    </section>
    <section className="study-exams" id="exams" aria-labelledby="exams-title">
      <h2 id="exams-title">Choose your exam</h2>
      <ol className="study-steps">
        <li>Open the page of the course you want and find its German language requirement.</li>
        <li>Pick an exam on that list that you can take near you, in time for the deadline.</li>
        <li>Do an official practice test with a timer before you book.</li>
      </ol>
      <h3>Accepted for German-taught degrees</h3>
      <p>The national framework lists these as proof of German for university. Universities can ask for less or more for a particular course.</p>
      <div className="discovery-levels">{EXAM_GUIDES.filter(exam => exam.group === 'admission').map(exam => <ExamCard key={exam.id} exam={exam} />)}
        <article className="discovery-level study-exam" id="dsh"><h4>DSH</h4><p>An exam run by universities and preparatory colleges in Germany. DSH-2 or higher counts as proof for all degree subjects in the framework.</p><p>Dates and practice papers come from the university that runs the exam.</p><p className="study-note">Source: <a href={FRAMEWORK_SOURCE.href} target="_blank" rel="noreferrer">{FRAMEWORK_SOURCE.label}</a></p></article>
      </div>
      <h3>B2 exams: useful milestones</h3>
      <p>Take one if your course accepts B2, or if you want to test your level on the way.</p>
      <div className="discovery-levels">{EXAM_GUIDES.filter(exam => exam.group === 'milestone').map(exam => <ExamCard key={exam.id} exam={exam} />)}</div>
    </section>
    <section className="discovery-guide">
      <h2>What LeseLaut does not cover</h2>
      <p>LeseLaut <Link href="/exams">mock exams</Link> cover Goethe A1 and A2 only. There are none for B1, B2, C1, telc or TestDaF, and nobody marks your writing or speaking here. Use the official practice tests above, and get feedback from a teacher or a fluent speaker.</p>
      <h2>Courses taught in English</h2>
      <p>Some courses are taught in English, but the university may still ask for proof of German. Check the course page.</p>
      <h2>Sources</h2>
      <p>Exam facts were last checked on {EXAM_FACTS_CHECKED}. Rules and exam times change, so confirm them with the exam provider and your university. LeseLaut is not connected to any exam provider.</p>
      <ul><li><a href={FRAMEWORK_SOURCE.href} target="_blank" rel="noreferrer">{FRAMEWORK_SOURCE.label}</a></li><li><a href={UNI_ASSIST_SOURCE.href} target="_blank" rel="noreferrer">{UNI_ASSIST_SOURCE.label}</a></li></ul>
    </section>
  </main></div>;
}
