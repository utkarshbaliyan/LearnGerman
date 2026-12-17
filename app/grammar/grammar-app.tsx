"use client";

import {
  ArrowLeft, ArrowRight, BookOpenCheck, CheckCircle2, ChevronRight,
  Circle, Lightbulb, LockKeyhole, RefreshCcw, Sparkles,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { acceptsGrammarAnswer, grammarAnswerNearMiss, joinGrammarTokens } from "./practice-answer";
import { GRAMMAR_BRIEF_RULES } from "./brief-rules";
import { LessonReference } from "./lesson-reference";
import { LessonGuide } from "./lesson-guide";
import { uniqueGrammarTasks, grammarChoiceOptions, grammarTaskFocus } from "./practice-sequence";
import { PronounceButton } from "@/app/components/pronounce-button";
import { SiteHeader } from "@/app/components/site-header";
import { StructuredData } from "@/app/components/structured-data";
import { TopicArt } from "@/app/components/topic-art";
import { breadcrumbs } from "@/app/lib/seo";
import {
  ALL_GRAMMAR_LESSONS, GRAMMAR_LEVELS, GRAMMAR_MODULES, LIVE_GRAMMAR_LESSONS,
  getGrammarModuleForLesson, type GrammarExercise, type GrammarLevel,
} from "@/app/grammar/course";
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
import { grammarLessonPath } from "./seo";

const REQUIRED_GRAMMAR_SETS = Object.fromEntries(Object.entries(LIVE_GRAMMAR_LESSONS).map(([lessonId, lesson]) => [
  lessonId,
  [...new Set(lesson.exercises.map((exercise) => exercise.group ?? "Core practice"))],
]));
const COMPLETE_THRESHOLD = GRAMMAR_COMPLETION_THRESHOLD;
const GRAMMAR_LAST_LESSON_STORAGE_KEY = "leselaut:grammar-last-lesson:v1";

function isReleasedLesson(id: string | null | undefined): id is string {
  return Boolean(id && Object.hasOwn(LIVE_GRAMMAR_LESSONS, id) && ALL_GRAMMAR_LESSONS.some((lesson) => lesson.id === id && lesson.released));
}

function ExerciseType({ exercise }: { exercise: GrammarExercise }) {
  const labels: Record<GrammarExercise["type"], string> = {
    choice: "Choose",
    fill: "Complete",
    order: "Build",
    correction: "Correct",
    translation: "Translate",
    production: "Produce",
  };
  return <Badge variant="outline">{labels[exercise.type]}</Badge>;
}

function PracticePanel({ lessonId, completedSets, onFinish }: { lessonId: string; completedSets: Record<string, number>; onFinish: (setName: string, score: number) => void }) {
  const allExercises = useMemo(() => uniqueGrammarTasks(LIVE_GRAMMAR_LESSONS[lessonId].exercises), [lessonId]);
  const questionHeading = useRef<HTMLHeadingElement>(null);
  const groups = useMemo(() => [...new Set(allExercises.map((item) => item.group ?? "Core practice"))], [allExercises]);
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState("");
  const [ordered, setOrdered] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [correct, setCorrect] = useState(false);
  const [nearMiss, setNearMiss] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const exercises = allExercises.filter((item) => (item.group ?? "Core practice") === activeGroup);
  const exercise = exercises[index];
  const gradedTotal = exercises.filter((item) => item.type !== "production").length;

  useEffect(() => {
    if (activeGroup && !finished) questionHeading.current?.focus({ preventScroll: true });
  }, [activeGroup, index, finished]);

  function currentValue() {
    if (exercise.type === "order") return joinGrammarTokens(ordered.map((tokenIndex) => exercise.tokens[tokenIndex]));
    return value;
  }

  function checkAnswer() {
    if (submitted) return;
    if (exercise.type === "production") {
      setSubmitted(true);
      return;
    }
    const isCorrect = acceptsGrammarAnswer(exercise.answer, currentValue(), exercise.caseSensitive);
    setCorrect(isCorrect);
    setNearMiss(!isCorrect && grammarAnswerNearMiss(exercise.answer, currentValue()));
    setSubmitted(true);
    if (isCorrect) setCorrectCount((count) => count + 1);
  }

  function next() {
    if (index === exercises.length - 1) {
      const score = gradedTotal === 0 ? 100 : Math.round((correctCount / gradedTotal) * 100);
      setFinished(true);
      onFinish(activeGroup!, score);
      return;
    }
    setIndex((current) => current + 1);
    setValue("");
    setOrdered([]);
    setSubmitted(false);
    setCorrect(false);
    setNearMiss(false);
  }

  function restart() {
    setIndex(0);
    setValue("");
    setOrdered([]);
    setSubmitted(false);
    setCorrect(false);
    setNearMiss(false);
    setCorrectCount(0);
    setFinished(false);
  }

  function chooseSet(group: string) {
    setActiveGroup(group);
    restart();
  }

  if (!activeGroup) {
    return (
      <section className="grammar-practice" id="grammar-practice" aria-label="Lesson practice">
        <div className="practice-heading">
          <div><span>Step 5 · Practice</span><h3>Choose a practice set.</h3></div>
          <div><strong>{allExercises.length} tasks</strong><Progress value={(Object.keys(completedSets).length / groups.length) * 100} /></div>
        </div>
        <div className="practice-set-grid">
          {groups.map((group, groupIndex) => {
            const count = allExercises.filter((item) => (item.group ?? "Core practice") === group).length;
            const score = completedSets[group];
            const selfChecked = allExercises.filter(item => (item.group ?? "Core practice") === group).every(item => item.type === "production");
            const passed = score !== undefined && (selfChecked || score >= COMPLETE_THRESHOLD);
            return <button key={group} type="button" onClick={() => chooseSet(group)}><span>{String(groupIndex + 1).padStart(2, "0")}</span><div><strong>{group.replace(/^\d+ · /, "")}</strong><small>{count} exercises · {score === undefined ? "Not started" : selfChecked ? "Self-check complete" : `Best ${score}%${passed ? "" : ` · aim for ${COMPLETE_THRESHOLD}%`}`}</small></div>{passed ? <CheckCircle2 /> : <ChevronRight />}</button>;
          })}
        </div>
        <p className="practice-threshold-note">A lesson is marked complete when every set has been practised and your average is {COMPLETE_THRESHOLD}% or higher.</p>
      </section>
    );
  }

  if (finished) {
    const score = gradedTotal === 0 ? 100 : Math.round((correctCount / gradedTotal) * 100);
    return (
      <section className="practice-finish" id="grammar-practice" aria-label="Practice result" role="status">
        <span><CheckCircle2 /></span>
        <p>Practice set complete</p>
        <strong>{gradedTotal === 0 ? "Self-check complete" : `${score}%`}</strong>
        <h3>{gradedTotal === 0 ? "Compare your answer with the model." : score >= COMPLETE_THRESHOLD ? "Strong result on this set." : "Review the patterns and try again."}</h3>
        <p>{gradedTotal === 0 ? "Production answers are self-checked against the model." : `${correctCount} of ${gradedTotal} graded tasks were correct.`} Your best result is saved.</p>
        <div className="practice-finish-actions"><Button onClick={restart} variant="outline"><RefreshCcw /> Practice again</Button><Button onClick={() => { const following = groups[groups.indexOf(activeGroup!) + 1]; if (following) chooseSet(following); else setActiveGroup(null); }}>{groups.indexOf(activeGroup!) < groups.length - 1 ? "Next practice set" : "All practice sets"}<ArrowRight /></Button></div>
      </section>
    );
  }

  const canSubmit = exercise.type === "production" || currentValue().trim().length > 0;
  const answerAudioText = exercise.type === "production"
    ? exercise.model
    : exercise.type === "translation" && exercise.direction === "de-en"
      ? null
      : Array.isArray(exercise.answer) ? exercise.answer[0] : exercise.answer;

  return (
    <section className="grammar-practice" id="grammar-practice" aria-label="Lesson practice">
      <div className="practice-heading">
        <div><button type="button" className="practice-back" onClick={() => setActiveGroup(null)}><ArrowLeft /> Practice sets</button><h3>{activeGroup.replace(/^\d+ · /, "")}</h3></div>
        <div><strong>{index + 1}/{exercises.length}</strong><Progress value={(index / exercises.length) * 100} /></div>
      </div>

      <article className="exercise-card">
        <div className="exercise-meta"><ExerciseType exercise={exercise} /><span>{exercise.type === "production" ? "Self-check" : "Instant feedback"}</span></div>
        <h4 ref={questionHeading} tabIndex={-1}>{exercise.prompt}</h4>
        {grammarTaskFocus(exercise) && <p className="exercise-target">{grammarTaskFocus(exercise)}</p>}
        <details className="exercise-rule-hint" key={exercise.id}><summary>Need the rule?</summary><p>{GRAMMAR_BRIEF_RULES[lessonId]}</p></details>

        {exercise.type === "choice" && (
          <div className="choice-grid">
            {grammarChoiceOptions(exercise).map((option) => <button key={option} type="button" className={value === option ? "is-selected" : ""} disabled={submitted} onClick={() => setValue(option)}>{option}</button>)}
          </div>
        )}

        {(exercise.type === "fill" || exercise.type === "correction" || exercise.type === "translation") && (
          <label className="answer-field">
            <span>{exercise.caseSensitive && "Use the model’s capitalisation. "}{exercise.type === "fill" ? "Your answer" : exercise.type === "correction" ? "Correct sentence" : exercise.direction === "en-de" ? "German translation" : "English translation"}</span>
            <Input lang={exercise.type === "translation" && exercise.direction === "de-en" ? "en" : "de"} value={value} disabled={submitted} onChange={(event) => setValue(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && canSubmit && !submitted) checkAnswer(); }} placeholder={exercise.type === "fill" ? "Type the missing word" : exercise.type === "correction" ? "Rewrite the complete sentence" : "Type the complete translation"} />
          </label>
        )}

        {exercise.type === "order" && (
          <div className="order-builder">
            <div className="order-answer">
              {ordered.length ? ordered.map((tokenIndex) => <button key={tokenIndex} type="button" disabled={submitted} onClick={() => setOrdered((items) => items.filter((item) => item !== tokenIndex))}>{exercise.tokens[tokenIndex]}</button>) : <span>Tap the words in the correct order.</span>}
            </div>
            <div className="order-tokens">
              {exercise.tokens.map((token, tokenIndex) => <button key={`${token}-${tokenIndex}`} type="button" disabled={submitted || ordered.includes(tokenIndex)} onClick={() => setOrdered((items) => [...items, tokenIndex])}>{token}</button>)}
            </div>
            {ordered.length > 0 && !submitted && <button type="button" className="order-clear" onClick={() => setOrdered([])}>Clear words</button>}
          </div>
        )}

        {exercise.type === "production" && !submitted && <div className="production-note"><Lightbulb /><p>Say or write your own answer first. Then reveal the model and compare the grammar—not the personal details.</p></div>}

        {submitted && (
          <div role="status" className={`exercise-feedback ${exercise.type === "production" || correct ? "is-correct" : "is-wrong"}`}>
            {exercise.type === "production" ? <BookOpenCheck /> : correct ? <CheckCircle2 /> : <TriangleAlert />}
            <div>
              <strong>{exercise.type === "production" ? "Model answer" : correct ? "Correct" : nearMiss ? "Almost — check the spelling" : "Not yet"}</strong>
              {exercise.type === "production" && <div className="exercise-answer-row"><p lang="de">{exercise.model}</p><PronounceButton text={exercise.model} /></div>}
              {exercise.type !== "production" && !correct && <div className="exercise-answer-row"><p>{nearMiss ? "Check the umlaut or ß/ss spelling. Correct answer:" : "Correct answer:"} <b lang="de">{Array.isArray(exercise.answer) ? exercise.answer[0] : exercise.answer}</b></p>{answerAudioText && <PronounceButton text={answerAudioText} />}</div>}
              <p>{exercise.explanation}</p>
            </div>
          </div>
        )}

        <div className="exercise-actions">
          {!submitted ? <Button onClick={checkAnswer} disabled={!canSubmit}>{exercise.type === "production" ? "Show model answer" : "Check answer"}<ArrowRight /></Button> : <Button onClick={next}>{index === exercises.length - 1 ? "Finish set" : "Next exercise"}<ArrowRight /></Button>}
        </div>
      </article>
    </section>
  );
}

