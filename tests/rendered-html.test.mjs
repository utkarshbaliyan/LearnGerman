import { readFileSync } from 'node:fs';
const editions = JSON.parse(readFileSync(new URL('../app/lib/reading-editions.json', import.meta.url)));
const editionId = (level, number) => `reading-${level.toLowerCase()}-${String(number).padStart(2, '0')}-v${editions[level.toUpperCase()] ?? 1}`;
import assert from "node:assert/strict";
import test, { after } from "node:test";
import Module from 'node:module';
import { resolve } from './fixtures/worker-db.mjs';
import { createMember, useLocalKeys, checkGuestAccess } from './fixtures/member.mjs';

if (Module.registerHooks) Module.registerHooks({ resolve });
else Module.register('./fixtures/worker-db.mjs', import.meta.url); // Node 22.13–22.14
const member = await createMember();
after(useLocalKeys(member.jwks));

// A deployed isolate reuses its Worker module between requests. Importing a
// fresh bundle for every route retained every content catalog until test exit.
const workerModule = import(new URL("../dist/server/index.js", import.meta.url).href);
async function renderRoute(pathname, cookie = member.cookie) {
  const { default: worker } = await workerModule;

  return worker.fetch(
    new Request(`http://localhost${pathname}`, {
      headers: { accept: "text/html", cookie },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test('guests can browse and read stories while protected actions require sign-in', async () => {
  await checkGuestAccess(path => renderRoute(path, ''));
  assert.equal((await renderRoute('/books/a1/der-schluessel-im-blauen-korb/1', 'll-access=invalid')).status, 307);
});

function assertStoryAudio(html) {
  const audio=html.match(/<audio\b[^>]*>[\s\S]*?<\/audio>/)?.[0]??'';
  assert.match(audio,/<source[^>]+src="\/media\/stories\/compatible\/reading-[^"]+\.m4a"[^>]+type="audio\/mp4"/);
  assert.match(audio,/<source[^>]+src="\/audio\/reading\/reading-[^"]+\.webm"[^>]+type="audio\/webm"/);
  assert.ok(audio.indexOf('type="audio/mp4"')<audio.indexOf('type="audio/webm"'),'the compatible recording must be selected first');
}

test('public pages expose one canonical, crawlable topic guides and private-page noindex in server HTML', async () => {
  for (const path of ['/course', '/study-in-germany', '/stories/a2', '/grammar/lessons', '/grammar/lessons/dative-case-basics', '/grammar/lessons/genitive-verbs-and-double-accusative', '/exams', '/exams/a1', '/exams/a2', '/writing-speaking']) {
    const response = await renderRoute(path); assert.equal(response.status, 200, path);
    const html = await response.text();
    const canonicals = [...html.matchAll(/<link[^>]*rel="canonical"[^>]*href="([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(canonicals, [`https://leselaut.com${path}`]);
    assert.match(html, /property="og:image" content="https:\/\/leselaut.com\/social-card.png"/);
    if (path === '/grammar/lessons/dative-case-basics') { assert.match(html, /Common mistakes/); assert.match(html, /German examples with English meanings/); assert.match(html, /<h1>German Dative Case for Beginners<\/h1>/); assert.match(html, /"@type":"LearningResource"/); }
  }
  for (const path of ['/account', '/auth/reset-password', '/auth/confirm', '/active-learning']) {
    const html = await (await renderRoute(path)).text();
    assert.match(html, /<meta name="robots" content="[^"]*noindex/, path);
  }
  const sitemap = await renderRoute('/sitemap.xml'); assert.equal(sitemap.status, 200);
  const xml = await sitemap.text(); assert.match(xml, /<loc>https:\/\/leselaut.com\/grammar\/lessons\/dative-case-basics<\/loc>/); assert.doesNotMatch(xml, /\/grammar\/lessons\/a1-4-1</); assert.doesNotMatch(xml, /der-schluessel-im-blauen-korb\/\d+</); assert.match(xml, /\/video-course\/a1\/episode-0</); assert.match(xml, /\/video-course\/a1\/episode-1</); assert.match(xml, /\/video-course\/a1\/episode-8</); assert.doesNotMatch(xml, /\/video-course\/a1\/episode-(?:9|1\d|2\d)</); assert.doesNotMatch(xml, /\/stories\/practice\/reception-/); assert.doesNotMatch(xml, /<loc>[^<]*(?:\/auth\/|\/account|cloudfront|chatgpt)/);
  const robots = await renderRoute('/robots.txt'); assert.equal(robots.status, 200); assert.match(await robots.text(), /Sitemap: https:\/\/leselaut.com\/sitemap.xml/);
  assert.equal((await renderRoute('/grammar/lessons/not-a-lesson')).status, 404);
  const study = await (await renderRoute('/study-in-germany')).text();
  assert.match(study, /href="\/exams#exam-level-a1"/); assert.match(study, /href="\/exams#exam-level-a2"/);
  assert.doesNotMatch(study, /href="\/exams#exam-level-b/, 'link only to mock exams that exist');
  const task = await renderRoute('/writing-speaking/a2-3-4'); assert.equal(task.status, 200); const taskHtml = await task.text();
  assert.match(taskHtml, /<h1>Change an appointment<\/h1>/); assert.match(taskHtml, /<meta name="robots" content="noindex, follow"/); assert.match(taskHtml, /href="\/grammar\/lessons\/weil-dass-da-verb-at-end"/);
  assert.equal((await renderRoute('/writing-speaking/a1-1-1')).status, 404);
  assert.match(await (await renderRoute('/grammar/lessons/weil-dass-da-verb-at-end')).text(), /href="\/writing-speaking\/a2-3-4"/);
  const vocab = await renderRoute('/vocabulary/a1'); assert.equal(vocab.status, 200); const vocabHtml = await vocab.text();
  assert.match(vocabHtml, /<h1>A1 German vocabulary list<\/h1>/); assert.match(vocabHtml, /<td lang="de">der Abend<\/td><td>evening<\/td>/); assert.match(vocabHtml, /rel="canonical" href="https:\/\/leselaut.com\/vocabulary\/a1"/);
  assert.equal((await renderRoute('/vocabulary/c9')).status, 404); assert.equal((await renderRoute('/vocabulary/sources')).status, 200);
  const moved = await renderRoute('/grammar/lessons/a1-4-1'); assert.ok([301, 308].includes(moved.status), `old lesson URL status ${moved.status}`);
  assert.match(moved.headers.get('location') ?? '', /\/grammar\/lessons\/dative-case-basics$/);
  const bookPage = await (await renderRoute('/books/a1/der-schluessel-im-blauen-korb/1')).text(); assert.match(bookPage, /<meta name="robots" content="noindex, follow"/);
});

test('exam guides are linked from the pages learners start on', async () => {
  const links = async (path, cookie) => {
    const response = await renderRoute(path, cookie); assert.equal(response.status, 200, path);
    const html = await response.text();
    return ['a1', 'a2'].filter(level => html.includes(`href="/exams/${level}"`)).join();
  };
  for (const path of ['/', '/course', '/video-course']) assert.equal(await links(path), 'a1,a2', path);
  assert.equal(await links('/', ''), 'a1,a2', 'guest home');
  for (const level of ['a1', 'a2']) {
    assert.equal(await links(`/stories/${level}`), level);
    assert.equal(await links(`/vocabulary/${level}`), level);
  }
  assert.equal(await links('/grammar/lessons/dative-case-basics'), 'a1');
  assert.equal(await links('/grammar/lessons/dative-prepositions'), 'a2');
  for (const path of ['/stories/b1', '/vocabulary/b1', '/grammar/lessons/genitive-verbs-and-double-accusative']) assert.equal(await links(path), '', path);
});

test("Home previews a story for new visitors, highlights word practice and keeps a combined review entry", async () => {
  const response = await renderRoute("/");
  assert.equal(response.status, 200);
  const todayHtml = await response.text();
  assert.match(todayHtml, /aria-label="LeseLaut home"/);
  assert.match(todayHtml, /Try it: tap any German word/);
  assert.match(todayHtml, /class="story-preview-word"/);
  assert.match(todayHtml, /src="\/illustrations\/home-stories\.webp"/);
  assert.match(todayHtml, /href="\/stories\/reading-a1-01-v1"[^>]*>Read the full story/);
  assert.match(todayHtml, /aria-label="Vocabulary practice"/);
  assert.match(todayHtml, /Practise a word/);
  assert.match(todayHtml, /aria-label="Practice level"/);
  assert.match(todayHtml, /Open the word library/);
  assert.doesNotMatch(todayHtml, /href="\/active-learning"|data-area="active"/);
  assert.doesNotMatch(todayHtml, /role="tablist"|aria-label="Today and Review"/);
  const oldReview = await renderRoute('/review');
  assert.equal(oldReview.status, 307);
  assert.equal(new URL(oldReview.headers.get('location'), 'http://localhost').search, '?view=review');
  const review = await renderRoute('/?view=review');
  assert.equal(review.status, 200);
  const reviewHtml = await review.text();
  assert.match(reviewHtml, /aria-label="Practice and review"/);
  assert.match(reviewHtml, /Practice flashcards/);
  assert.match(reviewHtml, /Review words/);
  assert.doesNotMatch(reviewHtml, /aria-label="Flashcards and Review"|>Open review</);
  assert.doesNotMatch(reviewHtml, /Try it: tap any German word/);
  const stories = await renderRoute("/stories");
  assert.equal(stories.status, 200);
  const html = await stories.text();
  for (const path of ['/stories/reading-a1-19-v1', '/stories/reading-a2-72-v1', '/stories/reading-b1-18-v2', '/grammar/lessons/weil-dass-da-verb-at-end']) {
    assert.ok(html.includes(`href="${path}"`), path);
  }
  assert.match(html, /<main class="discovery-page">/);
  for (const level of ["a1", "a2", "b1", "b2"]) assert.ok(html.includes(`href="/stories/${level}"`));
  assert.doesNotMatch(html, /href="\/active-learning"/);
  assert.match(html, /<span>Video course<\/span>/);
  assert.match(html, /<span>Podcasts<\/span>/);
});

test('stories and grammar lessons of one level link to each other', async () => {
  const story = await (await renderRoute('/stories/reading-b1-02-v2')).text();
  assert.match(story, /href="\/grammar\/lessons\/genitive-case"/);
  const lesson = await (await renderRoute('/grammar/lessons/genitive-case')).text();
  assert.match(lesson, /href="\/stories\/reading-b1-02-v2"/);
  assert.equal(new Set(lesson.match(/href="\/stories\/reading-b1-[^"]+/g)).size, 3);
  assert.match(await (await renderRoute('/stories/reading-a1-55-v1')).text(), /href="\/exams\/a1"/);
  const guest = await (await renderRoute('/stories/reading-a1-55-v1', '')).text();
  assert.match(guest, /<a[^>]*rel="nofollow"[^>]*>Sign in to listen|<a[^>]*href="\/account[^"]*"[^>]*rel="nofollow"/);
});

test('story pages carry their vocabulary and translation in server HTML', async () => {
  const story = await (await renderRoute('/stories/reading-a1-55-v1')).text(), body = story.replace(/<script[\s\S]*?<\/script>/g, '');
  assert.match(body, /<h2>Useful words from this story<\/h2>/);
  assert.match(body, /<dt lang="de">Mittagspause<\/dt><dd>[^<]+<\/dd>/);
  assert.match(body, /Full English translation/);
  assert.match(body, /<p lang="en">[^<]*Ali/);
});

test('exam level guides are indexable with sample tasks, and the ten start screens are not', async () => {
  for (const level of ['a1', 'a2']) {
    const html = await (await renderRoute(`/exams/${level}`)).text(), body = html.replace(/<script[\s\S]*?<\/script>/g, '');
    assert.doesNotMatch(html, /<meta name="robots" content="[^"]*noindex/, level);
    assert.match(html, /"@type":"FAQPage"/);
    assert.match(body, /Show the answers/);
    assert.equal((body.match(/class="exam-test-row"/g) ?? []).length, 5);
    assert.match(body, /not affiliated with the Goethe-Institut/);
    assert.match(await (await renderRoute(`/exams/${level}-test-1`)).text(), /<meta name="robots" content="noindex, follow"/);
  }
  const moved = await renderRoute('/grammar/lessons/b2-6-4');
  assert.ok([301, 308].includes(moved.status));
  assert.match(moved.headers.get('location') ?? '', /\/grammar\/lessons\/modal-particles$/);
});

test('all story levels offer one toggle for all sentence translations', async () => {
  for (const level of ['a1', 'a2', 'b1', 'b2']) {
    const response = await renderRoute(`/stories/${editionId(level, 1)}`);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.equal((html.match(/class="reading-translation-toggle"/g) ?? []).length, 1);
    assert.match(html, /Show English translations/);
    assert.equal((html.match(/<fieldset/g) ?? []).length, level === 'b2' ? 6 : 4, `${level}: expanded comprehension quiz`);
    assert.doesNotMatch(html, /class="reading-sentence-translation"/);
    assert.doesNotMatch(html, /Need the gist in English/);
    assert.match(html, /aria-label="Add words to review"/);
    assert.match(html, /Click on the words in the story to add them to review\./);
    assert.equal((html.match(/Add to review<\/button>/g) ?? []).length, 1);
    assert.doesNotMatch(html, /Word stack|Your next useful word starts here|Word library →|Saved words share one schedule/);
  }
});

test("A1 Books keeps the source paragraphs with one audio control, one English toggle and no questions", async () => {
  const index = await renderRoute('/books');
  assert.equal(index.status, 200);
  const indexHtml = await index.text();
  assert.match(indexHtml, /Der Schlüssel im blauen Korb/);
  assert.match(indexHtml, /href="\/books\/a1\/der-schluessel-im-blauen-korb"/);
  assert.equal((indexHtml.match(/class="book-shelf-item"/g) ?? []).length, 3);
  assert.match(indexHtml, /href="\/books\/a2\/nicht-nur-ein-profil"/);
  assert.equal((indexHtml.match(/aria-label="Open Der Schlüssel im blauen Korb"/g) ?? []).length, 1);
  assert.doesNotMatch(indexHtml, /Start reading|Continue reading|Chapter 1|Contents|Die Ankunft|book-chapter-item/);
  const contents = await renderRoute('/books/a1/der-schluessel-im-blauen-korb');
  assert.equal(contents.status, 200);
  const contentsHtml = await contents.text();
  assert.match(contentsHtml, /Start reading/);
  assert.match(contentsHtml, /href="\/books\/a1\/der-schluessel-im-blauen-korb\/1"/);
  assert.match(contentsHtml, /href="\/books\/a1\/der-schluessel-im-blauen-korb\/21"/);
  assert.equal((contentsHtml.match(/class="book-chapter-item"/g) ?? []).length, 10);
  for (const page of [1, 200]) {
    const response = await renderRoute(`/books/a1/der-schluessel-im-blauen-korb/${page}`);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.equal((html.match(/<audio /g) ?? []).length, 1, `page ${page}: one player for the page`);
    assert.equal((html.match(/class="book-paragraph"/g) ?? []).length, 4);
    assert.equal((html.match(/class="reading-translation-toggle"/g) ?? []).length, 1);
    assert.match(html, /Show English translations/);
    assert.doesNotMatch(html, /class="book-paragraph-translation"|class="book-paragraph-summary"/);
    assert.match(html, /Bookmark this page/);
    assert.match(html, /href="\/books\/a1\/der-schluessel-im-blauen-korb">Contents<\/a>/);
    assert.match(html, /class="book-volume book-volume--page"/);
    assert.doesNotMatch(html, /In English ·/);
    assert.match(html, /class="reading-help">Hover or tap a word for its meaning\./);
    assert.match(html, /aria-label="Add words to review"/);
    assert.match(html, /Click on the words in the book to add them to review\./);
    assert.equal((html.match(/Add to review<\/button>/g) ?? []).length, 1);
    assert.doesNotMatch(html, /Reading practice|Check my answers|Two small questions/);
  }
  assert.equal((await renderRoute('/books/a1/der-schluessel-im-blauen-korb/201')).status, 404);
  const oldPage = await renderRoute('/books/a1/unser-leben-in-lindenstadt/21');
  assert.equal(oldPage.status, 308);
  assert.equal(new URL(oldPage.headers.get('location'), 'http://localhost').pathname, '/books/a1/der-schluessel-im-blauen-korb/21');
});

test("old chapter bookmarks open their matching stories", async () => {
  for (const pathname of [
    "/course/a1/chapter-1",
    "/course/a1/chapter-2",
    "/course/a1/chapter-24",
    "/course/a2/chapter-1",
    "/course/a2/chapter-24",
    "/course/b1/chapter-1",
    "/course/b1/chapter-24",
  ]) {
    const response = await renderRoute(pathname);
    assert.equal(response.status, 308, pathname);
    assert.equal(new URL(response.headers.get("location")).origin,"https://leselaut.com");
    const match = /\/course\/(a1|a2|b1)\/chapter-(\d+)/.exec(pathname);
    assert.equal(new URL(response.headers.get("location"), "http://localhost").pathname,
      `/stories/${editionId(match[1], match[2])}`);
  }
});

test("writing tutor requires account authentication before invoking a provider", async () => {
  const { default: worker } = await import(new URL("../dist/server/index.js", import.meta.url).href);
  const response = await worker.fetch(new Request("http://localhost/api/tutor/writing", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ taskId: "a2-1-1", action: "check", answer: "Ich wohne in Berlin." }),
  }), { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
  assert.equal(response.status, 401);
  assert.match((await response.json()).error, /Sign in/);
});

test("retired library and daily practice bookmarks redirect to current learning", async () => {
  for (const [from, to, status] of [["/stories/previous", "/stories", 308], ["/practice", "/active-learning", 307]]) {
    const response = await renderRoute(from);
    assert.equal(response.status, status);
    assert.equal(new URL(response.headers.get("location"), "http://localhost").pathname, to);
  }
});

test("grammar exposes complete, accessible case recall tables without loading exercises", async () => {
  const response = await renderRoute("/grammar/cheat-sheets");
  assert.equal(response.status, 200);
  const html = (await response.text()).replace(/<!--.*?-->/g, "");
  assert.match(html, /German cases cheat sheet/);
  for (const id of ["articles", "indefinite", "negative", "personal", "reflexive", "possessive-articles", "possessive-pronouns", "demonstratives", "relative", "adjectives-weak", "adjectives-mixed", "adjectives-strong", "nouns", "weak-nouns", "prepositions", "two-way", "verbs"]) {
    assert.ok(html.includes(`id="${id}"`), `Missing ${id} sheet`);
    assert.ok(html.includes(`href="#${id}"`), `Missing ${id} navigation`);
  }
  assert.equal((html.match(/<table>/g) ?? []).length, 22);
  assert.match(html, /scope="col"/);
  assert.match(html, /scope="row"/);
  assert.match(html, /Movement alone does not mean accusative/);
  assert.match(html, /Genitive personal pronouns are formal or literary/);
  assert.match(html, /denen/);
  assert.match(html, /des Herzens/);
  assert.doesNotMatch(html, /Choose your practice set/);
  const grammar = await renderRoute("/grammar");
  assert.match(await grammar.text(), /href="\/grammar\/cheat-sheets"/);
});

test("free grammar maps are public, indexable and link to files that exist", async () => {
  const response = await renderRoute("/maps");
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /<h1>Free German grammar maps<\/h1>/);
  assert.doesNotMatch(html, /<meta name="robots" content="[^"]*noindex/);
  const files = new Set([...html.matchAll(/(?:href|src)="(\/maps\/[^"]+)"/g)].map(match => match[1]));
  assert.equal(files.size, 2, "one PDF and its preview");
  for (const file of files) assert.ok(readFileSync(new URL(`../public${file}`, import.meta.url)).byteLength > 10_000, file);
  assert.match(html, /href="\/grammar\/lessons\/two-way-prepositions-wechselpraepositionen"/);
  assert.match(await (await renderRoute("/grammar/cheat-sheets")).text(), /href="\/maps"/);
});


test("shows paused Active Learning without practice controls and redirects retired task links", async () => {
  const home = await renderRoute("/active-learning"); assert.equal(home.status, 200);
  const html = await home.text(); assert.match(html, /<main class="active-learning translation-page">/); assert.match(html, /Active Learning is paused/); assert.doesNotMatch(html, /Generate sentences|href="\/active-learning"/);
  assert.doesNotMatch(html, /<textarea|type="file"|Start recording/); assert.doesNotMatch(html, /active-a1-m01|German you can use|MODULE|Try a new introduction/);
  for (const id of ["active-a1-m01-l01-v1", "active-a2-m09-l03-v1", "active-b1-m12-l04-v1"]) {
    const old = await renderRoute(`/active-learning/${id}`); assert.equal(old.status, 307); assert.equal(new URL(old.headers.get("location"), "http://localhost").pathname, "/active-learning");
  }
  assert.equal((await renderRoute("/api/active-learning/translation")).status, 401);
});


test("renders the graded reading path and independent story pages", async () => {
  for (const level of ["A1", "A2", "B1"]) {
    const old = await renderRoute(`/stories?level=${level}`); assert.equal(old.status,308);
    assert.equal(old.headers.get("location"), `https://leselaut.com/stories/${level.toLowerCase()}`);
    const response = await renderRoute(`/stories/${level.toLowerCase()}`); assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /<main class="reading-path level-library">/); assert.doesNotMatch(html, /Previous story library/);
    assert.ok(html.includes(editionId(level, 1)));
  }
  for (const id of [editionId("A1", 1), editionId("A2", 18), editionId("B1", 24)]) {
    const response = await renderRoute(`/stories/${id}`); assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /Comprehension quiz/); assert.match(html, /Show English translations/);
    assert.doesNotMatch(html, /Need the gist in English/);
    assert.match(html, /Check my answers/);
    const related = html.match(/aria-labelledby="related-stories"[^>]*>(.*?)<\/section>/s)?.[1] ?? '';
    const links = [...related.matchAll(/href="\/stories\/(reading-[^"]+)"/g)].map(match => match[1]);
    assert.ok(links.length > 0 && links.length <= 2);
    assert.equal(new Set([...links, id]).size, links.length + 1);
    assert.doesNotMatch(html, /Notice the grammar|Practice this grammar|useful words &amp; phrases/);
    assert.doesNotMatch(html, /src=["'][^"']*story-\d+\.webm/);
    assertStoryAudio(html);
    assert.match(html, /aria-label="Narration speed"/);
    assert.match(html, /data-reading-word="0"/);
    assert.doesNotMatch(html, /Device voice/);
  }
  for (const [level, total] of [['a1',104],['a2',150],['b1',200]]) {
    const response = await renderRoute(`/stories/${editionId(level, total)}`);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /Comprehension quiz/);
    assert.doesNotMatch(html, /Notice the grammar|Open grammar recall tables/);
    assertStoryAudio(html);
    assert.doesNotMatch(html, /Narration is unavailable/);
    assert.ok(html.replace(/<!--.*?-->/gs, "").includes(`${total}/${total}`));
  }
  assert.equal((await renderRoute('/stories/reading-a1-999-v1')).status, 404);
});

test('practical reading and listening samples are linked and render accessible first activities', async()=>{
 const index=await renderRoute('/stories/practice');assert.equal(index.status,200);assert.match(await index.text(),/Choosing accommodation/);
 for(const id of ['reception-a1-01-v1','reception-a2-18-v1','reception-b1-04-v1']){
  const response=await renderRoute(`/stories/practice/${id}`);assert.equal(response.status,200);const html=await response.text();
  assert.match(html,/Practical reading/);assert.match(html,/Check my understanding/);assert.match(html,/seven days later/);assert.match(html,/English word help/);
 }
 const missing=await renderRoute('/stories/practice/not-a-lesson');assert.equal(missing.status,404);
 const story=await renderRoute('/stories/reading-a2-18-v1');assert.match(await story.text(),/\/stories\/practice\/reception-a2-18-v1/);
});


test('old B1 story bookmarks open the current edition and invalid editions remain unavailable', async () => {
  if (editions.B1 === 2) for (const number of [1, 24, 200]) {
    const oldId = `reading-b1-${String(number).padStart(2, '0')}-v1`;
    const response = await renderRoute(`/stories/${oldId}`);
    assert.equal(response.status, 308);
    assert.equal(new URL(response.headers.get('location'), 'http://localhost').pathname, `/stories/${editionId('B1', number)}`);
  }
  for (const id of ['reading-b1-999-v1', 'reading-b1-01-v99'])
    assert.equal((await renderRoute(`/stories/${id}`)).status, 404);
});

test('grammar hub presents A1–C1 counts, topic search and linked course lessons', async () => {
  const grammar=await renderRoute('/grammar');
  assert.equal(grammar.status,200);
  const html=(await grammar.text()).replaceAll('<!-- -->','');
  assert.match(html,/German Grammar Practice — A1 to C1/);
  assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1);
  assert.match(html,/144 lessons from A1 to C1/);
  assert.match(html,/Your grammar progress/);
  assert.match(html,/Choose a level and a lesson\./);
  assert.match(html,/Find a topic across A1–C1/);
  assert.match(html,/<b>B2<\/b><span>36 lessons<\/span>/);
  assert.match(html,/<b>C1<\/b><span>36 lessons<\/span>/);
  assert.match(html,/href="\/grammar\/lessons\/personal-pronouns-and-sein"/);
  for (const slug of ['accusative-prepositions', 'genitive-case', 'konjunktiv-2-present']) {
    assert.ok(html.includes(`href="/grammar/lessons/${slug}"`), slug);
  }
  assert.match(html,/href="\/grammar\/reference"/);
  assert.match(html,/href="\/grammar\/lessons"/);
  assert.match(html,/href="\/grammar\/cheat-sheets"/);
  assert.match(html,/German grammar in everyday sentences/);
  assert.doesNotMatch(html,/Lesson explanation/);
});

