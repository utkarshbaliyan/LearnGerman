"use client";

import {
  ArrowLeft, ArrowRight, CheckCircle2, ChevronRight,
  Circle, LockKeyhole, Sparkles,
} from "lucide-react";
import Link from "next/link";
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";

import { SiteHeader } from "@/app/components/site-header";
import { StructuredData } from "@/app/components/structured-data";
import { TopicArt } from "@/app/components/topic-art";
import { breadcrumbs } from "@/app/lib/seo";
import type { GrammarLevel } from "@/app/grammar/course";
import type { GrammarOutline } from "./outline";
import {
  GRAMMAR_COMPLETION_THRESHOLD,
  mergeGrammarProgressWithCourse,
  readCourseProgress,
  readGrammarProgress,
  syncGrammarLessonToCourse,
  writeGrammarProgress,
  type GrammarProgress,
} from "@/app/lib/progress-sync";
import { PROGRESS_SYNCED_EVENT } from "@/app/lib/cloud-progress-keys";
import { queueCloudProgress } from "@/app/lib/cloud-progress-save";
import { recordLearningActivity } from "@/app/lib/learning-activity";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { LessonErrorBoundary } from "./lesson-error-boundary";
import { grammarLessonPath } from "./seo";

const loadLessonPlayer = () => import("./lesson-player");
const LessonPlayer = lazy(() => loadLessonPlayer().then(module => ({ default: module.LessonPlayer })));
// Start the download as soon as a finger or pointer reaches a lesson link. A failure is handled when the lesson opens.
const warmLessonPlayer = () => { void loadLessonPlayer().catch(() => {}); };
const COMPLETE_THRESHOLD = GRAMMAR_COMPLETION_THRESHOLD;
const GRAMMAR_LAST_LESSON_STORAGE_KEY = "leselaut:grammar-last-lesson:v1";

