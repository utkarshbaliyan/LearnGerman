"use client";

import { ArrowRight, CheckCircle2, RefreshCcw, TriangleAlert } from "lucide-react";
import { useMemo, useState } from "react";

import { PronounceButton } from "@/app/components/pronounce-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LIVE_GRAMMAR_LESSONS, type GrammarExercise } from "./course";
import { acceptsGrammarAnswer, joinGrammarTokens } from "./practice-answer";
import { grammarChoiceOptions, uniqueGrammarTasks } from "./practice-sequence";

type QuickExercise = Extract<GrammarExercise, { type: "choice" | "fill" | "order" }>;

function isQuickExercise(exercise: GrammarExercise): exercise is QuickExercise {
  return exercise.type === "choice" || exercise.type === "fill" || exercise.type === "order";
}

function selectQuickChecks(lessonId: string): QuickExercise[] {
  const quick = uniqueGrammarTasks(LIVE_GRAMMAR_LESSONS[lessonId]?.exercises ?? []).filter(isQuickExercise);
  const picked: QuickExercise[] = [];
  const seenGroups = new Set<string>();
  for (const exercise of quick) {
    const group = exercise.group ?? "Core practice";
    if (seenGroups.has(group)) continue;
    seenGroups.add(group);
    picked.push(exercise);
    if (picked.length === 3) break;
  }
  for (const exercise of quick) {
    if (picked.length >= 3) break;
    if (!picked.includes(exercise)) picked.push(exercise);
  }
  return picked;
}

export function LessonMicroCheck({ lessonId }: { lessonId: string }) {
  const checks = useMemo(() => selectQuickChecks(lessonId), [lessonId]);
  const [index, setIndex] = useState(0);
  const [value, setValue] = useState("");
  const [ordered, setOrdered] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [correct, setCorrect] = useState(false);
  const exercise = checks[index];

  if (!exercise) return null;

  const answerText = Array.isArray(exercise.answer) ? exercise.answer[0] : exercise.answer;
  const currentValue = exercise.type === "order" ? joinGrammarTokens(ordered.map((tokenIndex) => exercise.tokens[tokenIndex])) : value;
  const canSubmit = currentValue.trim().length > 0;

  function reset() {
    setValue("");
    setOrdered([]);
    setSubmitted(false);
    setCorrect(false);
  }

  function check() {
    if (!exercise || submitted || !canSubmit) return;
    setCorrect(acceptsGrammarAnswer(exercise.answer, currentValue, exercise.caseSensitive));
    setSubmitted(true);
  }

  function next() {
    setIndex((current) => (current + 1) % checks.length);
    reset();
  }

  return <section className="lesson-quick-check" aria-labelledby="lesson-quick-check-title">
    <header className="lesson-quick-check-heading">
      <div><span>Quick check</span><h3 id="lesson-quick-check-title">Try the pattern right away</h3></div>
      <span className="lesson-quick-check-count">{index + 1} / {checks.length}</span>
    </header>
    <article className="lesson-quick-check-card">
      <p className="lesson-quick-check-prompt">{exercise.prompt}</p>
      {exercise.type === "choice" && <div className="choice-grid" role="group" aria-label="Choose the answer">
        {grammarChoiceOptions(exercise).map((option) => <button key={option} type="button" className={value === option ? "is-selected" : ""} disabled={submitted} onClick={() => setValue(option)}>{option}</button>)}
      </div>}
      {exercise.type === "fill" && <label className="answer-field">
        <span>{exercise.caseSensitive && "Match the model’s capitalisation. "}Your answer</span>
        <Input lang="de" value={value} disabled={submitted} onChange={(event) => setValue(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !submitted) check(); }} placeholder="Type the missing word" />
      </label>}
      {exercise.type === "order" && <div className="order-builder">
        <div className="order-answer">
          {ordered.length ? ordered.map((tokenIndex) => <button key={tokenIndex} type="button" disabled={submitted} onClick={() => setOrdered((items) => items.filter((item) => item !== tokenIndex))}>{exercise.tokens[tokenIndex]}</button>) : <span>Tap the words in the correct order.</span>}
        </div>
        <div className="order-tokens">
          {exercise.tokens.map((token, tokenIndex) => <button key={`${token}-${tokenIndex}`} type="button" disabled={submitted || ordered.includes(tokenIndex)} onClick={() => setOrdered((items) => [...items, tokenIndex])}>{token}</button>)}
        </div>
      </div>}
      {submitted && <div role="status" className={`exercise-feedback ${correct ? "is-correct" : "is-wrong"}`}>
        {correct ? <CheckCircle2 aria-hidden="true" /> : <TriangleAlert aria-hidden="true" />}
        <div>
          <strong>{correct ? "Correct" : "Not quite"}</strong>
          {!correct && <p>Answer: <b lang="de">{answerText}</b></p>}
          <p>{exercise.explanation}</p>
        </div>
      </div>}
      <div className="lesson-quick-check-actions">
        {!submitted
          ? <Button onClick={check} disabled={!canSubmit}>Check answer<ArrowRight aria-hidden="true" /></Button>
          : <><Button variant="outline" onClick={reset}><RefreshCcw aria-hidden="true" />Try again</Button><Button onClick={next}>{checks.length > 1 ? "Another check" : "Continue reading"}<ArrowRight aria-hidden="true" /></Button></>}
        {submitted && <PronounceButton text={answerText} showText label={`Listen to the answer in German: ${answerText}`} />}
      </div>
    </article>
  </section>;
}
