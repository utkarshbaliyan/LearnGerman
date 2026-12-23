import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { createServer } from 'vite';
const vite = await createServer({ configFile: false, resolve: { alias: { '@': process.cwd() } }, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, ws: false, watch: null } });
after(() => vite.close());
const study = await vite.ssrLoadModule('/app/lib/study-path.ts');

const stages = ['A1', 'A2', 'B1', 'B2'].map(level => ({ level, storyIds: [1, 2].map(n => `${level}-s${n}`), grammar: [1, 2].map(n => ({ id: `${level}-g${n}`, title: `${level} ${n}`, requiredSets: ['Core practice'] })) }));
const stories = entries => ({ entries: Object.fromEntries(entries.map(([id, updatedAt, completed = true]) => [id, { completed, updatedAt }])) });
const grammar = (...completed) => ({ completed, scores: {}, sets: {} });
const run = (s, g) => study.studyPathProgress(stages, s, g, { chapters: {} });

test('the study path starts at A1 and continues at the latest level used', () => {
  const fresh = run(stories([]), grammar());
  assert.equal(fresh.started, false);
  assert.equal(fresh.current.level, 'A1');
  assert.equal(fresh.current.nextStory, 'A1-s1');
  assert.equal(fresh.current.nextLesson.id, 'A1-g1');
  assert.equal(run(stories([]), grammar('A1-g1', 'A2-g1')).current.level, 'A2');
  const latest = run(stories([['B2-s1', 10], ['A2-s1', 20], ['B1-s1', 30, false]]), grammar('B1-g1'));
  assert.equal(latest.current.level, 'A2', 'one early B2 story does not hold a learner at B2');
  assert.equal(latest.current.nextStory, 'A2-s2');
  assert.equal(latest.levels[2].storiesDone, 0, 'stories marked unread do not count');
  assert.equal(run(stories([['A1-s1', 0], ['A2-s1', 0]]), grammar()).current.level, 'A2', 'imported stories without dates still count');
});

test('a finished stage leads to the next one and B2 ends at the exams', () => {
  const next = run(stories([['A1-s1', 1], ['A1-s2', 2]]), grammar('A1-g1', 'A1-g2'));
  assert.equal(next.current.level, 'A2');
  const end = run(stories([['B2-s1', 1], ['B2-s2', 2]]), grammar('B2-g1', 'B2-g2'));
  assert.equal(end.current.level, 'B2');
  assert.equal(end.current.nextStory, undefined);
  assert.equal(end.current.nextLesson, undefined);
});

test('exam guides cite official providers and keep B2 exams out of the admission list', () => {
  const official = ['www.goethe.de', 'www.telc.net', 'www.testdaf.de', 'www.kmk.org', 'www.uni-assist.de'];
  for (const exam of study.EXAM_GUIDES) {
    assert.equal(exam.parts.length, 4, exam.id);
    assert.ok(exam.sources.length, exam.id);
    for (const source of [exam.practice, ...exam.sources]) assert.ok(official.includes(new URL(source.href).hostname), source.href);
  }
  const group = name => study.EXAM_GUIDES.filter(exam => exam.group === name).map(exam => exam.id);
  assert.deepEqual(group('admission'), ['testdaf', 'telc-c1-hochschule', 'goethe-c2']);
  assert.deepEqual(group('milestone'), ['goethe-b2', 'telc-b2']);
});
