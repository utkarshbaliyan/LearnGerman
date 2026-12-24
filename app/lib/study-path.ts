import { grammarOverview, type HomeGrammarLesson } from './home-progress';
import type { GrammarProgress, StoredCourseProgress } from './progress-sync';
import type { StoryProgress } from './story-progress';

export type StudyLevel = 'A1' | 'A2' | 'B1' | 'B2';
export const STUDY_LEVELS: StudyLevel[] = ['A1', 'A2', 'B1', 'B2'];
export type StudyStage = { level: StudyLevel; storyIds: string[]; grammar: HomeGrammarLesson[] };

export const STUDY_STAGE_COPY: Record<StudyLevel, { title: string; goal: string }> = {
  A1: { title: 'Start from zero', goal: 'Introduce yourself, handle simple everyday situations and build your first correct sentences.' },
  A2: { title: 'Manage daily life', goal: 'Follow requests and plans, and talk about what you did and what you need.' },
  B1: { title: 'Explain and give reasons', goal: 'Follow longer stories, describe experiences and explain your opinion.' },
  B2: { title: 'Work with arguments', goal: 'Follow detailed texts, compare viewpoints and understand what is only implied.' },
};

/** Counts per level, plus where to continue. Finished items are not proof of a CEFR level. */
export function studyPathProgress(stages: StudyStage[], stories: StoryProgress, grammar: GrammarProgress, course: StoredCourseProgress) {
  const levels = stages.map(stage => {
    const done = stage.storyIds.filter(id => Object.hasOwn(stories.entries, id) && stories.entries[id].completed);
    const lessons = grammarOverview(grammar, course, stage.grammar);
    return {
      level: stage.level, storiesDone: done.length, storiesTotal: stage.storyIds.length,
      grammarDone: lessons.completed, grammarStarted: lessons.started, grammarTotal: lessons.total,
      nextStory: stage.storyIds.find(id => !done.includes(id)), nextLesson: lessons.next,
      lastStoryAt: Math.max(-1, ...done.map(id => stories.entries[id].updatedAt)),
    };
  });
  // The latest finished story shows the level in use; otherwise use the highest grammar level begun.
  const latest = levels.reduce((best, item) => item.lastStoryAt >= 0 && item.lastStoryAt >= best ? item.lastStoryAt : best, -1);
  let index = latest >= 0 ? levels.findLastIndex(item => item.lastStoryAt === latest) : levels.findLastIndex(item => item.grammarStarted > 0);
  const started = index >= 0;
  if (index < 0) index = 0;
  while (index < levels.length - 1 && !levels[index].nextStory && !levels[index].nextLesson) index++;
  return { levels, started, current: levels[index] };
}

export type ExamSource = { label: string; href: string };
export type ExamGuide = {
  id: string; name: string; group: 'milestone' | 'admission'; use: string;
  parts: { name: string; time: string }[]; result: string; practice: ExamSource; sources: ExamSource[];
};

export const FRAMEWORK_SOURCE: ExamSource = {
  label: 'German language framework for university study (RO-DT), 27 November 2025, in German',
  href: 'https://www.kmk.org/fileadmin/Dateien/doc/Bildung/Auslandsschulwesen/ServiceDSD/2004_06_25-RO_DT.pdf',
};
export const UNI_ASSIST_SOURCE: ExamSource = {
  label: 'uni-assist: language certificates',
  href: 'https://www.uni-assist.de/en/how-to-apply/plan-your-application/language-certificates/',
};

/** Update this date only after re-reading every source below. */
export const EXAM_FACTS_CHECKED = '23 December 2026';

