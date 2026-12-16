import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { createTrafficRecorder } from '../deploy/aws/traffic.mjs';
import { createTrafficStore } from '../deploy/aws/traffic-store.mjs';

test('same-origin browser signals reach only the separate aggregate', async () => {
  const vite = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false } });
  const store = createTrafficStore(':memory:');
  const recorder = createTrafficRecorder({ store });
  globalThis.__leselautTraffic = recorder;
  try {
    const { POST } = await vite.ssrLoadModule('/app/api/insights/route.ts');
    const signal = { event: 'visit', id: crypto.randomUUID(), source: 'Direct', member: false };
    const send = async (value = signal, headers = {}) => {
      const response = await POST(new Request('https://leselaut.com/api/insights', {
        method: 'POST', body: JSON.stringify(value),
        headers: { origin: 'https://leselaut.com', host: 'leselaut.com', 'user-agent': 'Mozilla/5.0',
          'content-type': 'application/json', ...headers },
      }));
      assert.match(response.headers.get('cache-control'), /no-store/);
      return response.status;
    };
    for (const h of [{ origin: 'https://example.org' }, { host: 'other' }, { dnt: '1' },
      { 'sec-gpc': '1' }, { 'sec-fetch-site': 'cross-site' }]) assert.equal(await send(signal, h), 403);
    for (const patch of [{ source: '__proto__' }, { id: 'bad' }, { member: 1 },
      { event: 'other' }, { event: 'signup' }, { email: 'extra' }]) {
      assert.equal(await send({ ...signal, ...patch }), 400);
    }
    assert.equal(await send('x'.repeat(300)), 413);
    assert.equal(await send(signal, { 'user-agent': 'Googlebot' }), 204);
    assert.equal(store.insights().today, 0);
    assert.equal(await send(), 204);
    assert.equal(await send({ ...signal, event: 'story' }), 204);
    const report = recorder.snapshot();
    assert.equal(report.insights.today, 1);
    assert.equal(report.insights.stories, 1);
    assert.ok(!JSON.stringify(report).includes(signal.id));
  } finally {
    delete globalThis.__leselautTraffic;
    store.close();
    await vite.close();
  }
});

test('forged forwarding prefixes cannot bypass per-minute limits', () => {
  let time = 0;
  const recorder = createTrafficRecorder({ now: () => time, store: { insight() {} } });
  const send = i => recorder.insight({}, new Headers({
    'user-agent': 'Mozilla/5.0', 'x-forwarded-for': i + ', 192.0.2.1, 192.0.2.2',
  }));
  for (let i = 0; i < 120; i++) assert.equal(send(i), 204);
  assert.equal(send(121), 429);
  time += 60000;
  assert.equal(send(122), 204);
});
