import assert from 'node:assert/strict';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';

const issuer = 'https://npnzojbbwwdtujuurkmx.supabase.co/auth/v1';

// The private key stays local to the test process. Standalone only needs the public key.
export async function createMember() {
  const { publicKey, privateKey } = await generateKeyPair('ES256');
  const kid = 'local-member';
  const jwks = { keys: [{ ...await exportJWK(publicKey), kid }] };
  const token = await new SignJWT({ role: 'authenticated', email: 'learner@example.test' })
    .setProtectedHeader({ alg: 'ES256', kid })
    .setIssuer(issuer).setAudience('authenticated').setSubject('local-member')
    .setIssuedAt().setExpirationTime('15m').sign(privateKey);
  return { cookie: `ll-access=${token}`, jwks };
}

export function useLocalKeys(jwks) {
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url === `${issuer}/.well-known/jwks.json`) return Response.json(jwks);
    return original(input, init);
  };
  return () => { globalThis.fetch = original; };
}

// Loaded via --import only for the disposable standalone smoke server.
if (process.env.LESELAUT_TEST_JWKS) useLocalKeys(JSON.parse(process.env.LESELAUT_TEST_JWKS));

export async function checkGuestAccess(get) {
  const home = await get('/');
  assert.equal(home.status, 200, 'public landing page');
  const html = await home.text();
  for (const path of ['/stories', '/books', '/podcasts', '/video-course', '/vocabulary', '/grammar']) {
    assert.ok(html.includes(`href="${path}"`), path);
    const response = await get(path);
    assert.equal(response.status, 200, `public catalog ${path}`);
    await response.body?.cancel();
  }
  assert.match(html, /Pick your level/);
  assert.match(html, /Explore German resources/);
  assert.match(html, /class="home-format-card"/);
  for (const level of ['a1', 'a2', 'b1', 'b2']) assert.ok(html.includes(`href="/stories/${level}"`), level);
  const story = await get('/stories/reading-a1-01-v1');
  assert.equal(story.status, 200);
  assert.match(story.headers.get('cache-control') ?? '', /no-store/);
  const storyHtml = await story.text();
  assert.match(storyHtml, /Sign in to listen/);
  assert.match(storyHtml, /reading-prose-a1/);
  assert.doesNotMatch(storyHtml, /<audio|\/audio\/reading\//);
  const book = await get('/books/a1/der-schluessel-im-blauen-korb');
  assert.equal(book.status, 200);
  assert.match(await book.text(), /class="book-chapters"/);
  const starterPdf = await get('/video-course/pdf/a1-first-week-starter-pack.pdf');
  assert.equal(starterPdf.status, 200, 'first-week starter PDF must stay publicly downloadable');
  assert.equal(starterPdf.headers.get('content-type'), 'application/pdf');
  await starterPdf.body?.cancel();
  for (const path of ['/books/a1/der-schluessel-im-blauen-korb/1', '/books/a1/der-schluessel-im-blauen-korb/1.rsc', '/stories/practice/reception-a1-01-v1', '/video-course/a1/episode-1', '/?view=review', '/video-course/pdf/a1-episode-1.pdf', '/practice', '/review']) {
    const response = await get(path);
    assert.equal(response.status, 307, path);
    assert.match(response.headers.get('cache-control') ?? '', /no-store/);
    const redirect = new URL(response.headers.get('location'), 'http://localhost');
    assert.equal(redirect.pathname, '/account', path);
    assert.equal(redirect.searchParams.get('next'), path.replace(/\.rsc$/, ''), path);
    await response.body?.cancel();
  }
}