test('grammar lesson player presents concise, interactive steps and closed reference notes', async () => {
  const response=await renderRoute('/grammar?lesson=a1-1-1');
  assert.equal(response.status,200);
  const html=(await response.text()).replaceAll('<!-- -->','');
  assert.match(html,/Lesson explanation/);
  assert.equal((html.match(/<h1[ >]/g) ?? []).length, 1);
  assert.match(html,/<h1>Personal pronouns and sein<\/h1>/);
  assert.match(html,/A1 · Module 1/);
  assert.match(html,/A first afternoon in Bonn/);
  assert.match(html,/Tap a sentence to explore its meaning and grammar/);
  assert.match(html,/When and how to use it/);
  assert.match(html,/Details, exceptions and useful distinctions/);
  assert.match(html,/data-art="friends"/);
  assert.equal((html.match(/aria-label="Explore sentence /g) ?? []).length, 6);
  assert.ok(html.indexOf('id="grammar-scene"') < html.indexOf('id="grammar-understand"'));
  assert.match(html,/Step 2 · The rule/);
  assert.match(html,/One rule to remember/);
  assert.match(html,/Quick check/);
  assert.match(html,/Complete present-tense conjugation of sein/);
  assert.match(html,/Which German pronoun means I/);
  assert.match(html,/Examples in context/);
  assert.match(html,/Reveal the revision/);
  assert.ok(html.indexOf('id="grammar-understand"') < html.indexOf('id="grammar-forms"'));
  assert.ok(html.indexOf('id="grammar-forms"') < html.indexOf('id="grammar-explore"'));
  assert.ok(html.indexOf('id="grammar-explore"') < html.indexOf('id="grammar-practice"'));
  assert.ok(html.indexOf('id="lesson-forms-table"') < html.indexOf('id="grammar-practice"'));
  assert.ok(html.indexOf('id="grammar-practice"') < html.indexOf('class="grammar-reference-notes"'));
  assert.doesNotMatch(html.match(/<details class="grammar-reference-notes"[^>]*>/)?.[0] ?? '', /\bopen\b/);
  assert.doesNotMatch(html.match(/<details class="lesson-deep-dive"[^>]*>/)?.[0] ?? '', /\bopen\b/);
  assert.match(html,/Back to grammar course|Grammar course/);
  assert.match(html,/href="\/grammar\/reference"/);
});

test('grammar reference exposes a complete linked reference', async () => {
  const reference=await renderRoute('/grammar/reference');
  assert.equal(reference.status,200);
  const content=await reference.text();
  assert.match(content,/href="\/grammar\/lessons\/personal-pronouns-and-sein"/);
  assert.match(content,/href="\/grammar\/lessons\/c1-grammar-review"/);
  assert.match(content,/href="\/grammar\/lessons\/b2-grammar-review"/);
  assert.doesNotMatch(content,/href="\/grammar\?lesson=/);
  assert.match(content,/lexical exceptions/);
  assert.match(content,/grammis.ids-mannheim.de/);
  assert.equal((content.match(/<table>/g)??[]).length,9);
});

test('SEO completeness: FAQ schema, creator bio, breadcrumbs, linked practice hub, WebP home art and branded 404', async () => {
  const courseHtml = await (await renderRoute('/course')).text();
  assert.match(courseHtml, /"@type":"FAQPage"/);
  const aboutHtml = await (await renderRoute('/about')).text();
  assert.match(aboutHtml, /"@type":"AboutPage"/);
  assert.match(aboutHtml, /"@type":"Person"/);
  assert.match(aboutHtml, /Creator and editorial process/);
  const storiesHtml = await (await renderRoute('/stories')).text();
  assert.match(storiesHtml, /href="\/stories\/practice"/);
  const homeHtml = await (await renderRoute('/')).text();
  assert.match(homeHtml, /Your German, at a glance/);
  assert.match(homeHtml, /\/illustrations\/home-stories\.webp/);
  assert.match(homeHtml, /src="\/illustrations\/home-stories\.webp"[^>]*loading="eager"/);
  assert.doesNotMatch(homeHtml, /\/illustrations\/reading-room\.png/);
  const { default: worker } = await workerModule;
  const wwwHome = await worker.fetch(new Request('https://www.leselaut.com/', { headers: { accept: 'text/html' } }), { ASSETS: { fetch: async () => new Response('Not found', { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
  assert.ok([301, 308].includes(wwwHome.status), `www root should permanently redirect, got ${wwwHome.status}`);
  assert.equal(wwwHome.headers.get('location'), 'https://leselaut.com/');
  const wwwSub = await worker.fetch(new Request('https://www.leselaut.com/stories/a1', { headers: { accept: 'text/html', cookie: member.cookie } }), { ASSETS: { fetch: async () => new Response('Not found', { status: 404 }) } }, { waitUntil() {}, passThroughOnException() {} });
  assert.ok([301, 308].includes(wwwSub.status), `www subpath should permanently redirect, got ${wwwSub.status}`);
  assert.equal(wwwSub.headers.get('location'), 'https://leselaut.com/stories/a1');
  for (const path of ['/books', '/grammar', '/grammar/reference', '/grammar/cheat-sheets', '/maps', '/vocabulary', '/vocabulary/sources', '/stories/practice', '/about', '/privacy', '/support']) {
    const res = await renderRoute(path);
    assert.equal(res.status, 200, path);
    assert.match(await res.text(), /"@type":"BreadcrumbList"/, `missing BreadcrumbList on ${path}`);
  }
  const missing = await renderRoute('/this-page-does-not-exist');
  assert.equal(missing.status, 404);
  const missingHtml = await missing.text();
  assert.match(missingHtml, /couldn&#x27;t find that page|couldn't find that page/i);
  assert.match(missingHtml, /href="\/stories"/);
});
