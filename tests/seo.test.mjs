import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { createServer } from 'vite';
import { template as awsStack } from '../deploy/aws/stack.mjs';

test('sitemap covers the published catalog once and excludes private, filtered and retired URLs', async () => {
  const vite = await createServer({ configFile: false, resolve: { alias: { '@': process.cwd() } }, server: { middlewareMode: true, ws: false, watch: null } });
  try {
    const { default: sitemap } = await vite.ssrLoadModule('/app/sitemap.ts');
    const { READING_STORIES } = await vite.ssrLoadModule('/app/lib/reading-path.ts');
    const entries = sitemap(), urls = new Set(entries.map(row => row.url));
    assert.equal(urls.size, entries.length);
    const { requiresLearningAccount } = await vite.ssrLoadModule('/app/lib/learning-path.ts');
    for (const row of entries) {
      const path = new URL(row.url).pathname;
      assert.equal(requiresLearningAccount(path, new URLSearchParams()), false, `sitemap must exclude account-gated URL: ${row.url}`);
    }
    for (const path of ['/stories/practice', '/video-course', '/video-course/first-week']) assert.ok(urls.has(`https://leselaut.com${path}`), `public hub in sitemap: ${path}`);
    for (const path of ['/video-course/a1/episode-0', '/video-course/a1/episode-1', '/video-course/a1/episode-2', '/video-course/a1/episode-8']) assert.ok(urls.has(`https://leselaut.com${path}`), `public video lesson in sitemap: ${path}`);
    for (const path of ['/video-course/a1/episode-9', '/video-course/a1/episode-24', '/stories/practice/reception-a1-01-v1', '/podcasts/a1-first-24-hours-germany']) assert.ok(!urls.has(`https://leselaut.com${path}`), `private or unpublished URL must stay out of sitemap: ${path}`);
    assert.ok(urls.has('https://leselaut.com/podcasts/a1-karte-ab-10-euro-baeckerei'), 'current podcast companion is in sitemap');
    const { ALL_GRAMMAR_LESSONS } = await vite.ssrLoadModule('/app/grammar/course.ts');
    const { GRAMMAR_FAQS, GRAMMAR_SEO, grammarLessonPath, resolveGrammarLessonParam } = await vite.ssrLoadModule('/app/grammar/seo.ts');
    for (const lesson of ALL_GRAMMAR_LESSONS.filter(item => item.released)) assert.ok(urls.has(`https://leselaut.com${grammarLessonPath(lesson.id)}`), lesson.id);
    for (const lesson of ALL_GRAMMAR_LESSONS.filter(item => GRAMMAR_SEO[item.id])) assert.ok(!urls.has(`https://leselaut.com/grammar/lessons/${lesson.id}`), `old URL ${lesson.id} must not be listed`);
    const slugs = Object.values(GRAMMAR_SEO).map(seo => seo.slug), ids = new Set(ALL_GRAMMAR_LESSONS.map(item => item.id));
    assert.equal(new Set(slugs).size, slugs.length, 'grammar slugs are unique');
    for (const [id, faqs] of Object.entries(GRAMMAR_FAQS)) {
      assert.ok(ids.has(id), `GRAMMAR_FAQS references unknown lesson ${id}`);
      assert.ok(Array.isArray(faqs) && faqs.length >= 2, `GRAMMAR_FAQS[${id}] must have at least 2 Q&As`);
      for (const qa of faqs) assert.ok(qa.question.length > 10 && qa.answer.length > 20, `valid Q&A in ${id}`);
    }
    const { STORY_LEVELS } = await vite.ssrLoadModule('/app/lib/story-levels.ts');
    for (const [lvl, info] of Object.entries(STORY_LEVELS)) {
      assert.ok(info.title.length <= 52, `story level title too long (${lvl}): ${info.title}`);
      assert.ok(info.description.length <= 160, `story level description too long (${lvl})`);
      assert.ok(Array.isArray(info.faqs) && info.faqs.length >= 3, `story level ${lvl} must have FAQs`);
    }
    for (const [id, seo] of Object.entries(GRAMMAR_SEO)) {
      assert.ok(ids.has(id), `unknown lesson ${id}`); assert.ok(!ids.has(seo.slug), `slug ${seo.slug} collides with an ID`);
      assert.match(seo.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, seo.slug);
      assert.ok(seo.title.length <= 52, `title too long: ${seo.title}`); assert.ok(seo.description.length <= 160, `description too long: ${id}`);
      assert.deepEqual(resolveGrammarLessonParam(seo.slug), { id, redirect: false }); assert.deepEqual(resolveGrammarLessonParam(id), { id, redirect: true });
    }
    for (const lesson of ALL_GRAMMAR_LESSONS.filter(item => item.released)) assert.ok(GRAMMAR_SEO[lesson.id], `${lesson.id} needs a readable slug and title`);
    for (const path of ['/exams', '/exams/a1', '/exams/a2']) assert.ok(urls.has(`https://leselaut.com${path}`), path);
    assert.ok(!urls.has('https://leselaut.com/exams/a1-test-1'), 'exam start screens stay out of the sitemap');
    const { storyKeyWords } = await vite.ssrLoadModule('/app/lib/story-key-words.ts');
    assert.deepEqual(storyKeyWords('Gestern kaufte Mia einen Kohl und Gemüse. Danach kochte Mia das Gemüse.', { einen: 'a / one', gestern: 'yesterday', kaufte: 'bought', gemüse: 'vegetables', danach: 'afterwards', kochte: 'cooked' }),
      [{ german: 'kaufte', english: 'bought' }, { german: 'Gemüse', english: 'vegetables' }, { german: 'kochte', english: 'cooked' }]);
    for (const story of READING_STORIES) assert.ok(urls.has(`https://leselaut.com/stories/${story.id}`), story.id);
    for (const base of ['/books/a1/der-schluessel-im-blauen-korb', '/books/a2/nicht-nur-ein-profil', '/books/b1/zwischen-hoersaal-und-arbeitswelt']) {
      assert.ok(urls.has(`https://leselaut.com${base}`));
      for (const page of [1, 100, 200]) assert.ok(!urls.has(`https://leselaut.com${base}/${page}`), 'single book pages are noindex and not listed');
    }
    for (const row of entries) {
      const url = new URL(row.url);
      assert.equal(url.origin, 'https://leselaut.com'); assert.equal(url.search, ''); assert.equal(url.hash, '');
      assert.doesNotMatch(url.pathname, /\/(?:auth|account|api|review|active-learning)(?:\/|$)|unser-leben-in-lindenstadt|chapter-\d/);
      if (!url.pathname.startsWith('/podcasts/')) assert.equal(row.lastModified, undefined, 'do not claim every page was edited on each request');
    }
    assert.equal(entries.find(row => row.url.endsWith('/podcasts/a1-karte-ab-10-euro-baeckerei')).lastModified, '2026-12-19', 'podcast lastmod is its publish date');
    const { default: robots } = await vite.ssrLoadModule('/app/robots.ts');
    assert.equal(robots().sitemap, 'https://leselaut.com/sitemap.xml');
    assert.equal(robots().rules.allow, '/');
    for (const blocked of ['/api/', '/media/stories/', '/media/books/', '/audio/', '/grammar?lesson=']) {
      assert.ok(robots().rules.disallow.includes(blocked), `robots must disallow ${blocked}`);
    }
    assert.ok(!robots().rules.disallow.includes('/media/illustrations/'), 'story illustrations must stay crawlable');
    assert.ok(!robots().rules.disallow.includes('/auth/'), 'crawlers must see the noindex tag');
  } finally { await vite.close(); }
});

