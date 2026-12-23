import assert from 'node:assert/strict';
import test from 'node:test';
import http, { createServer } from 'node:http';
import {
  classify,
  clientAddress,
  createTrafficRecorder,
  installTrafficRecorder,
  isBotAgent,
  isInternalPath,
  isPrefetchRequest,
  isProbePath,
  normalisePath,
  sectionForPath,
} from '../deploy/aws/traffic.mjs';

const browser = 'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Safari/605.1.15';

test('live traffic counts real visitors, pages, sections and errors without storing addresses or query strings', () => {
  let clock = Date.UTC(2026, 10, 16, 8, 0, 30);
  const recorder = createTrafficRecorder({ now: () => clock });
  recorder.record({ url: '/stories?token=secret', status: 200, durationMs: 40, address: '203.0.113.5', userAgent: browser });
  recorder.record({ url: '/stories.rsc', status: 200, durationMs: 60, address: '203.0.113.5', userAgent: browser });
  recorder.record({ url: '/books/a1/x/1', status: 200, durationMs: 1500, address: '198.51.100.7', userAgent: browser });
  recorder.record({ url: '/api/progress', method: 'POST', status: 503, durationMs: 20, address: '198.51.100.7', userAgent: browser });
  recorder.record({ url: '/audio/books/p001.webm', status: 206, durationMs: 5, address: '198.51.100.7', userAgent: browser });
  recorder.record({ url: '/', status: 200, durationMs: 5, address: '192.0.2.1', userAgent: 'Googlebot/2.1' });
  recorder.record({ url: '/api/health', status: 200, durationMs: 1, address: '127.0.0.1', userAgent: 'curl/8' });
  recorder.record({ url: '/api/admin/live', status: 200, durationMs: 2, address: '203.0.113.99', userAgent: browser });
  clock += 20_000;
  const snapshot = recorder.snapshot();
  assert.equal(snapshot.activeVisitors.last5, 2);
  assert.equal(snapshot.last5.requests, 6);
  assert.equal(snapshot.last5.pages, 3, 'only real non-bot 2xx GET page views count');
  assert.equal(snapshot.last5.api, 1);
  assert.equal(snapshot.last5.bots, 1);
  assert.equal(snapshot.last5.errors5xx, 1);
  assert.equal(snapshot.last5.slow, 1);
  assert.deepEqual(snapshot.topPages[0], { path: '/stories', views: 2, section: 'Stories', share: 66.7 });
  assert.deepEqual(snapshot.topPages[1], { path: '/books/a1/x/1', views: 1, section: 'Books', share: 33.3 });
  assert.deepEqual(snapshot.sections, [
    { section: 'Stories', views: 2, share: 66.7 },
    { section: 'Books', views: 1, share: 33.3 },
  ]);
  assert.equal(snapshot.series.length, 60);
  assert.equal(snapshot.series.at(-1).requests, 6);
  assert.equal(snapshot.series.at(-1).pages, 3);
  assert.equal(snapshot.recent.length, 5, 'static assets and ignored endpoints are excluded from the request list');
  const serialised = JSON.stringify(snapshot);
  assert.doesNotMatch(serialised, /203\.0\.113\.5|198\.51\.100\.7|secret|token=/);
  assert.doesNotMatch(serialised, /\/api\/health|\/api\/admin\/live/);
});