export function GrammarHub({ initialLessonId = null }: { initialLessonId?: string | null }) {
  const initialValid = isReleasedLesson(initialLessonId);
  const [level, setLevel] = useState<GrammarLevel>(() => initialValid ? initialLessonId.split("-")[0].toUpperCase() as GrammarLevel : "A1");
  const [selectedLessonId, setSelectedLessonId] = useState(() => initialValid ? initialLessonId : "a1-1-1");
  const [activeLessonId, setActiveLessonId] = useState<string | null>(() => initialValid ? initialLessonId : null);
  const [progress, setProgress] = useState<GrammarProgress>({ completed: [], scores: {}, sets: {} });
  const [query, setQuery] = useState("");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const refresh = () => {
      setProgress(mergeGrammarProgressWithCourse(
        readGrammarProgress(localStorage),
        readCourseProgress(localStorage),
        REQUIRED_GRAMMAR_SETS,
      ));
      setHydrated(true);
    };
    const frame = requestAnimationFrame(refresh);
    window.addEventListener(PROGRESS_SYNCED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => { cancelAnimationFrame(frame); window.removeEventListener(PROGRESS_SYNCED_EVENT, refresh); window.removeEventListener("storage", refresh); };
  }, []);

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
  }, [initialLessonId]);

  useEffect(() => {
    if (hydrated) {
      writeGrammarProgress(localStorage, progress);
      queueCloudProgress("grammar", progress);
    }
  }, [hydrated, progress]);

  const levelModules = GRAMMAR_MODULES.filter((item) => item.level === level);
  const liveLessons = ALL_GRAMMAR_LESSONS.filter((lesson) => lesson.released);
  const completedLive = liveLessons.filter((lesson) => progress.completed.includes(lesson.id)).length;
  const selectedLesson = ALL_GRAMMAR_LESSONS.find((lesson) => lesson.id === selectedLessonId) ?? ALL_GRAMMAR_LESSONS[0];
  const selectedModule = getGrammarModuleForLesson(selectedLesson.id)!;
  const content = LIVE_GRAMMAR_LESSONS[selectedLessonId];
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
    if (!LIVE_GRAMMAR_LESSONS[id]) return;
    setSelectedLessonId(id);
    setActiveLessonId(id);
    setLevel(getGrammarModuleForLesson(id)!.level);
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
    const requiredSets = REQUIRED_GRAMMAR_SETS[selectedLessonId] ?? [];
    const average = Math.round(Object.values(lessonSets).reduce((sum, value) => sum + value, 0) / Object.values(lessonSets).length);
    const chapterComplete = requiredSets.every((name) => lessonSets[name] !== undefined) && average >= COMPLETE_THRESHOLD;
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

  const searchResults = query.trim() ? ALL_GRAMMAR_LESSONS.filter(lesson => {
    const lessonContent = LIVE_GRAMMAR_LESSONS[lesson.id];
    return `${lesson.title} ${lesson.outcome} ${lessonContent.pattern} ${lessonContent.explanation.join(" ")}`.toLocaleLowerCase("de").includes(query.trim().toLocaleLowerCase("de"));
  }) : [];
  const liveProgress = Math.round((completedLive / liveLessons.length) * 100);
  const allComplete = completedLive === liveLessons.length;
  const resumeComplete = progress.completed.includes(resumeLesson.id);
  const ctaLabel = allComplete ? "Review lessons" : completedLive === 0 ? "Start course" : "Continue lesson";
  const activeLessonIdValid = activeLessonId && LIVE_GRAMMAR_LESSONS[activeLessonId] ? activeLessonId : null;

  return (
    <main className={`site-shell grammar-page ${activeLessonIdValid ? "grammar-page--lesson" : "grammar-page--course"}`} id="top">
      <SiteHeader active="grammar" />
      <StructuredData data={breadcrumbs([{ name: "Home", path: "/" }, { name: "German grammar", path: "/grammar" }])} />

      {activeLessonIdValid && content ? (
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

            <LessonGuide
              key={`guide-${selectedLessonId}`}
              content={content}
              practice={<PracticePanel key={selectedLessonId} lessonId={selectedLessonId} completedSets={progress.sets[selectedLessonId] ?? {}} onFinish={finishSet} />}
            />

            <LessonReference key={`reference-${selectedLessonId}`} content={content} />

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
                <Button onClick={() => openLesson(resumeLesson.id)}>{ctaLabel} <ArrowRight /></Button>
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
              <div className="grammar-progress-meta"><span><b>{ALL_GRAMMAR_LESSONS.length}</b> total lessons</span><span><b>{GRAMMAR_LEVELS.length}</b> levels · A1–C1</span></div>
            </aside>
          </section>

          <section className="grammar-course grammar-course-overview" id="roadmap">
            <div className="grammar-course-head">
              <div className="grammar-roadmap-heading"><span>Course roadmap</span><h2>Choose a level and a lesson.</h2><p>Every module is a short unit. Each lesson follows five steps: Scene, Rule, Forms, Examples, Practice.</p></div>
              <label className="grammar-topic-search"><span>Find a topic across A1–C1</span><Input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Try passive, Konjunktiv, commas…" /></label>
            </div>
            {query.trim() && <div className="grammar-search-results" aria-live="polite"><p>{searchResults.length} matching lessons</p>{searchResults.map(lesson => <button type="button" key={lesson.id} onClick={() => openLesson(lesson.id)}><b>{getGrammarModuleForLesson(lesson.id)!.level} · {lesson.title}</b><span>{lesson.outcome}</span></button>)}</div>}
            <div className="grammar-level-switcher" aria-label="Choose a grammar level">
              {GRAMMAR_LEVELS.map((item) => <button key={item} type="button" className={level === item ? "is-active" : ""} aria-pressed={level === item} onClick={() => setLevel(item)}><b>{item}</b><span>{GRAMMAR_MODULES.filter(module => module.level === item).reduce((sum, module) => sum + module.lessons.filter(lesson => lesson.released).length, 0)} lessons</span></button>)}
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
