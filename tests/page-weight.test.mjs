import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test, { after } from 'node:test';
import vm from 'node:vm';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '..');
const vite = await createServer({ root, configFile: false, appType: 'custom', logLevel: 'error', resolve: { alias: { '@': root } }, server: { middlewareMode: true, hmr: false, ws: false } });
after(() => vite.close());

/** Every file a browser component pulls in at once: static imports only, so import() and type imports do not count. */
function staticImports(entry) {
  const seen = new Set(), queue = [resolve(root, entry)];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    if (file.endsWith('.json')) continue;
    for (const [, target] of readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s+(?!type\b)(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)) {
      const base = target.startsWith('@/') ? resolve(root, target.slice(2)) : target.startsWith('.') ? resolve(dirname(file), target) : null;
      const found = base && [base, `${base}.ts`, `${base}.tsx`, `${base}.mjs`].find(path => /\.\w+$/.test(path) && existsSync(path));
      if (found) queue.push(found);
    }
  }
  return [...seen].map(file => file.slice(root.length + 1));
}

test('heavy lesson and word data stays out of the first download', () => {
  const vocabulary = staticImports('app/vocabulary/vocabulary-library.tsx');
  assert.ok(vocabulary.includes('app/vocabulary/model.ts'), 'the import walk works');
  assert.ok(!vocabulary.some(file => /^app\/vocabulary\/(?:.*-)?data\.(?:ts|json)$/.test(file)), 'word lists load after the page');
  const grammar = staticImports('app/grammar/grammar-app.tsx');
  for (const file of ['app/grammar/course.ts', 'app/grammar/lesson-player.tsx', 'app/grammar/outline.ts']) assert.ok(!grammar.includes(file), file);
  for (const entry of ['app/components/learning-hub.tsx', 'app/components/account-activity.tsx'])
    assert.ok(!staticImports(entry).includes('app/video-course/course.ts'), `${entry} must use episode-index`);
});

test('the light episode index matches the full video course', async () => {
  const full = await vite.ssrLoadModule('/app/video-course/course.ts');
  const light = await vite.ssrLoadModule('/app/video-course/episode-index.ts');
  assert.deepEqual(light.A1_EPISODES, full.A1_EPISODES.map(({ n, slug, title, english }) => ({ n, slug, title, english, practice: full.hasFullPractice(n) })));
  for (const list of ['PUBLISHED_EPISODES', 'VIDEO_READY_EPISODES']) assert.deepEqual(light[list].map(e => e.n), full[list].map(e => e.n), list);
  assert.equal(light.LIVE_VIDEO_COUNT, full.LIVE_VIDEO_COUNT);
  for (const { n } of full.A1_EPISODES) assert.equal(light.episodePath(n), full.episodePath(n));
});

test('the grammar outline lists every lesson and practice set', async () => {
  const { GRAMMAR_OUTLINE: outline } = await vite.ssrLoadModule('/app/grammar/outline.ts');
  const { LIVE_GRAMMAR_LESSONS } = await vite.ssrLoadModule('/app/grammar/course.ts');
  assert.equal(outline.modules.flatMap(item => item.lessons).length, 144);
  for (const [id, lesson] of Object.entries(LIVE_GRAMMAR_LESSONS)) assert.deepEqual(outline.requiredSets[id], [...new Set(lesson.exercises.map(e => e.group ?? 'Core practice'))], id);
});

test('the video course dashboard reserves its space before saved progress loads', async () => {
  const { CourseDashboard } = await vite.ssrLoadModule('/app/video-course/course-dashboard.tsx');
  const html = renderToStaticMarkup(React.createElement(CourseDashboard, { episodes: [{ n: 1, slug: 'episode-1', title: 'Hallo', english: 'Hello', hasFull: true }] }));
  assert.match(html, /class="vc-dash"[^>]*aria-busy="true"[^>]*visibility:hidden/);
});

test('the app manifest and its icons are complete', async () => {
  const manifest = (await vite.ssrLoadModule('/app/manifest.ts')).default();
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
  for (const icon of manifest.icons) {
    const png = readFileSync(resolve(root, `public${icon.src}`));
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes, icon.src);
  }
});