export function GrammarHub({ initialLessonId = null, outline }: { initialLessonId?: string | null; outline: GrammarOutline }) {
  const { levels, modules, requiredSets } = outline;
  const lessons = useMemo(() => modules.flatMap(item => item.lessons), [modules]);
  const moduleFor = (id: string) => modules.find(item => item.lessons.some(lesson => lesson.id === id));
  const isReleasedLesson = useCallback((id: string | null | undefined): id is string =>
    Boolean(id && Object.hasOwn(requiredSets, id) && lessons.some(lesson => lesson.id === id && lesson.released)), [lessons, requiredSets]);
  const initialValid = isReleasedLesson(initialLessonId);
  const [level, setLevel] = useState<GrammarLevel>(() => initialValid ? initialLessonId.split("-")[0].toUpperCase() as GrammarLevel : "A1");
  const [selectedLessonId, setSelectedLessonId] = useState(() => initialValid ? initialLessonId : "a1-1-1");
  const [activeLessonId, setActiveLessonId] = useState<string | null>(() => initialValid ? initialLessonId : null);
  const [progress, setProgress] = useState<GrammarProgress>({ completed: [], scores: {}, sets: {} });
  const [query, setQuery] = useState("");
  // Titles and outcomes match straight away; rule text joins the search once its file arrives.
  const [searchText, setSearchText] = useState<Record<string, string> | null>(null);
  const loadSearchText = () => { if (!searchText) loadLessonPlayer().then(module => setSearchText(module.lessonSearchText()), () => {}); };
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setProgress(mergeGrammarProgressWithCourse(
        readGrammarProgress(localStorage),
        readCourseProgress(localStorage),
        requiredSets,
      ));
      setHydrated(true);
    };
    const frame = requestAnimationFrame(refresh);
    window.addEventListener(PROGRESS_SYNCED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => { cancelAnimationFrame(frame); window.removeEventListener(PROGRESS_SYNCED_EVENT, refresh); window.removeEventListener("storage", refresh); };
  }, [requiredSets]);

  useEffect(() => {
    const applyLocation = (requested: string | null) => {
      if (isReleasedLesson(requested)) {
        setActiveLessonId(requested);
        setSelectedLessonId(requested);
        setLevel(requested.split("-")[0].toUpperCase() as GrammarLevel);
        return true;
      }
      setActiveLessonId(null);
      return false;
    };
    if (!isReleasedLesson(initialLessonId)) {
      const requested = new URLSearchParams(window.location.search).get("lesson");
      if (!applyLocation(requested)) {
        let saved: string | null = null;
        try { saved = localStorage.getItem(GRAMMAR_LAST_LESSON_STORAGE_KEY); } catch { saved = null; }
        if (isReleasedLesson(saved)) {
          setSelectedLessonId(saved);
          setLevel(saved.split("-")[0].toUpperCase() as GrammarLevel);
        }
      }
    }
    const onPopState = () => { applyLocation(new URLSearchParams(window.location.search).get("lesson")); };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [initialLessonId, isReleasedLesson]);

  useEffect(() => {
    if (hydrated) {
      writeGrammarProgress(localStorage, progress);
      queueCloudProgress("grammar", progress);
    }
  }, [hydrated, progress]);

  const levelModules = modules.filter((item) => item.level === level);
  const liveLessons = lessons.filter((lesson) => lesson.released);
  const completedLive = liveLessons.filter((lesson) => progress.completed.includes(lesson.id)).length;
  const selectedLesson = lessons.find((lesson) => lesson.id === selectedLessonId) ?? lessons[0];
  const selectedModule = moduleFor(selectedLesson.id)!;
  const selectedIndex = liveLessons.findIndex((lesson) => lesson.id === selectedLessonId);
  const previousLesson = selectedIndex > 0 ? liveLessons[selectedIndex - 1] : undefined;
  const nextLesson = selectedIndex >= 0 ? liveLessons[selectedIndex + 1] : undefined;
  const resumeLesson = progress.completed.includes(selectedLessonId)
    ? liveLessons.find((lesson) => !progress.completed.includes(lesson.id)) ?? selectedLesson
    : selectedLesson;

  function updateLessonUrl(id: string, method: "push" | "replace") {
    const url = new URL(window.location.href);
    url.searchParams.set("lesson", id);
    url.hash = "";
    window.history[method === "replace" ? "replaceState" : "pushState"](window.history.state, "", url);
    try { localStorage.setItem(GRAMMAR_LAST_LESSON_STORAGE_KEY, id); } catch { /* The URL still remembers this lesson. */ }
  }

  function openLesson(id: string) {
    if (!isReleasedLesson(id)) return;
    setSelectedLessonId(id);
    setActiveLessonId(id);
    setLevel(moduleFor(id)!.level);
    setQuery("");
    updateLessonUrl(id, "push");
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  }

  function closeLesson() {
    setActiveLessonId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("lesson");
    url.hash = "";
    window.history.pushState(window.history.state, "", url);
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  }

  function finishSet(setName: string, score: number) {
    const previousSets = progress.sets[selectedLessonId] ?? {};
    const lessonSets = { ...previousSets, [setName]: Math.max(previousSets[setName] ?? 0, score) };
    const lessonRequiredSets = requiredSets[selectedLessonId] ?? [];
    const average = Math.round(Object.values(lessonSets).reduce((sum, value) => sum + value, 0) / Object.values(lessonSets).length);
    const chapterComplete = lessonRequiredSets.every((name) => lessonSets[name] !== undefined) && average >= COMPLETE_THRESHOLD;
    const next = {
      completed: chapterComplete && !progress.completed.includes(selectedLessonId) ? [...progress.completed, selectedLessonId] : progress.completed,
      scores: { ...progress.scores, [selectedLessonId]: average },
      sets: { ...progress.sets, [selectedLessonId]: lessonSets },
    };
    writeGrammarProgress(localStorage, next);
    setProgress(next);
    queueCloudProgress("course", syncGrammarLessonToCourse(localStorage, selectedLessonId, lessonSets, average));
    recordLearningActivity("grammar", `${selectedLessonId}:${setName}`);
  }

  const searchResults = query.trim() ? lessons.filter(lesson => {
    return `${lesson.title} ${lesson.outcome} ${searchText?.[lesson.id] ?? ""}`.toLocaleLowerCase("de").includes(query.trim().toLocaleLowerCase("de"));
  }) : [];
  const liveProgress = Math.round((completedLive / liveLessons.length) * 100);
  const allComplete = completedLive === liveLessons.length;
  const resumeComplete = progress.completed.includes(resumeLesson.id);
  const ctaLabel = allComplete ? "Review lessons" : completedLive === 0 ? "Start course" : "Continue lesson";
  const activeLessonIdValid = isReleasedLesson(activeLessonId) ? activeLessonId : null;

  return (
    <main className={`site-shell grammar-page ${activeLessonIdValid ? "grammar-page--lesson" : "grammar-page--course"}`} id="top">
      <SiteHeader active="grammar" />
      <StructuredData data={breadcrumbs([{ name: "Home", path: "/" }, { name: "German grammar", path: "/grammar" }])} />

      {activeLessonIdValid ? (
        <section className="grammar-player" aria-label="Grammar lesson">
          <nav className="grammar-player-bar" aria-label="Course navigation">
            <button type="button" className="grammar-player-back" onClick={closeLesson}><ArrowLeft aria-hidden="true" /> Grammar course</button>
            <div className="grammar-player-title"><span>{selectedModule.level} · Module {selectedModule.number}</span><strong>{selectedModule.title}</strong></div>
            <div className="grammar-player-progress"><span>{completedLive} / {liveLessons.length} lessons complete</span><Progress value={liveProgress} /></div>
          </nav>

          <article className="grammar-lesson" id="lesson">
            <header className="grammar-lesson-heading">
              <div><Badge>{selectedModule.level} · Module {selectedModule.number}</Badge><span>Lesson {String(selectedLesson.number).padStart(2, "0")}</span></div>
              <h1>{selectedLesson.title}</h1>
              <p className="grammar-lesson-outcome">{selectedLesson.outcome}</p>
              {progress.completed.includes(selectedLessonId) && <Badge className="mastery-badge"><CheckCircle2 /> Completed · Best score {progress.scores[selectedLessonId] ?? 0}%</Badge>}
            </header>

            <LessonErrorBoundary key={selectedLessonId}>
              <Suspense fallback={<p className="grammar-lesson-loading" role="status">Loading lesson…</p>}>
                <LessonPlayer lessonId={selectedLessonId} completedSets={progress.sets[selectedLessonId] ?? {}} onFinish={finishSet} />
              </Suspense>
            </LessonErrorBoundary>

            <nav className="grammar-lesson-nav" aria-label="Lesson navigation">
              {previousLesson ? (
                <button type="button" className="grammar-lesson-prev" onClick={() => openLesson(previousLesson.id)}><ArrowLeft aria-hidden="true" /><span><small>Previous lesson</small><strong>{previousLesson.title}</strong></span></button>
              ) : (
                <button type="button" className="grammar-lesson-prev" onClick={closeLesson}><ArrowLeft aria-hidden="true" /><span><small>Course</small><strong>Back to grammar course</strong></span></button>
              )}
              {nextLesson ? (
                <button type="button" className="grammar-lesson-next" onClick={() => openLesson(nextLesson.id)}><span><small>Next lesson</small><strong>{nextLesson.title}</strong></span><ArrowRight aria-hidden="true" /></button>
              ) : (
                <button type="button" className="grammar-lesson-next" onClick={closeLesson}><span><small>Finished</small><strong>Back to grammar course</strong></span><ArrowRight aria-hidden="true" /></button>
              )}
            </nav>

            <nav className="grammar-help-links" aria-label="Grammar references"><Link href={grammarLessonPath(selectedLessonId)}>Read this lesson</Link><Link href="/grammar/lessons">All grammar lessons</Link><Link href="/grammar/reference">Grammar reference</Link><Link href="/grammar/cheat-sheets">Case cheat sheets</Link></nav>
          </article>
        </section>
      ) : (
        <>
          <section className="grammar-hero">
            <div>
              <div className="module-kicker"><Badge className="eyebrow"><Sparkles /> A1–C1 · Grammar course</Badge><TopicArt kind="learn" className="topic-art--sticker" /></div>
              <h1>German grammar course.<br /><em>Small steps from A1 to C1.</em></h1>
              <p>{liveLessons.length} lessons from A1 to C1. Notice a pattern in a short scene, check the rule, then practise.</p>
              <div className="grammar-hero-actions">
                <Button onPointerEnter={warmLessonPlayer} onClick={() => openLesson(resumeLesson.id)}>{ctaLabel} <ArrowRight /></Button>
                <button type="button" className="grammar-browse-link" onClick={() => document.getElementById("roadmap")?.scrollIntoView({ behavior: "smooth" })}>Browse lessons</button>
              </div>
              <nav className="grammar-hero-links" aria-label="Grammar study aids"><Link href="/grammar/lessons">All A1–C1 lessons</Link><Link href="/grammar/reference">Grammar reference</Link><Link href="/grammar/cheat-sheets">Case cheat sheets</Link></nav>
            </div>
            <aside className="grammar-progress-card">
              <span>Your grammar progress</span>
              <div className="grammar-score"><strong>{liveProgress}%</strong><small>course complete</small></div>
              <Progress value={liveProgress} />
              <p>{completedLive} of {liveLessons.length} lessons complete. Progress is saved on this device and syncs when you sign in.</p>
              {allComplete
                ? <p className="grammar-resume-line">Every lesson is complete. Revisit any lesson to keep the patterns fresh.</p>
                : <p className="grammar-resume-line">{resumeComplete ? "Next up" : "Continue with"} <button type="button" onClick={() => openLesson(resumeLesson.id)}>{resumeLesson.title}</button></p>}
              <div className="grammar-progress-meta"><span><b>{lessons.length}</b> total lessons</span><span><b>{levels.length}</b> levels · A1–C1</span></div>
            </aside>
          </section>

          <section className="grammar-course grammar-course-overview" id="roadmap">
            <div className="grammar-course-head">
              <div className="grammar-roadmap-heading"><span>Course roadmap</span><h2>Choose a level and a lesson.</h2><p>Every module is a short unit. Each lesson follows five steps: Scene, Rule, Forms, Examples, Practice.</p></div>
              <label className="grammar-topic-search"><span>Find a topic across A1–C1</span><Input type="search" value={query} onFocus={loadSearchText} onChange={event => setQuery(event.target.value)} placeholder="Try passive, Konjunktiv, commas…" /></label>
            </div>
            {query.trim() && <div className="grammar-search-results" aria-live="polite"><p>{searchResults.length} matching lessons</p>{searchResults.map(lesson => <button type="button" key={lesson.id} onClick={() => openLesson(lesson.id)}><b>{moduleFor(lesson.id)!.level} · {lesson.title}</b><span>{lesson.outcome}</span></button>)}</div>}
            <div className="grammar-level-switcher" aria-label="Choose a grammar level">
              {levels.map((item) => <button key={item} type="button" className={level === item ? "is-active" : ""} aria-pressed={level === item} onClick={() => setLevel(item)}><b>{item}</b><span>{modules.filter(module => module.level === item).reduce((sum, module) => sum + module.lessons.filter(lesson => lesson.released).length, 0)} lessons</span></button>)}
            </div>

            <div className="grammar-module-list">
              {levelModules.map((item) => {
                const released = item.lessons.filter((lesson) => lesson.released);
                const done = released.filter((lesson) => progress.completed.includes(lesson.id)).length;
                return (
                  <article key={item.id} className="grammar-module-card">
                    <header>
                      <div className="grammar-module-meta"><span>{item.level} · Module {item.number}</span><small>{done}/{released.length} complete</small></div>
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                    </header>
                    <div>
                      {item.lessons.map((lesson) => {
                        const complete = progress.completed.includes(lesson.id);
                        const resume = lesson.id === resumeLesson.id;
                        return (
                          <Link
                            key={lesson.id}
                            href={grammarLessonPath(lesson.id)}
                            prefetch={false}
                            onPointerEnter={warmLessonPlayer}
                            className={`${resume ? "is-active" : ""}${complete ? " is-complete" : ""}${lesson.released ? "" : " is-locked"}`}
                            aria-label={`Open lesson ${lesson.number}: ${lesson.title}`}
                            aria-disabled={!lesson.released}
                            onClick={(event) => {
                              if (!lesson.released) { event.preventDefault(); return; }
                              if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                              event.preventDefault();
                              openLesson(lesson.id);
                            }}
                          >
                            <span>{lesson.released ? complete ? <CheckCircle2 /> : <Circle /> : <LockKeyhole />}</span>
                            <div><small>Lesson {String(lesson.number).padStart(2, "0")}{resume && !complete ? " · Continue" : complete ? " · Done" : ""}</small><strong>{lesson.title}</strong><p>{lesson.outcome}</p></div>
                            {lesson.released && <ChevronRight />}
                          </Link>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="discovery-guide" aria-labelledby="grammar-in-context">
            <h2 id="grammar-in-context">German grammar in everyday sentences</h2>
            <ul>
              <li><Link href={grammarLessonPath("a2-1-3")}>Accusative prepositions</Link> · <span lang="de">Einen Kaffee ohne Milch, bitte.</span> The word <span lang="de">ohne</span> takes the accusative. Listen for it when <Link href="/stories/reading-a2-72-v1">Mara orders coffee</Link>.</li>
              <li><Link href={grammarLessonPath("b1-1-2")}>German genitive case</Link> · <span lang="de">Die Stimme der Sängerin</span> means “the singer’s voice”. The ending on the article tells you whose voice it is.</li>
              <li><Link href={grammarLessonPath("b1-2-6")}>Konjunktiv II for polite requests</Link> · Compare <span lang="de">Gib mir die Karte.</span> with <span lang="de">Könntest du mir die Karte geben?</span> How does the second version change the tone?</li>
            </ul>
            <p>Find these patterns in context with <Link href="/stories">German short stories with audio</Link>.</p>
          </section>
        </>
      )}
    </main>
  );
}