test('metadata uses the preferred HTTPS origin and structured data cannot escape its script', async () => {
  const vite = await createServer({ configFile: false, resolve: { alias: { '@': process.cwd() } }, server: { middlewareMode: true, ws: false, watch: null } });
  try {
    const seo = await vite.ssrLoadModule('/app/lib/seo.ts');
    const metadata = seo.pageMetadata('A1 German stories', 'Read with audio.', '/stories/a1');
    assert.equal(metadata.alternates.canonical, 'https://leselaut.com/stories/a1');
    assert.equal(metadata.openGraph.url, metadata.alternates.canonical);
    assert.equal(metadata.openGraph.images[0].url, 'https://leselaut.com/social-card.png');
    assert.equal(seo.PRIVATE_PAGE_METADATA.robots.index, false);
    assert.equal(seo.PRIVATE_PAGE_METADATA.robots.follow, true);
    const unsafe = { name: '</script><script>alert(1)</script>' }, json = seo.serializeStructuredData(unsafe);
    assert.doesNotMatch(json, /</); assert.deepEqual(JSON.parse(json), unsafe);
    const trail = seo.breadcrumbs([{ name: 'Stories', path: '/stories' }, { name: 'A1', path: '/stories/a1' }]);
    assert.equal(trail.itemListElement[1].position, 2);
    assert.equal(trail.itemListElement[1].item, 'https://leselaut.com/stories/a1');
    const faq = seo.faqPage([{ question: 'Is it free?', answer: 'Yes.' }]);
    assert.equal(faq['@type'], 'FAQPage');
    assert.equal(faq.mainEntity[0].acceptedAnswer.text, 'Yes.');
    assert.equal(seo.creator['@type'], 'Person');
    assert.ok(Array.isArray(seo.organization.sameAs) && seo.organization.sameAs.includes('https://github.com/utkarshbaliyan/LearnGerman'));
    assert.deepEqual(seo.website['@graph'][2].inLanguage, ['en', 'de']);
    assert.ok(seo.clampDescription('A '.repeat(120)).length <= 155);
    assert.ok(statSync(new URL('../public/llms.txt', import.meta.url)).size > 200, 'public/llms.txt must be present');
    assert.ok(statSync(new URL('../public/llms-full.txt', import.meta.url)).size > 500, 'public/llms-full.txt must be present');
    const llmsTxt = readFileSync(new URL('../public/llms.txt', import.meta.url), 'utf8');
    const llmsFullTxt = readFileSync(new URL('../public/llms-full.txt', import.meta.url), 'utf8');
    for (const requiredUrl of ['https://leselaut.com/video-course', 'https://leselaut.com/podcasts', 'https://leselaut.com/stories', 'https://leselaut.com/books', 'https://leselaut.com/grammar', 'https://leselaut.com/vocabulary']) {
      assert.ok(llmsTxt.includes(requiredUrl), `llms.txt includes ${requiredUrl}`);
      assert.ok(llmsFullTxt.includes(requiredUrl), `llms-full.txt includes ${requiredUrl}`);
    }
    for (const text of [llmsTxt, llmsFullTxt]) {
      for (let n = 0; n <= 8; n++) assert.ok(text.includes(`https://leselaut.com/video-course/a1/episode-${n})`), `discovery files link Episode ${n}`);
      assert.doesNotMatch(text, /Episode [1-8]:[^\n]*video(?!-course)/i, 'no video is promised for episodes without one');
      assert.ok(!text.includes('930'), 'A1 vocabulary count matches the page');
    }
    assert.ok(llmsFullTxt.includes('https://leselaut.com/podcasts/a1-karte-ab-10-euro-baeckerei'));
    assert.ok(llmsTxt.includes('https://leselaut.com/podcasts/a1-karte-ab-10-euro-baeckerei'));
    for (const text of [llmsTxt, llmsFullTxt]) assert.ok(!text.includes('a1-first-24-hours-germany'), 'retired podcast slug stays out of discovery files');
    const storyMod = await vite.ssrLoadModule('/app/stories/[storyId]/page.tsx');
    const [m8, m25] = await Promise.all([
      storyMod.generateMetadata({ params: Promise.resolve({ storyId: 'reading-a1-08-v1' }) }),
      storyMod.generateMetadata({ params: Promise.resolve({ storyId: 'reading-a1-25-v1' }) }),
    ]);
    assert.notEqual(m8.title.absolute, m25.title.absolute, 'duplicate story titles must produce distinct page titles');
    const aboutMod = await vite.ssrLoadModule('/app/about/page.tsx');
    assert.ok(aboutMod.metadata.title.absolute.length <= 60, `about title too long: ${aboutMod.metadata.title.absolute}`);
    assert.ok(aboutMod.metadata.description.length <= 160, 'about description too long');
    const vcMod = await vite.ssrLoadModule('/app/video-course/page.tsx');
    assert.ok(vcMod.metadata.description.length <= 160, 'video-course description too long');
    const aiCatalogRaw = readFileSync(new URL('../public/.well-known/ai-catalog.json', import.meta.url), 'utf8');
    assert.ok(aiCatalogRaw.length > 100, 'ai-catalog.json must be present');
    assert.doesNotMatch(aiCatalogRaw, /\bTODO\b/i, 'ai-catalog.json must not contain TODO placeholders');
    const aiCatalog = JSON.parse(aiCatalogRaw);
    assert.ok(Array.isArray(aiCatalog.entries) && aiCatalog.entries.length >= 3, 'ai-catalog.json must list core entries');
    for (const entry of aiCatalog.entries) {
      assert.match(entry.url, /^https:\/\/leselaut\.com\//, `valid catalog URL: ${entry.url}`);
      assert.ok(Array.isArray(entry.representativeQueries) && entry.representativeQueries.length >= 2, `representativeQueries for ${entry.identifier}`);
    }
    assert.ok(Array.isArray(seo.creator.knowsAbout) && seo.creator.knowsAbout.length >= 3);
    assert.equal(seo.organization.logo['@type'], 'ImageObject');
    const { matchRedirect } = await import('../node_modules/vinext/dist/config/config-matchers.js');
    const { default: nextConfig } = await vite.ssrLoadModule('/next.config.ts');
    const redirects = await nextConfig.redirects();
    const mkCtx = host => ({ headers: new Headers({ host }), cookies: {}, query: new URLSearchParams(), host });
    assert.deepEqual(matchRedirect('/', redirects, mkCtx('www.leselaut.com')), { destination: 'https://leselaut.com/', permanent: true });
    assert.deepEqual(matchRedirect('/stories/a1', redirects, mkCtx('www.leselaut.com')), { destination: 'https://leselaut.com/stories/a1', permanent: true });
    assert.equal(matchRedirect('/', redirects, mkCtx('leselaut.com')), null);
    for (const source of ['/podcasts/a1-first-24-hours-germany', '/stories/a1-first-24-hours-germany']) {
      assert.deepEqual(matchRedirect(source, redirects, mkCtx('leselaut.com')), {
        destination: 'https://leselaut.com/podcasts/a1-karte-ab-10-euro-baeckerei', permanent: true,
      });
    }
  } finally { await vite.close(); }
});

test('public illustrations are optimized WebP, web fonts stay compact and CloudFront caches illustrations', () => {
  const illustrations = readdirSync(new URL('../public/illustrations/', import.meta.url));
  assert.ok(illustrations.length >= 5);
  for (const file of illustrations) {
    assert.match(file, /\.webp$/, `Illustration must be WebP: ${file}`);
    const bytes = statSync(new URL(`../public/illustrations/${file}`, import.meta.url)).size;
    assert.ok(bytes <= 600 * 1024, `Illustration too large (${bytes} bytes): ${file}`);
  }
  assert.ok(statSync(new URL('../public/fonts/noto-sans.ttf', import.meta.url)).size <= 120 * 1024, 'noto-sans.ttf must stay subsetted');
  assert.ok(statSync(new URL('../public/fonts/bebas-neue.ttf', import.meta.url)).size <= 60 * 1024, 'bebas-neue.ttf must stay subsetted');
  const behaviors = awsStack.Resources.Distribution.Properties.DistributionConfig.CacheBehaviors;
  assert.ok(behaviors.some(b => b.PathPattern === '/illustrations/*'), 'CloudFront must cache /illustrations/*');
});

test('page titles keep German noun capitals visible', () => {
  const css = ['illustrated-ui', 'typography', 'globals'].map(name => readFileSync(new URL(`../app/${name}.css`, import.meta.url), 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(css, /Bebas/, 'a capitals-only font would hide noun capitals');
  assert.doesNotMatch(css, /(?:^|[}\s,])h[1-4]\s*(?:,[^{}]*)?\{[^}]*text-transform:\s*uppercase/, 'headings stay in normal case');
});
