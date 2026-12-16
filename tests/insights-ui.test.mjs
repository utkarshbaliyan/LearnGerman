import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import ts from 'typescript';
import * as jsx from 'react/jsx-runtime';
import { renderToStaticMarkup } from 'react-dom/server';

function load(file, globals, imports) {
  const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const api = {};
  runInNewContext(outputText, { ...globals, exports: api, require: name => imports[name] });
  return api;
}

test('learning measurement requires fresh permission, a guarded learning route and no privacy signal', () => {
  const stored = new Map();
  const localStorage = {
    getItem: key => stored.get(key) ?? null,
    setItem: (key, value) => stored.set(key, value),
    removeItem: key => stored.delete(key),
  };
  const location = { origin: 'https://leselaut.com', pathname: '/stories/story-1' };
  const guard = { dataset: { analyticsReady: '1' } };
  const navigator = {};
  const globals = { localStorage, navigator, document: { getElementById: () => guard }, window: { location } };
  const privacy = load('app/lib/rum-privacy.ts', globals, { './feature-availability': { VIDEO_COURSE_PUBLIC: true } });
  const cf = load('app/lib/cloudflare-analytics.ts', globals, { './rum-privacy': privacy });
  const api = load('app/lib/insights-consent.ts', globals, { './rum-privacy': privacy, './cloudflare-analytics': cf });
  const id = 'leselaut:insights-id:v1';
  const legacy = (key, choice) => localStorage.setItem(key, JSON.stringify({ choice, at: Date.now() - 1000 }));
  assert.equal(api.insightsAllowed(), false);
  legacy(privacy.RUM_CONSENT_KEY, 'decline');
  assert.equal(api.insightsChoice(), 'decline');
  legacy(cf.CLOUDFLARE_CONSENT_KEY, 'allow');
  assert.equal(api.insightsAllowed(), false);
  localStorage.setItem(id, 'stale');
  assert.equal(api.chooseInsights('allow'), true);
  assert.equal(stored.has(id), false);
  assert.ok(api.insightsSince() > 0);
  assert.equal(api.insightsAllowed(), true);
  assert.equal(privacy.observedPage(location.pathname), false, 'no Cloudflare beacon on a member story');
  for (const path of ['/auth/confirm', '/admin/live', '/account', '/api/insights']) {
    location.pathname = path;
    assert.equal(api.insightsAllowed(), false);
  }
  location.pathname = '/';
  location.origin = 'https://staging.leselaut.com';
  assert.equal(api.insightsAllowed(), false);
  location.origin = 'https://leselaut.com';
  navigator.doNotTrack = '1';
  assert.equal(api.insightsAllowed(), false);
  navigator.doNotTrack = '0';
  navigator.globalPrivacyControl = true;
  assert.equal(api.insightsAllowed(), false);
  navigator.globalPrivacyControl = false;
  guard.dataset.analyticsNavigating = '1';
  assert.equal(api.insightsAllowed(), false);
  delete guard.dataset.analyticsNavigating;
  assert.equal(api.insightsAllowed(), true);
  localStorage.setItem(id, 'first');
  api.insightsChoice(api.insightsSince() + 90 * 86400_000);
  assert.equal(stored.has(id), false);
  assert.equal(api.insightsAllowed(), false);
  api.chooseInsights('allow');
  localStorage.setItem(id, 'second');
  assert.equal(api.chooseInsights('decline'), true);
  assert.equal(stored.has(id), false);
  assert.equal(api.insightsAllowed(), false);
  assert.equal(cf.readCloudflareConsent(localStorage), 'allow');
  localStorage.removeItem = () => { throw Error('Unavailable'); };
  assert.equal(api.chooseInsights('allow'), false);
  assert.equal(api.insightsAllowed(), false);
});

test('owner report uses first visits for signup rate and suppresses immature return rates', () => {
  const { LearningInsights } = load('app/admin/live/live-traffic.tsx', {}, { 'react/jsx-runtime': jsx });
  const report = {
    today: 5, week: 8, month: 16, fresh: 2, guests: 3, members: 2,
    seconds: 135, stories: 4, practice: 27, signups: 2, sources: { Google: 3, Instagram: 1 },
    retention: [{ day: 1, eligible: 8, returned: 1 }, { day: 30, eligible: 0, returned: 0 }],
  };
  const html = renderToStaticMarkup(jsx.jsx(LearningInsights, { report }));
  assert.match(html, /2 new · 3 returning/);
  assert.match(html, /2m 15s/);
  assert.match(html, /50.0% \(2 of 4\)/);
  assert.match(html, /Day 1 · 12.5% \(1 of 8\)/);
  assert.match(html, /Day 30 · —/);
});
