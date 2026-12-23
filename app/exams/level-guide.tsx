import Link from 'next/link';
import { SiteHeader } from '@/app/components/site-header';
import { StructuredData } from '@/app/components/structured-data';
import { absoluteUrl, breadcrumbs, faqPage, organization, pageMetadata } from '@/app/lib/seo';
import { getExamDefinition, listExamSummaries } from '@/app/lib/mock-exams/registry';
import type { ExamLevel, ExamSectionId } from '@/app/lib/mock-exams/types';
import { storyLevelPath } from '@/app/lib/story-levels';

type Guide = {
  title: string; description: string; official: string; writing: string;
  /** What each Teil asks for, in official order. Counts and minutes come from the exam data. */
  parts: Record<ExamSectionId, string>;
  prepare: { href: string; label: string; why: string }[];
};

const ENGLISH: Record<ExamSectionId, string> = { listening: 'Listening', reading: 'Reading', writing: 'Writing', speaking: 'Speaking' };

export const EXAM_GUIDES: Record<ExamLevel, Guide> = {
  A1: {
    title: 'Goethe A1 Mock Exam: 5 Free Practice Tests',
    description: 'Practise for the Goethe A1 exam (Start Deutsch 1) with 5 free mock tests: Hören, Lesen, Schreiben and Sprechen, sample tasks, answers and exam format.',
    official: 'Goethe-Zertifikat A1: Start Deutsch 1',
    writing: 'a form with five gaps and a short message of about 30 words',
    parts: {
      listening: 'Short everyday conversations, public announcements and phone messages. You choose a, b or c, or decide between richtig and falsch.',
      reading: 'Short letters, emails, adverts and notices. You decide between richtig and falsch or pick the matching answer.',
      writing: 'Teil 1: fill in a form. Teil 2: write a short message of about 30 words that covers three points.',
      speaking: 'Introduce yourself, spell a name and say a number, ask and answer questions on everyday topics, then make a request and react to one.',
    },
    prepare: [
      { href: '/vocabulary/a1', label: 'A1 German vocabulary list', why: 'learn nouns together with der, die or das' },
      { href: '/stories/a1', label: 'A1 German stories', why: 'short texts for everyday reading practice' },
      { href: '/grammar/lessons#a1', label: 'A1 grammar lessons', why: 'word order, articles, the accusative and modal verbs' },
      { href: '/video-course', label: 'A1 video course', why: 'introductions, numbers and dialogues for the speaking test' },
    ],
  },
  A2: {
    title: 'Goethe A2 Mock Exam: 5 Free Practice Tests',
    description: 'Practise for the Goethe-Zertifikat A2 with 5 free mock tests: Lesen, Hören, Schreiben and Sprechen, plus sample tasks, answers and the exam format explained.',
    official: 'Goethe-Zertifikat A2',
    writing: 'an SMS of 20–30 words and an email of 30–40 words',
    parts: {
      listening: 'Announcements and messages, a longer conversation, short dialogues and an interview. Some parts are played once, others twice.',
      reading: 'A short article, an information notice, an email and small ads that you match to people.',
      writing: 'Teil 1: an SMS of 20–30 words. Teil 2: an email of 30–40 words. Each task gives you three points to cover.',
      speaking: 'Ask and answer questions about yourself, talk about your daily life, then plan something together with a partner.',
    },
    prepare: [
      { href: '/vocabulary/a2', label: 'A2 German vocabulary list', why: 'everyday words by topic, with articles' },
      { href: '/stories/a2', label: 'A2 German stories', why: 'longer texts with events in the past' },
      { href: '/grammar/lessons#a2', label: 'A2 grammar lessons', why: 'the dative, Perfekt, and clauses with weil and dass' },
      { href: '/grammar/cheat-sheets', label: 'German cases cheat sheet', why: 'article endings on one page' },
    ],
  },
};

export const examLevelPath = (level: ExamLevel) => `/exams/${level.toLowerCase()}`;
export const examLevelMetadata = (level: ExamLevel) => pageMetadata(EXAM_GUIDES[level].title, EXAM_GUIDES[level].description, examLevelPath(level));

function examFaqs(level: ExamLevel, written: number, speaking: number) {
  return [
    { question: `Is the Goethe ${level} mock exam free?`, answer: `Yes. All five ${level} mock tests are free. You need a free LeseLaut account to start a test, so that your answers and progress can be saved.` },
    { question: `How long is the Goethe ${level} exam?`, answer: `The written part takes ${written} minutes and the speaking part about ${speaking} minutes. The mock tests use the same times, and you can also practise without a timer.` },
    { question: `How many points do you need to pass Goethe ${level}?`, answer: `You need at least 60 of 100 points. Check the current rules with your Goethe-Institut or test centre before you register.` },
    { question: 'Does the mock test tell me if I would pass?', answer: `No. ${level === 'A1' ? 'Listening, reading and the form task are' : 'Listening and reading are'} marked automatically. For writing and speaking you compare your answer with an example and a checklist, so there is no overall pass or fail.` },
    { question: 'Are these official Goethe-Institut tests?', answer: 'No. LeseLaut wrote these practice tests in the same format. LeseLaut is not affiliated with the Goethe-Institut, which publishes its own free model tests on goethe.de.' },
  ];
}

