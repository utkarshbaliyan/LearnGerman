import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import headers from '../deploy/security-headers.json' with { type: 'json' };

const data = JSON.parse(readFileSync('app/video-course/data/a1-episodes.json', 'utf8'));
const ids = JSON.parse(readFileSync('app/video-course/data/youtube-ids.json', 'utf8'));

test('A1 video course has 24 complete episodes and 3 mock exams', () => {
  assert.equal(data.episodes.length, 24);
  assert.deepEqual(data.mocks.map(m => m.afterEpisode), [8, 16, 24]);
  for (const e of data.episodes) {
    assert.equal(e.slug, `episode-${e.n}`);
    assert.ok(e.title && e.goal && e.grammarTitle, `episode ${e.n} metadata`);
    assert.ok(e.vocab.length >= 20, `episode ${e.n} vocab`);
    for (const a of e.exercises.articles) assert.ok(['der', 'die', 'das'].includes(a.answer));
    for (const m of e.exercises.meanings) assert.ok(m.options.includes(m.answer) && new Set(m.options).size === m.options.length, `episode ${e.n} meaning options`);
  }
});

test('YouTube IDs are empty or valid 11-character IDs', () => {
  for (const [n, id] of Object.entries(ids)) assert.ok(id === '' || /^[\w-]{11}$/.test(id), `episode ${n}: ${id}`);
  assert.notEqual(ids['2'], 'yu-gEPdeES8', 'removed Episode 2 YouTube ID must not be embedded');
});

test('Episode chapters are strictly increasing, non-negative, and within v2 episode runtimes', () => {
  const toSec = (t) => t.split(':').reduce((acc, part) => acc * 60 + Number(part), 0);
  for (const e of data.episodes) {
    let prev = -1;
    for (const c of e.chapters ?? []) {
      assert.match(c.t, /^\d+:\d\d$/, `episode ${e.n} chapter format: ${c.t}`);
      const sec = toSec(c.t);
      assert.ok(sec > prev, `episode ${e.n} chapter ${c.t} must be strictly increasing`);
      if (e.n >= 2 && e.n <= 8) {
        assert.ok(sec < 12 * 60, `episode ${e.n} chapter ${c.t} exceeds v2 episode runtime`);
      }
      prev = sec;
    }
  }
});

test('CSP allows only the privacy-enhanced YouTube embed and its thumbnails', () => {
  const csp = headers['Content-Security-Policy'];
  assert.match(csp, /frame-src [^;]*https:\/\/www\.youtube-nocookie\.com/);
  assert.match(csp, /img-src [^;]*https:\/\/i\.ytimg\.com/);
  assert.doesNotMatch(csp, /https:\/\/www\.youtube\.com/);
  assert.ok(csp.includes("frame-ancestors 'none'"));
});

test('Episode practice files are internally consistent and every exercise clip has a real recording', () => {
  const audio = JSON.parse(readFileSync('app/video-course/data/audio-map.json', 'utf8'));
  const files = readdirSync('app/video-course/data').filter(f => /^a1-e\d+\.json$/.test(f));
  assert.ok(files.length >= 2);
  for (const file of files) assert.ok(existsSync(`content/video-course/pdf/a1-episode-${Number(file.match(/\d+/)[0])}.pdf`), `${file}: run scripts/build-video-course-pdf.py`);
  for (const file of files) {
  const content = JSON.parse(readFileSync(`app/video-course/data/${file}`, 'utf8'));
  assert.deepEqual(content.blocks.map(b => b.id), ['words', 'grammar', 'skills', 'test']);
  for (const b of content.blocks) for (const s of b.sections) if (s.at) assert.match(s.at, /^\d+:\d\d$/, `${file} ${s.id} at`);
  const strip = s => s.replace(/[.,!?]/g, '').split(' ').sort().join(' ');
  for (const b of content.blocks) for (const s of b.sections) for (const [i, it] of s.items.entries()) {
    const where = `${file} ${b.id}.${s.id}.${i}`;
    if (it.type === 'choice') assert.ok(it.options.includes(it.answer), `${where} answer not in options`);
    if (it.type === 'order') assert.equal(strip(it.tokens.join(' ')), strip(it.answer), `${where} tokens`);
    if (it.type === 'match') {
      assert.ok(it.pairs.length >= 3, `${where} match needs >= 3 pairs`);
      assert.equal(new Set(it.pairs.map(p => p[0])).size, it.pairs.length, `${where} duplicate match keys`);
      assert.equal(new Set(it.pairs.map(p => p[1])).size, it.pairs.length, `${where} duplicate match values`);
    }
    if (it.type === 'sort') {
      const bids = new Set(it.buckets.map(b => b.id));
      assert.ok(it.buckets.length >= 2 && it.cards.length >= 4, `${where} sort buckets/cards`);
      for (const c of it.cards) assert.ok(bids.has(c.bucket), `${where} unknown sort bucket ${c.bucket}`);
    }
    if (it.type === 'chat') {
      assert.ok(it.turns.length >= 2 && it.turns.some(t => t.reply), `${where} chat needs turns with replies`);
      for (const t of it.turns) {
        if (t.audio) assert.ok(audio[`${t.audio.who}|${t.audio.text}`], `${where} chat missing recording: ${t.audio.text}`);
        if (t.reply) assert.ok(t.reply.options.includes(t.reply.answer), `${where} chat reply answer not in options`);
      }
    }
    if (it.at) assert.match(it.at, /^\d+:\d\d$/, where);
    for (const ref of [it.audio, it.model].filter(r => r && typeof r === 'object')) assert.ok(audio[`${ref.who}|${ref.text}`], `${where} missing recording: ${ref.text}`);
    if (it.type === 'write') for (const c of [...it.checks, ...it.warnings]) new RegExp(c.pattern, 'iu');
    if (it.image) assert.ok(existsSync(`public/video-course/img/${it.image}.webp`), `${file} ${where} image`);
  }
  }
});

