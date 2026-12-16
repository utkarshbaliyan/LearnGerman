import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { learningAuthFixture, memberHeaders } from './learning-auth-fixture.mjs';

test('only a verified bearer creates a protected page cookie, and logout expires it', async () => {
  const vite = await createServer({ configFile: false, resolve: { alias: { '@': process.cwd() } },
    server: { middlewareMode: true, ws: false, watch: null }, plugins: [learningAuthFixture] });
  try {
    const route = await vite.ssrLoadModule('/app/api/auth/learning/route.ts');
    const { hasLearningAccess } = await vite.ssrLoadModule('/app/lib/learning-access.ts');
    const { learningDestination } = await vite.ssrLoadModule('/app/lib/learning-path.ts');
    for (const value of ['//example.test', '/\\example.test', '/auth/confirm', '/admin', '/stories/../account', '/api/progress']) {
      assert.equal(learningDestination(value), null);
    }
    assert.equal(learningDestination('/podcasts/episode?start=1'), '/podcasts/episode?start=1');
    assert.equal(learningDestination('/?view=review'), '/?view=review');
    const post = headers => route.POST(new Request('https://leselaut.com/api/auth/learning', { method: 'POST', headers }));
    for (const headers of [{}, { cookie: 'll-access=fixture' }, { authorization: 'Bearer fake' }]) {
      const denied = await post(headers);
      assert.equal(denied.status, 401);
      assert.equal(denied.headers.get('set-cookie'), null);
    }
    const result = await post(memberHeaders);
    assert.equal(result.status, 204);
    assert.equal(result.headers.get('cache-control'), 'private, no-store');
    const cookie = result.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly; SameSite=Lax/);
    assert.ok(await hasLearningAccess(new Headers({ cookie: 'theme=dark; ' + cookie.split(';')[0] })));
    assert.equal(await hasLearningAccess(new Headers({ cookie: 'll-access=invalid' })), false);
    assert.match((await route.DELETE()).headers.get('set-cookie'), /Max-Age=0/);
  } finally { await vite.close(); }
});