export function ExamLevelGuide({ level }: { level: ExamLevel }) {
  const guide = EXAM_GUIDES[level], exams = listExamSummaries().filter(exam => exam.level === level), summary = exams[0];
  // Sample tasks come from the last test, so the first ones stay unseen for a real attempt.
  const sample = getExamDefinition(exams[exams.length - 1].id)!, reading = sample.reading.parts[0];
  const text = sample.writing.parts.find(part => part.kind === 'text')!;
  const faqs = examFaqs(level, summary.writtenMinutes, summary.speakingMinutes);
  const other: ExamLevel = level === 'A1' ? 'A2' : 'A1';
  return <div className="site-shell"><SiteHeader active="exams" />
    <StructuredData data={breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Mock exams', path: '/exams' }, { name: `Goethe ${level} mock exam`, path: examLevelPath(level) }])} />
    <StructuredData data={{ '@context': 'https://schema.org', '@type': 'LearningResource', name: guide.title, description: guide.description, url: absoluteUrl(examLevelPath(level)), inLanguage: ['en', 'de'], educationalLevel: level, learningResourceType: 'Practice test', isAccessibleForFree: true, publisher: organization }} />
    <StructuredData data={faqPage(faqs)} />
    <main className="discovery-page exam-page exam-guide">
      <Link href="/exams">← All mock exams</Link>
      <header className="discovery-intro"><h1>Goethe {level} mock exam: {exams.length} free practice tests</h1>
        <p>Practise for the {guide.official} with {exams.length} complete mock tests in the same format. Take the full exam with a timer, or practise Hören, Lesen, Schreiben or Sprechen on its own.</p></header>
      <div className="exam-test-list">{exams.map(exam => <Link key={exam.id} href={`/exams/${exam.id}`} className="exam-test-row"><span className="exam-test-row-main"><span className={`exam-level-badge exam-level-${level.toLowerCase()}`}>{level}</span><strong>{exam.title}</strong></span><span>Open test →</span></Link>)}</div>
      <p className="exam-disclaimer">LeseLaut is not affiliated with the Goethe-Institut. Scores are for practice only.</p>

      <section className="discovery-guide"><h2>What is in the {level} exam?</h2>
        <p>The written exam takes {summary.writtenMinutes} minutes. Speaking takes about {summary.speakingMinutes} minutes.</p>
        <div className="grammar-public-table" role="region" aria-label={`${level} exam format`} tabIndex={0}><table><thead><tr><th scope="col">Section</th><th scope="col">Time</th><th scope="col">Tasks</th><th scope="col">What you do</th></tr></thead>
          <tbody>{summary.sections.map(section => <tr key={section.id}><th scope="row"><span lang="de">{section.label}</span> ({ENGLISH[section.id]})</th><td>{section.minutes} min</td><td>{section.parts} parts{section.items ? `, ${section.items} questions` : ''}</td><td>{guide.parts[section.id]}</td></tr>)}</tbody></table></div>
      </section>

      <section className="discovery-guide"><h2>Try a {level} reading task</h2>
        <p>This is <span lang="de">Lesen, Teil 1</span> from {sample.title}. Read the text, answer the questions, then check your answers.</p>
        <div className="exam-sample" lang="de"><p><strong>{reading.instruction}</strong></p>{reading.passage?.split('\n').filter(Boolean).map((line, index) => <p key={index}>{line}</p>)}</div>
        <ol lang="de">{reading.items.map(item => <li key={item.id}>{item.prompt}<br />{item.options.map(option => reading.items[0].options.length === 2 ? option.text : `${option.id}) ${option.text}`).join(' · ')}</li>)}</ol>
        <details><summary>Show the answers</summary><ol lang="de">{reading.items.map(item => <li key={item.id}>{item.options.find(option => option.id === item.correct)?.text}</li>)}</ol></details>
      </section>

      <section className="discovery-guide"><h2>Try a {level} writing task</h2>
        <p>In the writing section you complete {guide.writing}. Here is one task from {sample.title}:</p>
        <div className="exam-sample" lang="de"><p><strong>{text.instruction}</strong></p>{'prompt' in text && <><p>{text.prompt}</p><ul>{text.points.map(point => <li key={point}>{point}</li>)}</ul></>}</div>
        <p>Write one or two sentences for each point, and remember a greeting and a closing. In the mock test you can compare your text with an example answer.</p>
      </section>

      <section className="discovery-guide"><h2>How to prepare for Goethe {level}</h2>
        <ul>{guide.prepare.map(item => <li key={item.href}><Link href={item.href}>{item.label}</Link>: {item.why}</li>)}</ul>
        <p>Take one full test with the timer first. Then practise your weakest section without the timer before you try the next test.</p>
      </section>

      <section className="discovery-guide"><h2>Questions about the {level} exam</h2>{faqs.map(item => <div key={item.question}><h3>{item.question}</h3><p>{item.answer}</p></div>)}</section>
      <nav className="discovery-guide" aria-label="More exam practice"><p>Looking for another level? See the <Link href={examLevelPath(other)}>Goethe {other} mock exam</Link>, or read more <Link href={storyLevelPath(level)}>{level} German stories</Link>.</p></nav>
    </main></div>;
}