test('pre-launch SEO, sitemap gating, JSON-LD, and homepage video-course entry work cleanly', async () => {
  const vite = await createServer({ configFile: false, resolve: { alias: { '@': process.cwd() } }, server: { middlewareMode: true, ws: false, watch: null } });
  try {
    const course = await vite.ssrLoadModule('/app/video-course/course.ts');
    assert.deepEqual(course.videoCourseSitemapPaths(false), []);
    assert.deepEqual(course.videoCourseSitemapPaths(true), [
      '/video-course', '/video-course/first-week', '/video-course/a1/episode-0',
      ...Array.from({ length: 8 }, (_, i) => `/video-course/a1/episode-${i + 1}`),
    ], 'public hubs, Episode 0 and full-practice episodes are in sitemap.xml');
    assert.equal(course.LIVE_VIDEO_COUNT, Object.values(ids).filter(Boolean).length);
    assert.equal(course.isEpisodeIndexable(0, true), true);
    assert.equal(course.isEpisodeIndexable(1, false), false);
    assert.equal(course.isEpisodeIndexable(1, true), true);
    assert.equal(course.isEpisodeIndexable(8, true), true);
    assert.equal(course.isEpisodeIndexable(9, true), false);

    const { default: VideoCoursePage } = await vite.ssrLoadModule('/app/video-course/page.tsx');
    const courseHtml = renderToStaticMarkup(React.createElement(VideoCoursePage));
    assert.match(courseHtml, /"@type":"Course"/);
    assert.match(courseHtml, /"educationalLevel":"CEFR A1"/);
    assert.match(courseHtml, /"@type":"ListItem"[^}]*"url":"https:\/\/leselaut\.com\/video-course\/a1\/episode-0"/);
    assert.match(courseHtml, /"@type":"ListItem"[^}]*"url":"https:\/\/leselaut\.com\/video-course\/a1\/episode-2"/);
    assert.match(courseHtml, /Foundation lesson/);
    assert.doesNotMatch(courseHtml, /▶ Video/);
    const { default: EpisodeZeroPage } = await vite.ssrLoadModule('/app/video-course/a1/episode-0/page.tsx');
    const ep0Html = renderToStaticMarkup(React.createElement(EpisodeZeroPage));
    // Episode 0's first video was taken down; the cheat sheet page stays without a player.
    assert.match(ep0Html, /Video not published yet/);
    assert.match(ep0Html, /Cheat Sheet/);
    assert.doesNotMatch(ep0Html, /"@type":"VideoObject"|Play video:|youtube-nocookie|<iframe|Live on YouTube|Watch this/);

    const epModule = await vite.ssrLoadModule('/app/video-course/a1/[episode]/page.tsx');
    const ep1Meta = await epModule.generateMetadata({ params: Promise.resolve({ episode: 'episode-1' }) });
    assert.equal(ep1Meta.alternates.canonical, 'https://leselaut.com/video-course/a1/episode-1');
    assert.match(ep1Meta.title.absolute ?? ep1Meta.title, /German Interactive Lesson/);
    assert.doesNotMatch(ep1Meta.description, /Watch/, 'no video is promised before one is published');
    const ep9Meta = await epModule.generateMetadata({ params: Promise.resolve({ episode: 'episode-9' }) });
    assert.equal(ep9Meta.robots?.index, false, 'coming-soon episode must stay noindex');
    const ep1Html = renderToStaticMarkup(await epModule.default({ params: Promise.resolve({ episode: 'episode-1' }) }));
    assert.match(ep1Html, /"@type":"LearningResource"/);
    assert.match(ep1Html, /Video not published yet/);
    assert.doesNotMatch(ep1Html, /"@type":"VideoObject"|Play video:|PlayCircle/);
    const ep2Meta = await epModule.generateMetadata({ params: Promise.resolve({ episode: 'episode-2' }) });
    assert.equal(ep2Meta.alternates.canonical, 'https://leselaut.com/video-course/a1/episode-2');
    assert.match(ep2Meta.title.absolute ?? ep2Meta.title, /German Interactive Lesson/);
    assert.doesNotMatch(ep1Html, /"Video lesson"/);
    const ep2Html = renderToStaticMarkup(await epModule.default({ params: Promise.resolve({ episode: 'episode-2' }) }));
    // Episode 2's YouTube video is private, so it is offered as an interactive lesson only.
    for (const html of [ep1Html, ep2Html]) {
      assert.match(html, /Video not published yet/);
      assert.doesNotMatch(html, /"@type":"VideoObject"|Play video:|youtube-nocookie|<iframe/);
      assert.doesNotMatch(html, /Rewatch|in the video|video questions/i, 'no video wording without a video');
    }
    assert.match(ep2Html, /Bonus flashcards/);
    // The practice text keeps its video wording for the day a video is public.
    for (const e of course.A1_EPISODES) {
      const text = JSON.stringify(course.blocksFor(e));
      assert.equal(/Rewatch|in the video/i.test(text), course.hasPlayableVideo(e.n) && course.hasFullPractice(e.n), `episode ${e.n} video wording`);
    }

    const { VideoEmbed } = await vite.ssrLoadModule('/app/video-course/video-embed.tsx');
    const upcoming = renderToStaticMarkup(React.createElement(VideoEmbed, { youtubeId: '', title: 'Episode 1', chapters: [{ t: '0:00', title: 'Start' }], posterUrl: '/video-course/thumbs/e01.webp' }));
    assert.match(upcoming, /Video not published yet/);
    assert.doesNotMatch(upcoming, /PlayCircle|Play ·|Play video:|<button/);
    const playable = renderToStaticMarkup(React.createElement(VideoEmbed, { youtubeId: 'Nc1h3R3MNV8', title: 'Episode 2', chapters: [{ t: '0:00', title: 'Start' }], posterUrl: '/video-course/thumbs/e02.webp' }));
    assert.match(playable, /aria-label="Play video: Episode 2"/);
    assert.doesNotMatch(playable, /<iframe/);

    const { HomeSections } = await vite.ssrLoadModule('/app/components/home-sections.tsx');
    const baseProps = {
      stories: [], completedIds: new Set(), storiesReady: true,
      vocabulary: { learnedKeys: [], reviewKeys: [], legacyMigrated: true }, vocabularyReady: true,
      grammarLessons: [], memory: null, memoryLoading: false, memoryError: '', signedIn: false,
    };
    const hiddenHome = renderToStaticMarkup(React.createElement(HomeSections, { ...baseProps, showVideoCourse: false }));
    assert.doesNotMatch(hiddenHome, /data-area="video-course"/);
    const publicHome = renderToStaticMarkup(React.createElement(HomeSections, { ...baseProps, showVideoCourse: true }));
    assert.match(publicHome, /data-area="video-course"/);
    assert.match(publicHome, /href="\/video-course"/);

    const e1State = course.episodeReleaseState(1, true);
    assert.equal(e1State.hasVideo, false);
    assert.equal(e1State.practice, 'full');
    assert.equal(e1State.indexable, true);
    const e2State = course.episodeReleaseState(2, true);
    assert.equal(e2State.hasVideo, false);
    assert.equal(e2State.practice, 'full');
    const e9State = course.episodeReleaseState(9, true);
    assert.equal(e9State.practice, 'partial');
    assert.equal(e9State.indexable, false);

    const progress = await vite.ssrLoadModule('/app/video-course/progress.ts');
    // Corrupted JSON and prototype pollution safety
    assert.deepEqual(progress.sanitizeStore(null), {});
    assert.deepEqual(progress.sanitizeStore([]), {});
    const polluted = JSON.parse('{"__proto__":{"polluted":true},"1":{"blocks":{"test":{"score":5,"total":5},"__proto__":{"score":1,"total":1}},"updatedAt":1000}}');
    const clean = progress.sanitizeStore(polluted);
    assert.equal(({}).polluted, undefined);
    assert.equal(clean['1'].firstPassedAt, 1000, 'legacy passed episode backfills firstPassedAt');

    // Idempotent v2 -> v3 migration preserving v2
    const mem = new Map([[progress.LEGACY_V2_KEY, JSON.stringify({ '1': { blocks: { test: { score: 8, total: 10 } }, updatedAt: 5000 } })]]);
    const fakeStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => { mem.set(k, v); } };
    const migrated = progress.loadFromStorage(fakeStorage);
    assert.equal(migrated['1'].firstPassedAt, 5000);
    assert.ok(mem.has(progress.KEY), 'v3 key written during migration');
    assert.ok(mem.has(progress.LEGACY_V2_KEY), 'v2 key preserved for rollback safety');

    // Spaced review rotation across 2 due episodes
    const day = 24 * 60 * 60 * 1000;
    const now = 10 * day;
    const twoDue = {
      '1': { blocks: { test: { score: 10, total: 10 } }, firstPassedAt: 1 * day },
      '2': { blocks: { test: { score: 10, total: 10 } }, firstPassedAt: 2 * day },
    };
    const eps = [{ n: 1 }, { n: 2 }];
    assert.equal(progress.selectReviewDue(eps, twoDue, now, 2 * day)?.n, 1);
    twoDue['1'].lastReviewedAt = now;
    assert.equal(progress.selectReviewDue(eps, twoDue, now, 2 * day)?.n, 2, 'reviewing episode 1 rotates due nudge to episode 2');
  } finally { await vite.close(); }
});

