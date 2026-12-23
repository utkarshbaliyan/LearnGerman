// Read-only end-to-end health monitor for LeseLaut (live or local standalone).
// Never signs in, writes learner data, or calls an AI provider.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const BOOK_ROUTES = [
  { id: 'der-schluessel-im-blauen-korb', level: 'A1', base: '/books/a1/der-schluessel-im-blauen-korb', pages: [1, 100, 200] },
  { id: 'nicht-nur-ein-profil', level: 'A2', base: '/books/a2/nicht-nur-ein-profil', pages: [1, 100, 200] },
  { id: 'zwischen-hoersaal-und-arbeitswelt', level: 'B1', base: '/books/b1/zwischen-hoersaal-und-arbeitswelt', pages: [1, 100, 200] },
];

const PUBLIC_PAGES = ['/', '/account', '/about', '/privacy', '/support', '/podcasts', '/stories', '/stories/a1', '/books', '/grammar', '/vocabulary', '/course', '/video-course', '/video-course/a1/episode-0', '/video-course/a1/episode-1', '/video-course/a1/episode-2'];
const WORKSHEET = '/video-course/pdf/a1-episode-1.pdf';
const MEMBER_PAGES = [
  '/podcasts',
  '/stories',
  '/stories/a1',
  '/stories/a2',
  '/stories/b1',
  '/stories/b2',
  '/stories/reading-a1-01-v1',
  '/stories/reading-b2-01-v1',
  '/books',
  '/books/a1/der-schluessel-im-blauen-korb',
  '/books/a2/nicht-nur-ein-profil',
  '/books/b1/zwischen-hoersaal-und-arbeitswelt',
  '/grammar',
  '/grammar/reference',
  '/grammar/lessons',
  '/grammar/lessons/dative-case-basics',
  '/grammar/cheat-sheets',
  '/vocabulary',
  '/vocabulary/a1',
  '/vocabulary/a2',
  '/vocabulary/b1',
  '/vocabulary/sources',
  '/course',
  '/video-course',
  '/video-course/a1/episode-1',
  '/?view=review',
];

export function extractAudioSources(html) {
  const audioMatch = html.match(/<audio\b[^>]*>([\s\S]*?)<\/audio>/i);
  if (!audioMatch) return [];
  const sources = [];
  for (const match of audioMatch[1].matchAll(/<source\b([^>]*)\/?>/gi)) {
    const attrs = match[1];
    const src = attrs.match(/\bsrc="([^"]+)"/i)?.[1];
    const type = attrs.match(/\btype="([^"]+)"/i)?.[1] ?? '';
    if (src) sources.push({ src, type });
  }
  return sources;
}

