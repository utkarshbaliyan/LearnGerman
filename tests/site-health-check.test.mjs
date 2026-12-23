import test from 'node:test';
import assert from 'node:assert/strict';
import { extractAudioSources, runSiteHealthCheck } from '../scripts/site-health-check.mjs';

test('extractAudioSources parses compatible MP4 and fallback WebM source tags in order', () => {
  const html = `<div class="book-page-audio"><audio playsInline preload="metadata"><source src="/media/books/compatible/der-schluessel-im-blauen-korb-p001-1a6ad65abb64-aac48-0123456789ab.m4a" type="audio/mp4"/><source src="/audio/books/der-schluessel-im-blauen-korb/p001.webm" type="audio/webm"/></audio></div>`;
  assert.deepEqual(extractAudioSources(html), [
    { src: '/media/books/compatible/der-schluessel-im-blauen-korb-p001-1a6ad65abb64-aac48-0123456789ab.m4a', type: 'audio/mp4' },
    { src: '/audio/books/der-schluessel-im-blauen-korb/p001.webm', type: 'audio/webm' },
  ]);
  assert.deepEqual(extractAudioSources('<div>no audio</div>'), []);
});

test('runSiteHealthCheck verifies all groups and flags missing Safari MP4 book audio', async () => {
  const mp4Bytes = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(6000, 1)]);
  const webmBytes = Buffer.concat([Buffer.from('1a45dfa3', 'hex'), Buffer.alloc(6000, 2)]);
  const mp3Bytes = Buffer.alloc(6000, 3);
  const sha = 'a'.repeat(40);

  function sliceResponse(bytes, contentType, method, rangeHeader) {
    const baseHeaders = { 'content-type': contentType, 'accept-ranges': 'bytes' };
    if (method === 'HEAD') {
      return new Response(null, { status: 200, headers: { ...baseHeaders, 'content-length': String(bytes.length) } });
    }
    if (rangeHeader) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
      let start = 0;
      let end = bytes.length - 1;
      if (m && !m[1] && m[2]) {
        start = Math.max(0, bytes.length - Number(m[2]));
      } else if (m) {
        start = Number(m[1]);
        end = m[2] ? Math.min(Number(m[2]), bytes.length - 1) : bytes.length - 1;
      }
      const chunk = bytes.subarray(start, end + 1);
      return new Response(chunk, {
        status: 206,
        headers: { ...baseHeaders, 'content-length': String(chunk.length), 'content-range': `bytes ${start}-${end}/${bytes.length}` },
      });
    }
    return new Response(bytes, { status: 200, headers: { ...baseHeaders, 'content-length': String(bytes.length) } });
  }

  function makeStub(includeBookMp4) {
    return async (url, init = {}) => {
      const parsedUrl = new URL(url);
      if (parsedUrl.hostname === 'www.leselaut.com') {
        return new Response(null, { status: 308, headers: { location: 'https://leselaut.com/' } });
      }
      const { pathname } = parsedUrl;
      const method = init.method ?? 'GET';
      const range = init.headers?.Range ?? init.headers?.range;
      const secHeaders = {
        'x-frame-options': 'DENY',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'strict-origin',
        'content-security-policy': "default-src 'self'; frame-ancestors 'none'; media-src 'self' blob:",
      };
      if (pathname === '/api/health') {
        return new Response(JSON.stringify({ status: 'ok', release: sha }), { status: 200, headers: { 'cache-control': 'no-store' } });
      }
      if (pathname === '/api/telemetry/config') {
        return new Response(JSON.stringify({ enabled: false }), { status: 200 });
      }
      if (pathname === '/api/auth/config') {
        return new Response(JSON.stringify({ provider: 'supabase' }), { status: 200 });
      }
      if (['/api/account', '/api/progress', '/api/account/export', '/api/video-course/access'].includes(pathname)) {
        return new Response('Unauthorized', { status: 401, headers: { 'cache-control': 'private, no-store' } });
      }
      if (pathname === '/analytics-boundary.js' || pathname.startsWith('/assets/app.js')) {
        return new Response('', { status: 200, headers: { 'content-type': 'application/javascript' } });
      }
      if (pathname.startsWith('/assets/app.css')) {
        return new Response('', { status: 200, headers: { 'content-type': 'text/css' } });
      }
      if (pathname.endsWith('.pdf')) {
        return new Response('', { status: 200, headers: { 'content-type': 'application/pdf', 'cache-control': 'public, max-age=3600' } });
      }
      if (pathname === '/robots.txt') {
        return new Response('User-agent: *\nSitemap: https://leselaut.com/sitemap.xml\n', { status: 200 });
      }
      if (pathname === '/llms.txt' || pathname === '/llms-full.txt') {
        return new Response('# LeseLaut\nhttps://leselaut.com/video-course\nhttps://leselaut.com/video-course/a1/episode-1\nhttps://leselaut.com/podcasts/a1-karte-ab-10-euro-baeckerei\n', { status: 200, headers: { 'content-type': 'text/plain; charset=utf-8' } });
      }
      if (pathname === '/.well-known/ai-catalog.json') {
        return new Response(JSON.stringify({ specVersion: '1.0', entries: [{ url: 'https://leselaut.com/llms.txt' }, { url: 'https://leselaut.com/llms-full.txt' }, { url: 'https://leselaut.com/sitemap.xml' }] }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (pathname === '/sitemap.xml') {
        const bookLocs = [
          '/books/a1/der-schluessel-im-blauen-korb',
          '/books/a2/nicht-nur-ein-profil',
          '/books/b1/zwischen-hoersaal-und-arbeitswelt',
        ].map(p => `<url><loc>https://leselaut.com${p}</loc></url>`).join('');
        const urls = Array.from({ length: 710 }, (_, i) => `<url><loc>https://leselaut.com/p/${i}</loc></url>`).join('');
        const extraLocs = ['/video-course/a1/episode-0', '/video-course/a1/episode-1', '/video-course/a1/episode-2', '/video-course/a1/episode-8', '/podcasts/a1-karte-ab-10-euro-baeckerei']
          .map(p => `<url><loc>https://leselaut.com${p}</loc></url>`).join('');
        return new Response(`<urlset>${bookLocs}${extraLocs}${urls}</urlset>`, { status: 200, headers: { 'content-type': 'application/xml' } });
      }
      if (pathname === '/grammar/lessons/a1-4-1') {
        return new Response(null, { status: 308, headers: { location: 'https://leselaut.com/grammar/lessons/dative-case-basics' } });
      }
      if (pathname === '/course/a1/chapter-1') {
        return new Response(null, { status: 308, headers: { location: 'https://leselaut.com/stories/reading-a1-01-v1' } });
      }
      if (pathname === '/podcasts/a1-first-24-hours-germany' || pathname === '/stories/a1-first-24-hours-germany') {
        return new Response(null, { status: 308, headers: { location: 'https://leselaut.com/podcasts/a1-karte-ab-10-euro-baeckerei' } });
      }
      if (pathname.endsWith('.m4a')) return sliceResponse(mp4Bytes, 'audio/mp4', method, range);
      if (pathname.endsWith('.webm')) return sliceResponse(webmBytes, 'audio/webm', method, range);
      if (pathname.endsWith('.mp3')) return sliceResponse(mp3Bytes, 'audio/mpeg', method, range);
      if (pathname.endsWith('.json')) {
        const starts = Array.from({ length: 40 }, (_, i) => i * 0.5);
        return new Response(JSON.stringify({ textHash: 'abc', duration: 25, starts }), { status: 200, headers: { 'content-type': 'application/json' } });
      }
      if (/^\/books\/(?:a1|a2|b1)\/[^/]+\/\d+$/.test(pathname)) {
        const bookId = pathname.split('/')[3];
        const webm = bookId === 'zwischen-hoersaal-und-arbeitswelt'
          ? `/media/books/${bookId}/p001.webm`
          : `/audio/books/${bookId}/p001.webm`;
        const mp4Tag = includeBookMp4 ? `<source src="/media/books/compatible/${bookId}-p001-1234567890ab-aac48-0123456789ab.m4a" type="audio/mp4"/>` : '';
        return new Response(
          `<html><head><meta name="robots" content="noindex, follow"/></head><body>LeseLaut<button class="narration-play"></button><audio>${mp4Tag}<source src="${webm}" type="audio/webm"/></audio></body></html>`,
          { status: 200, headers: secHeaders },
        );
      }
      if (pathname.startsWith('/stories/reading-')) {
        return new Response(
          `<html><body>LeseLaut<audio><source src="/media/stories/compatible/story.m4a" type="audio/mp4"/><source src="/audio/reading/story.webm" type="audio/webm"/></audio></body></html>`,
          { status: 200, headers: secHeaders },
        );
      }
      return new Response(
        `<html><head><script id="leselaut-analytics-boundary" src="/analytics-boundary.js"></script><link rel="stylesheet" href="/assets/app.css"/><script src="/assets/app.js"></script></head><body>LeseLaut</body></html>`,
        { status: 200, headers: secHeaders },
      );
    };
  }

  const signedIn = makeStub(true);
  const guest = async (input, init) => {
    const url = new URL(input);
    if (url.searchParams.get('view') === 'review' ||
        /^\/books\/[^/]+\/[^/]+\/\d+$/.test(url.pathname)) {
      assert.equal(init.redirect, 'manual');
      return new Response(null, { status: 307, headers: {
        location: '/account?next=' + encodeURIComponent(url.pathname + url.search),
        'cache-control': 'private, no-store',
      } });
    }
    if (url.pathname === '/stories/reading-a1-04-v1') {
      const page = await signedIn(url, init);
      return new Response('<html><body>LeseLaut<a>Sign in to listen</a></body></html>', { status: 200, headers: page.headers });
    }
    return signedIn(url, init);
  };

  const publicOnly = await runSiteHealthCheck('https://leselaut.com', { request: guest });
  assert.ok(publicOnly.ok);
  const gatedWorksheet = await runSiteHealthCheck('https://leselaut.com', {
    request: (url, init) => url.pathname?.endsWith('.pdf')
      ? new Response(null, { status: 307, headers: { location: '/account?next=' + encodeURIComponent(url.pathname) } })
      : guest(url, init),
  });
  assert.equal(gatedWorksheet.failed, 1);
  assert.match(gatedWorksheet.results.find(result => !result.ok).error, /pdf must stay public/);

  const healthy = await runSiteHealthCheck('https://leselaut.com', { request: guest, memberRequest: signedIn, expectedRelease: sha });
  assert.equal(healthy.ok, true, JSON.stringify(healthy.results.filter(r => !r.ok), null, 2));
  assert.equal(healthy.failed, 0);

  const brokenBookAudio = await runSiteHealthCheck('https://leselaut.com', { request: guest, memberRequest: makeStub(false), expectedRelease: sha });
  assert.equal(brokenBookAudio.ok, false);
  const failedNames = brokenBookAudio.results.filter(r => !r.ok).map(r => r.name);
  assert.equal(failedNames.length, 3, 'all 3 books flagged when MP4 compatibleSrc is missing');
});