// Times and rules come from the linked providers' own pages. Do not add figures without a source.
export const EXAM_GUIDES: ExamGuide[] = [
  {
    id: 'goethe-b2', name: 'Goethe-Zertifikat B2', group: 'milestone',
    use: 'A good check that you have reached B2. The national framework does not list it as general proof for a degree taught in German.',
    parts: [{ name: 'Reading', time: '65 min' }, { name: 'Listening', time: 'about 40 min' }, { name: 'Writing', time: '75 min' }, { name: 'Speaking', time: 'about 15 min in pairs' }],
    result: 'You can take the four modules separately. Each one needs at least 60 of 100 points.',
    practice: { label: 'Goethe B2 practice material', href: 'https://www.goethe.de/en/spr/prf/ueb/pb2.html' },
    sources: [{ label: 'Goethe B2 exam terms (September 2025)', href: 'https://www.goethe.de/pro/relaunch/prf/en/Durchfuehrungsbestimmungen_B2.pdf' }],
  },
  {
    id: 'telc-b2', name: 'telc Deutsch B2', group: 'milestone',
    use: 'General, everyday German at B2. It is a different exam from telc Deutsch C1 Hochschule, and the framework does not list it as general proof.',
    parts: [{ name: 'Reading and language elements', time: '90 min' }, { name: 'Listening', time: 'about 20 min' }, { name: 'Writing', time: '30 min' }, { name: 'Speaking', time: 'about 15 min in pairs' }],
    result: 'The exam has a written and an oral part. You get 20 minutes to prepare for speaking.',
    practice: { label: 'Free telc B2 mock exam', href: 'https://www.telc.net/en/language-examinations/certificate-exams/german/telc-german-b2/' },
    sources: [{ label: 'telc Deutsch B2', href: 'https://www.telc.net/en/language-examinations/certificate-exams/german/telc-german-b2/' }],
  },
  {
    id: 'testdaf', name: 'TestDaF (digital)', group: 'admission',
    use: 'Made for university study. TDN 4 or higher in all four parts counts as proof for all degree subjects in the framework.',
    parts: [{ name: 'Reading', time: 'about 55 min' }, { name: 'Listening', time: 'about 40 min' }, { name: 'Writing', time: 'about 60 min' }, { name: 'Speaking', time: 'about 35 min' }],
    result: 'Each part gets its own grade: TDN 3, 4 or 5. You type your answers and speak into a headset.',
    practice: { label: 'TestDaF tutorials and sample tasks', href: 'https://www.testdaf.de/de/teilnehmende/der-digitale-testdaf/vorbereitung-auf-den-digitalen-testdaf/' },
    sources: [{ label: 'Structure of the digital TestDaF', href: 'https://www.testdaf.de/de/teilnehmende/der-digitale-testdaf/aufbau-des-digitalen-testdaf/' }],
  },
  {
    id: 'telc-c1-hochschule', name: 'telc Deutsch C1 Hochschule', group: 'admission',
    use: 'A C1 exam about university life. Passing it counts as proof in the framework. Check the name: the framework lists this exam, not telc Deutsch C1.',
    parts: [{ name: 'Reading and language elements', time: '90 min' }, { name: 'Listening', time: 'about 40 min' }, { name: 'Writing', time: '70 min' }, { name: 'Speaking', time: 'about 16 min, usually in pairs' }],
    result: 'The exam has a written and an oral part. You get 20 minutes to prepare for speaking.',
    practice: { label: 'Free telc C1 Hochschule mock exam', href: 'https://www.telc.net/en/language-examinations/certificate-exams/german/telc-german-c1-university/' },
    sources: [{ label: 'telc Deutsch C1 Hochschule', href: 'https://www.telc.net/en/language-examinations/certificate-exams/german/telc-german-c1-university/' }],
  },
  {
    id: 'goethe-c2', name: 'Goethe-Zertifikat C2: GDS', group: 'admission',
    use: 'The highest Goethe level, so it asks for more than most applicants need. The framework accepts it as proof.',
    parts: [{ name: 'Reading', time: '80 min' }, { name: 'Listening', time: 'about 35 min' }, { name: 'Writing', time: '80 min' }, { name: 'Speaking', time: 'about 15 min alone' }],
    result: 'It has four modules. You get 15 minutes to prepare for speaking.',
    practice: { label: 'Goethe C2 practice material', href: 'https://www.goethe.de/en/spr/prf/ueb/pc2.html' },
    sources: [{ label: 'Goethe C2 exam terms (September 2023)', href: 'https://www.goethe.de/resources/files/pdf313/dfb-2023-goethe-zertifikat-c2_englisch.pdf' }],
  },
];