test('A1 chapter lists and exercise content match the approved v2 sources', () => {
  const chapters = Object.fromEntries(data.episodes.filter(e => e.n >= 1 && e.n <= 4).map(e => [e.n, e.chapters.map(c => `${c.t} ${c.title}`)]));
  assert.deepEqual(chapters[1], ['0:00 Gute Nacht um 8 Uhr?', '0:22 Szene 1: Im Klassenzimmer', '1:03 Wörter aus Szene 1 + Aussprache', '2:05 Grammatik 1: Pronomen + heißen & sein', '3:17 Quick Check + Café Cliffhanger', '4:15 Szene 2: Im Café Özdemir', '4:53 Café-Phrasen + du oder Sie?', '5:43 Du bist dran! + Prüfungsvorbereitung', '7:15 Brain Check (Nur Deutsch!) + Shadowing', '9:01 Wortschatz-Blitz (All Core Words)', '11:00 Recap + Next Episode']);
  assert.deepEqual(chapters[2], ['0:00 Scharma?! (Cold Open)', '0:23 Szene 1: Anmeldung im Bürgeramt', '1:20 5 Sätze aus dem Bürgeramt', '1:55 Grammatik: Verben + W-Fragen', '3:32 Remix: Im Klassenzimmer (du vs. Sie)', '3:57 Du bist dran! (Bürgeramt Roleplay)', '4:38 Prüfungsvorbereitung: Hören', '5:40 No-English Brain Check + Shadowing', '7:15 Wortschatz-Blitz (All Core Words)', '8:32 Recap + Next: Episode 3 (Im Park)']);
  assert.deepEqual(chapters[3], ['0:00 Du tanzt gern? (Cold Open)', '0:16 Szene 1: Hobbys in der Klasse', '0:45 Wörter: Hobbys & Wochentage', '1:31 Grammatik: Vokalwechsel + Ja/Nein-Fragen', '2:41 Szene 2: Samstag im Park', '4:11 Du bist dran! (Park Interview + Exam)', '5:11 No-English Brain Check + Shadowing', '6:42 Wortschatz-Blitz (All Core Words)', '8:01 Recap + Next: Episode 4 (Jobmesse)']);
  assert.deepEqual(chapters[4], ['0:00 Ich bin Ärztin! (Cold Open)', '0:18 Szene 1: Berufe in der Klasse', '0:48 Wörter: Berufe & Alter', '1:36 Grammatik: der/die/das + haben & sein', '2:44 Szene 2: Auf der Jobmesse', '3:54 Du bist dran! (Jobmesse Roleplay)', '5:01 No-English Brain Check + Shadowing', '6:52 Wortschatz-Blitz (All Core Words)', '8:19 Recap + Next: Episode 5 (Meine Stadt)']);
  const e2 = JSON.parse(readFileSync('app/video-course/data/a1-e02.json', 'utf8'));
  const wordSections = e2.blocks.find(b => b.id === 'words').sections;
  assert.ok(!wordSections.some(s => s.id === 'alphabet' || s.id === 'numbers'), 'old Episode 2 alphabet/numbers sets are removed');
  assert.ok(!JSON.stringify(e2).includes('Jott'), 'no stale alphabet pronunciation exercise remains');
  const e2Meta = data.episodes.find(e => e.n === 2);
  assert.ok(!e2Meta.vocab.some(v => ['der Buchstabe', 'das Alphabet', 'die Zahl', 'null … zwanzig'].includes(v.de)));
  assert.equal(e2Meta.vocab.length >= 20, true);
  assert.ok(e2Meta.vocab.some(v => v.de === 'die Anmeldung' && v.section === 'website'));
});

