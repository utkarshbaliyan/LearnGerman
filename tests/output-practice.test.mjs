import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { createServer } from 'vite';
const vite = await createServer({ configFile: false, resolve: { alias: { '@': process.cwd() } }, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, ws: false, watch: null } });
after(() => vite.close());
const { OUTPUT_TASKS, hasOutputTask } = await vite.ssrLoadModule('/app/lib/output-practice.ts');
const { OUTPUT_EXAMPLES } = await vite.ssrLoadModule('/app/lib/output-practice-content.ts');
const drafts = await vite.ssrLoadModule('/app/lib/output-drafts.ts');
const { clearAccountDrafts } = await vite.ssrLoadModule('/app/lib/account-storage.ts');

function memoryStorage() {
  const map = new Map();
  return { get length() { return map.size; }, key: i => [...map.keys()][i] ?? null, getItem: k => map.get(k) ?? null, setItem: (k, v) => void map.set(k, String(v)), removeItem: k => void map.delete(k) };
}

test('every A2 and B1 task has a complete example within its suggested length', () => {
  assert.equal(OUTPUT_TASKS.length, 48);
  assert.deepEqual(Object.keys(OUTPUT_EXAMPLES).sort(), OUTPUT_TASKS.map(task => task.id).sort());
  for (const task of OUTPUT_TASKS) {
    const example = OUTPUT_EXAMPLES[task.id], words = example.writing.split(/\s+/).length;
    assert.equal(example.speaking.length, task.questions.length, task.id);
    assert.equal(example.points.length, 3, task.id); assert.equal(example.phrases.length, 3, task.id);
    for (const text of [example.writing, ...example.speaking, ...example.points, ...example.phrases.flat()]) assert.ok(text.trim(), task.id);
    const [min, max] = task.level === 'A2' ? [30, 75] : task.chapter <= 12 ? [80, 100] : [100, 140];
    assert.ok(words >= min && words <= max, `${task.id}: ${words} words`);
  }
  assert.equal(hasOutputTask('a2-3-4'), true); assert.equal(hasOutputTask('a1-1-1'), false); assert.equal(hasOutputTask('b2-1-1'), false);
});

test('drafts stay with their owner and are cleared with the account', () => {
  const storage = memoryStorage();
  drafts.writeOutputDraft(storage, 'user-a', 'a2-1-1', { text: 'Hallo', done: true });
  assert.deepEqual(drafts.readOutputDraft(storage, 'user-a', 'a2-1-1'), { text: 'Hallo', done: true });
  assert.deepEqual(drafts.readOutputDraft(storage, 'user-b', 'a2-1-1'), { text: '', done: false });
  drafts.writeOutputDraft(storage, 'user-b', 'a2-1-1', { text: 'Servus', done: false });
  clearAccountDrafts(storage, 'user-a');
  assert.equal(drafts.readOutputDraft(storage, 'user-a', 'a2-1-1').text, '');
  assert.equal(drafts.readOutputDraft(storage, 'user-b', 'a2-1-1').text, 'Servus');
  drafts.writeOutputDraft(storage, 'user-b', 'a2-1-1', { text: '', done: false });
  assert.equal(storage.length, 0, 'an empty draft leaves nothing behind');
});

test('signing in keeps guest texts without replacing account texts', () => {
  const storage = memoryStorage();
  drafts.writeOutputDraft(storage, drafts.GUEST, 'a2-1-1', { text: 'guest one', done: false });
  drafts.writeOutputDraft(storage, drafts.GUEST, 'a2-1-2', { text: 'guest two', done: false });
  drafts.writeOutputDraft(storage, 'user-a', 'a2-1-2', { text: 'account two', done: false });
  drafts.claimGuestDrafts(storage, 'user-a');
  assert.equal(drafts.readOutputDraft(storage, 'user-a', 'a2-1-1').text, 'guest one');
  assert.equal(drafts.readOutputDraft(storage, 'user-a', 'a2-1-2').text, 'account two');
  assert.equal(drafts.readOutputDraft(storage, drafts.GUEST, 'a2-1-1').text, '');
  assert.equal(drafts.readOutputDraft(storage, drafts.GUEST, 'a2-1-2').text, 'guest two');
});

test('damaged or blocked storage never breaks the page', () => {
  assert.deepEqual(drafts.readOutputDraft({ getItem: () => '{broken' }, 'guest', 'a2-1-1'), { text: '', done: false });
  assert.equal(drafts.writeOutputDraft({ setItem() { throw new Error('full'); }, removeItem() {} }, 'guest', 'a2-1-1', { text: 'x', done: false }), false);
});
