import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const vite = await createServer({
  appType: "custom",
  configFile: false,
  root,
  resolve: { alias: { "@": root } },
  optimizeDeps: { noDiscovery: true, include: [] },
  server: {
    middlewareMode: true,
    ws: false,
    watch: null,
  },
});

after(async () => {
  await vite.close();
});

async function readCssTree(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const contents = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        return readCssTree(entryPath);
      }
      return entry.name.endsWith(".css") ? readFile(entryPath, "utf8") : "";
    }),
  );
  return contents.join("\n");
}

test("vocabulary pie shows shared states, including a full slice, an empty collection and loading", async () => {
  const { VocabularyProgressChart } = await vite.ssrLoadModule("/app/vocabulary/progress-chart.tsx");
  const p = await vite.ssrLoadModule("/app/lib/progress-sync.ts");
  const words = ["Haus", "Baum", "Buch", "Tür"].map((german, index) => ({ german, english: ["house", "tree", "book", "door"][index] }));
  let progress = p.setVocabularyStatus(p.emptyVocabularyProgress(), words[0], "learned", 100);
  progress = p.setVocabularyStatus(progress, words[1], "review", 101);
  const counts = () => ({
    learned: words.filter(w => p.isVocabularyLearned(progress, w)).length,
    review: words.filter(w => p.isVocabularyReview(progress, w)).length,
    unlearned: words.filter(w => !p.isVocabularyLearned(progress, w) && !p.isVocabularyReview(progress, w)).length,
  });
  const render = props => renderToStaticMarkup(React.createElement(VocabularyProgressChart, { hydrated: true, scope: "A1 · all vocabulary", ...props }));
  assert.deepEqual(counts(), { learned: 1, review: 1, unlearned: 2 });
  const mixed = render(counts());
  assert.match(mixed, /aria-label="25% learned: 1 learned, 1 in review, 2 unlearned"/);
  assert.match(mixed, /<text x="60" y="59" text-anchor="middle">25%<\/text>/);
  assert.equal((mixed.match(/<path /g) ?? []).length, 3);
  assert.match(mixed, /25%/); assert.match(mixed, /50%/);
  assert.doesNotMatch(mixed, /NaN|Infinity/);
  progress = p.setVocabularyStatus(progress, words[0], "review", 102);
  assert.deepEqual(counts(), { learned: 0, review: 2, unlearned: 2 });
  assert.match(render(counts()), /aria-label="0% learned: 0 learned, 2 in review, 2 unlearned"/);
  for (const state of ["learned", "review", "unlearned"]) {
    const full = render({ learned: 0, review: 0, unlearned: 0, [state]: 4 });
    assert.match(full, new RegExp(`<circle class="vocab-pie-${state}"`));
    assert.doesNotMatch(full, /<path /); assert.match(full, /100%/);
  }
  const empty = render({ learned: 0, review: 0, unlearned: 0 });
  assert.match(empty, /No words in this collection/); assert.doesNotMatch(empty, /NaN|Infinity|100%/);
  assert.match(render({ learned: 1, review: 0, unlearned: 17396 }), /&lt;0\.1%/);
  const loading = render({ learned: 1, review: 1, unlearned: 2, hydrated: false });
  assert.match(loading, /aria-busy="true"/); assert.match(loading, /Loading vocabulary progress/);
  assert.doesNotMatch(loading, /<path |25%|50%/);
});

test("FSRS ratings preserve memory across account sync and schedule due-only repeats", async () => {
  const p = { ...await vite.ssrLoadModule("/app/lib/progress-sync.ts"), ...await vite.ssrLoadModule("/app/lib/flashcard-progress.ts") };
  const s = await vite.ssrLoadModule("/app/lib/flashcard-scheduler.ts");
  const { vocabularyPracticeQueue } = await vite.ssrLoadModule("/app/vocabulary/review-queue.ts");
  const word = { id: "learn", german: "lernen", english: "to learn" };
  const now = Date.UTC(2026, 8, 6);
  const initial = p.setVocabularyStatus(p.emptyVocabularyProgress(), word, "review", now);
  const choices = s.flashcardOptions(undefined, now);
  assert.equal(choices[1].card.due.getTime() - now, 60000);
  assert.equal(choices[3].card.due.getTime() - now, 600000);
  assert.ok(choices[4].card.due > choices[3].card.due);
  let progress = p.rateVocabularyFlashcard(initial, word, 3, now);
  const key = p.vocabularyCardKey(word);
  assert.equal(progress.cards[key].memory.reps, 1);
  assert.equal(p.isVocabularyLearned(progress, word), false);
  assert.deepEqual(vocabularyPracticeQueue([word], progress, now, true), []);
  const due = progress.cards[key].dueAt;
  assert.deepEqual(vocabularyPracticeQueue([word], progress, due, true), [word]);
  progress = p.mergeVocabularyProgress({}, JSON.parse(JSON.stringify(progress)));
  progress = p.rateVocabularyFlashcard(progress, word, 3, due);
  assert.equal(progress.cards[key].memory.reps, 2);
  assert.equal(progress.cards[key].memory.state, 2);
  assert.ok(progress.cards[key].intervalMinutes >= 1440);
  progress = p.rateVocabularyFlashcard(progress, word, 1, progress.cards[key].dueAt);
  assert.equal(progress.cards[key].memory.lapses, 1);
  assert.equal(progress.cards[key].memory.state, 3);
  assert.equal(progress.cards[key].intervalMinutes, 10);
  assert.deepEqual(p.readReviewCards({ [key]: { ...progress.cards[key], memory: { state: 2 } } }), {});
  assert.throws(() => p.rateVocabularyFlashcard(progress, word, 0, now));
  const source = await readFile(path.join(root, "app/vocabulary/practice.tsx"), "utf8");
  assert.doesNotMatch(source, /Custom review interval|Repeat in|>Schedule</);
  assert.match(source, /Rate your recall/);
});