async function probeRangeAudio(get, path, expectedType, { require206 = true, magic = null, minBytes = 5000 } = {}) {
  // 1. Safari two-byte initial probe (critical for iOS/macOS <audio> playback)
  const probe = await get(path, { headers: { Range: 'bytes=0-1' } });
  if (require206) {
    assert.equal(probe.status, 206, `${path}: Safari bytes=0-1 probe must return 206 (got ${probe.status})`);
    assert.match(probe.headers.get('content-range') ?? '', /^bytes 0-1\/\d+$/, `${path}: valid Content-Range on probe`);
  } else {
    assert.ok([200, 206].includes(probe.status), `${path}: expected 200 or 206 (got ${probe.status})`);
  }
  assert.equal(probe.headers.get('content-type')?.split(';')[0].trim(), expectedType, `${path}: exact audio MIME type`);
  const probeBuf = Buffer.from(await probe.arrayBuffer());
  if (probe.status === 206) assert.equal(probeBuf.byteLength, 2, `${path}: probe body must be 2 bytes`);

  // 2. Header bytes check (valid MP4 ftyp or WebM EBML magic bytes)
  const headSlice = await get(path, { headers: { Range: 'bytes=0-31' } });
  assert.ok([200, 206].includes(headSlice.status), `${path}: header slice status`);
  const headerBuf = Buffer.from(await headSlice.arrayBuffer());
  assert.ok(headerBuf.byteLength >= 12, `${path}: non-empty audio header`);
  if (magic === 'mp4') {
    assert.equal(headerBuf.subarray(4, 8).toString('ascii'), 'ftyp', `${path}: valid MP4 ftyp box`);
  } else if (magic === 'webm') {
    assert.equal(headerBuf.subarray(0, 4).toString('hex'), '1a45dfa3', `${path}: valid WebM EBML header`);
  }

  // 3. Tail byte-range check (Safari/browsers probe end of stream for duration/seeking)
  if (require206) {
    const tail = await get(path, { headers: { Range: 'bytes=-16' } });
    assert.equal(tail.status, 206, `${path}: tail range must return 206`);
    const tailBuf = Buffer.from(await tail.arrayBuffer());
    assert.equal(tailBuf.byteLength, 16, `${path}: tail range length`);
  }

  // 4. HEAD check
  const head = await get(path, { method: 'HEAD' });
  assert.equal(head.status, 200, `${path}: HEAD must return 200`);
  if (require206) {
    assert.equal(head.headers.get('accept-ranges'), 'bytes', `${path}: HEAD must advertise Accept-Ranges: bytes`);
  }
  assert.equal(head.headers.get('content-type')?.split(';')[0].trim(), expectedType, `${path}: HEAD MIME type`);
  const size = Number(head.headers.get('content-length') ?? '0');
  assert.ok(size >= minBytes, `${path}: audio size looks valid (${size} bytes)`);
  await head.body?.cancel();
}