test('install steps show for iPhone and iPad only', async () => {
  const { isAppleTouchDevice } = await vite.ssrLoadModule('/app/components/install-app.tsx');
  assert.equal(isAppleTouchDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5), true);
  assert.equal(isAppleTouchDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), true);
  assert.equal(isAppleTouchDevice('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0), false);
  assert.equal(isAppleTouchDevice('Mozilla/5.0 (Linux; Android 15)', 5), false);
});

test('the service worker answers page loads only and stores nothing but the offline page', async () => {
  const listeners = {}, stored = [];
  const caches = {
    open: async () => ({ add: async request => { stored.push(request.url); } }),
    match: async url => ({ offline: url }), keys: async () => [], delete: async () => true,
  };
  const self = { addEventListener: (name, run) => { listeners[name] = run; }, skipWaiting: async () => {}, clients: { claim: async () => {} }, registration: {} };
  let online = true;
  const page = { live: true };
  vm.runInNewContext(readFileSync(resolve(root, 'public/sw.js'), 'utf8'), { self, caches, Request: class { constructor(url) { this.url = url; } }, Response: { error: () => null },
    fetch: async () => { if (!online) throw new TypeError('offline'); return page; } });
  const send = request => { let answer; listeners.fetch({ request, preloadResponse: Promise.resolve(undefined), respondWith: value => { answer = value; } }); return answer; };
  let installed; listeners.install({ waitUntil: value => { installed = value; } }); await installed;
  assert.equal(send({ mode: 'cors', method: 'GET' }), undefined, 'API calls and audio ranges pass straight through');
  assert.equal(send({ mode: 'navigate', method: 'POST' }), undefined);
  assert.equal(await send({ mode: 'navigate', method: 'GET' }), page);
  online = false;
  assert.deepEqual({ ...await send({ mode: 'navigate', method: 'GET' }) }, { offline: '/offline.html' });
  assert.deepEqual(stored, ['/offline.html']);
});

test('a long page waits for its own data instead of downloading it twice', async () => {
  const { waitForInitialData } = await import('../build/initial-data-vite-plugin.ts');
  const id = resolve(root, 'node_modules/vinext/dist/server/app-browser-entry.js');
  const fail = message => { throw new Error(message); };
  const run = code => waitForInitialData().transform.call({ error: fail }, code, id);
  const { code } = run(readFileSync(id, 'utf8'));
  const guard = code.match(/async function readInitialRscStream\(\) \{\s*(\{[\s\S]*?\n\t\})/)[1];
  const start = async (readyState, globals) => {
    let ready, done = false;
    const document = { readyState, addEventListener: (name, resolve) => { assert.equal(name, 'DOMContentLoaded'); ready = resolve; } };
    const finished = vm.runInNewContext(`(async () => ${guard})()`, { document, getVinextBrowserGlobal: () => globals }).then(() => { done = true; });
    await new Promise(setImmediate);
    const waited = !done;
    ready?.();
    await finished;
    return waited;
  };
  assert.equal(await start('loading', {}), true, 'waits while the HTML is still arriving');
  assert.equal(await start('loading', { __VINEXT_RSC_CHUNKS__: [] }), false, 'starts at once when the data is there');
  assert.equal(await start('interactive', {}), false, 'a page without data still falls back to the download');
  assert.throws(() => run('changed'), /initial data reader changed/);
  assert.match(readFileSync(resolve(root, 'vite.config.ts'), 'utf8'), /waitForInitialData\(\)[\s\S]*waitForInitialData\(\)/, 'both builds use it');
});

test('the Vocabulary page shows its words as they arrive and loads only its own drawing', () => {
  assert.equal(existsSync(resolve(root, 'app/vocabulary/loading.tsx')), false, 'a loading screen hides the words until all of them have arrived');
  assert.match(readFileSync(resolve(root, 'app/vocabulary/page.tsx'), 'utf8'), /rel="preload" as="image" href="\/illustrations\/topic-shopping\.webp"/);
  assert.match(readFileSync(resolve(root, 'app/illustrated-ui.css'), 'utf8'), /\.vocab-page-heading \.topic-art-picture \{[^}]*topic-shopping\.webp/);
  assert.ok(statSync(resolve(root, 'public/illustrations/topic-shopping.webp')).size < 10_000);
});
