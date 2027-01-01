import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve('app/stories/podcast-data');
const CURRENT_SLUG = 'a1-karte-ab-10-euro-baeckerei';
const PENDING_SLUG = 'a1-bon-oder-bonbon-pfand';
const LEGACY_SLUG = 'a1-first-24-hours-germany';
const EXPECTED_SLUGS = [
  CURRENT_SLUG,
  PENDING_SLUG,
  LEGACY_SLUG,
  'a2-german-landlord-trap',
  'b1-brutto-vs-netto-2027',
];
const DRAFT_SLUGS = ['a2-german-landlord-trap', 'b1-brutto-vs-netto-2027'];

test('all podcast companion JSONs exist and pass schema checks', () => {
  for (const slug of EXPECTED_SLUGS) {
    const file = path.join(DATA_DIR, `${slug}.json`);
    assert.ok(fs.existsSync(file), `Missing companion JSON: ${file}`);
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.equal(data.slug, slug);
    assert.equal(data.kind, 'podcast');
    assert.ok(['A1', 'A2', 'B1'].includes(data.level), `Invalid level: ${data.level}`);
    assert.ok(Array.isArray(data.vocab) && data.vocab.length >= 10, `${slug} needs >=10 vocab items`);
    assert.ok(Array.isArray(data.transcript) && data.transcript.length >= 15, `${slug} needs full transcript`);
    assert.ok(Array.isArray(data.evidenceCards) && data.evidenceCards.length >= 2, `${slug} needs evidence cards`);
    assert.ok(data.dilemma && Array.isArray(data.dilemma.options) && data.dilemma.options.length === 3, `${slug} needs 3-option dilemma`);
    assert.ok(Array.isArray(data.quiz) && data.quiz.length === 3, `${slug} needs 3-question quiz`);
    for (const q of data.quiz) {
      assert.ok(q.answerIndex >= 0 && q.answerIndex < q.options.length, `Invalid quiz answerIndex in ${slug}`);
    }
    assert.ok(Array.isArray(data.chapters) && data.chapters.length >= 2, `${slug} needs chapters`);
    let previous = -1;
    for (const chapter of data.chapters) {
      assert.match(chapter.t, /^\d+:\d\d$/, `${slug} chapter format: ${chapter.t}`);
      const seconds = chapter.t.split(':').reduce((total, part) => total * 60 + Number(part), 0);
      assert.ok(seconds > previous, `${slug} chapters must be strictly increasing`);
      assert.ok(seconds < data.durationSec, `${slug} chapter ${chapter.t} exceeds episode duration`);
      previous = seconds;
    }
    assert.ok(data.wordGlosses && Object.keys(data.wordGlosses).length >= 5, `${slug} needs word glosses`);
    assert.notEqual(data.youtubeId, 'uWqdo0aLC38', `${slug} must not embed removed YouTube ID`);
  }
  const current = JSON.parse(fs.readFileSync(path.join(DATA_DIR, `${CURRENT_SLUG}.json`), 'utf8'));
  assert.equal(current.youtubeId, undefined, 'the first video was taken down');
  assert.equal(current.videoPending, true);
  assert.equal(current.durationSec, 395);
  assert.equal(current.publishDate, '2026-12-19');
  assert.equal(current.title, 'Kann ich mit Karte zahlen? | Slow German A1 Podcast (Ep 1)');
  assert.equal(current.youtubeTitle, current.title);
  for (const unsupported of ['introEn', 'sceneSetupsEn', 'breakdown', 'grammarTakeaway', 'spotTheMistake']) {
    assert.equal(unsupported in current, false, `sanitized companion must not contain ${unsupported}`);
  }
  assert.equal(JSON.stringify(current.dilemma), JSON.stringify({ prompt_en: 'What would you do? Your pretzel costs €4.20, card only from €10, no cash on you. A, B, or C?', options: ['A) Einfach weglaufen', 'B) Nach einem Geldautomaten fragen', 'C) Mehr kaufen bis über zehn Euro'], best_index: 2 }));
});

test('podcast quiz answer positions are balanced across options 0, 1, and 2', () => {
  for (const slug of EXPECTED_SLUGS) {
    const data = JSON.parse(fs.readFileSync(path.join(DATA_DIR, `${slug}.json`), 'utf8'));
    const counts = [0, 0, 0];
    for (const q of data.quiz) counts[q.answerIndex]++;
    assert.deepEqual(counts, [1, 1, 1], `${slug}: expected balanced quiz answers, got ${JSON.stringify(counts)}`);
  }
});