test('probes, 404s, HEAD requests, prefetches and /admin hits do not inflate real visitors or top pages', () => {
  let clock = Date.UTC(2026, 10, 27, 10, 0, 0);
  const recorder = createTrafficRecorder({ now: () => clock });
  // Real user hits grammar
  recorder.record({ url: '/grammar', status: 200, durationMs: 20, address: '203.0.113.10', userAgent: browser });
  // Scanner with a spoofed browser User-Agent hits WordPress & .env
  recorder.record({ url: '/wp-admin/install.php', status: 404, durationMs: 3, address: '198.51.100.40', userAgent: browser });
  recorder.record({ url: '/.env', status: 404, durationMs: 2, address: '198.51.100.41', userAgent: browser });
  // Random 404 page and HEAD ping
  recorder.record({ url: '/does-not-exist', status: 404, durationMs: 4, address: '198.51.100.42', userAgent: browser });
  recorder.record({ url: '/', method: 'HEAD', status: 200, durationMs: 2, address: '198.51.100.43', userAgent: browser });
  // Owner viewing /admin/live & auth callback
  recorder.record({ url: '/admin/live', status: 200, durationMs: 10, address: '198.51.100.44', userAgent: browser });
  recorder.record({ url: '/auth/confirm', status: 200, durationMs: 10, address: '198.51.100.44', userAgent: browser });
  // Background prefetch
  recorder.record({ url: '/books/a1/der-schluessel-im-blauen-korb.rsc', status: 200, durationMs: 8, address: '203.0.113.10', userAgent: browser, prefetch: true });

  const snapshot = recorder.snapshot();
  assert.equal(snapshot.activeVisitors.last5, 1, 'only the real learner counts as an active visitor');
  assert.equal(snapshot.lastHour.pages, 1);
  assert.equal(snapshot.lastHour.probes, 2);
  assert.equal(snapshot.lastHour.bots, 2);
  assert.equal(snapshot.lastHour.errors4xx, 3);
  assert.deepEqual(snapshot.topPages, [{ path: '/grammar', views: 1, section: 'Grammar', share: 100 }]);
  assert.deepEqual(snapshot.sections, [{ section: 'Grammar', views: 1, share: 100 }]);
  assert.equal(snapshot.recent.filter(row => row.real).length, 1);
  assert.equal(snapshot.recent.filter(row => row.probe).length, 2);
});

test('visitors expire after 30/60 minutes and old minutes leave the hourly window', () => {
  let clock = Date.UTC(2026, 10, 16, 8, 0, 0);
  const recorder = createTrafficRecorder({ now: () => clock });
  recorder.record({ url: '/', address: 'a', userAgent: browser });
  clock += 31 * 60_000;
  recorder.record({ url: '/', address: 'b', userAgent: browser });
  let snapshot = recorder.snapshot();
  assert.equal(snapshot.activeVisitors.last30, 1);
  assert.equal(snapshot.activeVisitors.last60, 2);
  assert.equal(snapshot.lastHour.requests, 2);
  clock += 61 * 60_000;
  snapshot = recorder.snapshot();
  assert.equal(snapshot.lastHour.requests, 0);
  assert.equal(snapshot.activeVisitors.last30, 0);
  assert.equal(snapshot.activeVisitors.last60, 0);
});

test('path helpers normalise, classify, detect probes/prefetches and group sections', () => {
  assert.equal(normalisePath('/a?b=1#c'), '/a');
  assert.equal(normalisePath('/stories/b1.rsc?_rsc=abc'), '/stories/b1');
  assert.equal(normalisePath('/.rsc'), '/');
  assert.equal(normalisePath('/grammar/'), '/grammar');
  assert.equal(classify('/api/health'), 'ignored');
  assert.equal(classify('/api/admin/live'), 'ignored');
  assert.equal(classify('/api/account'), 'api');
  assert.equal(classify('/assets/app-1.js'), 'asset');
  assert.equal(classify('/stories/reading-a1-01-v1'), 'page');
  assert.equal(classify('/stories/b1', { prefetch: true }), 'prefetch');
  assert.equal(isProbePath('/wp-admin/install.php'), true);
  assert.equal(isProbePath('/.env'), true);
  assert.equal(isProbePath('/xmlrpc.php'), true);
  assert.equal(isProbePath('/grammar'), false);
  assert.equal(isInternalPath('/admin/live'), true);
  assert.equal(isInternalPath('/auth/confirm'), true);
  assert.equal(isInternalPath('/stories'), false);
  assert.equal(isBotAgent('AhrefsBot/7.0'), true);
  assert.equal(isBotAgent('GPTBot/1.0'), true);
  assert.equal(isBotAgent(browser), false);
  assert.equal(isPrefetchRequest({ 'sec-purpose': 'prefetch' }), true);
  assert.equal(isPrefetchRequest({ 'next-router-prefetch': '1' }), true);
  assert.equal(isPrefetchRequest({ accept: 'text/html' }), false);
  assert.equal(sectionForPath('/'), 'Home');
  assert.equal(sectionForPath('/stories/reading-a1-01-v1.rsc'), 'Stories');
  assert.equal(sectionForPath('/books/a1/der-schluessel-im-blauen-korb'), 'Books');
  assert.equal(sectionForPath('/grammar/lessons/dative-case-basics'), 'Grammar');
  assert.equal(sectionForPath('/maps'), 'Grammar');
  assert.equal(sectionForPath('/vocabulary/a1'), 'Vocabulary');
  assert.equal(sectionForPath('/review'), 'Practice & review');
});