test('E1 writing checklist rejects unfinished intro and accepts polite contraction without warning', () => {
  const e01 = JSON.parse(readFileSync('app/video-course/data/a1-e01.json', 'utf8'));
  const skills = e01.blocks.find(b => b.id === 'skills');
  const writeItem = skills.sections.find(s => s.id === 'schreiben-2').items[0];
  const nameRe = new RegExp(writeItem.checks[1].pattern, 'iu');
  const politeRe = new RegExp(writeItem.checks[2].pattern, 'iu');
  const informalWarnRe = new RegExp(writeItem.warnings[2].pattern, 'iu');

  assert.equal(nameRe.test('Ich bin.'), false, 'unfinished "Ich bin." must not pass name check');
  assert.equal(nameRe.test('Ich bin Arjun.'), true, 'full "Ich bin Arjun." must pass name check');
  assert.equal(politeRe.test("Wie geht's Ihnen?"), true, "contraction Wie geht's Ihnen? must pass");
  assert.equal(politeRe.test('Wie geht’s Ihnen?'), true, 'curly apostrophe Wie geht’s Ihnen? must pass');
  assert.equal(informalWarnRe.test("Wie geht's Ihnen?"), false, "Wie geht's Ihnen? must not trigger informal warning");
  assert.equal(informalWarnRe.test("Wie geht's?"), true, "bare Wie geht's? should still warn about formality");
});