function contrastRatio(foreground, background) {
  const channels = (hex) => hex.match(/[a-f\d]{2}/gi).map((part) => {
    const value = Number.parseInt(part, 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = (hex) => {
    const [red, green, blue] = channels(hex);
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const values = [luminance(foreground), luminance(background)].sort((left, right) => right - left);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

test("emits the catalog's animation and scrolling utilities", async () => {
  const css = await readCssTree(path.join(root, "dist"));

  assert.match(css, /--tw-enter-opacity/);
  assert.match(css, /scrollbar-width:\s*thin/);
  assert.match(css, /scrollbar-width:\s*none/);
  assert.match(css, /scrollbar-gutter:\s*stable/);
  assert.match(css, /scroll-fade-reveal-b/);
  assert.match(css, /mask-image:/);
  assert.match(css, /tw-shimmer/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);

  const globals = await readFile(path.join(root, "app/globals.css"), "utf8");
  assert.match(
    globals,
    /html\[data-theme="dark"\] \.level-switcher button\.is-active\s*\{[^}]*background:\s*#090a0d;[^}]*color:\s*#f7f7f8;/s,
  );
  assert.match(
    globals,
    /html\[data-theme="dark"\] \.level-switcher button\.is-active :where\(b, span\)\s*\{\s*color:\s*#f7f7f8;/,
  );
});

test("keeps shared button and inverse-surface colors readable in both themes", async () => {
  const globals = await readFile(path.join(root, "app/globals.css"), "utf8");
  const button = await readFile(path.join(root, "components/ui/button.tsx"), "utf8");

  const palette = await readFile(path.join(root, "app/platform-colours.css"), "utf8");
  const readColors = (block) => Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[a-f\d]{6})\s*;/gi)].map(([, name, value]) => [name, value]),
  );
  const light = readColors(palette.match(/:root\s*\{([^}]+)\}/s)[1]);
  const dark = { ...light, ...readColors(palette.match(/html\[data-theme="dark"\]\s*\{([^}]+)\}/s)[1]) };
  for (const [theme, colors] of Object.entries({ light, dark })) {
    const readable = (foreground, background) => assert.ok(
      contrastRatio(colors[foreground], colors[background]) >= 4.5,
      `${theme}: ${foreground} on ${background} must meet normal-text contrast`,
    );
    for (const surface of ["paper", "white"]) {
      readable("ink", surface);
      readable("ink-soft", surface);
    }
    for (const tone of ["sage", "sky", "lilac", "peach", "butter"]) {
      readable(`tone-${tone}-ink`, `tone-${tone}`);
      readable("section-on", `tone-${tone}-ink`);
      readable("ink", `tone-${tone}`);
      readable("ink-soft", `tone-${tone}`);
    }
    readable("inverse-foreground", "inverse-surface");
    readable("inverse-muted", "inverse-surface");
  }
  assert.match(globals, /button:not\(\[data-slot="button"\]\)/);
  assert.match(globals, /\[data-slot="button"\]:disabled\s*\{[^}]*background:\s*var\(--muted\)[^}]*color:\s*var\(--muted-foreground\)[^}]*opacity:\s*1/s);
  assert.doesNotMatch(globals, /\.story-word-gloss\s+(?:span|strong)\s*\{[^}]*color:\s*(?:#fff|rgba\(255)/i);
  assert.match(palette, /\.story-word-gloss\s+:is\(span,\s*strong,\s*\.gloss-save-btn\)\s*\{\s*color:\s*inherit;\s*\}/);
  assert.doesNotMatch(button, /disabled:opacity-50/);
});

test("synchronizes equivalent vocabulary and grammar mastery across routes", async () => {
  const {
    emptyVocabularyProgress,
    isVocabularyLearned,
    mergeGrammarProgressWithCourse,
    readCourseProgress,
    readGrammarProgress,
    readVocabularyProgress,
    setVocabularyStatus,
    syncGrammarLessonToCourse,
    syncGrammarLessonToLibrary,
    writeVocabularyProgress,
  } = await vite.ssrLoadModule("/app/lib/progress-sync.ts");
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const catalogWord = { id: "a1-001", german: "der Name", english: "name" };
  const chapterWord = { id: "name", german: "der Name, die Namen", english: "name" };

  writeVocabularyProgress(storage, setVocabularyStatus(emptyVocabularyProgress(), chapterWord, "learned"));
  assert.equal(isVocabularyLearned(readVocabularyProgress(storage, [catalogWord]), catalogWord), true);

  values.set("leselaut:vocabulary:a1-b1", JSON.stringify({ completed: ["a1-001"], review: [] }));
  values.delete("leselaut:vocabulary-progress:v2");
  const migrated = readVocabularyProgress(storage, [catalogWord]);
  assert.equal(isVocabularyLearned(migrated, chapterWord), true);
  writeVocabularyProgress(storage, setVocabularyStatus(migrated, catalogWord, "unlearned"));
  assert.equal(isVocabularyLearned(readVocabularyProgress(storage, [catalogWord]), chapterWord), false);

  values.set("leselaut:vocabulary-progress:v2", JSON.stringify({ learnedKeys: ["de:lernt"], reviewKeys: [], legacyMigrated: true }));
  assert.equal(
    isVocabularyLearned(readVocabularyProgress(storage), { german: "lernen", english: "to learn" }),
    true,
  );

  syncGrammarLessonToLibrary(storage, "a1-1-1", { Recognition: 88 }, 88, false);
  assert.equal(readGrammarProgress(storage).sets["a1-1-1"].Recognition, 88);

  syncGrammarLessonToCourse(storage, "a1-1-1", { Production: 92 }, 92);
  const course = readCourseProgress(storage);
  assert.equal(course.chapters["a1-1-1"].grammarSets.Production, 92);
  const merged = mergeGrammarProgressWithCourse(readGrammarProgress(storage), course, {
    "a1-1-1": ["Recognition", "Production"],
  });
  assert.equal(merged.completed.includes("a1-1-1"), true);
  assert.equal(merged.scores["a1-1-1"], 92);
});

test("merges cloud progress without losing learned or review state", async () => {
  const { mergeProgress } = await vite.ssrLoadModule("/app/lib/cloud-progress.ts");

  assert.deepEqual(
    mergeProgress(
      "vocabulary",
      { learnedKeys: ["de:lernen"], reviewKeys: ["de:gehen"], legacyMigrated: true },
      { learnedKeys: ["de:gehen", "de:sprechen"], reviewKeys: ["de:schreiben"] },
    ),
    {
      learnedKeys: ["de:gehen", "de:sprechen", "de:lernen"],
      reviewKeys: ["de:schreiben"],
      legacyMigrated: true,
    },
  );
  assert.deepEqual(mergeProgress("stories", ["local-story"], ["remote-story"]), { entries: {
    "remote-story": { completed: true, updatedAt: 0 }, "local-story": { completed: true, updatedAt: 0 },
  } });
});