test('installed recorder wraps the named node:http createServer import used by Vinext', async () => {
  const original = http.createServer;
  try {
    installTrafficRecorder(http, createTrafficRecorder());
    const server = createServer((request, response) => { response.statusCode = request.url === '/missing' ? 404 : 200; response.end('ok'); });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    for (const [path, extraHeaders] of [
      ['/', {}],
      ['/stories.rsc?x=1', { rsc: '1' }],
      ['/books.rsc', { 'next-router-prefetch': '1' }],
      ['/missing', {}],
    ]) {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, {
        headers: { 'user-agent': browser, 'x-forwarded-for': '203.0.113.9, 10.0.0.1', ...extraHeaders },
      });
      await response.text();
    }
    await new Promise(resolve => setTimeout(resolve, 20));
    await new Promise(resolve => server.close(resolve));
    const snapshot = globalThis.__leselautTraffic.snapshot();
    assert.equal(snapshot.last5.requests, 4);
    assert.equal(snapshot.last5.pages, 2, 'prefetch and 404 do not count as real page views');
    assert.equal(snapshot.last5.errors4xx, 1);
    assert.equal(snapshot.activeVisitors.last5, 1);
    assert.deepEqual(snapshot.recent.map(entry => entry.path), ['/missing', '/stories', '/']);
    assert.equal(snapshot.recent.find(entry => entry.path === '/stories').rsc, true);
  } finally {
    http.createServer = original;
    delete globalThis.__leselautTraffic;
  }
});

test('traffic history keeps daily counts, cleans legacy .rsc/probe rows, groups sections and deletes old visitor hashes', async () => {
  const { createTrafficStore, trafficDay } = await import('../deploy/aws/traffic-store.mjs');
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { DatabaseSync } = await import('node:sqlite');
  const file = join(mkdtempSync(join(tmpdir(), 'leselaut-traffic-')), 'traffic.sqlite');
  let clock = Date.UTC(2026, 10, 10, 6, 0, 0);
  const store = createTrafficStore(file, { now: () => clock });
  const visit = (address, path = '/stories', extra = {}) => store.add({ time: clock, kind: 'page', method: 'GET', status: 200, bot: false, address, userAgent: 'Safari', path, ...extra });
  visit('203.0.113.1'); visit('203.0.113.1', '/books'); visit('203.0.113.2');
  store.add({ time: clock, kind: 'page', status: 200, bot: true, address: '192.0.2.9', userAgent: 'Googlebot', path: '/' });
  store.add({ time: clock, kind: 'page', status: 404, bot: false, address: '198.51.100.8', userAgent: 'Safari', path: '/wp-admin/install.php' });
  store.add({ time: clock, kind: 'api', status: 503, bot: false, address: '203.0.113.2', userAgent: 'Safari', path: '/api/progress' });
  store.flush();
  store.close();

  // Seed legacy pre-update page rows directly to confirm history() cleans & merges them on read.
  const seedDb = new DatabaseSync(file);
  seedDb.prepare('INSERT INTO traffic_daily_pages(day, path, views) VALUES (?, ?, ?)').run('2026-11-10', '/stories.rsc', 2);
  seedDb.prepare('INSERT INTO traffic_daily_pages(day, path, views) VALUES (?, ?, ?)').run('2026-11-10', '/wp-admin/install.php', 99);
  seedDb.prepare('INSERT INTO traffic_daily_pages(day, path, views) VALUES (?, ?, ?)').run('2026-11-10', '/admin/live', 15);
  seedDb.close();

  // Same visitor again later that day (after a "restart") is not double counted.
  const reopened = createTrafficStore(file, { now: () => clock });
  reopened.add({ time: clock, kind: 'page', status: 200, bot: false, address: '203.0.113.1', userAgent: 'Safari', path: '/stories' });
  clock += 3 * 86_400_000;
  reopened.add({ time: clock, kind: 'page', status: 200, bot: false, address: '203.0.113.1', userAgent: 'Safari', path: '/' });
  const history = reopened.history(30);
  assert.equal(history.series.length, 30);
  assert.equal(history.to, trafficDay(clock));
  const first = history.series.find(day => day.day === '2026-11-10');
  assert.deepEqual(
    { visitors: first.visitors, pageviews: first.pageviews, errors5xx: first.errors5xx, bots: first.bots },
    { visitors: 2, pageviews: 4, errors5xx: 1, bots: 2 },
  );
  assert.equal(history.totals.visitorDays, 3);
  assert.equal(history.totals.activeDays, 2);
  assert.deepEqual(history.totals.peakDay, { day: '2026-11-10', visitors: 2 });
  // /stories (3 new) + /stories.rsc (2 legacy) = 5; /wp-admin/install.php and /admin/live filtered out
  assert.deepEqual(history.topPages.map(p => [p.path, p.views]), [
    ['/stories', 5],
    ['/', 1],
    ['/books', 1],
  ]);
  assert.deepEqual(history.sections.map(s => [s.section, s.views]), [
    ['Stories', 5],
    ['Books', 1],
    ['Home', 1],
  ]);
  assert.equal(history.totals.cleanPageviews, 7);
  reopened.close();
  const db = new DatabaseSync(file);
  assert.deepEqual(db.prepare('SELECT DISTINCT day FROM traffic_day_visitors').all().map(row => row.day), ['2026-11-13'], 'hashes older than yesterday are deleted');
  assert.deepEqual(db.prepare('SELECT day FROM traffic_salts').all().map(row => row.day), ['2026-11-13']);
  const everything = JSON.stringify(db.prepare('SELECT * FROM traffic_daily').all()) + JSON.stringify(db.prepare('SELECT * FROM traffic_day_visitors').all());
  assert.doesNotMatch(everything, /203\.0\.113|Safari/);
  db.close();
});