test('worksheet URLs are public, return the original bytes and never use public files', async () => {
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, ws: false, watch: null },
  });
  try {
    const route = await vite.ssrLoadModule('/app/video-course/pdf/[filename]/route.ts');
    const request = (filename, method = 'GET') => route[method](
      new Request(`https://example.org/video-course/pdf/${filename}`, { method }),
      { params: Promise.resolve({ filename }) },
    );
    const missing = await request('missing.pdf');
    assert.equal(missing.status, 404);
    assert.equal(missing.headers.get('cache-control'), 'no-store');
    for (const file of readdirSync('content/video-course/pdf').filter(name => name.endsWith('.pdf'))) {
      assert.ok(!existsSync(`public/video-course/pdf/${file}`));
      const response = await request(file);
      assert.equal(response.status, 200, file);
      assert.equal(response.headers.get('content-type'), 'application/pdf');
      assert.equal(response.headers.get('cache-control'), 'public, max-age=3600');
      const expected = readFileSync(`content/video-course/pdf/${file}`);
      assert.equal(response.headers.get('content-length'), String(expected.length));
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected);
      const head = await request(file, 'HEAD');
      assert.equal(head.status, 200);
      assert.equal(head.headers.get('content-type'), 'application/pdf');
      assert.equal(head.headers.get('cache-control'), 'public, max-age=3600');
      assert.equal(head.headers.get('content-length'), String(expected.length));
      assert.equal(head.body, null);
    }
  } finally { await vite.close(); }
});