test("uses account-owned durable progress and production email confirmation", async () => {
  const [saveSource, syncSource, listenerSource, callbackSource, accountSource, databaseSource, apiSource] = await Promise.all([
    readFile(path.join(root, "app/lib/cloud-progress-save.ts"), "utf8"),
    readFile(path.join(root, "app/lib/cloud-progress.ts"), "utf8"),
    readFile(path.join(root, "app/components/cloud-progress-sync.tsx"), "utf8"),
    readFile(path.join(root, "app/auth/confirm/page.tsx"), "utf8"),
    readFile(path.join(root, "app/account/account-client.tsx"), "utf8"),
    readFile(path.join(root, "db/index.ts"), "utf8"),
    readFile(path.join(root, "app/api/progress/route.ts"), "utf8"),
  ]);

  assert.match(saveSource, /pendingProgress\.set/);
  assert.doesNotMatch(saveSource, /cloudAuthenticated !== true\) return/);
  assert.match(syncSource, /CLOUD_PROGRESS_OWNER_STORAGE_KEY/);
  assert.match(listenerSource, /onAuthStateChange/);
  assert.match(listenerSource, /addEventListener\("online"/);
  assert.match(callbackSource, /confirmAuthSession/);
  assert.match(accountSource, /AUTH_CONFIRM_URL/);
  assert.doesNotMatch(accountSource, /window\.location\.origin.*auth\/confirm/);
  assert.match(apiSource, /userId: auth\.user\.id/);
  assert.doesNotMatch(databaseSource, /CREATE TABLE|ALTER TABLE/);
});

test("gives every transferable course vocabulary item a standalone card", async () => {
  const { getCourseChapter, COURSE_LEVELS, CHAPTERS_PER_LEVEL } = await vite.ssrLoadModule(
    "/app/course/course-data.ts",
  );
  const { ALL_VOCABULARY } = await vite.ssrLoadModule("/app/vocabulary/data.ts");
  const { vocabularyProgressKeys } = await vite.ssrLoadModule("/app/lib/progress-sync.ts");
  const catalogKeys = new Set(ALL_VOCABULARY.flatMap(vocabularyProgressKeys));
  const unmatched = [];

  for (const level of COURSE_LEVELS) {
    for (let number = 1; number <= CHAPTERS_PER_LEVEL; number += 1) {
      const chapter = getCourseChapter(level, number);
      for (const word of chapter.vocabulary) {
        if (!vocabularyProgressKeys(word).some((key) => catalogKeys.has(key))) {
          unmatched.push(`${level}-${number}: ${word.german} — ${word.english}`);
        }
      }
    }
  }

  assert.deepEqual(unmatched, []);
});

test("provides a deduplicated vocabulary catalog with infinitive verb headwords", async () => {
  const {
    ALL_VOCABULARY,
    CORE_VOCABULARY,
    LEGACY_VOCABULARY,
    B2_VOCABULARY,
    TOTAL_VOCABULARY_TARGET,
    VOCABULARY_LEVEL_COUNTS,
    VIDEO_COURSE_VOCABULARY,
    isStandaloneVocabularyHeadword,
    vocabularyVerbLemmaKey,
    vocabularyVerbType,
    vocabularyWordClass,
  } = await vite.ssrLoadModule("/app/vocabulary/data.ts");
  const word = (german, english, category) => ({ id: "test", german, english, category, level: "B1" });

  assert.equal(TOTAL_VOCABULARY_TARGET, 18300);
  // The A1 video course appends its new single-word headwords (IDs vc-a1-*) after the original catalogue.
  const course = VIDEO_COURSE_VOCABULARY.length;
  assert.ok(course >= 7); // grows as more episodes join the catalogue
  assert.ok(VIDEO_COURSE_VOCABULARY.every((word) => word.id.startsWith("vc-a1-") && word.level === "A1"));
  assert.equal(ALL_VOCABULARY.length, 17397 + course);
  assert.equal(CORE_VOCABULARY.length, 2011);
  assert.deepEqual(VOCABULARY_LEVEL_COUNTS, { A1: 870 + course, A2: 1079, B1: 2148, B2: 3300, C1: 10000, all: 17397 + course });
  // This digest covers every old ID, translation, headword, class and placement.
  assert.equal(createHash("sha256").update(JSON.stringify(LEGACY_VOCABULARY)).digest("hex"),
    "11e18ba658a07480488a42bb8392d318be7eec58f894074a739688a1d56f279f");
  assert.equal(new Set(ALL_VOCABULARY.map((item) => item.id)).size, ALL_VOCABULARY.length);
  assert.ok(ALL_VOCABULARY.every(isStandaloneVocabularyHeadword));
  const headwordKey = (item) => item.german.toLocaleLowerCase("de").replace(/^(?:der|die|das)\s+/, "").trim();
  const extended = LEGACY_VOCABULARY.filter((item) => item.id.startsWith("lexicon-b1-"));
  const coreHeadwords = new Set(CORE_VOCABULARY.map(headwordKey));
  assert.equal(extended.length, 2000);
  assert.equal(new Set(extended.map(headwordKey)).size, extended.length);
  assert.ok(extended.every((item) => !coreHeadwords.has(headwordKey(item))));
  assert.ok(extended.every((item) => !/\s/.test(headwordKey(item))));
  const { vocabularyHeadwordKey } = await vite.ssrLoadModule("/app/vocabulary/headword.ts");
  const allHeadwords = ALL_VOCABULARY.map((item) => vocabularyHeadwordKey(item.german));
  assert.equal(new Set(allHeadwords).size, ALL_VOCABULARY.length);
  const oldHeadwords = new Set(LEGACY_VOCABULARY.map((item) => vocabularyHeadwordKey(item.german)));
  assert.equal(B2_VOCABULARY.length, 3300);
  assert.ok(B2_VOCABULARY.every((item) => !oldHeadwords.has(vocabularyHeadwordKey(item.german))));
  assert.ok(B2_VOCABULARY.every((item) => item.id === `lexicon-b2-${vocabularyHeadwordKey(item.german)}`));
  const provenance = JSON.parse(await readFile(path.join(root, "app/vocabulary/b2-provenance.json"), "utf8"));
  const rows = B2_VOCABULARY.map(({ german, english, category, wordClass }) => [german, english, category, wordClass]);
  assert.equal(createHash("sha256").update(JSON.stringify(rows)).digest("hex"), provenance.rowsSha256);
  assert.deepEqual(Object.fromEntries(["noun", "verb", "adjective", "adverb"].map((kind) =>
    [kind, B2_VOCABULARY.filter((item) => item.wordClass === kind).length])),
    { noun: 2050, verb: 700, adjective: 450, adverb: 100 });
  assert.ok(B2_VOCABULARY.filter((item) => item.wordClass === "noun").every((item) => /^(der|die|das)\s+[\p{Lu}]/u.test(item.german)));
  assert.notEqual(vocabularyHeadwordKey("der Stand"), vocabularyHeadwordKey("stehen"));
  assert.notEqual(vocabularyHeadwordKey("die Sucht"), vocabularyHeadwordKey("suchen"));
  assert.notEqual(vocabularyHeadwordKey("die Maße"), vocabularyHeadwordKey("die Masse"));
  assert.equal(vocabularyHeadwordKey("sich anmelden"), vocabularyHeadwordKey("anmelden"));
  assert.equal(vocabularyHeadwordKey("selbständig"), vocabularyHeadwordKey("selbstständig"));
  assert.ok(!ALL_VOCABULARY.some((item) => /^(?:Informationen über|Fragen zu|die Debatte über|in Bezug auf|im Zusammenhang mit|die Bedeutung von)\b/i.test(item.german)));
  assert.ok(!ALL_VOCABULARY.some((item) => /^(?:information about|questions about|with regard to|in connection with|the debate about|the importance of)\b/i.test(item.english)));

  const verbs = ALL_VOCABULARY.filter((item) => vocabularyWordClass(item) === "verb");
  assert.ok(verbs.every((item) => item.english.toLocaleLowerCase("en").startsWith("to ")));
  assert.equal(new Set(verbs.map(vocabularyVerbLemmaKey)).size, verbs.length);
  assert.deepEqual(
    verbs.filter((item) => item.german === "lernen").map(({ english, german }) => ({ english, german })),
    [{ english: "to learn", german: "lernen" }],
  );
  assert.ok(!ALL_VOCABULARY.some((item) => item.german === "lernt" || item.german === "läuft"));

  assert.equal(vocabularyWordClass(word("die Entscheidung", "decision", "Grundlagen & Kommunikation")), "noun");
  assert.equal(vocabularyWordClass(word("du", "you", "Grundlagen & Kommunikation")), "pronoun");
  assert.equal(vocabularyWordClass(word("sorgfältig", "carefully", "Adjektive & Adverbien")), "adverb");
  assert.equal(vocabularyWordClass(word("obwohl", "although", "Grundlagen & Kommunikation")), "conjunction");
  assert.equal(vocabularyVerbType(word("müssen", "must", "Verben")), "modal");
  assert.equal(vocabularyVerbType(word("anmelden", "to register", "Verben")), "separable");
  assert.equal(vocabularyVerbType(word("sich beschweren", "to complain", "Verben")), "reflexive");
  assert.equal(vocabularyVerbType(word("gehen", "to go", "Verben")), "strong-irregular");
  assert.equal(vocabularyVerbType(word("lernen", "to learn", "Verben")), "regular-other");
});

