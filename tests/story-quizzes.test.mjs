import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createServer } from 'vite';
import { quizCount, quizIssues, publishedQuestions, storyHash, quizHash, simpleLevel, answerLength, wordCount, balanceAnswerPositions, SCRIPT_CHECKED_REVISION } from '../scripts/lib/story-quiz-quality.mjs';
import { readSimpleQuizzes } from '../scripts/lib/simple-quizzes.mjs';

const read = name => JSON.parse(readFileSync(new URL('../' + name, import.meta.url), 'utf8'));
const stories = ['reading-path-data', 'reading-expanded-data', 'reading-b2-data'].flatMap(name => read(`app/lib/${name}.json`));
const reviews = read('content/reading/quizzes/reviewed.json');
const published = read('app/lib/reading-quizzes.json');

test('every published story receives two additional, source-bound questions without changing its identity', () => {
  assert.equal(stories.length, 654);
  assert.deepEqual(Object.keys(published).sort(), stories.map(s => s.id).sort());
  assert.deepEqual(Object.keys(reviews).sort(), Object.keys(published).sort());
  const positions = [0, 0, 0];
  let total = 0;
  for (const story of stories) {
    const row = reviews[story.id];
    assert.equal(row.sourceHash, storyHash(story.text), story.id);
    assert.equal(row.review.pass, true, story.id);
    if (simpleLevel(story.level)) assert.equal(row.revision, SCRIPT_CHECKED_REVISION, story.id);
    if (row.revision === SCRIPT_CHECKED_REVISION) {
      assert.equal(row.review.teacherReviewed, false, `${story.id}: only a real teacher review may change this, together with the notice on the site`);
      assert.equal(row.review.quizHash, quizHash(row.questions), story.id);
    } else {
      assert.equal(row.review.peerReview.pass, true, story.id);
      assert.equal(row.review.peerReview.sourceHash, row.sourceHash, story.id);
      assert.equal(row.review.peerReview.quizHash, quizHash(row.questions), story.id);
    }
    assert.deepEqual(quizIssues(story, row.questions), [], story.id);
    assert.equal(row.questions.length, story.questions.length + 2, story.id);
    assert.equal(row.questions.length, quizCount(story.level), story.id);
    assert.deepEqual(published[story.id], publishedQuestions(row.questions), story.id);
    assert.ok(row.questions.some((q, i) => JSON.stringify(q.options) !== JSON.stringify(story.questions[i]?.options)), `${story.id}: harder alternatives`);
    for (const q of published[story.id]) {
      assert.deepEqual(Object.keys(q).sort(), ['answer', ...(simpleLevel(story.level) ? ['english'] : []), 'explanation', 'options', 'prompt']);
      positions[q.answer]++; total++;
    }
  }
  assert.equal(total, 3016);
  assert.ok(Math.max(...positions) - Math.min(...positions) < total * .05, 'Answer positions must not give the answer away');
});