export async function runSiteHealthCheck(base, {
  request = fetch,
  memberRequest = null, // Optional signed-in fetch supplied by the caller.
  expectedRelease = null,
  skipObjectMedia = false,
  timeoutMs = 12000,
} = {}) {
  const origin = new URL(base).origin;
  const results = [];
  const client = send => (path, options = {}) => {
    const url = new URL(path, origin);
    assert.equal(url.origin, origin, 'health probes must stay on the configured origin');
    return send(url, { redirect: 'error', signal: AbortSignal.timeout(timeoutMs), ...options });
  };
  const get = client(request);
  const member = memberRequest && client(memberRequest);

  async function check(name, fn) {
    const started = Date.now();
    try {
      const detail = await fn();
      results.push({ name, ok: true, ms: Date.now() - started, detail: detail ?? '' });
    } catch (err) {
      results.push({ name, ok: false, ms: Date.now() - started, error: err instanceof Error ? err.message : String(err) });
    }
  }

  let homeHtml = '';

  await check('API health & readiness', async () => {
    const res = await get('/api/health');
    assert.equal(res.status, 200, 'health status');
    assert.match(res.headers.get('cache-control') ?? '', /no-store/, 'uncached health');
    const data = await res.json();
    assert.equal(data.status, 'ok', 'health ok');
    assert.match(String(data.release ?? ''), /^[a-f0-9]{40}$/, 'valid commit SHA release');
    if (expectedRelease) assert.equal(data.release, expectedRelease, 'release matches expected commit');
    return `release ${data.release.slice(0, 7)}`;
  });

  await check('Security headers, telemetry off & auth boundaries', async () => {
    const home = await get('/');
    assert.equal(home.status, 200, 'homepage 200');
    assert.equal(home.headers.get('x-frame-options'), 'DENY');
    assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(home.headers.get('referrer-policy'), 'strict-origin');
    const csp = home.headers.get('content-security-policy') ?? '';
    assert.ok(csp.includes("frame-ancestors 'none'"), 'CSP frame-ancestors');
    assert.ok(csp.includes("media-src 'self'"), 'CSP media-src');
    homeHtml = await home.text();
    assert.match(homeHtml, /LeseLaut/);
    assert.match(homeHtml, /<script[^>]+id="leselaut-analytics-boundary"/, 'analytics privacy boundary');
    assert.doesNotMatch(homeHtml, /<script[^>]+src=["']https:\/\/static\.cloudflareinsights\.com\//, 'no unconsented beacon');

    const boundary = await get('/analytics-boundary.js', { method: 'HEAD' });
    assert.equal(boundary.status, 200, 'analytics-boundary.js');
    assert.match(boundary.headers.get('content-type') ?? '', /javascript/);
    await boundary.body?.cancel();

    const telemetry = await get('/api/telemetry/config');
    assert.equal(telemetry.status, 200);
    assert.equal((await telemetry.json()).enabled, false, 'paid RUM disabled');

    const authConfig = await get('/api/auth/config');
    assert.equal(authConfig.status, 200);
    await authConfig.body?.cancel();

    for (const path of ['/api/account', '/api/progress', '/api/account/export', '/api/video-course/access']) {
      const res = await get(path);
      assert.equal(res.status, 401, `${path} requires auth`);
      assert.match(res.headers.get('cache-control') ?? '', /private, no-store/, `${path} cache-control`);
      await res.body?.cancel();
    }
    return 'headers, consent guard, 4 auth endpoints verified';
  });

  await check('Homepage JS/CSS bundles', async () => {
    if (!homeHtml) {
      const res = await get('/');
      homeHtml = await res.text();
    }
    const jsMatch = homeHtml.match(/(?:src|href)="(\/assets\/[^"?#]+\.js)(?:[?#][^"]*)?"/);
    assert.ok(jsMatch, 'homepage references built JS bundle');
    const js = await get(jsMatch[1], { method: 'HEAD' });
    assert.equal(js.status, 200, `JS bundle ${jsMatch[1]}`);
    assert.match(js.headers.get('content-type') ?? '', /javascript/);
    await js.body?.cancel();

    const cssMatch = homeHtml.match(/href="(\/assets\/[^"?#]+\.css)(?:[?#][^"]*)?"/);
    if (cssMatch) {
      const css = await get(cssMatch[1], { method: 'HEAD' });
      assert.equal(css.status, 200, `CSS bundle ${cssMatch[1]}`);
      assert.match(css.headers.get('content-type') ?? '', /text\/css/);
      await css.body?.cancel();
    }

    return 'JS and CSS assets healthy';
  });

  await check('Guests hear the first stories of a level; later ones ask for sign-in', async () => {
    const free = await get('/stories/reading-a1-01-v1');
    assert.equal(free.status, 200);
    const sources = extractAudioSources(await free.text());
    assert.equal(sources[0]?.type, 'audio/mp4', 'free story: MP4 first');
    if (!skipObjectMedia) await probeRangeAudio(get, sources[0].src, 'audio/mp4', { require206: true, magic: 'mp4' });
    const locked = await get('/stories/reading-a1-04-v1');
    assert.equal(locked.status, 200);
    const html = await locked.text();
    assert.match(html, /Sign in to listen/);
    assert.equal(extractAudioSources(html).length, 0, 'locked story has no player');
  });

  await check('Book chapters and review require an account; video lessons and worksheets stay public', async () => {
    const resources = ['/?view=review', ...BOOK_ROUTES.map(book => book.base + '/1')];
    for (const path of resources) {
      const res = await get(path, { redirect: 'manual' });
      await res.body?.cancel();
      assert.equal(res.status, 307, `${path} requires sign-in`);
      const location = new URL(res.headers.get('location') ?? '', origin);
      assert.equal(location.origin, origin);
      assert.equal(location.pathname, '/account');
      assert.equal(location.searchParams.get('next'), path, `${path} preserved for after sign-in`);
      assert.match(res.headers.get('cache-control') ?? '', /no-store/);
    }
    for (const path of ['/video-course/a1/episode-0', '/video-course/a1/episode-1', '/video-course/a1/episode-2']) {
      const res = await get(path);
      assert.equal(res.status, 200, `${path} must stay public`);
      await res.body?.cancel();
    }
    const pdf = await get(WORKSHEET);
    assert.equal(pdf.status, 200, `${WORKSHEET} must stay public`);
    assert.match(pdf.headers.get('content-type') ?? '', /application\/pdf/, 'worksheet MIME type');
    assert.match(pdf.headers.get('cache-control') ?? '', /public, max-age=3600/, 'worksheet public cache');
    await pdf.body?.cancel();
    const pdfHead = await get(WORKSHEET, { method: 'HEAD' });
    assert.equal(pdfHead.status, 200, 'worksheet HEAD must stay public');
    assert.match(pdfHead.headers.get('content-type') ?? '', /application\/pdf/, 'worksheet HEAD MIME type');
    await pdfHead.body?.cancel();
    return `${resources.length} redirects and 4 public lesson/PDF checks verified${member ? '' : ' (signed-in probes skipped)'}`;
  });

  await check('Core public routes render cleanly', async () => {
    let checked = 0;
    for (const path of PUBLIC_PAGES) {
      const res = await get(path);
      assert.equal(res.status, 200, `${path} returned ${res.status}`);
      const html = await res.text();
      assert.match(html, /LeseLaut/, `${path} contains brand`);
      assert.doesNotMatch(html, /Application error: a (?:client|server)-side exception/, `${path} has no crash boundary`);
      checked++;
    }
    return `${checked} routes returned 200`;
  });

  if (member) {
    await check('Signed-in learning pages and worksheet', async () => {
      for (const path of MEMBER_PAGES) {
        const res = await member(path);
        assert.equal(res.status, 200, path);
        const html = await res.text();
        assert.match(html, /LeseLaut/);
        assert.doesNotMatch(html, /Application error: a (?:client|server)-side exception/);
      }
      const pdf = await member(WORKSHEET, { method: 'HEAD' });
      assert.equal(pdf.status, 200, 'Episode 1 PDF');
      assert.match(pdf.headers.get('content-type') ?? '', /application\/pdf/);
      await pdf.body?.cancel();
    });

    for (const book of BOOK_ROUTES) {
      await check(`Book audio & timings (${book.level}: ${book.id})`, async () => {
        let verifiedPages = 0;
        for (const pageNum of book.pages) {
          const pagePath = `${book.base}/${pageNum}`;
          const res = await member(pagePath);
          assert.equal(res.status, 200, `${pagePath} returned ${res.status}`);
          const html = await res.text();
          assert.match(html, /class="narration-play"/, `${pagePath}: narration play button present`);
          const sources = extractAudioSources(html);
          assert.ok(sources.length >= 2, `${pagePath}: expected both MP4 compatibleSrc and WebM fallback (found ${sources.length}: ${JSON.stringify(sources)})`);
          assert.equal(sources[0].type, 'audio/mp4', `${pagePath}: first <source> must be audio/mp4 for Safari/iOS`);
          assert.match(sources[0].src, /^\/media\/books\/compatible\/.+\.m4a$/, `${pagePath}: compatible .m4a URL`);
          assert.equal(sources[1].type, 'audio/webm', `${pagePath}: second <source> must be audio/webm fallback`);

          if (!skipObjectMedia) {
            await probeRangeAudio(member, sources[0].src, 'audio/mp4', { require206: true, magic: 'mp4' });
          }
          const webmIsObject = sources[1].src.startsWith('/media/');
          if (!skipObjectMedia || !webmIsObject) {
            await probeRangeAudio(member, sources[1].src, 'audio/webm', { require206: webmIsObject, magic: 'webm' });
          }

          // Verify word-timing JSON for static book audio (and object-backed when enabled)
          const timingUrl = sources[1].src.replace(/\.webm$/, '.json');
          if (!webmIsObject) {
            const timingRes = await member(timingUrl);
            assert.equal(timingRes.status, 200, `${timingUrl}: timing JSON 200`);
            const timing = await timingRes.json();
            assert.ok(typeof timing.textHash === 'string' && timing.duration > 0 && Array.isArray(timing.starts) && timing.starts.length > 20, `${timingUrl}: valid timing payload`);
          }
          verifiedPages++;
        }
        return `${verifiedPages} pages checked (MP4 Safari 206 + WebM + timings)`;
      });
    }

    await check('Story audio', async () => {
      for (const storyPath of ['/stories/reading-a1-01-v1', '/stories/reading-b2-01-v1']) {
        const res = await member(storyPath);
        assert.equal(res.status, 200, storyPath);
        const html = await res.text();
        const sources = extractAudioSources(html);
        assert.ok(sources.length >= 2, `${storyPath}: compatible MP4 + WebM sources`);
        assert.equal(sources[0].type, 'audio/mp4', `${storyPath}: MP4 first`);
        if (!skipObjectMedia) {
          await probeRangeAudio(member, sources[0].src, 'audio/mp4', { require206: true, magic: 'mp4' });
        }
      }
    });

    await check('Signed-in canonical links and redirects', async () => {
      const grammarRefRes = await member('/grammar/reference');
      assert.equal(grammarRefRes.status, 200);
      assert.doesNotMatch(await grammarRefRes.text(), /href="\/grammar\?lesson=/, 'grammar reference uses canonical lesson links');

      const bookPageRes = await member('/books/a1/der-schluessel-im-blauen-korb/1');
      assert.match(await bookPageRes.text(), /<meta name="robots" content="noindex, follow"/, 'book page stays noindex');

      for (const [from, to] of [
        ['/grammar/lessons/a1-4-1', '/grammar/lessons/dative-case-basics'],
        ['/course/a1/chapter-1', '/stories/reading-a1-01-v1'],
        ['/podcasts/a1-first-24-hours-germany', '/podcasts/a1-karte-ab-10-euro-baeckerei'],
        ['/stories/a1-first-24-hours-germany', '/podcasts/a1-karte-ab-10-euro-baeckerei'],
      ]) {
        const redir = await member(from, { redirect: 'manual' });
        assert.ok([301, 308].includes(redir.status), `${from} redirects permanently`);
        assert.equal(new URL(redir.headers.get('location') ?? '', origin).pathname, to, `${from} -> ${to}`);
        await redir.body?.cancel();
      }
    });
  }

  await check('Reception and vocabulary audio', async () => {
    await probeRangeAudio(get, '/audio/reception/reception-a1-01-v1-listening-guided.m4a', 'audio/mp4', { require206: false, magic: 'mp4' });
    await probeRangeAudio(get, '/audio/vocabulary/a1-001.mp3', 'audio/mpeg', { require206: false, minBytes: 1000 });
    return 'reception and vocabulary audio verified';
  });

  await check('SEO metadata, sitemap, robots, AI discovery & redirects', async () => {
    const robots = await get('/robots.txt');
    assert.equal(robots.status, 200);
    assert.match(await robots.text(), /Sitemap:\s+https:\/\/leselaut\.com\/sitemap\.xml/);

    const sitemap = await get('/sitemap.xml');
    assert.equal(sitemap.status, 200);
    assert.match(sitemap.headers.get('content-type') ?? '', /xml/);
    const xml = await sitemap.text();
    const locs = [...xml.matchAll(/<loc>/g)].length;
    assert.ok(locs > 700, `sitemap has >700 URLs (got ${locs})`);
    assert.doesNotMatch(xml, /<loc>[^<]*(?:account|auth\/|cloudfront|\?)/, 'no private URLs in sitemap');
    assert.doesNotMatch(xml, /<loc>[^<]*\/stories\/practice\/[^<]/, 'no account-gated practice URLs in sitemap');
    for (const publicPath of ['/video-course/a1/episode-0', '/video-course/a1/episode-1', '/video-course/a1/episode-2', '/video-course/a1/episode-8', '/podcasts/a1-karte-ab-10-euro-baeckerei']) {
      assert.ok(xml.includes(`<loc>https://leselaut.com${publicPath}</loc>`), `sitemap includes ${publicPath}`);
    }
    for (const hiddenPath of ['/video-course/a1/episode-9', '/podcasts/a1-first-24-hours-germany']) {
      assert.ok(!xml.includes(`<loc>https://leselaut.com${hiddenPath}</loc>`), `sitemap excludes ${hiddenPath}`);
    }
    for (const book of BOOK_ROUTES) {
      assert.ok(xml.includes(`<loc>https://leselaut.com${book.base}</loc>`), `sitemap includes ${book.base}`);
    }

    const llms = await get('/llms.txt');
    assert.equal(llms.status, 200, '/llms.txt');
    const llmsText = await llms.text();
    assert.match(llmsText, /LeseLaut/);
    assert.match(llmsText, /https:\/\/leselaut\.com\/video-course/);
    assert.match(llmsText, /https:\/\/leselaut\.com\/podcasts\/a1-karte-ab-10-euro-baeckerei/);
    assert.doesNotMatch(llmsText, /a1-first-24-hours-germany/);

    const llmsFull = await get('/llms-full.txt');
    assert.equal(llmsFull.status, 200, '/llms-full.txt');
    const llmsFullText = await llmsFull.text();
    assert.match(llmsFullText, /LeseLaut/);
    assert.match(llmsFullText, /https:\/\/leselaut\.com\/video-course\/a1\/episode-1/);
    assert.match(llmsFullText, /a1-karte-ab-10-euro-baeckerei/);
    assert.doesNotMatch(llmsFullText, /a1-first-24-hours-germany/);

    const aiCatalogRes = await get('/.well-known/ai-catalog.json');
    assert.equal(aiCatalogRes.status, 200, '/.well-known/ai-catalog.json');
    const aiCatalogRaw = await aiCatalogRes.text();
    assert.doesNotMatch(aiCatalogRaw, /\bTODO\b/i, 'ai-catalog.json must have no TODO placeholders');
    const aiCatalog = JSON.parse(aiCatalogRaw);
    assert.ok(Array.isArray(aiCatalog.entries) && aiCatalog.entries.length >= 3, 'ai-catalog.json entries');

    if (origin === 'https://leselaut.com') {
      const www = await request('https://www.leselaut.com/', { redirect: 'manual', signal: AbortSignal.timeout(timeoutMs) });
      assert.ok([301, 308].includes(www.status), `www root redirects permanently (got ${www.status})`);
      assert.equal(www.headers.get('location'), 'https://leselaut.com/', 'www redirects to apex');
      await www.body?.cancel();
    }
    return `sitemap (${locs} URLs), robots, llms.txt, ai-catalog and public redirects verified`;
  });

  const passed = results.filter(r => r.ok).length;
  const failed = results.filter(r => !r.ok);
  return {
    origin,
    checkedAt: new Date().toISOString(),
    ok: failed.length === 0,
    passed,
    failed: failed.length,
    total: results.length,
    results,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const flag = (name, fallback = null) => {
    const idx = args.indexOf(name);
    return idx >= 0 ? args[idx + 1] : fallback;
  };
  const base = flag('--base', 'https://leselaut.com');
  const expectedRelease = flag('--release', null);
  const skipObjectMedia = args.includes('--skip-object-media');
  const asJson = args.includes('--json');

  const report = await runSiteHealthCheck(base, { expectedRelease, skipObjectMedia });
  if (asJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`LeseLaut Site Health Check — ${report.origin} (${report.checkedAt})`);
    for (const r of report.results) {
      const icon = r.ok ? 'PASS' : 'FAIL';
      const note = r.ok ? (r.detail ? ` — ${r.detail}` : '') : ` — ${r.error}`;
      console.log(`  [${icon}] ${r.name} (${r.ms}ms)${note}`);
    }
    console.log(`\nSummary: ${report.passed}/${report.total} checks passed.`);
  }
  if (!report.ok) process.exitCode = 1;
}