test('day boundaries follow India time', async () => {
  const { trafficDay } = await import('../deploy/aws/traffic-store.mjs');
  assert.equal(trafficDay(Date.UTC(2026, 10, 15, 18, 29)), '2026-11-15');
  assert.equal(trafficDay(Date.UTC(2026, 10, 15, 18, 31)), '2026-11-16');
});

test('recorder passes non-prefetch requests to the history store and exposes history', () => {
  const added = [];
  const recorder = createTrafficRecorder({ store: { add: value => added.push(value), history: days => ({ days }) } });
  recorder.record({ url: '/stories?x=1', status: 200, address: 'a', userAgent: 'Safari' });
  recorder.record({ url: '/books.rsc', status: 200, address: 'a', userAgent: 'Safari', prefetch: true });
  recorder.record({ url: '/api/health', status: 200, address: 'a', userAgent: 'curl' });
  assert.equal(added.length, 1);
  assert.equal(added[0].path, '/stories');
  assert.deepEqual(recorder.history(30), { days: 30 });
  assert.equal(createTrafficRecorder().history(30), null);
  assert.equal(createTrafficRecorder().snapshot().daily, undefined);
});

test('live snapshot includes end-of-day daily user totals from the traffic store', async () => {
  const { createTrafficStore } = await import('../deploy/aws/traffic-store.mjs');
  let clock = Date.UTC(2026, 10, 14, 12, 0, 0); // 2026-11-14 17:30 IST
  const store = createTrafficStore(':memory:', { now: () => clock });
  const recorder = createTrafficRecorder({ now: () => clock, store });
  try {
    // Day 1 (2026-11-14): 2 unique real users + 1 bot
    recorder.record({ url: '/stories', status: 200, address: '203.0.113.10', userAgent: browser });
    recorder.record({ url: '/grammar', status: 200, address: '203.0.113.10', userAgent: browser });
    recorder.record({ url: '/books', status: 200, address: '203.0.113.11', userAgent: browser });
    recorder.record({ url: '/', status: 200, address: '192.0.2.5', userAgent: 'Googlebot/2.1' });

    // Day 2 (2026-11-15): 1 real user
    clock += 86_400_000;
    recorder.record({ url: '/vocabulary', status: 200, address: '203.0.113.12', userAgent: browser });

    const snapshot = recorder.snapshot();
    assert.ok(snapshot.daily, 'snapshot includes daily summary when store is attached');
    assert.equal(snapshot.daily.days, 14);
    assert.equal(snapshot.daily.today, '2026-11-15');
    assert.equal(snapshot.daily.series.length, 14);
    const yesterday = snapshot.daily.series.find(row => row.day === '2026-11-14');
    const today = snapshot.daily.series.find(row => row.day === '2026-11-15');
    assert.deepEqual(
      { visitors: yesterday.visitors, pageviews: yesterday.pageviews, bots: yesterday.bots },
      { visitors: 2, pageviews: 3, bots: 1 },
    );
    assert.deepEqual(
      { visitors: today.visitors, pageviews: today.pageviews, bots: today.bots },
      { visitors: 1, pageviews: 1, bots: 0 },
    );
  } finally {
    store.close();
  }
});

