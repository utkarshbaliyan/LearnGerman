import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { classify, createTrafficStore } from '../deploy/aws/traffic-store.mjs';

const start = Date.parse('2026-12-15T18:30:00Z');
const day = 86400000;
const first = { id: randomUUID(), event: 'visit', member: false, source: 'Google' };

test('IST browser totals, first source, signup deduplication and overlapping activity', t => {
  let time = start - 1;
  const store = createTrafficStore(':memory:', { now: () => time });
  t.after(() => store.close());
  assert.equal(classify('/api/insights?x=1'), 'ignored');
  store.insight(first);
  time++;
  const returning = { ...first, source: 'Internal', member: true };
  for (const event of ['visit', 'signup', 'signup', 'story', 'practice', 'active', 'visit', 'active']) {
    store.insight({ ...returning, event });
  }
  time += 15000;
  store.insight({ ...returning, event: 'active' });
  store.insight({ ...first, id: randomUUID(), source: 'Instagram' });
  assert.deepEqual(store.insights(), {
    today: 2, week: 2, month: 2, fresh: 1, guests: 1, members: 1,
    seconds: 30, stories: 1, practice: 1, signups: 1,
    sources: { Google: 1, Instagram: 1 },
    retention: [1, 7, 30].map(day => ({ day, eligible: 0, returned: 0 })),
  });
});

test('distinct windows, completed exact return days and rolling expiration', t => {
  let time = start;
  const store = createTrafficStore(':memory:', { now: () => time });
  t.after(() => store.close());
  store.insight(first);
  store.insight({ ...first, id: randomUUID() });
  for (const n of [1, 7, 30]) {
    time = start + n * day;
    store.insight(first);
    assert.equal(store.insights().retention.find(r => r.day === n).eligible, 0);
    time += day;
    assert.deepEqual(store.insights().retention.find(r => r.day === n), { day: n, eligible: 2, returned: 1 });
    if (n === 7) assert.equal(store.insights().week, 1);
  }
  assert.equal(store.insights().month, 1);
  assert.deepEqual(store.insights().sources, {});
  time = start + day * 32;
  assert.equal(store.insights().retention[0].eligible, 0);
  time = start + day * 120;
  store.flush();
  store.insight(first);
  assert.equal(store.insights().fresh, 1);
});
