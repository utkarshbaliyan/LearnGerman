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
  assert.match(await home.text(), /href="\/account/);
  for (const path of ['/podcasts', '/stories', '/books', '/grammar', '/vocabulary', '/video-course', '/?view=review', '/stories.rsc', '/podcasts.rsc', '/video-course/pdf/a1-episode-1.pdf', '/course', '/practice', '/review']) {
    const response = await get(path);
    assert.equal(response.status, 307, path);
    assert.match(response.headers.get('cache-control') ?? '', /no-store/);
    const redirect = new URL(response.headers.get('location'), 'http://localhost');
    assert.equal(redirect.pathname, '/account', path);
    assert.equal(redirect.searchParams.get('next'), path.replace(/\.rsc$/, ''), path);
    await response.body?.cancel();
  }
}