test('all published story quizzes are written in simple German', () => {
  const english = /(?<!\p{L})(?:the|what|why|how|which|does|do|is|are|who|when|where|they|she|he|this|that|with|from|your|their|his|has|have|be|can|could|would|should|because|after|before|both|only|about|into|than)(?!\p{L})/iu;
  const limits = {
    A1: { prompt: 8, option: 6, explanation: 28, chars: 300 },
    A2: { prompt: 10, option: 7, explanation: 48, chars: 400 },
    B1: { prompt: 20, option: 23, explanation: 38, chars: 400 },
    B2: { prompt: 22, option: 26, explanation: 42, chars: 440 },
  };
  const levels = Object.fromEntries(stories.map(story => [story.id, story.level]));
  for (const [id, questions] of Object.entries(published)) {
    const limit = limits[levels[id]];
    for (const question of questions) {
      for (const text of [question.prompt, question.explanation, ...question.options]) {
        assert.doesNotMatch(text, english, `${id}: English text remains in German quiz: ${text}`);
        assert.doesNotMatch(text, /\*\*|```/, `${id}: markdown in quiz text`);
      }
      assert.ok(question.prompt.length >= (simpleLevel(levels[id]) ? 8 : 20), `${id}: prompt too short`);
      assert.ok(wordCount(question.prompt) <= limit.prompt, `${id}: prompt too long: ${question.prompt}`);
      for (const option of question.options) assert.ok(wordCount(option) <= limit.option, `${id}: option too long: ${option}`);
      assert.ok(question.explanation.length <= limit.chars, `${id}: explanation too long`);
      assert.ok(wordCount(question.explanation) <= limit.explanation, `${id}: explanation too wordy: ${question.explanation}`);
    }
  }
});

test('quizzes fit their level and do not give the answer away by its length', () => {
  // The words quiz questions use themselves, such as question words.
  const quizWords = new Set('was wer wen wem wie wo wohin woher wann warum welche welcher welches welchen wofür woran womit worum wozu ist sind war hat haben macht machen passiert'.split(' '));
  const words = text => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  // Measured when the rule was written: A1 4.5 words and 29% new, A2 5.4 and 27%; longest answer correct in 29/36/20/34%, shortest in 16/21/36/35%.
  const limits = { A1: { prompt: 5.5, unknown: .33 }, A2: { prompt: 6.5, unknown: .33 }, B1: { prompt: 12 }, B2: { prompt: 12.5 } };
  for (const [level, limit] of Object.entries(limits)) {
    const rows = stories.filter(story => story.level === level);
    const questions = rows.flatMap(story => published[story.id]);
    const average = questions.reduce((sum, q) => sum + wordCount(q.prompt), 0) / questions.length;
    assert.ok(average <= limit.prompt, `${level}: questions average ${average.toFixed(1)} words`);
    for (const length of ['longest', 'shortest']) {
      const share = questions.filter(q => answerLength(q) === length).length / questions.length;
      assert.ok(share <= .4, `${level}: the ${length} answer is correct in ${Math.round(share * 100)}% of questions`);
    }
    if (!limit.unknown) continue;
    const shares = rows.map(story => {
      const known = new Set(words(`${story.title} ${story.text}`));
      const used = published[story.id].flatMap(q => words([q.prompt, ...q.options].join(' '))).filter(word => !quizWords.has(word));
      return used.filter(word => !known.has(word)).length / used.length;
    });
    const share = shares.reduce((sum, value) => sum + value, 0) / shares.length;
    assert.ok(share <= limit.unknown, `${level}: ${Math.round(share * 100)}% of quiz words are not in the story`);
  }
});

test('A1 and A2 quizzes match their text files and keep the English help on the right answer', () => {
  const authored = readSimpleQuizzes(stories);
  assert.equal(Object.keys(authored).length, 254);
  for (const story of stories.filter(s => simpleLevel(s.level))) {
    assert.deepEqual(reviews[story.id].questions, balanceAnswerPositions(story, authored[story.id]), `${story.id}: run scripts/compile-story-quizzes.mjs`);
    for (const [i, q] of published[story.id].entries()) {
      const source = authored[story.id][i];
      assert.equal(q.english.options[q.answer], source.english.options[0], story.id);
      q.options.forEach((option, j) => assert.equal(q.english.options[j], source.english.options[source.options.indexOf(option)], story.id));
    }
  }
});

test('library stories have real goals instead of a repeated title', () => {
  for (const story of stories) {
    assert.doesNotMatch(story.goal, /^Read about/, story.id);
    assert.ok(!story.goal.includes(story.title), `${story.id}: the goal repeats the title`);
  }
});

test('quiz gates reject missing questions, repeated prompts and fabricated source evidence', () => {
  const story = stories.find(s => s.level === 'B1'), questions = structuredClone(reviews[story.id].questions);
  assert.ok(quizIssues(story, questions.slice(0, -1)).length);
  const invented = structuredClone(questions); invented[0].evidence = ['This invented sentence is not in the German story.'];
  assert.ok(quizIssues(story, invented).some(issue => /exact source excerpt/.test(issue)));
  const repeated = structuredClone(questions); repeated[1].prompt = repeated[0].prompt;
  assert.ok(quizIssues(story, repeated).some(issue => /repeated prompt/.test(issue)));
  const invalid = structuredClone(questions); invalid[0].answer = 3;
  assert.ok(quizIssues(story, invalid).some(issue => /invalid answer/.test(issue)));
});

test('answer positions vary within quizzes instead of following a repeated cycle', () => {
  const sequences = stories.filter(story => story.level === 'B2').map(story => published[story.id].map(q => q.answer));
  assert.ok(new Set(sequences.map(sequence => sequence.join(''))).size >= 40, 'Longer quizzes need varied answer orders');
  const repeating = sequences.filter(sequence => sequence.slice(3).every((answer, index) => answer === sequence[index]));
  assert.ok(repeating.length < sequences.length / 4, 'The second half must not predictably repeat the first half');
});

test('an incomplete editorial bank cannot overwrite the published quizzes', () => {
  const directory = mkdtempSync(join(tmpdir(), 'leselaut-quizzes-'));
  const path = join(directory, 'incomplete.json');
  const before = readFileSync(new URL('../app/lib/reading-quizzes.json', import.meta.url), 'utf8');
  try {
    writeFileSync(path, JSON.stringify({ [stories[0].id]: reviews[stories[0].id] }));
    const result = spawnSync(process.execPath, ['scripts/compile-story-quizzes.mjs', `--source=${path}`], { encoding: 'utf8' });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /incomplete question bank/);
    assert.equal(readFileSync(new URL('../app/lib/reading-quizzes.json', import.meta.url), 'utf8'), before);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('story routes and retained course chapters use the same revised questions', async () => {
  const vite = await createServer({ configFile: false, resolve: { alias: { '@': process.cwd() } }, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, ws: false } });
  try {
    const { READING_STORIES, getChapterReading } = await vite.ssrLoadModule('/app/lib/reading-path.ts');
    for (const story of READING_STORIES) {
      assert.deepEqual(story.questions, published[story.id]);
      if (story.courseChapter !== null) assert.deepEqual(getChapterReading(story.level, story.courseChapter).questions, story.questions);
    }
  } finally { await vite.close(); }
});

test('missing or stale independent review prevents compiling a release', () => {
  const directory = mkdtempSync(join(tmpdir(), 'leselaut-quiz-review-'));
  const path = join(directory, 'unreviewed.json');
  const first = Object.keys(reviews).find(id => reviews[id].revision === 1);
  const edited = Object.keys(reviews).find(id => reviews[id].level === 'B2' && reviews[id].revision === SCRIPT_CHECKED_REVISION);
  const before = readFileSync(new URL('../app/lib/reading-quizzes.json', import.meta.url), 'utf8');
  try {
    for (const change of [
      bank => { delete bank[first].review.peerReview; },
      bank => { bank[first].questions[0].explanation += ' This was edited after the peer review.'; },
      bank => { bank[edited].questions[0].explanation += ' Later edit.'; },
      bank => { delete bank[edited].review.teacherReviewed; },
    ]) {
      const bank = structuredClone(reviews); change(bank);
      writeFileSync(path, JSON.stringify(bank));
      const result = spawnSync(process.execPath, ['scripts/compile-story-quizzes.mjs', `--source=${path}`], { encoding: 'utf8' });
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /independent peer review missing|quiz changed after|say whether a teacher/);
      assert.equal(readFileSync(new URL('../app/lib/reading-quizzes.json', import.meta.url), 'utf8'), before);
    }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});
