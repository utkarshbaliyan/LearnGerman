import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve('app/stories/podcast-data');
const EXPECTED_SLUGS = [
  'a1-first-24-hours-germany',
  'a2-german-landlord-trap',
  'b1-brutto-vs-netto-2027',
];

test('all 3 launch podcast companion JSONs exist and pass schema checks', () => {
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
    assert.notEqual(data.youtubeId, 'uWqdo0aLC38', `${slug} must not embed removed YouTube ID`);
  }
});

test('podcast quiz answer positions are balanced across options 0, 1, and 2', () => {
  const counts = [0, 0, 0];
  for (const slug of EXPECTED_SLUGS) {
    const data = JSON.parse(fs.readFileSync(path.join(DATA_DIR, `${slug}.json`), 'utf8'));
    for (const q of data.quiz) counts[q.answerIndex]++;
  }
  assert.deepEqual(counts, [3, 3, 3], `Expected balanced quiz answers, got ${JSON.stringify(counts)}`);
});

test('only published podcasts appear in routes and the compact inline player', async () => {
  const { createServer } = await import('vite');
  const { renderToStaticMarkup } = await import('react-dom/server');
  const vite = await createServer({ configFile: false, resolve: { alias: { '@': process.cwd() } }, server: { middlewareMode: true, ws: false } });
  try {
    const { getPodcastCompanion, podcastCompanionPaths } = await vite.ssrLoadModule('/app/lib/podcast-companions.ts');
    const { default: Podcasts } = await vite.ssrLoadModule('/app/podcasts/page.tsx');
    const { default: Episode, generateMetadata } = await vite.ssrLoadModule('/app/podcasts/[slug]/page.tsx');
    const { default: Story } = await vite.ssrLoadModule('/app/stories/[storyId]/page.tsx');
    const [slug, ...drafts] = EXPECTED_SLUGS;
    await assert.rejects(Story({ params: Promise.resolve({ storyId: slug }) }),
      error => error.digest?.includes(`https://leselaut.com/podcasts/${slug}`) && error.digest.includes('308'));
    const props = { params: Promise.resolve({ slug }) };
    assert.equal(getPodcastCompanion(slug).youtubeId, '34jBaJ9-YaQ');
    assert.deepEqual(podcastCompanionPaths(), [`/podcasts/${slug}`]);
    assert.equal((await generateMetadata(props)).alternates.canonical, `https://leselaut.com/podcasts/${slug}`);
    for (const draft of drafts) {
      assert.equal(getPodcastCompanion(draft), undefined);
      await assert.rejects(Episode({ params: Promise.resolve({ slug: draft }) }), /404/);
    }
    const indexHtml = renderToStaticMarkup(Podcasts());
    const episodeHtml = renderToStaticMarkup(await Episode(props));
    assert.ok(indexHtml.includes(`href="/podcasts/${slug}"`), 'podcasts index must link to its episode page');
    assert.match(episodeHtml, /"@type":"PodcastEpisode"/);
    for (const html of [indexHtml, episodeHtml]) {
      assert.match(html, /aria-label="Play video: First 24 Hours/);
      assert.doesNotMatch(html, /coming soon|\/stories\/a1-first|a2-german-landlord|b1-brutto|<iframe/i);
      assert.match(html, /<details><summary>[^]*?Transcript <small>/);
      assert.match(html, /<details><summary>[^]*?Vocabulary <small>/);
      assert.doesNotMatch(html, /<details open/);
    }
  } finally {
    await vite.close();
  }
});
