import type { ReadingLevel } from './reading-path';

export type LevelFaq = { question: string; answer: string };

export const STORY_LEVELS: Record<ReadingLevel, { label: string; title: string; description: string; introduction: string; faqs: LevelFaq[] }> = {
  A1: {
    label: 'Beginner',
    title: 'A1 German Short Stories & Reading Practice (Free)',
    description: 'Read free A1 German short stories for beginners with audio narration, English translations, tap-to-translate words and comprehension quizzes.',
    introduction: 'Start with introductions, shopping, food and daily routines. Short sentences and familiar situations help you follow your first German stories. Listen once, read with the English help, then listen again.',
    faqs: [
      { question: 'Can complete beginners read A1 German stories?', answer: 'Yes. Every A1 story uses short everyday sentences, includes full audio narration, and lets you tap words or toggle sentence-by-sentence English translations whenever you get stuck.' },
      { question: 'How should I use A1 stories for German reading practice?', answer: 'Listen once for the general situation, read along with the German text while tapping unfamiliar words, then take the short comprehension quiz to check what you understood.' },
      { question: 'Are these A1 stories free?', answer: 'Yes. A1 stories, translations and quizzes are free to browse. Sign in with a free LeseLaut account to listen.' },
    ],
  },
  A2: {
    label: 'Elementary',
    title: 'A2 German Stories & Reading Practice with Audio',
    description: 'Practise elementary German online with free A2 short stories, audio narration, English translations, word meanings and comprehension quizzes.',
    introduction: 'Follow everyday requests, shared plans and personal experiences. These stories introduce longer exchanges and connected events, with audio and English help when you need it.',
    faqs: [
      { question: 'What grammar appears in A2 German stories?', answer: 'A2 stories naturally weave in everyday past tense (Perfekt), modal verbs, dative and accusative prepositions, and subordinate clauses with weil and dass.' },
      { question: 'When should I move from A1 to A2 reading?', answer: 'Move to A2 when you can follow most A1 stories and explain the main events without needing the English translation on every sentence.' },
      { question: 'Do A2 stories include listening practice?', answer: 'Yes. Every A2 story includes synchronized German audio so you can practise reading and listening comprehension together.' },
    ],
  },
  B1: {
    label: 'Intermediate',
    title: 'B1 German Reading Practice & Short Stories Online',
    description: 'Free B1 German reading practice online: intermediate short stories with audio, English help, vocabulary saving and comprehension questions.',
    introduction: 'Explore different opinions, explain decisions and follow how events connect. Read for the main idea first, then use the narration, word meanings and quiz to work through the details.',
    faqs: [
      { question: 'How do B1 stories help with intermediate German reading?', answer: 'B1 stories train you to follow longer narratives, opinions, and cause-and-effect arguments using connectors like obwohl, deshalb, trotzdem, and relative clauses.' },
      { question: 'Can I use these stories to prepare for B1 reading exams?', answer: 'They build reading speed, vocabulary in context, and comprehension skills for B1 level. For official exams, pair them with timed sample papers from your exam provider.' },
      { question: 'How long does each B1 German story take?', answer: 'Most B1 stories take 3 to 6 minutes to read and listen through, making it easy to keep a consistent daily German reading habit.' },
    ],
  },
  B2: {
    label: 'Upper intermediate',
    title: 'B2 German Reading Practice & Stories with Audio',
    description: 'Build upper-intermediate German reading skills with free B2 stories, audio narration, English translations and comprehension quizzes.',
    introduction: 'Work with more detailed accounts, competing viewpoints and meaning that is not stated directly. Compare what characters say with what they imply, then check your reading with the comprehension questions.',
    faqs: [
      { question: 'What makes B2 German stories different from B1?', answer: 'B2 stories feature richer vocabulary, idiomatic expressions, nuanced viewpoints, and implied meaning rather than purely literal plot summaries.' },
      { question: 'Should I read B2 stories with or without English translations?', answer: 'Try reading and listening through a full section in German first, then check individual word meanings or sentence translations only for passages where the nuance is unclear.' },
      { question: 'Do B2 stories include audio and comprehension questions?', answer: 'Yes. Every B2 story has full audio narration and comprehension questions focused on arguments, tone, and implied meaning.' },
    ],
  },
};
export const storyLevelPath = (level: ReadingLevel) => `/stories/${level.toLowerCase()}`;

export function storyLevelImage(level: ReadingLevel) {
  return {
    url: '/illustrations/gouache-stories-' + level.toLowerCase() + '.webp',
    width: 512,
    height: 512,
  };
}