test('clientAddress uses the CloudFront-appended hop and ignores spoofed leftmost X-Forwarded-For values', async () => {
  assert.equal(clientAddress({ 'x-forwarded-for': '1.1.1.1, 203.0.113.9, 10.0.0.1' }, '127.0.0.1'), '203.0.113.9');
  assert.equal(clientAddress({ 'x-forwarded-for': '2.2.2.2, 3.3.3.3, 203.0.113.9, 10.0.0.1' }, '127.0.0.1'), '203.0.113.9');
  assert.equal(clientAddress({ 'x-forwarded-for': '203.0.113.9, 10.0.0.1' }, '127.0.0.1'), '203.0.113.9');
  assert.equal(clientAddress({ 'x-forwarded-for': '203.0.113.9' }, '127.0.0.1'), '203.0.113.9');
  assert.equal(clientAddress({}, '127.0.0.1'), '127.0.0.1');

  const original = http.createServer;
  try {
    installTrafficRecorder(http, createTrafficRecorder());
    const server = createServer((_request, response) => { response.statusCode = 200; response.end('ok'); });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    for (const spoof of ['198.51.100.1', '198.51.100.2', '198.51.100.3']) {
      const response = await fetch(`http://127.0.0.1:${port}/stories`, {
        headers: { 'user-agent': browser, 'x-forwarded-for': `${spoof}, 203.0.113.9, 10.0.0.1` },
      });
      await response.text();
    }
    await new Promise(resolve => setTimeout(resolve, 20));
    await new Promise(resolve => server.close(resolve));
    assert.equal(globalThis.__leselautTraffic.snapshot().activeVisitors.last5, 1);
  } finally {
    http.createServer = original;
    delete globalThis.__leselautTraffic;
  }
});

test('disableLinkAutoPrefetch plugin disables Vinext viewport prefetching cleanly', async () => {
  const { readFileSync } = await import('node:fs');
  const { disableLinkAutoPrefetch } = await import('../build/link-prefetch-vite-plugin.ts');
  const plugin = disableLinkAutoPrefetch();
  const shimPath = 'node_modules/vinext/dist/shims/link-prefetch.js';
  const original = readFileSync(shimPath, 'utf8');
  const result = plugin.transform(original, `/repo/${shimPath}`);
  assert.ok(result && typeof result.code === 'string');
  assert.match(result.code, /function canLinkPrefetch\(\) \{\s*return false;\s*\}/);
});

