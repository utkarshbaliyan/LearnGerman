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
  assert.match(storyHtml, /<audio/, 'the first stories play for guests');
  assert.doesNotMatch(storyHtml, /Sign in to listen|data-guest-audio=|data-member-content=/);
  assert.match(storyHtml, /reading-prose-a1/);
  const lastFree = await get('/stories/reading-b2-03-v1');
  assert.match(await lastFree.text(), /<audio/, 'story 3 plays for guests');
  for (const path of ['/stories/reading-a1-04-v1', '/stories/reading-b2-04-v1']) {
    const locked = await get(path);
    assert.equal(locked.status, 200, path);
    const lockedHtml = await locked.text();
    assert.match(lockedHtml, /Sign in to listen/, path);
    assert.match(lockedHtml, /data-guest-audio=""/, path);
    assert.doesNotMatch(lockedHtml, /<audio|\/audio\/reading\/|\/media\/stories\//, path);
  }
  const book = await get('/books/a1/der-schluessel-im-blauen-korb');
  assert.equal(book.status, 200);
  assert.match(await book.text(), /class="book-chapters"/);
  for (const path of ['/video-course/a1/episode-0', '/video-course/a1/episode-1', '/video-course/a1/episode-2', '/video-course/a1/episode-9']) {
    const lesson = await get(path);
    assert.equal(lesson.status, 200, `public video lesson ${path}`);
    await lesson.body?.cancel();
  }
  for (const file of ['a1-first-week-starter-pack.pdf', 'a1-episode-1.pdf', 'a1-episode-2.pdf']) {
    const pdf = await get(`/video-course/pdf/${file}`);
    assert.equal(pdf.status, 200, `worksheet PDF must stay publicly downloadable: ${file}`);
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    assert.equal(pdf.headers.get('cache-control'), 'public, max-age=3600');
    await pdf.body?.cancel();
  }
  const podcast = await get('/podcasts/a1-karte-ab-10-euro-baeckerei');
  assert.equal(podcast.status, 200, 'published podcast companion is public');
  await podcast.body?.cancel();
  for (const path of ['/podcasts/a1-first-24-hours-germany', '/stories/a1-first-24-hours-germany']) {
    const retired = await get(path);
    assert.ok([301, 308].includes(retired.status), `retired podcast alias redirects permanently: ${path}`);
    assert.equal(new URL(retired.headers.get('location'), 'http://localhost').pathname, '/podcasts/a1-karte-ab-10-euro-baeckerei');
    await retired.body?.cancel();
  }
  for (const path of ['/books/a1/der-schluessel-im-blauen-korb/1', '/books/a1/der-schluessel-im-blauen-korb/1.rsc', '/stories/practice/reception-a1-01-v1', '/?view=review', '/practice', '/review']) {
    const response = await get(path);
    assert.equal(response.status, 307, path);
    assert.match(response.headers.get('cache-control') ?? '', /no-store/);
    const redirect = new URL(response.headers.get('location'), 'http://localhost');
    assert.equal(redirect.pathname, '/account', path);
    assert.equal(redirect.searchParams.get('next'), path.replace(/\.rsc$/, ''), path);
    await response.body?.cancel();
  }
}
