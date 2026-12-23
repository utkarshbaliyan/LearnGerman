"use client";

import {
  Bookmark, BookOpen, CheckCircle2, ChevronDown,
  RotateCcw, Search, SlidersHorizontal, X,
} from "lucide-react";
import Link from "next/link";
import { startTransition, useDeferredValue, useEffect, useMemo, useState } from "react";

import { SiteHeader } from "@/app/components/site-header";
import { StructuredData } from "@/app/components/structured-data";
import { breadcrumbs } from "@/app/lib/seo";
import { playVocabularyWord, stopVocabularyAudio } from "@/app/lib/vocabulary-audio";
import { TopicArt } from "@/app/components/topic-art";
import { useVocabularyProgress } from "@/app/hooks/use-vocabulary-progress";
import {
  VOCABULARY_CATEGORIES,
  VOCABULARY_VERB_TYPES,
  VOCABULARY_VERB_TYPE_LABELS,
  VOCABULARY_WORD_CLASSES,
  VOCABULARY_WORD_CLASS_LABELS,
  vocabularyVerbType,
  vocabularyWordClass,
  type VocabularyCategory,
  type VocabularyVerbType,
  type VocabularyWord,
  type VocabularyWordClass,
} from "@/app/vocabulary/model";
import { VocabularyPractice } from "@/app/vocabulary/practice";
import { VocabularyProgressChart } from "@/app/vocabulary/progress-chart";
import { VocabularyRow, VocabularyTable, sortVocabularyWords, type VocabularySortDirection } from "@/app/vocabulary/word-list";
import { connectedVocabulary } from '@/app/lib/saved-vocabulary';
import { VOCABULARY_LEGACY_STORAGE_KEYS, isVocabularyRemembered, vocabularyCardKey, vocabularyReviewDueAt } from "@/app/lib/progress-sync";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select";

type ProgressFilter = "all" | "unlearned" | "completed" | "review" | "new";
type LevelFilter = "all" | VocabularyWord["level"];
type WordClassFilter = VocabularyWordClass | `verb:${VocabularyVerbType}` | "all";
const VISIBLE_BATCH = 120;
const VOCABULARY_LEVEL_STORAGE_KEY = "leselaut:vocabulary-level:v1";
const LEVEL_FILTERS: LevelFilter[] = ["all", "A1", "A2", "B1", "B2", "C1"];

function isLevelFilter(value: string | null): value is LevelFilter {
  return value !== null && LEVEL_FILTERS.includes(value as LevelFilter);
}

function isVerbTypeFilter(filter: WordClassFilter): filter is `verb:${VocabularyVerbType}` {
  return filter.startsWith("verb:");
}

function selectedVerbType(filter: WordClassFilter): VocabularyVerbType | null {
  return isVerbTypeFilter(filter) ? filter.slice(5) as VocabularyVerbType : null;
}

function vocabularyFilterLabel(filter: WordClassFilter): string {
  if (filter === "all") return "all word classes";
  if (isVerbTypeFilter(filter)) return VOCABULARY_VERB_TYPE_LABELS[filter.slice(5) as VocabularyVerbType].toLocaleLowerCase("en");
  return VOCABULARY_WORD_CLASS_LABELS[filter].toLocaleLowerCase("en");
}

/** Renders from the A1 words in the page, then loads the full catalogue as a separate, cached file.
 *  Until then only plain A1 words can be marked. Words with older duplicate cards or a personal
 *  meaning wait, and so does everything on a browser whose old progress still needs migrating,
 *  because those steps need every word. */
