"use client";

// Lesson text, rules and exercises are large, so the course overview loads this file only when a lesson opens.
import { ArrowLeft, ArrowRight, BookOpenCheck, CheckCircle2, ChevronRight, Lightbulb, RefreshCcw, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { PronounceButton } from "@/app/components/pronounce-button";
import { GRAMMAR_COMPLETION_THRESHOLD } from "@/app/lib/progress-sync";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { GRAMMAR_BRIEF_RULES } from "./brief-rules";
import { LIVE_GRAMMAR_LESSONS, type GrammarExercise } from "./course";
import { LessonGuide } from "./lesson-guide";
import { LessonReference } from "./lesson-reference";
import { acceptsGrammarAnswer, grammarAnswerNearMiss, joinGrammarTokens } from "./practice-answer";
import { grammarChoiceOptions, grammarTaskFocus, uniqueGrammarTasks } from "./practice-sequence";

const COMPLETE_THRESHOLD = GRAMMAR_COMPLETION_THRESHOLD;

export function lessonSearchText(): Record<string, string> {
  return Object.fromEntries(Object.values(LIVE_GRAMMAR_LESSONS).map(lesson => [lesson.id, `${lesson.pattern} ${lesson.explanation.join(" ")}`]));
}

export function LessonPlayer({ lessonId, completedSets, onFinish }: { lessonId: string; completedSets: Record<string, number>; onFinish: (setName: string, score: number) => void }) {
  const content = LIVE_GRAMMAR_LESSONS[lessonId];
  return <>
    <LessonGuide content={content} practice={<PracticePanel lessonId={lessonId} completedSets={completedSets} onFinish={onFinish} />} />
    <LessonReference content={content} />
  </>;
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