test('browser estimates require activated HTML navigations and preserve first daily source separately from account sync', async () => {
  const { createTrafficStore } = await import('../deploy/aws/traffic-store.mjs');
  let clock = Date.parse('2026-12-12T17:00:00Z');
  const now = () => clock;
  const store = createTrafficStore(':memory:', { now });
  const recorder = createTrafficRecorder({ store, now });
  const headers = { 'sec-fetch-user': '?1', 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document', referer: 'https://www.google.de/search?q=private' };
  const visit = { url: '/stories', address: 'a', userAgent: 'Mozilla/5.0', headers, contentType: 'text/html; charset=utf-8' };
  try {
    for (const change of [{ headers: {} }, { headers: { ...headers, 'sec-fetch-dest': 'iframe' } }, { contentType: 'application/json' }, { url: '/api/progress' }, { url: '/admin/live' }, { url: '/stories.rsc' }, { status: 404 }, { userAgent: 'Googlebot' }, { prefetch: true }]) {
      recorder.record({ ...visit, ...change });
    }
    assert.equal(recorder.snapshot().browserLast5, 0);
    assert.equal(recorder.history(2).series.at(-1).metrics.browsers, 0);
    recorder.record(visit);
    recorder.progress('private-account');
    store.flush();
    recorder.record({ ...visit, headers: { ...headers, referer: '' } });
    recorder.record({ ...visit, address: 'b', headers: { ...headers, referer: 'https://google.com.example.org/private' } });
    recorder.progress('private-account');
    const rows = recorder.history(2).series;
    assert.equal(rows[0].metrics, null);
    assert.deepEqual(rows[1].metrics, { browsers: 2, syncing: 1, sources: { Google: 1, 'Other referral': 1 } });
    assert.equal(recorder.snapshot().browserLast5, 2);
    assert.doesNotMatch(JSON.stringify(recorder.snapshot()), /private/);
    clock += 2 * 3600000;
    assert.equal(recorder.snapshot().browserLast5, 0);
    recorder.record(visit);
    assert.deepEqual(recorder.history(2).series[1].metrics, { browsers: 1, syncing: 0, sources: { Google: 1 } });
  } finally { store.close(); }
});

test('Vinext-style writeHead HTML is counted through the HTTP wrapper', async () => {
  const recorder = createTrafficRecorder();
  const isolatedHttp = { createServer: http.createServer };
  installTrafficRecorder(isolatedHttp, recorder);
  const server = isolatedHttp.createServer((_request, response) => {
    response.writeHead(200, 'OK', { 'Content-Type': 'text/html; charset=utf-8' });
    response.end('ok');
  });
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    await new Promise((resolve, reject) => {
      http.get({ hostname: '127.0.0.1', port: server.address().port, headers: {
        'user-agent': browser, 'sec-fetch-user': '?1', 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document',
      } }, response => {
        response.resume();
        response.once('end', resolve);
      }).on('error', reject);
    });
    assert.equal(recorder.snapshot().browserLast5, 1);
  } finally {
    server.close();
    delete globalThis.__leselautTraffic;
  }
});

test('Safari fallback counts direct document loads only and requires matching browser metadata', () => {
  const agent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15';
  const headers = { 'user-agent': agent, 'sec-fetch-site': 'none', 'sec-fetch-dest': 'document', 'sec-fetch-mode': 'navigate', accept: 'text/html,application/xhtml+xml' };
  const recorder = createTrafficRecorder();
  const visit = { url: '/stories', contentType: 'text/html', userAgent: agent, headers };
  for (const change of [{ accept: '*/*' }, { 'sec-fetch-mode': 'cors' }, { 'sec-fetch-dest': 'iframe' }, { 'sec-fetch-user': '?0' }, { 'sec-fetch-site': 'cross-site' }, { referer: 'https://example.org' }, { 'user-agent': agent + ' CriOS/120' }, { 'user-agent': 'Mozilla/5.0' }]) {
    recorder.record({ ...visit, headers: { ...headers, ...change } });
  }
  for (const change of [{ prefetch: true }, { rsc: true }, { status: 301 }, { method: 'HEAD' }, { url: '/api/progress' }, { url: '/admin/live' }]) recorder.record({ ...visit, ...change });
  assert.equal(recorder.snapshot().browserLast5, 0);
  recorder.record(visit);
  recorder.record(visit);
  assert.equal(recorder.snapshot().browserLast5, 1);
});

test('successful API calls are activity, not visitors, and the daily browser token deduplicates networks', async () => {
  const { createTrafficStore } = await import('../deploy/aws/traffic-store.mjs');
  const clock = Date.UTC(2026, 11, 18, 8, 0, 0);
  const store = createTrafficStore(':memory:', { now: () => clock });
  const recorder = createTrafficRecorder({ now: () => clock, store });
  try {
    // API syncs and health/config calls alone must never look like visitors.
    recorder.record({ url: '/api/progress', method: 'GET', status: 200, address: '203.0.113.5', userAgent: browser });
    recorder.record({ url: '/api/learning/overview', method: 'GET', status: 200, address: '203.0.113.5', userAgent: browser });
    recorder.record({ url: '/stories', status: 200, address: '203.0.113.5', userAgent: browser });
    assert.equal(recorder.snapshot().activeVisitors.last5, 1, 'only the page view counted');

    // Same anonymous daily browser across two networks is one browser; a
    // second browser on a shared network is two.
    recorder.record({ url: '/stories', status: 200, address: '198.51.100.1', userAgent: browser, visitorId: 'browser-token-one-123456' });
    recorder.record({ url: '/books', status: 200, address: '198.51.100.2', userAgent: browser, visitorId: 'browser-token-one-123456' });
    recorder.record({ url: '/grammar', status: 200, address: '198.51.100.1', userAgent: browser, visitorId: 'browser-token-two-123456' });
    const today = recorder.history(1).series.at(-1);
    assert.equal(today.visitors, 3, 'one fallback network visitor plus two cookie browsers');
    assert.equal(today.pageviews, 4);
    assert.equal(recorder.snapshot().activeVisitors.last5, 3);
  } finally {
    store.close();
  }
});