test('episode pages stay public as text when no podcast video is public', async () => {
  const { createServer } = await import('vite');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const vite = await createServer({ configFile: false, resolve: { alias: { '@': process.cwd() } }, server: { middlewareMode: true, ws: false } });
  try {
    const { getPodcastCompanion, podcastCompanionPaths, LEGACY_PODCAST_COMPANIONS, PODCAST_COMPANIONS, PODCAST_PAGES } = await vite.ssrLoadModule('/app/lib/podcast-companions.ts');
    const { default: Podcasts } = await vite.ssrLoadModule('/app/podcasts/page.tsx');
    const { default: Episode, generateMetadata } = await vite.ssrLoadModule('/app/podcasts/[slug]/page.tsx');
    const { default: Story } = await vite.ssrLoadModule('/app/stories/[storyId]/page.tsx');
    const slug = CURRENT_SLUG;
    assert.equal(LEGACY_PODCAST_COMPANIONS.length, 1);
    assert.equal(PODCAST_COMPANIONS.length, 0);
    assert.equal(getPodcastCompanion(slug).youtubeId, undefined);
    assert.equal(getPodcastCompanion(LEGACY_SLUG), undefined, 'retired companion URL is not published directly');
    assert.deepEqual(PODCAST_PAGES.map(item => item.slug), [PENDING_SLUG, slug]);
    assert.deepEqual(podcastCompanionPaths(), [`/podcasts/${PENDING_SLUG}`, `/podcasts/${slug}`]);
    const pendingHtml = renderToStaticMarkup(await Episode({ params: Promise.resolve({ slug: PENDING_SLUG }) }));
    assert.match(pendingHtml, /Bon oder Bonbon\?/);
    assert.match(pendingHtml, /Transcript <small>/);
    assert.match(pendingHtml, /Story quiz/);
    assert.match(pendingHtml, /Text version only\. There is no audio for this episode right now\./);
    assert.doesNotMatch(pendingHtml.slice(pendingHtml.indexOf('<main')), /<iframe|Play video|youtu|Mark episode listened|Listening quiz|listening quiz|timeRequired/i, 'no player or video link before the video is public');
    await assert.rejects(Story({ params: Promise.resolve({ storyId: slug }) }),
      error => error.digest?.includes(`https://leselaut.com/podcasts/${slug}`) && error.digest.includes('308'));
    await assert.rejects(Story({ params: Promise.resolve({ storyId: LEGACY_SLUG }) }),
      error => error.digest?.includes(`https://leselaut.com/podcasts/${slug}`) && error.digest.includes('308'));
    const props = { params: Promise.resolve({ slug }) };
    assert.equal((await generateMetadata(props)).alternates.canonical, `https://leselaut.com/podcasts/${slug}`);
    const legacyMeta = await generateMetadata({ params: Promise.resolve({ slug: LEGACY_SLUG }) });
    assert.equal(legacyMeta.alternates.canonical, `https://leselaut.com/podcasts/${slug}`);
    await assert.rejects(Episode({ params: Promise.resolve({ slug: LEGACY_SLUG }) }),
      error => error.digest?.includes(`https://leselaut.com/podcasts/${slug}`) && error.digest.includes('308'));
    for (const draft of DRAFT_SLUGS) {
      assert.equal(getPodcastCompanion(draft), undefined);
      await assert.rejects(Episode({ params: Promise.resolve({ slug: draft }) }), /404/);
    }
    const indexHtml = renderToStaticMarkup(Podcasts());
    const episodeHtml = renderToStaticMarkup(await Episode(props));
    assert.ok(indexHtml.includes(`href="/podcasts/${slug}"`), 'podcasts index must link to its episode page');
    assert.ok(indexHtml.includes(`href="/podcasts/${PENDING_SLUG}"`), 'podcasts index must link to the text-only episode');
    assert.match(episodeHtml, /"@type":"PodcastEpisode"/);
    for (const html of [indexHtml, episodeHtml]) {
      assert.match(html, /There is no audio for this episode right now/);
      assert.doesNotMatch(html.slice(html.indexOf('<main')), /Play video|youtu|Mark episode listened|listening quiz/i, 'no player for a video that is not public');
      assert.doesNotMatch(html, /coming soon|\/stories\/a1-first|a1-first-24-hours-germany|a2-german-landlord|b1-brutto|<iframe|First 24 Hours/i);
      assert.match(html, /<details><summary>[^]*?Transcript <small>/);
      assert.match(html, /<details><summary>[^]*?Vocabulary <small>/);
      assert.doesNotMatch(html, /<details open/);
      assert.doesNotMatch(html, /first-week-starter-pack/);
    }
  } finally {
    await vite.close();
  }
});
