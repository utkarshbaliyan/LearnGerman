import { createHash } from 'node:crypto';

// 1: written and peer reviewed with an earlier automated process.
// 2: written or edited later by an AI assistant and checked against the story by script.
export const QUIZ_REVISION = 1;
export const SCRIPT_CHECKED_REVISION = 2;
export const simpleLevel = level => level === 'A1' || level === 'A2';
export const quizCount = level => level === 'B2' ? 6 : 4;
export const storyHash = text => createHash('sha256').update(text).digest('hex');
export const quizHash = questions => storyHash(JSON.stringify(questions.map(q => ({
  prompt: q.prompt, options: [...q.options].sort(), correct: q.options[q.answer],
  explanation: q.explanation, skill: q.skill, evidence: q.evidence,
}))));
export const normalizeQuote = text => text.normalize('NFC').replace(/\s+/gu, ' ').trim();
const skills = new Set(['cause', 'sequence', 'reference', 'inference', 'perspective', 'evidence', 'fact-linking', 'summary', 'detail']);

export const wordCount = text => (text.match(/[\p{L}\p{N}’'-]+/gu) ?? []).length;
// Longest question and answer in words. Beginners need questions shorter than the story's own sentences.
const simpleLimits = { A1: { prompt: 8, option: 6 }, A2: { prompt: 10, option: 7 } };

// Record who wrote and checked a quiz. No teacher has reviewed any of them yet.
export const scriptReview = questions => ({
  pass: true, writtenBy: 'AI assistant', checkedBy: 'automatic checks against the story text',
  teacherReviewed: false, quizHash: quizHash(questions),
});

// What a quiz gives away or assumes, per question.
export function answerLength({ options, answer }) {
  const lengths = options.map(o => o.length), correct = lengths[answer];
  const wrong = lengths.filter((_, i) => i !== answer);
  return correct > Math.max(...wrong) ? 'longest' : correct < Math.min(...wrong) ? 'shortest' : 'middle';
}

export function quizIssues(story, questions) {
  const issues = [];
  if (!Array.isArray(questions) || questions.length !== quizCount(story.level)) return ['Wrong question count'];
  const limits = simpleLimits[story.level];
  const prompts = new Set(), coveredSkills = new Set();
  for (const [index, q] of questions.entries()) {
    const label = `Question ${index + 1}`;
    if (!q || typeof q.prompt !== 'string' || q.prompt.length < (limits ? 8 : 20) || q.prompt.length > 240) { issues.push(`${label}: invalid prompt`); continue; }
    const prompt = q.prompt.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    if (prompts.has(prompt)) issues.push(`${label}: repeated prompt`);
    prompts.add(prompt);
    if (!Array.isArray(q.options) || q.options.length !== 3 || q.options.some(o => typeof o !== 'string' || o.trim().length < (limits ? 1 : 8) || o.length > 240)
      || new Set(q.options.map(o => o.trim().toLowerCase())).size !== 3) issues.push(`${label}: invalid options`);
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 2) issues.push(`${label}: invalid answer`);
    if (typeof q.explanation !== 'string' || q.explanation.length < (limits ? 15 : 40) || q.explanation.length > 650 || /\b(?:option|answer)\s+[ABC123]\b/iu.test(q.explanation)) issues.push(`${label}: invalid explanation`);
    if (!skills.has(q.skill)) issues.push(`${label}: invalid skill`);
    else coveredSkills.add(q.skill);
    if (!Array.isArray(q.evidence) || !q.evidence.length || q.evidence.length > 3
      || q.evidence.some(e => typeof e !== 'string' || normalizeQuote(e).length < (limits ? 6 : 12) || e.length > 550 || !normalizeQuote(story.text).includes(normalizeQuote(e)))) issues.push(`${label}: evidence is not an exact source excerpt`);
    if (limits) {
      if (wordCount(q.prompt) > limits.prompt || q.options?.some(o => wordCount(o) > limits.option)) issues.push(`${label}: too long for ${story.level}`);
      if (!q.english?.prompt || q.english.options?.length !== 3 || q.english.options.some(o => !o)) issues.push(`${label}: English help missing`);
    }
  }
  if (limits) return issues;
  if (coveredSkills.size < 3) issues.push('Use at least three different comprehension skills');
  if (questions.filter(q => Array.isArray(q.evidence) && q.evidence.length >= 2).length < 2) issues.push('At least two questions must connect two source excerpts');
  return issues;
}

export function publishedQuestions(questions) {
  return questions.map(({ prompt, options, answer, explanation, english }) => ({ prompt, options, answer, explanation, ...(english && { english }) }));
}

export function balanceAnswerPositions(story, questions) {
  const offset = parseInt(storyHash(story.id).slice(0, 8), 16) % 3;
  const positions = questions.map((_, index) => (index + offset) % 3);
  // Vary the sequence as well as the totals: a rotation alone is guessable.
  for (let index = positions.length - 1; index > 0; index--) {
    const swap = parseInt(storyHash(`${story.id}:answer-order:${index}`).slice(0, 8), 16) % (index + 1);
    [positions[index], positions[swap]] = [positions[swap], positions[index]];
  }
  return questions.map((q, index) => {
    const answer = positions[index];
    const move = list => { const rest = list.filter((_, i) => i !== q.answer); rest.splice(answer, 0, list[q.answer]); return rest; };
    return { ...q, options: move(q.options), answer, ...(q.english && { english: { ...q.english, options: move(q.english.options) } }) };
  });
}
