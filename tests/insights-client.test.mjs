import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';

const { outputText } = ts.transpileModule(readFileSync('app/lib/insights.ts', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const flush = () => new Promise(resolve => setImmediate(resolve));

function browser() {
  const events = [], storage = new Map(), api = {};
  const state = { allowed: false, since: Date.now() - 1000, session: null, time: 0 };
  const location = { pathname: '/stories/example', search: '?private=secret' };
  const window = Object.assign(new EventTarget(), {
    setInterval(callback, delay) { assert.equal(delay, 15000); state.tick = callback; },
    clearInterval() { state.tick = null; },
  });
  const document = Object.assign(new EventTarget(), {
    referrer: 'https://l.instagram.com/private?secret', hasFocus: () => true, hidden: false,
  });
  runInNewContext(outputText, {
    exports: api, URL, URLSearchParams, crypto, window, document, location,
    performance: { now: () => state.time },
    localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
    require: () => ({
      browserSession: async () => state.session,
      insightsAllowed: () => state.allowed,
      insightsSince: () => state.since,
    }),
    fetch: async (url, options) => {
      events.push({ url, options, data: JSON.parse(options.body) });
      return { ok: true };
    },
  });
  return { api, state, storage, events, location, window, document };
}

test('consent is required before ID creation and rechecked after auth and on every event', async () => {
  const { api, state, storage, events } = browser();
  api.startInsights()();
  api.trackInsight('story');
  await flush();
  assert.equal(storage.size, 0);
  state.allowed = true;
  api.trackInsight('story');
  state.allowed = false;
  await flush();
  assert.equal(events.length, 0);
  assert.equal(storage.size, 0);
});

test('one browser ID, only coarse source and member status, confirmed new signup once', async () => {
  const { api, state, events, location } = browser();
  state.allowed = true;
  const stop = api.startInsights();
  await flush();
  const id = events[0].data.id;
  assert.match(id, /^[0-9a-f-]{36}$/);
  assert.deepEqual(events[0].data, { id, member: false, source: 'Instagram', event: 'visit' });
  location.search = '?utm_source=youtube&private=secret';
  state.session = { user: { id: 'secret', created_at: new Date(state.since - 1000).toISOString(), email_confirmed_at: 'confirmed' } };
  api.trackInsight('practice');
  await flush();
  state.session.user.created_at = new Date().toISOString();
  api.trackInsight('story');
  await flush();
  api.trackInsight('practice');
  await flush();
  assert.deepEqual(events.map(e => e.data.event), ['visit', 'practice', 'story', 'signup', 'practice']);
  for (const { url, options, data } of events) {
    assert.equal(url, '/api/insights');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrer, '');
    assert.equal(options.referrerPolicy, 'origin');
    assert.equal(data.id, id);
    assert.ok(!options.body.includes('secret'));
    if (data.event !== 'visit') {
      assert.equal(data.source, 'YouTube');
      assert.equal(data.member, true);
    }
  }
  stop();
});

test('active blocks exclude idle, unfocused, withdrawn and unmounted states', async () => {
  const { api, state, events, window } = browser();
  state.allowed = true;
  const stop = api.startInsights();
  const tick = async () => { state.time += 15000; state.tick(); await flush(); };
  await tick();
  state.time += 61000;
  await tick();
  window.dispatchEvent(new Event('keydown'));
  await tick();
  window.dispatchEvent(new Event('blur'));
  await tick();
  window.dispatchEvent(new Event('focus'));
  state.allowed = false;
  await tick();
  stop();
  assert.equal(state.tick, null);
  assert.deepEqual(events.map(e => e.data.event), ['visit', 'active', 'active']);
});