export function VocabularyLibrary({ starterWords, levelCounts }: { starterWords: VocabularyWord[]; levelCounts: Record<VocabularyWord["level"] | "all", number> }) {
  const [fullCatalogue, setFullCatalogue] = useState<VocabularyWord[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const catalogue = fullCatalogue ?? starterWords;
  useEffect(() => {
    let active = true;
    const load = () => import("@/app/vocabulary/data").then(
      ({ ALL_VOCABULARY }) => { if (active) startTransition(() => setFullCatalogue(ALL_VOCABULARY)); },
      () => { if (active) setLoadFailed(true); },
    );
    // Let the page's own images and fonts finish first; they share the connection.
    if (document.readyState === "complete") void load();
    else window.addEventListener("load", load, { once: true });
    return () => { active = false; window.removeEventListener("load", load); };
  }, []);
  const [view, setView] = useState("library");
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<LevelFilter>("A1");
  const [category, setCategory] = useState<VocabularyCategory | "all">("all");
  const [progressFilter, setProgressFilter] = useState<ProgressFilter>("all");
  const [wordClassFilter, setWordClassFilter] = useState<WordClassFilter>("all");
  const [translationOverrides, setTranslationOverrides] = useState<Set<string>>(new Set());
  const [translationsVisible, setTranslationsVisible] = useState(true);
  const [sortDirection, setSortDirection] = useState<VocabularySortDirection>("asc");
  const [visibleLimit, setVisibleLimit] = useState(VISIBLE_BATCH);
  const [speakingWordId, setSpeakingWordId] = useState<string | null>(null);
  const [pronunciationUnavailable, setPronunciationUnavailable] = useState(false);
  const { progress: vocabularyProgress, hydrated: progressReady, isLearned, isReview, setLearned, setReview, rateFlashcard, recordGuess, storageError } = useVocabularyProgress(fullCatalogue ?? undefined);
  const hydrated = progressReady && fullCatalogue !== null;
  // Reading storage throws when the browser blocks it, so stop at a storage error.
  const starterReady = useMemo(() => progressReady && !storageError && (vocabularyProgress.legacyMigrated || !VOCABULARY_LEGACY_STORAGE_KEYS.some(key => localStorage.getItem(key))), [progressReady, storageError, vocabularyProgress.legacyMigrated]);
  const rowReady = (word: VocabularyWord) => hydrated || (starterReady && !word.progressAliases?.length && !vocabularyProgress.words?.[vocabularyCardKey(word)]);
  const deferredQuery = useDeferredValue(query);
  const [openedAt] = useState(() => Date.now());

  const catalog = useMemo(() => fullCatalogue ? connectedVocabulary(fullCatalogue, vocabularyProgress) : starterWords, [fullCatalogue, starterWords, vocabularyProgress]);
  const loadingLevel = !fullCatalogue && level !== "A1";
  const levelWords = useMemo(() => catalog.filter(word => level === "all" || word.level === level), [catalog, level]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('view') === 'practice') setView('practice');
    if (params.get('goal') === 'daily') setProgressFilter('new');
    const requestedLevel = params.get('level');
    if (isLevelFilter(requestedLevel)) {
      setLevel(requestedLevel);
      return;
    }
    try {
      const savedLevel = localStorage.getItem(VOCABULARY_LEVEL_STORAGE_KEY);
      if (isLevelFilter(savedLevel)) setLevel(savedLevel);
    } catch { /* Keep the A1 default when storage is unavailable. */ }
  }, []);
  const selectedCompleted = useMemo(() => levelWords.filter(isLearned).length, [isLearned, levelWords]);
  const selectedRemembered = useMemo(() => levelWords.filter(word => isVocabularyRemembered(vocabularyProgress, word)).length, [levelWords, vocabularyProgress]);
  const selectedReview = useMemo(() => levelWords.filter(isReview).length, [isReview, levelWords]);
  const selectedUnlearned = useMemo(() => levelWords.filter((word) => !isLearned(word) && !isReview(word)).length, [isLearned, isReview, levelWords]);
  const wordClassCounts = useMemo(() => Object.fromEntries(
    VOCABULARY_WORD_CLASSES.map((name) => [name, levelWords.filter((word) => vocabularyWordClass(word) === name).length]),
  ) as Record<VocabularyWordClass, number>, [levelWords]);
  const verbTypeCounts = useMemo(() => Object.fromEntries(
    VOCABULARY_VERB_TYPES.map((name) => [name, levelWords.filter((word) => vocabularyVerbType(word) === name).length]),
  ) as Record<VocabularyVerbType, number>, [levelWords]);

  const sourceWords = useMemo(() => progressFilter === 'new' ? levelWords.filter(word => !isLearned(word) && !vocabularyProgress.cards?.[vocabularyCardKey(word)]?.firstLearned) : levelWords, [progressFilter, levelWords, isLearned, vocabularyProgress.cards]);
  const visibleWords = useMemo(() => {
    const needle = deferredQuery.trim().toLocaleLowerCase("de");
    const verbTypeFilter = selectedVerbType(wordClassFilter);
    return sortVocabularyWords(sourceWords.filter((word) => {
      if (category !== "all" && word.category !== category) return false;
      if (verbTypeFilter && vocabularyVerbType(word) !== verbTypeFilter) return false;
      if (!verbTypeFilter && wordClassFilter !== "all" && vocabularyWordClass(word) !== wordClassFilter) return false;
      if (progressFilter === "unlearned" && (isLearned(word) || isReview(word))) return false;
      if (progressFilter === "completed" && !isLearned(word)) return false;
      if (progressFilter === "review" && !isReview(word)) return false;
      return !needle || `${word.english} ${word.german}`.toLocaleLowerCase("de").includes(needle);
    }), sortDirection);
  }, [category, deferredQuery, isLearned, isReview, sourceWords, progressFilter, wordClassFilter, sortDirection]);

  const renderedWords = visibleWords.slice(0, visibleLimit);
  const practiceWords = useMemo(() => {
    // Words answered during this visit leave the "new" list but still need their first repeats.
    const answeredNow = progressFilter === "new" ? levelWords.filter((word) => isReview(word) && (vocabularyProgress.cards?.[vocabularyCardKey(word)]?.firstLearned?.at ?? 0) >= openedAt) : [];
    return [...sourceWords, ...answeredNow].filter((word) => category === "all" || word.category === category);
  }, [category, isReview, levelWords, openedAt, progressFilter, sourceWords, vocabularyProgress.cards]);

  useEffect(() => () => stopVocabularyAudio(), []);

  function chooseLevel(next: LevelFilter) {
    setLevel(next);
    setVisibleLimit(VISIBLE_BATCH);
    setCategory("all");
    try { localStorage.setItem(VOCABULARY_LEVEL_STORAGE_KEY, next); } catch { /* The choice still applies for this visit. */ }
  }

  function chooseProgressFilter(next: ProgressFilter) {
    setProgressFilter(next);
    setVisibleLimit(VISIBLE_BATCH);
  }

  function chooseWordClass(next: WordClassFilter) {
    setWordClassFilter(next);
    setVisibleLimit(VISIBLE_BATCH);
  }

  function clearFilters() {
    setQuery("");
    setProgressFilter("all");
    setCategory("all");
    setWordClassFilter("all");
    setVisibleLimit(VISIBLE_BATCH);
  }

  function changeQuery(next: string) {
    setQuery(next);
    setVisibleLimit(VISIBLE_BATCH);
  }

  function toggleTranslation(id: string) {
    setTranslationOverrides((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function markCompleted(word: VocabularyWord) {
    setLearned(word, !isLearned(word));
  }

  function markReview(word: VocabularyWord) {
    setReview(word, !isReview(word));
  }

  function pronounceWord(word: VocabularyWord) {
    setPronunciationUnavailable(false);
    setSpeakingWordId(word.id);
    // Recorded voice first (public/audio/vocabulary), browser voice as fallback.
    void playVocabularyWord(word).then((ok) => {
      if (!ok) setPronunciationUnavailable(true);
      setSpeakingWordId((current) => current === word.id ? null : current);
    });
  }

  const levelLabel = level === "all" ? "A1–C1" : level;
  const hasActiveFilters = query || category !== "all" || progressFilter !== "all" || wordClassFilter !== "all";
  const wordClassLabel = vocabularyFilterLabel(wordClassFilter);

  return (
    <main className="site-shell vocabulary-page" id="top">
      <SiteHeader active="vocabulary" />
      <StructuredData data={breadcrumbs([{ name: "Home", path: "/" }, { name: "German vocabulary", path: "/vocabulary" }])} />

      <section className="vocabulary-workspace vocabulary-organized">
        <header className="vocab-page-heading">
          <div><h1>Vocabulary</h1><p>{levelCounts.all.toLocaleString("en")} words · A1 to C1</p></div>
          <TopicArt kind="shopping" className="topic-art--sticker" />
          <label className="vocab-level-picker"><span>Study level</span>
            <Select value={level} onValueChange={(value) => chooseLevel(value as LevelFilter)}>
              <SelectTrigger aria-label="Choose a vocabulary level"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All levels · {levelCounts.all.toLocaleString("en")}</SelectItem>
                {(["A1", "A2", "B1", "B2", "C1"] as const).map((name) => <SelectItem key={name} value={name}>{name} · {levelCounts[name].toLocaleString("en")} words</SelectItem>)}
              </SelectContent>
            </Select>
          </label>
        </header>
        {level === "C1" && <p className="vocabulary-scope-note">C1 adds advanced and specialist vocabulary alongside useful gaps from earlier levels. <Link href="/vocabulary/sources">How levels and sources work →</Link></p>}
        <VocabularyProgressChart learned={selectedCompleted + selectedRemembered} review={selectedReview - selectedRemembered} unlearned={selectedUnlearned}
          hydrated={hydrated} scope={`${levelLabel} · all vocabulary`} />

        {storageError && <p role="alert">{storageError}</p>}
        {loadFailed && <p role="alert">The full word list could not load. Check your connection. <button type="button" className="vocabulary-filter-reset" onClick={() => location.reload()}><RotateCcw /> Reload</button></p>}

        <Tabs value={view} onValueChange={setView} className="vocab-sections">
          <TabsList aria-label="Vocabulary sections">
            <TabsTrigger value="library">Word library</TabsTrigger>
            <TabsTrigger value="practice">Practice & review</TabsTrigger>
          </TabsList>

          <TabsContent value="library">
        <div className="vocabulary-toolbar">
          <label className="vocabulary-search"><Search /><Input value={query} onChange={(event) => changeQuery(event.target.value)} placeholder="Search English or German" />{query && <button type="button" onClick={() => changeQuery("")} aria-label="Clear search"><X /></button>}</label>
          <div className="progress-filters">
            {progressFilter === "new" && <button type="button" className="is-active" onClick={() => chooseProgressFilter("new")}><BookOpen /> New for your daily goal</button>}
            <button type="button" className={progressFilter === "all" ? "is-active" : ""} onClick={() => chooseProgressFilter("all")}>All <b>{levelWords.length}</b></button>
            <button type="button" className={progressFilter === "unlearned" ? "is-active" : ""} onClick={() => chooseProgressFilter("unlearned")}><BookOpen /> Not marked familiar <b>{selectedUnlearned}</b></button>
            <button type="button" className={progressFilter === "completed" ? "is-active" : ""} onClick={() => chooseProgressFilter("completed")}><CheckCircle2 /> Marked familiar <b>{selectedCompleted}</b></button>
            <button type="button" className={progressFilter === "review" ? "is-active" : ""} onClick={() => chooseProgressFilter("review")}><Bookmark /> Review <b>{selectedReview}</b></button>
          </div>
        </div>

        <details className="vocab-filter-drawer">
          <summary><SlidersHorizontal /> Filters{hasActiveFilters ? " · active" : ""}<ChevronDown /></summary>
        <div className="vocabulary-advanced-filters" aria-label="Advanced vocabulary filters">
          <label className="vocabulary-filter-control"><span>Topic</span>
            <Select value={category} onValueChange={(value) => { setCategory(value as VocabularyCategory | "all"); setVisibleLimit(VISIBLE_BATCH); }}>
              <SelectTrigger className="vocabulary-select" aria-label="Filter by vocabulary topic"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="all">All topics</SelectItem>{VOCABULARY_CATEGORIES.map((name) => <SelectItem key={name} value={name}>{name} · {levelWords.filter((word) => word.category === name).length}</SelectItem>)}</SelectContent>
            </Select>
          </label>
          <label className="vocabulary-filter-control">
            <span>Word class</span>
            <Select value={wordClassFilter} onValueChange={(value) => chooseWordClass(value as WordClassFilter)}>
              <SelectTrigger className="vocabulary-select" aria-label="Filter by word class and verb type"><SelectValue /></SelectTrigger>
              <SelectContent position="popper">
                <SelectGroup>
                  <SelectLabel>Grammar</SelectLabel>
                  <SelectItem value="all">All word classes · {levelWords.length}</SelectItem>
                  {VOCABULARY_WORD_CLASSES.map((name) => <SelectItem key={name} value={name}>{name === "verb" ? "All verbs" : VOCABULARY_WORD_CLASS_LABELS[name]} · {wordClassCounts[name]}</SelectItem>)}
                </SelectGroup>
                <SelectGroup>
                  <SelectLabel>Verb types</SelectLabel>
                  {VOCABULARY_VERB_TYPES.map((name) => <SelectItem key={name} value={`verb:${name}`}>{VOCABULARY_VERB_TYPE_LABELS[name]} · {verbTypeCounts[name]}</SelectItem>)}
                </SelectGroup>
              </SelectContent>
            </Select>
          </label>
          <button type="button" className="vocabulary-filter-reset" onClick={clearFilters} disabled={!hasActiveFilters}><RotateCcw /> Clear filters</button>
        </div>
        </details>


        <div className="vocabulary-list-heading">
          <div><span>{`${levelLabel} · ${category === "all" ? "all topics" : category} · ${wordClassLabel}`}</span><h2>{progressFilter === "new" ? "New words for today" : progressFilter === "unlearned" ? "Words to explore" : progressFilter === "completed" ? "Marked familiar words" : progressFilter === "review" ? "Your review list" : "Explore vocabulary"}</h2></div>
          <p><strong>{visibleWords.length}</strong> {visibleWords.length === 1 ? "word" : "words"}</p>
        </div>

        {pronunciationUnavailable && <p className="vocabulary-pronunciation-status" role="alert">Pronunciation is not available in this browser.</p>}

        {visibleWords.length ? (
          <>
            <VocabularyTable direction={sortDirection} translationsVisible={translationsVisible}
              onSort={() => { setSortDirection(current => current === "asc" ? "desc" : "asc"); setVisibleLimit(VISIBLE_BATCH); }}
              onToggleTranslations={() => { setTranslationsVisible(current => !current); setTranslationOverrides(new Set()); }}>
              {renderedWords.map((word) => <VocabularyRow key={word.id} word={word} saved={vocabularyProgress.words?.[vocabularyCardKey(word)]}
                translationVisible={translationsVisible !== translationOverrides.has(word.id)} completed={isLearned(word)} review={isReview(word)}
                dueAt={vocabularyReviewDueAt(vocabularyProgress, word)} speaking={speakingWordId === word.id} hydrated={rowReady(word)}
                onReveal={() => toggleTranslation(word.id)} onComplete={() => markCompleted(word)} onReview={() => markReview(word)} onPronounce={() => pronounceWord(word)} />)}
            </VocabularyTable>
            {renderedWords.length < visibleWords.length && <Button className="show-more-vocabulary" variant="outline" onClick={() => setVisibleLimit((current) => current + VISIBLE_BATCH)}>Show {Math.min(VISIBLE_BATCH, visibleWords.length - renderedWords.length)} more words</Button>}
          </>
        ) : loadingLevel ? <div className="vocabulary-empty" role="status"><BookOpen /><h3>Loading {levelLabel} words…</h3></div> : <div className="vocabulary-empty"><BookOpen /><h3>No words here yet.</h3><p>Choose another filter or change your search.</p><Button variant="outline" onClick={clearFilters}>Clear filters</Button></div>}

          </TabsContent>

          <TabsContent value="practice">
            <div className="vocab-section-heading">
              <div><h2>Practice & review</h2><p>{practiceWords.length.toLocaleString("en")} words · {levelLabel}{category !== "all" ? ` · ${category}` : ""}</p></div>
              {category !== "all" && <Button variant="outline" onClick={clearFilters}>Use all {levelLabel} words</Button>}
            </div>
            <VocabularyPractice key={`${level}:${category}`} words={practiceWords} catalogue={catalogue} progress={vocabularyProgress} hydrated={hydrated}
              recordGuess={recordGuess} rateFlashcard={rateFlashcard} pronounce={pronounceWord} />
            {pronunciationUnavailable && <p role="alert">Pronunciation is not available in this browser.</p>}
          </TabsContent>
        </Tabs>
      </section>

      <footer><Link href="/" prefetch className="brand footer-brand"><span className="brand-mark">ä</span><span><strong>LeseLaut</strong><small>German through stories</small></span></Link><p>{levelCounts.all.toLocaleString("en")} vocabulary words across A1–C1, with topic filters, audio and spaced review.</p><div><Link href="/vocabulary/sources">Sources &amp; word lists</Link><Link href="/stories" prefetch>Stories</Link><Link href="/grammar">Grammar</Link><a href="#top">Back to top</a></div></footer>
    </main>
  );
}