test('HTTP wrapper issues a short-lived HttpOnly daily cookie for page loads and reuses it', async () => {
  const recorder = createTrafficRecorder();
  const isolatedHttp = { createServer: http.createServer };
  installTrafficRecorder(isolatedHttp, recorder);
  const server = isolatedHttp.createServer((_request, response) => {
    response.writeHead(200, 'OK', { 'Content-Type': 'text/html; charset=utf-8' });
    response.end('ok');
  });
  const request = ({ path, address, cookie }) => new Promise((resolve, reject) => {
    http.get({
      hostname: '127.0.0.1',
      port: server.address().port,
      path,
      headers: {
        'user-agent': browser,
        'x-forwarded-for': `${address}, 10.0.0.1`,
        ...(cookie ? { cookie } : {}),
      },
    }, response => {
      response.resume();
      response.once('end', () => resolve({ setCookie: response.headers['set-cookie'] }));
    }).on('error', reject);
  });
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const first = await request({ path: '/stories', address: '203.0.113.10' });
    assert.equal(first.setCookie?.length, 1);
    assert.match(first.setCookie[0], /^__Host-leselaut-traffic=[A-Za-z0-9_-]{24,}; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax$/);
    const cookie = first.setCookie[0].split(';')[0];
    // Same cookie on a different network counts once; the cookie itself is issued once.
    const second = await request({ path: '/books', address: '203.0.113.11', cookie });
    assert.equal(second.setCookie, undefined);
    const third = await request({ path: '/grammar', address: '203.0.113.12' });
    assert.ok(third.setCookie);
    const api = await new Promise((resolve, reject) => {
      http.get({ hostname: '127.0.0.1', port: server.address().port, path: '/api/health', headers: { 'user-agent': browser } }, response => {
        response.resume(); response.once('end', () => resolve(response.headers['set-cookie']));
      }).on('error', reject);
    });
    assert.equal(api, undefined, 'API responses never receive a visitor cookie');
    assert.equal(recorder.snapshot().activeVisitors.last5, 2);
    assert.equal(recorder.snapshot().last5.pages, 3);
  } finally {
    await new Promise(resolve => server.close(resolve));
    delete globalThis.__leselautTraffic;
  }
});

test('daily store hashes the browser token instead of storing it or the network address', async () => {
  const { createTrafficStore } = await import('../deploy/aws/traffic-store.mjs');
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { DatabaseSync } = await import('node:sqlite');
  const file = join(mkdtempSync(join(tmpdir(), 'leselaut-traffic-cookie-')), 'traffic.sqlite');
  const clock = Date.UTC(2026, 11, 18, 8, 0, 0);
  const store = createTrafficStore(file, { now: () => clock });
  const page = extra => store.add({ time: clock, kind: 'page', method: 'GET', status: 200, bot: false, path: '/stories', ...extra });
  page({ address: '198.51.100.1', userAgent: 'Safari', visitorId: 'browser-token-one-123456' });
  page({ address: '198.51.100.2', userAgent: 'Safari', visitorId: 'browser-token-one-123456' });
  page({ address: '198.51.100.1', userAgent: 'Safari', visitorId: 'browser-token-two-123456' });
  store.add({ time: clock, kind: 'api', method: 'GET', status: 200, bot: false, path: '/api/progress', address: '203.0.113.9', userAgent: 'Safari', visitorId: 'browser-token-three-123456' });
  store.flush();
  store.close();
  const history = createTrafficStore(file, { now: () => clock });
  assert.equal(history.history(1).series.at(-1).visitors, 2);
  history.close();
  const db = new DatabaseSync(file);
  const raw = JSON.stringify(db.prepare('SELECT * FROM traffic_day_visitors').all());
  assert.doesNotMatch(raw, /browser-token|198\.51\.100|Safari/);
  db.close();
});