test("opens vocabulary on the word library with practice and review available", async () => {
  const { default: VocabularyPage } = await vite.ssrLoadModule("/app/vocabulary/page.tsx");
  const { VOCABULARY_LEVEL_COUNTS } = await vite.ssrLoadModule("/app/vocabulary/data.ts");
  const html = renderToStaticMarkup(React.createElement(VocabularyPage));

  assert.match(html, new RegExp(`${VOCABULARY_LEVEL_COUNTS.all.toLocaleString("en")} words · A1 to C1`));
  assert.match(html, /Word library/);
  assert.match(html, /Practice &amp; review/);
  assert.match(html, /aria-label="Vocabulary sections"/);
  assert.match(html, /Explore vocabulary/);
  assert.match(html, /Search English or German/);
  assert.match(html, /aria-label="Filter by vocabulary topic"/);
  assert.equal((html.match(/<tr class="vocabulary-row/g) ?? []).length, 120);
  assert.match(html, /<table class="vocabulary-table"/);
  assert.match(html, /aria-sort="ascending"/);
  assert.match(html, /aria-label="Hide English translations"/);
  assert.match(html, /aria-label="Pronounce [^"]+ in German"/);
  assert.doesNotMatch(html, /vocabulary-grid|vocabulary-card|Show German/);
  assert.doesNotMatch(html, /Learning sets|study sets|Choose your next set|vocab-set-card/i);
  assert.doesNotMatch(html, /aria-label="Choose the German answer"/);
  assert.doesNotMatch(html, /aria-label="Filter by verb type"/);
  assert.doesNotMatch(html, /aria-label="Sort vocabulary"/);
  assert.doesNotMatch(html, /Phrase \/ other|Phrases &amp; other/);
});

test("vocabulary list sorting uses German headwords across the whole collection", async () => {
  const { sortVocabularyWords } = await vite.ssrLoadModule("/app/vocabulary/word-list.tsx");
  const words = ["der Zug", "die Ärzte", "der Apfel", "sich ärgern"].map((german, index) => ({ id: String(index), german }));
  const before = words.map(word => word.german);
  const ascending = sortVocabularyWords(words, "asc").map(word => word.german);
  assert.deepEqual(ascending, ["der Apfel", "sich ärgern", "die Ärzte", "der Zug"]);
  assert.deepEqual(sortVocabularyWords(words, "desc").map(word => word.german), [...ascending].reverse());
  assert.deepEqual(words.map(word => word.german), before);
});

test("vocabulary rows expose translations and real progress without changing word identities", async () => {
  const { VocabularyRow } = await vite.ssrLoadModule("/app/vocabulary/word-list.tsx");
  const word = { id: "apple", german: "der Apfel", english: "apple; fruit", level: "A1", category: "Essen & Trinken" };
  const render = (overrides = {}) => renderToStaticMarkup(React.createElement("table", null,
    React.createElement("tbody", null, React.createElement(VocabularyRow, {
      word, translationVisible: true, completed: false, review: false, dueAt: 0,
      speaking: false, hydrated: true, onReveal() {}, onComplete() {}, onReview() {}, onPronounce() {}, ...overrides,
    })),
  ));
  const fresh = render();
  assert.match(fresh, /lang="de"/); assert.match(fresh, /apple\nfruit/);
  assert.match(fresh, /aria-label="Review der Apfel" aria-pressed="false"/);
  assert.doesNotMatch(fresh, /type="checkbox"|lucide-star/);
  assert.match(fresh, /lucide-check/);
  assert.ok(fresh.indexOf('class="vocab-col-learned"') < fresh.indexOf('class="vocab-col-review"'));
  assert.match(fresh, /aria-label="Mark der Apfel as familiar" aria-pressed="false"/);
  assert.match(fresh, /aria-label="Pronounce der Apfel in German"/);
  assert.match(fresh, />New<\/span>/);
  const learned = render({ completed: true });
  assert.match(learned, />Familiar<\/span>/); assert.match(learned, /aria-pressed="true"/);
  const review = render({ review: true });
  assert.match(review, /aria-label="Review der Apfel" aria-pressed="true"/); assert.match(review, /In review/); assert.match(review, /Ready for review/);
  const concealed = render({ translationVisible: false });
  assert.doesNotMatch(concealed, /apple|fruit/); assert.match(concealed, /Show English translation for der Apfel/);
  const loading = render({ hydrated: false });
  assert.equal((loading.match(/disabled=""/g) ?? []).length, 2);
  assert.match(loading, /Loading…/);
});

test("preserves duplicate vocabulary IDs and the latest FSRS history during consolidation", async () => {
  const { ALL_VOCABULARY, LEGACY_VOCABULARY } = await vite.ssrLoadModule("/app/vocabulary/data.ts");
  const p = await vite.ssrLoadModule("/app/lib/progress-sync.ts");
  const catalogIds = new Set(ALL_VOCABULARY.flatMap((word) => [word.id, ...(word.progressAliases ?? []).map((alias) => alias.id)]));
  assert.ok(LEGACY_VOCABULARY.every((word) => catalogIds.has(word.id)));
  const aliases = ALL_VOCABULARY.flatMap((word) => word.progressAliases ?? []);
  assert.equal(aliases.length, 45);
  const values = new Map([["leselaut:vocabulary:a1-b1", JSON.stringify({ completed: aliases.map((word) => word.id), review: [] })]]);
  const storage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const migrated = p.readVocabularyProgress(storage, ALL_VOCABULARY);
  assert.ok(ALL_VOCABULARY.filter((word) => word.progressAliases).every((word) => p.isVocabularyLearned(migrated, word)));
  const word = ALL_VOCABULARY.find((item) => item.german === "sich anmelden");
  const alias = word.progressAliases.find((item) => item.german === "anmelden");
  const oldKey = p.vocabularyCardKey(alias); const key = p.vocabularyCardKey(word);
  assert.notEqual(oldKey, key);
  const { rateVocabularyFlashcard } = await vite.ssrLoadModule("/app/lib/flashcard-progress.ts");
  const oldCard = rateVocabularyFlashcard(p.emptyVocabularyProgress(), alias, 3, 2000).cards[oldKey];
  assert.equal(oldCard.memory.reps, 1);
  values.set(p.VOCABULARY_PROGRESS_STORAGE_KEY, JSON.stringify({ learnedKeys: [], reviewKeys: [oldKey], legacyMigrated: true,
    cards: { [oldKey]: oldCard, [key]: { ...oldCard, status: "learned", updatedAt: 1000 } } }));
  const modern = p.readVocabularyProgress(storage, ALL_VOCABULARY);
  assert.deepEqual(modern.cards[key], oldCard);
  assert.deepEqual(modern.cards[oldKey], oldCard);
  assert.equal(p.isVocabularyReview(modern, word), true);
  assert.equal(p.vocabularyReviewDueAt(modern, word), oldCard.dueAt);
  p.writeVocabularyProgress(storage, modern);
  assert.deepEqual(p.readVocabularyProgress(storage, ALL_VOCABULARY), modern);
  const rated = rateVocabularyFlashcard(modern, word, 3, oldCard.dueAt);
  assert.equal(rated.cards[key].memory.reps, 2);
  const b2 = ALL_VOCABULARY.find((item) => item.german === "ermitteln");
  assert.equal(b2.level, "B2");
  const updated = p.setVocabularyStatus(modern, b2, "learned", 3000);
  assert.equal(p.isVocabularyLearned(updated, b2), true);
  assert.deepEqual(updated.cards[oldKey], oldCard);
});

test("configures vocabulary pronunciation for German speech", async () => {
  const pageSource = await readFile(path.join(root, "app/vocabulary/vocabulary-library.tsx"), "utf8");
  const audioSource = await readFile(path.join(root, "app/lib/vocabulary-audio.ts"), "utf8");

  assert.match(pageSource, /playVocabularyWord\(word\)/);
  assert.match(audioSource, /new SpeechSynthesisUtterance\(text\)/);
  assert.match(audioSource, /u\.lang = 'de-DE'/);
  assert.match(audioSource, /rate = 0\.82/);
  assert.match(audioSource, /v\.lang\.toLowerCase\(\)\.startsWith\('de'\)/);
  assert.match(pageSource, /Pronunciation is not available in this browser\./);
});

test("every vocabulary word has a playable recorded pronunciation", async () => {
  const { ALL_VOCABULARY } = await vite.ssrLoadModule("/app/vocabulary/data.ts");
  const { vocabularyAudioFile } = await vite.ssrLoadModule("/app/lib/vocabulary-audio.ts");
  const missing = [];
  for (const word of ALL_VOCABULARY) {
    const file = path.join(root, "public/audio/vocabulary", `${vocabularyAudioFile(word.id)}.mp3`);
    try {
      const info = await stat(file);
      if (!info.isFile() || info.size < 1000) missing.push(`${word.id} (invalid audio)`);
    } catch { missing.push(word.id); }
  }
  assert.deepEqual(missing, []);
});

test("forwards progress semantics to the primitive", async () => {
  const { Progress } = await vite.ssrLoadModule("/components/ui/progress.tsx");
  const html = renderToStaticMarkup(React.createElement(Progress, { value: 37 }));

  assert.match(html, /aria-valuenow="37"/);
  assert.match(html, /aria-valuetext="37%"/);
  assert.match(html, /data-state="loading"/);
});

test("emits chart themes for the starter's media dark mode", async () => {
  const { ChartStyle } = await vite.ssrLoadModule("/components/ui/chart.tsx");
  const html = renderToStaticMarkup(
    React.createElement(ChartStyle, {
      id: "contract",
      config: {
        latency: { theme: { light: "#ffffff", dark: "#000000" } },
      },
    }),
  );

  assert.match(html, /\[data-chart=contract\]/);
  assert.match(html, /@media \(prefers-color-scheme: dark\)/);
  assert.doesNotMatch(html, /\.dark/);
});

test("renders sidebar skeletons deterministically", async () => {
  const { SidebarMenuSkeleton } = await vite.ssrLoadModule(
    "/components/ui/sidebar.tsx",
  );
  const first = renderToStaticMarkup(React.createElement(SidebarMenuSkeleton));
  const second = renderToStaticMarkup(React.createElement(SidebarMenuSkeleton));

  assert.equal(first, second);
  assert.match(first, /--skeleton-width:70%/);
});

test("guess streaks persist, reset on mistakes, and keep the best across sync", async () => {
  const p = { ...await vite.ssrLoadModule("/app/lib/progress-sync.ts"), ...await vite.ssrLoadModule("/app/lib/flashcard-progress.ts") };
  const word = { german: "lernen", english: "to learn" };
  let progress = p.emptyVocabularyProgress();
  progress = p.recordVocabularyGuess(progress, word, true, 100);
  progress = p.recordVocabularyGuess(progress, word, true, 200);
  assert.deepEqual(progress.guessStreak, { current: 2, best: 2, updatedAt: 200 });
  const stale = progress;
  progress = p.recordVocabularyGuess(progress, word, false, 300);
  assert.deepEqual(progress.guessStreak, { current: 0, best: 2, updatedAt: 300 });
  assert.deepEqual(p.mergeVocabularyProgress(stale, progress).guessStreak, progress.guessStreak);
  assert.deepEqual(p.mergeVocabularyProgress(progress, stale).guessStreak, progress.guessStreak);
  const values = new Map();
  const storage = { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
  p.writeVocabularyProgress(storage, progress);
  progress = p.readVocabularyProgress(storage);
  assert.deepEqual(progress.guessStreak, { current: 0, best: 2, updatedAt: 300 });
  assert.deepEqual(p.rateVocabularyFlashcard(progress, word, 3, 400).guessStreak, progress.guessStreak);
  assert.deepEqual(p.setVocabularyStatus(progress, word, "learned", 400).guessStreak, progress.guessStreak);
  progress = p.recordVocabularyGuess(progress, word, true, 500);
  assert.equal(progress.guessStreak.current, 1);
  assert.equal(progress.guessStreak.best, 2);
  assert.equal(p.readGuessStreak({ current: -1, best: 2, updatedAt: 1 }), undefined);
  assert.equal(p.readGuessStreak({ current: 3, best: 2, updatedAt: 1 }), undefined);
});

test("rotates vocabulary quiz questions and records answer progress", async () => {
  const {
    advanceVocabularyQuiz,
    buildVocabularyQuiz,
    startVocabularyQuiz,
  } = await vite.ssrLoadModule("/app/vocabulary/quiz.ts");
  const { ALL_VOCABULARY } = await vite.ssrLoadModule("/app/vocabulary/data.ts");
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };

  const firstCursor = startVocabularyQuiz(storage, () => 19);
  const firstQuiz = buildVocabularyQuiz(ALL_VOCABULARY, firstCursor);
  const refreshedCursor = startVocabularyQuiz(storage, () => 999);
  const refreshedQuiz = buildVocabularyQuiz(ALL_VOCABULARY, refreshedCursor);
  const nextCursor = advanceVocabularyQuiz(storage, refreshedCursor);
  const nextQuiz = buildVocabularyQuiz(ALL_VOCABULARY, nextCursor);

  assert.equal(firstCursor.seed, refreshedCursor.seed);
  assert.equal(refreshedCursor.round, firstCursor.round + 1);
  assert.notEqual(firstQuiz.word.id, refreshedQuiz.word.id);
  assert.notEqual(refreshedQuiz.word.id, nextQuiz.word.id);
  assert.equal(new Set(refreshedQuiz.choices.map((choice) => choice.german)).size, refreshedQuiz.choices.length);

});

test("quick guesses update status automatically and flashcards obey due dates", async () => {
  const p = { ...await vite.ssrLoadModule("/app/lib/progress-sync.ts"), ...await vite.ssrLoadModule("/app/lib/flashcard-progress.ts") };
  const { vocabularyPracticeQueue, nextPracticeWord } = await vite.ssrLoadModule("/app/vocabulary/review-queue.ts");
  const a = { id: "a", german: "lernen", english: "to learn", level: "A2", category: "Verben" };
  const b = { id: "b", german: "gehen", english: "to go", level: "A1", category: "Verben" };
  let state = p.recordVocabularyGuess(p.emptyVocabularyProgress(), a, false, 1000);
  assert.equal(p.vocabularyReviewDueAt(state, a), 61000, "a missed word returns after one minute");
  assert.deepEqual(vocabularyPracticeQueue([a, b], state, 61000, false), [a]);
  assert.equal(nextPracticeWord([a, b], state, 1000, 0), b, "a new word fills the gap before the repeat is due");
  assert.equal(nextPracticeWord([a, b], state, 61000, 1), a);
  assert.equal(nextPracticeWord([a, b], state, 61000, 0, "a"), b, "the same word is not repeated back to back");
  state = p.recordVocabularyGuess(p.emptyVocabularyProgress(), a, true, 2000);
  assert.equal(p.isVocabularyReview(state, a), true, "one correct guess schedules a review");
  assert.equal(p.isVocabularyLearned(state, a), false, "one correct guess does not prove a word is known");
  assert.equal(p.vocabularyReviewDueAt(state, a), 602000);
  assert.deepEqual(vocabularyPracticeQueue([a, b], state, 2000, true), []);
  const scheduled = p.scheduleVocabularyReview(state, a, 1440, 3000);
  const dueAt = 3000 + 86400000;
  assert.deepEqual(vocabularyPracticeQueue([a, b], scheduled, dueAt - 1, true), []);
  assert.deepEqual(vocabularyPracticeQueue([a, b], scheduled, dueAt - 1, false), [b]);
  assert.deepEqual(vocabularyPracticeQueue([a, b], scheduled, dueAt, true), [a]);
  const learned = p.setVocabularyStatus(scheduled, a, "learned", dueAt + 1);
  assert.deepEqual(vocabularyPracticeQueue([a, b], learned, dueAt + 1000, true), []);
  assert.equal(p.isVocabularyLearned(learned, a), true);
  const wrongAgain = p.recordVocabularyGuess(learned, a, false, dueAt + 2000);
  assert.equal(p.isVocabularyReview(wrongAgain, a), true);
  for (const invalid of [-1, NaN, Infinity, 525601]) assert.throws(() => p.scheduleVocabularyReview(state, a, invalid));
  const secondReview = p.setVocabularyStatus(state, b, "review", 1001);
  assert.deepEqual(vocabularyPracticeQueue([a, b], secondReview, 2000, true, "a"), [b]);
});

test("practice always shows due cards before new words, longest overdue first", async () => {
  const p = { ...await vite.ssrLoadModule("/app/lib/progress-sync.ts"), ...await vite.ssrLoadModule("/app/lib/flashcard-progress.ts") };
  const { nextPracticeWord } = await vite.ssrLoadModule("/app/vocabulary/review-queue.ts");
  const { ALL_VOCABULARY } = await vite.ssrLoadModule("/app/vocabulary/data.ts");
  const words = ALL_VOCABULARY.filter((word) => word.level === "A1");
  const dueWords = [words[700], words[20], words[400]];
  let state = dueWords.reduce((current, word, index) => p.setVocabularyStatus(current, word, "review", 1000 + index), p.emptyVocabularyProgress());
  const now = 1_000_000;
  for (let offset = 0; offset < 50; offset += 1) assert.equal(nextPracticeWord(words, state, now, offset), dueWords[0]);
  const shown = [];
  let last;
  for (let round = 0; round < 4; round += 1) {
    last = nextPracticeWord(words, state, now, 7919 + round, last?.id);
    shown.push(last);
    if (p.isVocabularyReview(state, last)) state = p.rateVocabularyFlashcard(state, last, 3, now);
  }
  assert.deepEqual(shown.slice(0, 3), dueWords);
  assert.equal(p.isVocabularyReview(state, shown[3]), false, "new words follow once nothing is due");
  assert.equal(nextPracticeWord([], state, now, 0), undefined);
});

test("later recall counts as learned while the word stays scheduled, and older learned words are untouched", async () => {
  const p = { ...await vite.ssrLoadModule("/app/lib/progress-sync.ts"), ...await vite.ssrLoadModule("/app/lib/flashcard-progress.ts") };
  const word = { german: "lernen", english: "to learn" };
  let state = p.recordVocabularyGuess(p.emptyVocabularyProgress(), word, true, 1000);
  assert.equal(p.isVocabularyRemembered(state, word), false);
  state = p.rateVocabularyFlashcard(state, word, 3, p.vocabularyReviewDueAt(state, word));
  assert.equal(p.isVocabularyRemembered(state, word), true);
  assert.equal(p.isVocabularyReview(state, word), true);
  state = p.rateVocabularyFlashcard(state, word, 1, p.vocabularyReviewDueAt(state, word));
  assert.equal(p.isVocabularyRemembered(state, word), false, "forgetting a word removes it from the learned total");
  const legacy = { learnedKeys: ["de:lernen"], reviewKeys: [], legacyMigrated: true, cards: { "de:lernen": { status: "learned", updatedAt: 1, dueAt: 1, intervalMinutes: 0, firstLearned: { key: "de:lernen", at: 1 } } } };
  const loaded = p.readVocabularyProgress({ getItem: () => JSON.stringify(legacy) });
  assert.equal(p.isVocabularyLearned(loaded, word), true);
  assert.deepEqual(loaded.cards, legacy.cards);
});

test("ambiguous English prompts are flagged across the catalogue and kept out of the home sample", async () => {
  const { ALL_VOCABULARY } = await vite.ssrLoadModule("/app/vocabulary/data.ts");
  const { ambiguousVocabularyIds } = await vite.ssrLoadModule("/app/vocabulary/quiz.ts");
  const { homePracticeWords } = await vite.ssrLoadModule("/app/lib/home-practice.ts");
  const { ReviewDeck } = await vite.ssrLoadModule("/app/components/review-deck.tsx");
  assert.ok(ReviewDeck);
  const ambiguous = ambiguousVocabularyIds(ALL_VOCABULARY);
  assert.ok(ambiguous.has(ALL_VOCABULARY.find((word) => word.german === "antworten").id));
  assert.ok(!ambiguous.has(ALL_VOCABULARY.find((word) => word.german === "der Herzog").id));
  assert.deepEqual(homePracticeWords().filter((word) => ambiguous.has(word.id)), []);
});

test("combines quick guess and flashcards into one practice flow and puts Next below the options", async () => {
  const p = { ...await vite.ssrLoadModule("/app/lib/progress-sync.ts"), ...await vite.ssrLoadModule("/app/lib/flashcard-progress.ts") };
  const { vocabularyGuessQueue } = await vite.ssrLoadModule("/app/vocabulary/review-queue.ts");
  const { VocabularyPractice } = await vite.ssrLoadModule("/app/vocabulary/practice.tsx");
  const words = [{ id: "a", german: "lernen", english: "to learn" }, { id: "b", german: "gehen", english: "to go" }];
  let progress = p.emptyVocabularyProgress();
  assert.equal(vocabularyGuessQueue(words, progress).length, 2);
  progress = p.recordVocabularyGuess(progress, words[0], true, 1000);
  progress = p.recordVocabularyGuess(progress, words[1], false, 2000);
  assert.deepEqual(vocabularyGuessQueue(words, progress), []);
  const storage = { getItem: () => JSON.stringify(progress) };
  assert.deepEqual(vocabularyGuessQueue(words, p.readVocabularyProgress(storage)), []);
  const html = renderToStaticMarkup(React.createElement(VocabularyPractice, { words, progress, hydrated: false,
    recordGuess() {}, rateFlashcard() {}, pronounce() {} }));
  assert.equal((html.match(/class="vocabulary-practice"/g) ?? []).length, 1);
  assert.match(html, /aria-label="Practice and review"/);
  assert.match(html, /Quick quiz &amp; review/);
  assert.match(html, /Current streak/);
  assert.match(html, /Best streak/);
  assert.match(html, /Due now/);
  assert.match(html, /In review/);
  assert.doesNotMatch(html, /practice-boxes|Review flashcards/);
  const source = await readFile(path.join(root, "app/vocabulary/practice.tsx"), "utf8");
  assert.ok(source.indexOf("vocabulary-quiz-answers") < source.indexOf("Next word"), "Next word must render after the answer options");
  const css = await readFile(path.join(root, "app/globals.css"), "utf8");
  assert.match(css, /\.vocabulary-quiz \{[^}]*grid-template-columns: minmax\(0,1fr\)/);
});

test("compact quick practice exposes a short level filter for its available levels", async () => {
  const p = { ...await vite.ssrLoadModule("/app/lib/progress-sync.ts") };
  const { filterVocabularyByLevel } = await vite.ssrLoadModule("/app/vocabulary/review-queue.ts");
  const { VocabularyPractice } = await vite.ssrLoadModule("/app/vocabulary/practice.tsx");
  const words = [
    { id: "a1", german: "lernen", english: "to learn", level: "A1", category: "Verben" },
    { id: "a2", german: "gehen", english: "to go", level: "A2", category: "Verben" },
    { id: "b1", german: "bleiben", english: "to stay", level: "B1", category: "Verben" },
  ];
  assert.deepEqual(filterVocabularyByLevel(words, "all"), words);
  assert.deepEqual(filterVocabularyByLevel(words, "A2").map((word) => word.id), ["a2"]);
  const props = { words, progress: p.emptyVocabularyProgress(), hydrated: false, recordGuess() {}, rateFlashcard() {}, pronounce() {} };
  const compact = renderToStaticMarkup(React.createElement(VocabularyPractice, { ...props, compact: true }));
  assert.match(compact, /role="group" aria-label="Practice level"/);
  for (const label of ["All", "A1", "A2", "B1"]) assert.match(compact, new RegExp(`aria-pressed="${label === "All" ? "true" : "false"}"[^>]*>${label}<\\/button>`));
  assert.doesNotMatch(compact, />B2<\/button>/);
  const full = renderToStaticMarkup(React.createElement(VocabularyPractice, props));
  assert.doesNotMatch(full, /aria-label="Practice level"/);
});

test("builds unambiguous quiz questions for every vocabulary word and cleans dictionary prompts", async () => {
  const { ALL_VOCABULARY } = await vite.ssrLoadModule("/app/vocabulary/data.ts");
  const { auditVocabularyQuiz, buildVocabularyQuiz, vocabularyQuizPrompt, vocabularyQuizPromptDuplicates } = await vite.ssrLoadModule("/app/vocabulary/quiz.ts");
  assert.deepEqual(auditVocabularyQuiz(ALL_VOCABULARY), []);
  const byGerman = new Map(ALL_VOCABULARY.map((word) => [word.german, word]));
  assert.equal(vocabularyQuizPrompt(byGerman.get("die Hinsicht")), "regard");
  assert.equal(vocabularyQuizPrompt(byGerman.get("die Blaue")), "blue one");

  const duplicates = new Set(vocabularyQuizPromptDuplicates(ALL_VOCABULARY).flat().map((word) => word.id));
  const answer = byGerman.get("antworten");
  assert.ok(duplicates.has(answer.id));
  const reverse = buildVocabularyQuiz(ALL_VOCABULARY, { seed: 11, round: 0 }, answer);
  assert.equal(reverse.direction, "de-en");
  assert.equal(reverse.choices.length, 4);
  assert.equal(reverse.choices.filter((choice) => choice.id === answer.id).length, 1);
  assert.equal(reverse.choices.filter((choice) => vocabularyQuizPrompt(choice) === "to answer").length, 1);
  assert.equal(new Set(reverse.choices.map((choice) => choice.german)).size, 4);

  const unique = byGerman.get("der Herzog");
  assert.ok(unique && !duplicates.has(unique.id));
  assert.equal(vocabularyQuizPrompt(unique), "duke");
  const forward = buildVocabularyQuiz(ALL_VOCABULARY, { seed: 11, round: 0 }, unique);
  assert.equal(forward.direction, "en-de");
  assert.equal(forward.choices.length, 4);
  assert.ok(forward.choices.some((choice) => choice.id === unique.id));
  assert.ok(!forward.choices.some((choice) => choice.id !== unique.id && vocabularyQuizPrompt(choice) === vocabularyQuizPrompt(unique)));
});

test("home word practice uses a clean, unique sample across levels with four-choice questions", async () => {
  const { homePracticeWords } = await vite.ssrLoadModule("/app/lib/home-practice.ts");
  const { buildVocabularyQuiz, vocabularyQuizPrompt } = await vite.ssrLoadModule("/app/vocabulary/quiz.ts");
  const words = homePracticeWords();
  assert.ok(words.length >= 36, `expected at least 36 words, found ${words.length}`);
  assert.equal(new Set(words.map((word) => word.id)).size, words.length);
  assert.equal(new Set(words.map((word) => word.german)).size, words.length);
  assert.equal(new Set(words.map((word) => vocabularyQuizPrompt(word))).size, words.length);
  for (const level of ["A1", "A2", "B1"]) assert.ok(words.some((word) => word.level === level), level);
  for (const word of words) {
    const question = buildVocabularyQuiz(words, { seed: 23, round: 0 }, word);
    assert.equal(question.choices.length, 4);
    assert.equal(new Set(question.choices.map((choice) => choice.german)).size, 4);
    assert.ok(question.choices.some((choice) => choice.id === word.id));
  }
});

test("newer review schedules and learned decisions survive storage and cross-browser merges", async () => {
  const p = { ...await vite.ssrLoadModule("/app/lib/progress-sync.ts"), ...await vite.ssrLoadModule("/app/lib/flashcard-progress.ts") };
  const a = { german: "lernen", english: "to learn" };
  const b = { german: "gehen", english: "to go" };
  const older = p.setVocabularyStatus(p.emptyVocabularyProgress(), a, "learned", 1000);
  const newer = p.scheduleVocabularyReview(older, a, 4320, 2000);
  const otherBrowser = p.setVocabularyStatus(older, b, "learned", 3000);
  for (const merged of [p.mergeVocabularyProgress(newer, otherBrowser), p.mergeVocabularyProgress(otherBrowser, newer)]) {
    assert.equal(p.isVocabularyReview(merged, a), true);
    assert.equal(p.isVocabularyLearned(merged, b), true);
    assert.equal(p.vocabularyReviewDueAt(merged, a), 2000 + 4320 * 60000);
    const values = new Map();
    const storage = { getItem: (key) => values.get(key), setItem: (key, value) => values.set(key, value) };
    p.writeVocabularyProgress(storage, merged);
    const restored = p.readVocabularyProgress(storage);
    assert.equal(p.vocabularyReviewDueAt(restored, a), p.vocabularyReviewDueAt(merged, a));
    const unlearned = p.setVocabularyStatus(restored, a, "unlearned", 5000);
    const final = p.mergeVocabularyProgress(unlearned, older);
    assert.equal(p.isVocabularyLearned(final, a), false);
    assert.equal(p.isVocabularyReview(final, a), false);
  }
  assert.deepEqual(p.readReviewCards({ "de:lernen": { status: "review", updatedAt: 1, dueAt: "tomorrow", intervalMinutes: 2 } }), {});
});

test("keeps the grammar roadmap and released lessons complete", async () => {
  const { ALL_GRAMMAR_LESSONS, GRAMMAR_MODULES, LIVE_GRAMMAR_LESSONS } = await vite.ssrLoadModule(
    "/app/grammar/course.ts",
  );
  const released = ALL_GRAMMAR_LESSONS.filter((lesson) => lesson.released);
  const exercises = Object.values(LIVE_GRAMMAR_LESSONS).flatMap((lesson) => lesson.exercises);

  assert.equal(GRAMMAR_MODULES.length, 24);
  assert.equal(ALL_GRAMMAR_LESSONS.length, 144);
  assert.equal(released.length, 144);
  assert.equal(Object.keys(LIVE_GRAMMAR_LESSONS).length, 144);
  for (const lesson of Object.values(LIVE_GRAMMAR_LESSONS)) {
    assert.equal(lesson.exercises.length, 50, `${lesson.id} should contain 50 exercises`);
    assert.equal(new Set(lesson.exercises.map((exercise) => exercise.group)).size, 5, `${lesson.id} should contain five practice sets`);
    for (const group of new Set(lesson.exercises.map((exercise) => exercise.group))) {
      assert.equal(lesson.exercises.filter((exercise) => exercise.group === group).length, 10, `${lesson.id} practice sets should contain ten exercises`);
    }
    for (const exercise of lesson.exercises.filter((item) => item.type === "choice")) {
      assert.ok(exercise.options.includes(exercise.answer), `${exercise.id} should offer its correct answer`);
    }
  }
  for (const lesson of Object.values(LIVE_GRAMMAR_LESSONS)) {
    const lessonId = lesson.id;
    assert.ok(lesson.explanation.length >= 6, `${lessonId} should provide a full explanation`);
    assert.ok(lesson.tables.length >= 3, `${lessonId} should provide reference tables`);
    assert.ok(lesson.sections.length >= 3, `${lessonId} should provide deep-dive sections`);
  }
  assert.equal(exercises.length, 7200);
  assert.equal(new Set(exercises.map((exercise) => exercise.id)).size, exercises.length);
  assert.deepEqual(
    [...new Set(exercises.map((exercise) => exercise.type))].sort(),
    ["choice", "correction", "fill", "order", "production", "translation"],
  );
});
