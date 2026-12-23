"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { browserSession } from "@/app/lib/browser-session";
import { authenticatedFetch } from "@/app/lib/authenticated-fetch";
import { learningSignIn } from "@/app/lib/learning-path";
import { MAX_SPEAKING_AUDIO_BYTES, speakingAudioFile, speakingAudioProblem } from "@/app/lib/speaking-audio";
import type {
  ExamAttemptView,
  ExamScope,
  PublicExamContent,
  PublicPart,
  PublicWritingPart,
  SpeakingBands,
  WritingBands,
  WrittenSectionId,
} from "@/app/lib/mock-exams/types";

const SECTION_LABELS: Record<WrittenSectionId | "speaking", string> = {
  listening: "Hören",
  reading: "Lesen",
  writing: "Schreiben",
  speaking: "Sprechen",
};

function scopeLabel(scope: ExamScope) {
  return scope === "full" ? "Full exam" : SECTION_LABELS[scope];
}

function writtenOrderForView(view: ExamAttemptView): WrittenSectionId[] {
  if (view.scope === "full") return view.exam.writtenOrder;
  if (view.scope === "speaking") return [];
  return [view.scope];
}

function formatTime(totalSeconds: number) {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function countWords(text: string) {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/u).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

function Timer({ label, deadline, offset }: { label: string; deadline?: string; offset: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  if (!deadline) return null;
  const remaining = Math.max(0, Math.floor((Date.parse(deadline) - (now + offset)) / 1000));
  return <span className={`exam-timer ${remaining < 300 ? "exam-timer-low" : ""}`}>{label} {formatTime(remaining)}</span>;
}

function ExamHeader({ view, offset }: { view: ExamAttemptView; offset: number }) {
  const isFull = view.scope === "full";
  const writtenTimer = isFull && view.mode === "timed" && view.written.status === "in_progress" ? view.written.writtenDeadlineAt : undefined;
  const sectionTimer = view.mode === "timed" && view.written.status === "in_progress" && view.written.currentSection
    ? view.written.sectionDeadlineAt
    : undefined;
  const speakingTimer = view.mode === "timed" && view.speaking.status === "in_progress" ? view.speaking.deadlineAt : undefined;
  const moduleLabel = scopeLabel(view.scope);
  const minutes = isFull
    ? `${view.exam.writtenMinutes} min written · ${view.exam.speakingMinutes} min speaking`
    : `${view.exam.sections.find((section) => section.id === view.scope)?.minutes ?? 0} min`;
  return (
    <div className="exam-workspace-top">
      <div>
        <p className="exam-eyebrow">
          <Link href="/exams">Mock exams</Link> / <Link href={`/exams/${view.examId}`}>{view.exam.title}</Link>
        </p>
        <h1>{isFull ? view.exam.title : `${view.exam.title}: ${moduleLabel}`}</h1>
        <p className="exam-mode-line">
          {view.mode === "timed" ? "With timer" : "Without timer"} · {isFull ? "All four parts in official order" : "Single module practice"} · {minutes}
        </p>
      </div>
      <div className="exam-timers" aria-live="off">
        {writtenTimer && <Timer label="Written block" deadline={writtenTimer} offset={offset} />}
        {sectionTimer && <Timer label={isFull ? `${SECTION_LABELS[view.written.currentSection ?? "listening"]} target` : moduleLabel} deadline={sectionTimer} offset={offset} />}
        {speakingTimer && <Timer label="Speaking" deadline={speakingTimer} offset={offset} />}
      </div>
    </div>
  );
}

function PartTabs({
  labels,
  active,
  onSelect,
}: {
  labels: string[];
  active: number;
  onSelect: (index: number) => void;
}) {
  if (labels.length <= 1) return null;
  return (
    <div className="exam-part-tabs" role="tablist" aria-label="Exam parts">
      {labels.map((label, index) => (
        <button
          key={`${index}-${label}`}
          type="button"
          role="tab"
          aria-selected={active === index}
          className={`exam-part-tab ${active === index ? "is-active" : ""}`}
          onClick={() => onSelect(index)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function ExampleBox({ example }: { example: { prompt: string; context?: string; answer: string } }) {
  return (
    <div className="exam-example">
      <strong>Beispiel</strong>
      {example.context && <p lang="de">{example.context}</p>}
      <p lang="de">{example.prompt}</p>
      <p><span>Lösung: </span><span lang="de">{example.answer}</span></p>
    </div>
  );
}

function ObjectivePart({
  part,
  answers,
  onAnswer,
  disabled,
  audio,
  playingPart,
  onPlay,
}: {
  part: PublicPart;
  answers: Record<string, string>;
  onAnswer: (itemId: string, value: string) => void;
  disabled: boolean;
  audio?: boolean;
  playingPart?: string;
  onPlay?: (part: PublicPart) => void;
}) {
  const used = part.playsUsed ?? 0;
  const limit = part.playLimit ?? 0;
  const canPlay = audio && Boolean(part.audioSrc) && used < limit && !disabled;
  return (
    <section className="exam-part">
      <p className="exam-part-instruction" lang="de">{part.instruction}</p>
      {audio && part.audioSrc && onPlay && (
        <div className="exam-audio-box">
          <button type="button" className="exam-button exam-button-primary" disabled={!canPlay || playingPart === part.id} onClick={() => onPlay(part)}>
            {playingPart === part.id ? "Playing…" : "Play audio"}
          </button>
          <span>
            {used >= limit
              ? `No plays left (${limit === 1 ? "heard once" : "heard twice"})`
              : `${limit - used} of ${limit} ${limit === 1 ? "play" : "plays"} left`}
          </span>
        </div>
      )}
      {part.example && <ExampleBox example={part.example} />}
      {part.passage && <div className="exam-passage" lang="de">{part.passage}</div>}
      <ol className="exam-items">
        {part.items.map((item) => (
          <li key={item.id} className="exam-item">
            <div className="exam-item-prompt"><span className="exam-item-number">{item.number}</span><span lang="de">{item.prompt}</span></div>
            {item.context && <p className="exam-item-context" lang="de">{item.context}</p>}
            <div className="exam-options">
              {item.options.map((option) => (
                <label key={option.id} className="exam-option">
                  <input
                    type="radio"
                    name={`item-${item.id}`}
                    value={option.id}
                    checked={(answers[item.id] ?? "") === option.id}
                    disabled={disabled}
                    onChange={() => onAnswer(item.id, option.id)}
                  />
                  <span lang="de">{option.text}</span>
                </label>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function ListeningOrReading({
  section,
  content,
  answers,
  onAnswer,
  disabled,
  audioRef,
  playingPart,
  onPlay,
  onAudioEnded,
  activePart,
}: {
  section: "listening" | "reading";
  content: PublicExamContent;
  answers: Record<string, string>;
  onAnswer: (itemId: string, value: string) => void;
  disabled: boolean;
  audioRef?: React.RefObject<HTMLAudioElement | null>;
  playingPart?: string;
  onPlay?: (part: PublicPart) => void;
  onAudioEnded?: () => void;
  activePart?: PublicPart;
}) {
  const block = content[section];
  const parts = activePart ? [activePart] : block.parts;
  return (
    <div className="exam-section">
      <div className="exam-instruction" lang="de">{block.instruction}</div>
      {section === "listening" && <audio ref={audioRef} preload="none" onEnded={onAudioEnded} className="exam-hidden-audio" />}
      {parts.map((part) => (
        <ObjectivePart key={part.id} part={part} answers={answers} onAnswer={onAnswer} disabled={disabled} audio={section === "listening"} playingPart={playingPart} onPlay={onPlay} />
      ))}
    </div>
  );
}

function WritingEditor({
  parts,
  forms,
  texts,
  onFormChange,
  onTextChange,
  disabled,
  activePart,
}: {
  parts: PublicWritingPart[];
  forms: Record<string, Record<string, string>>;
  texts: Record<string, string>;
  onFormChange: (formId: string, fieldId: string, value: string) => void;
  onTextChange: (taskId: string, value: string) => void;
  disabled: boolean;
  activePart?: PublicWritingPart;
}) {
  const visibleParts = activePart ? [activePart] : parts;
  return (
    <div className="exam-writing">
      {visibleParts.map((part) => part.kind === "form" ? (
        <section key={part.id} className="exam-part">
          <h2>{part.title}</h2>
          <p className="exam-part-instruction" lang="de">{part.instruction}</p>
          <div className="exam-form-context" lang="de">{part.context}</div>
          {part.example && <p className="exam-form-example"><strong>Beispiel:</strong> {part.example.label}: <span lang="de">{part.example.value}</span></p>}
          <div className="exam-form-fields">
            {part.fields.map((field) => (
              <label key={field.id}>
                <span lang="de">{field.label}</span>
                {field.hint && <small>{field.hint}</small>}
                <input
                  type="text"
                  value={forms[part.id]?.[field.id] ?? ""}
                  maxLength={300}
                  disabled={disabled}
                  onChange={(event) => onFormChange(part.id, field.id, event.target.value)}
                />
              </label>
            ))}
          </div>
        </section>
      ) : (
        <section key={part.id} className="exam-part">
          <h2>{part.title}</h2>
          <p className="exam-part-instruction" lang="de">{part.instruction}</p>
          <div className="exam-text-task">
            <p lang="de">{part.prompt}</p>
            <ul lang="de">{part.points.map((point) => <li key={point}>{point}</li>)}</ul>
          </div>
          <label className="exam-textarea-label">
            <span>Your text · {countWords(texts[part.id] ?? "")} words ({part.targetWords})</span>
            <textarea
              lang="de"
              value={texts[part.id] ?? ""}
              maxLength={6000}
              rows={8}
              disabled={disabled}
              onChange={(event) => onTextChange(part.id, event.target.value)}
            />
          </label>
        </section>
      ))}
    </div>
  );
}

function Corrections({ corrections }: { corrections: { original: string; corrected: string; explanation: string }[] }) {
  if (!corrections.length) return null;
  return (
    <ul className="exam-corrections">
      {corrections.map((correction, index) => (
        <li key={`${correction.original}-${index}`}>
          <p lang="de"><span className="exam-original">{correction.original}</span> → <strong>{correction.corrected}</strong></p>
          <p>{correction.explanation}</p>
        </li>
      ))}
    </ul>
  );
}

function writingTaskLabel(taskId: string) {
  return taskId === "message" ? "Kurze E-Mail" : taskId === "sms" ? "SMS" : taskId === "email" ? "E-Mail" : taskId;
}

function WritingTaskFeedback({ task }: { task: WritingBands }) {
  return (
    <article className="exam-feedback-card">
      <header>
        <h3>{writingTaskLabel(task.taskId)}</h3>
        <span>{task.raw} / {task.maxRaw} raw points · {task.wordCount} words</span>
      </header>
      {task.belowMinimumLength && <p className="exam-warning">Too short for credit: fewer than 50% of the required minimum length.</p>}
      {task.a1Content && (
        <div className="exam-bands">
          {task.a1Content.map((band, index) => (
            <div key={index}>
              <strong>Content point {index + 1}: {band.band} / 3</strong>
              {band.evidence && <p><em>Evidence:</em> <span lang="de">{band.evidence}</span></p>}
              <p>{band.feedback}</p>
            </div>
          ))}
          {task.a1Design && <div><strong>Communicative design: {task.a1Design.band} / 1</strong><p>{task.a1Design.feedback}</p></div>}
        </div>
      )}
      {task.a2Fulfilment && task.a2Language && (
        <div className="exam-bands">
          <div><strong>Aufgabenerfüllung: {task.a2Fulfilment.band} / 5</strong><p>{task.a2Fulfilment.feedback}</p></div>
          <div><strong>Sprachliche Mittel: {task.a2Language.band} / 5</strong><p>{task.a2Language.feedback}</p></div>
        </div>
      )}
      {task.feedback && <p className="exam-feedback-text">{task.feedback}</p>}
      <Corrections corrections={task.corrections} />
      {task.correctedText && (
        <details className="exam-corrected-text">
          <summary>Corrected version</summary>
          <p lang="de">{task.correctedText}</p>
        </details>
      )}
    </article>
  );
}

function WritingFeedbackPanel({
  view,
  busy,
  onEvaluate,
}: {
  view: ExamAttemptView;
  busy: boolean;
  onEvaluate: () => void;
}) {
  const evaluation = view.writingEvaluation;
  const complete = evaluation?.status === "complete";
  return (
    <section className="exam-feedback-section" aria-labelledby="writing-feedback-title">
      <div className="exam-feedback-head">
        <div>
          <h2 id="writing-feedback-title">Schreiben · AI-tutor feedback</h2>
          <p>Practice estimate based on the official A1/A2 rubric bands. Corrections are generated by the LeseLaut AI tutor and do not replace official grading.</p>
        </div>
        {!complete && evaluation?.status !== "pending" && (
          <button type="button" className="exam-button exam-button-primary" disabled={busy} onClick={onEvaluate}>
            {busy ? "Assessing…" : evaluation?.status === "failed" ? "Retry writing feedback" : "Get writing feedback"}
          </button>
        )}
        {evaluation?.status === "pending" && <span className="exam-status-pill">Processing…</span>}
      </div>
      {evaluation?.status === "failed" && <p className="exam-error" role="alert">{evaluation.error}</p>}
      {complete && evaluation.tasks.map((task) => <WritingTaskFeedback key={task.taskId} task={task} />)}
      {complete && <p className="exam-quota-line">Rubric raw score: {evaluation.raw} / {evaluation.maxRaw}. {view.quota ? `Today's exam AI units: ${view.quota.used} / ${view.quota.limit}.` : ""}</p>}
    </section>
  );
}

function SpeakingBandsView({ bands }: { bands: SpeakingBands }) {
  return (
    <div className="exam-bands">
      {bands.a1 && (
        <>
          <div><strong>Teil 1: {bands.a1.part1} / 3</strong></div>
          <div><strong>Teil 2: {bands.a1.part2} / 6</strong></div>
          <div><strong>Teil 3: {bands.a1.part3} / 6</strong></div>
        </>
      )}
      {bands.a2 && (
        <>
          {(["part1", "part2", "part3"] as const).map((part, index) => {
            const maximum = index === 0 ? 2 : 4;
            return (
              <div key={part}>
                <strong>Teil {index + 1}: Aufgabenerfüllung {bands.a2![part].fulfilment} / {maximum} · Sprachliche Mittel {bands.a2![part].language} / {maximum}</strong>
              </div>
            );
          })}
          <div><strong>Aussprache: not assessed from transcript</strong><p>Pronunciation is an official A2 criterion but cannot be judged reliably without hearing the audio, so it is left unscored.</p></div>
        </>
      )}
      <p>Assessed raw score: {bands.raw} / {bands.maxRaw} (official section total: {bands.maxOfficialRaw} raw points).</p>
    </div>
  );
}

function SpeakingFeedbackPanel({
  view,
  busy,
  onEvaluate,
}: {
  view: ExamAttemptView;
  busy: boolean;
  onEvaluate: () => void;
}) {
  const result = view.speaking.result;
  const complete = result?.status === "complete" && result.bands;
  return (
    <section className="exam-feedback-section" aria-labelledby="speaking-feedback-title">
      <div className="exam-feedback-head">
        <div>
          <h2 id="speaking-feedback-title">Sprechen · AI-tutor feedback</h2>
          <p>Feedback is based on your confirmed transcripts. It cannot assess pronunciation and is a practice estimate, not an official result.</p>
        </div>
        {view.speaking.status === "submitted" && !complete && result?.status !== "pending" && (
          <button type="button" className="exam-button exam-button-primary" disabled={busy} onClick={onEvaluate}>
            {busy ? "Assessing…" : result?.status === "failed" ? "Retry speaking feedback" : "Get speaking feedback"}
          </button>
        )}
        {result?.status === "pending" && <span className="exam-status-pill">Processing…</span>}
      </div>
      {result?.status === "failed" && <p className="exam-error" role="alert">{result.error}</p>}
      {complete && result.bands && (
        <>
          <SpeakingBandsView bands={result.bands} />
          {result.bands.feedback && <p className="exam-feedback-text">{result.bands.feedback}</p>}
          {result.bands.strengths.length > 0 && <div><h3>Strengths</h3><ul>{result.bands.strengths.map((item, i) => <li key={i}>{item}</li>)}</ul></div>}
          {result.bands.improvements.length > 0 && <div><h3>Improve next</h3><ul>{result.bands.improvements.map((item, i) => <li key={i}>{item}</li>)}</ul></div>}
          {result.bands.correctedAnswer && (
            <details className="exam-corrected-text"><summary>Model improvement example</summary><p lang="de">{result.bands.correctedAnswer}</p></details>
          )}
        </>
      )}
    </section>
  );
}

const WRITING_CHECKS = [
  "The greeting and the closing match the person, and I used only “du” or only “Sie”.",
  "In main clauses the verb is in position 2; after “weil” and “dass” it is at the end.",
  "All nouns start with a capital letter.",
  "Verb endings match the person: ich komme, du kommst, wir kommen.",
];

const SPEAKING_CHECKS = [
  "I answered every question or used every keyword on the card.",
  "I spoke in full sentences, not single words.",
  "My questions started with a W-word or the verb.",
  "I was polite: bitte, danke, Entschuldigung, möchte, können Sie …",
  "Someone who doesn’t know me could understand every word.",
];

function Checklist({ items, german = [] }: { items: string[]; german?: string[] }) {
  return (
    <fieldset className="exam-checklist">
      <legend>Check it yourself</legend>
      {german.map((item) => <label key={item}><input type="checkbox" /><span lang="de">{item}</span></label>)}
      {items.map((item) => <label key={item}><input type="checkbox" /><span>{item}</span></label>)}
    </fieldset>
  );
}

function WritingSelfReview({ view }: { view: ExamAttemptView }) {
  const answers = view.modelAnswers.writing;
  if (!answers) return null;
  return (
    <section className="exam-feedback-section" aria-labelledby="writing-review-title">
      <h2 id="writing-review-title">Schreiben · compare and check</h2>
      <p>Your texts are not marked. Compare them with an example answer, then go through the list. Other answers can be just as good.</p>
      {view.content.writing.parts.map((part) => {
        if (part.kind !== "text") return null;
        const text = view.written.responses.writing.texts[part.id] ?? "";
        return (
          <article key={part.id} className="exam-feedback-card">
            <header>
              <h3>{writingTaskLabel(part.id)}</h3>
              <span>{countWords(text)} words · target {part.targetWords}</span>
            </header>
            <p lang="de">{part.prompt}</p>
            <div className="exam-compare">
              <div><h4>Your text</h4><p lang="de" className="exam-submitted-text">{text.trim() || "—"}</p></div>
              <div><h4>Example answer</h4><p lang="de" className="exam-submitted-text">{answers[part.id]}</p></div>
            </div>
            <Checklist german={part.points} items={WRITING_CHECKS} />
          </article>
        );
      })}
    </section>
  );
}

function SpeakingSelfReview({ view, recordings }: { view: ExamAttemptView; recordings: Record<string, string> }) {
  const answers = view.modelAnswers.speaking;
  if (!answers) return null;
  const statuses = Object.fromEntries(view.speaking.turns.map((turn) => [turn.turnId, turn.status]));
  return (
    <section className="exam-feedback-section" aria-labelledby="speaking-review-title">
      <h2 id="speaking-review-title">Sprechen · compare and check</h2>
      <p>Your answers are not marked. Listen to yourself, then read the example aloud. Recordings stay on this page only and are gone when you leave or reload it.</p>
      <Checklist items={SPEAKING_CHECKS} />
      {view.content.speaking.parts.flatMap((part) => part.turns).map((turn) => (
        <article key={turn.id} className="exam-feedback-card">
          <header>
            <h3 lang="de">{turn.title}</h3>
            <span>{statuses[turn.id] === "empty" ? "Skipped" : "Answered"}</span>
          </header>
          <p lang="de">{turn.prompt}</p>
          {recordings[turn.id] && <audio controls src={recordings[turn.id]} aria-label={`Your recording: ${turn.title}`} />}
          <details className="exam-corrected-text">
            <summary>Example answer</summary>
            <p lang="de">{answers[turn.id]}</p>
          </details>
        </article>
      ))}
    </section>
  );
}

function ScorePanel({ view }: { view: ExamAttemptView }) {
  const score = view.score;
  if (!score) return null;
  return (
    <section className="exam-score-panel" aria-labelledby="exam-score-title">
      <h2 id="exam-score-title">Practice result</h2>
      <p className="exam-disclaimer">Practice estimate only — not an official Goethe-Zertifikat result. Writing and Speaking scores depend on AI rubric assessment.</p>
      <dl className="exam-score-grid">
        <div><dt>Hören</dt><dd>{score.listeningRaw} / {score.listeningMaxRaw} raw{score.listeningPoints !== undefined && view.level === "A2" ? ` · ${score.listeningPoints} / 25` : ""}</dd></div>
        <div><dt>Lesen</dt><dd>{score.readingRaw} / {score.readingMaxRaw} raw{score.readingPoints !== undefined ? ` · ${score.readingPoints} / 25` : ""}</dd></div>
        <div><dt>Schreiben</dt><dd>{score.writingPending ? "pending AI feedback" : `${score.writingRaw} / ${score.writingMaxRaw} rated raw`}{score.writingPoints !== undefined ? ` · ${score.writingPoints} / 25` : ""}{view.level === "A1" && score.writingFormRaw !== undefined ? ` (form ${score.writingFormRaw} / 5)` : ""}</dd></div>
        <div><dt>Written block</dt><dd>{score.writtenPoints} / {score.writtenMaxPoints} points{score.writtenPass !== undefined ? (score.writtenPass ? " · above threshold" : ` · below ${score.writtenPassThreshold}-point threshold`) : ""}</dd></div>
        <div><dt>Sprechen</dt><dd>{view.level === "A1"
          ? score.speakingPoints !== undefined ? `${score.speakingPoints} / 25 points` : "not yet assessed"
          : score.speakingRaw !== undefined ? `${score.speakingRaw} / ${score.speakingAssessedMax} assessed raw points (A2 pronunciation not assessed; section maximum 25 includes 5 pronunciation points)` : "not yet assessed"}</dd></div>
        <div className="exam-score-total"><dt>Total</dt><dd>{score.totalPoints !== undefined ? `${score.totalPoints} / ${score.maxPoints}` : "not calculated"}{score.pass !== undefined ? (score.pass ? " · passed (practice)" : " · not passed (practice)") : ""}</dd></div>
      </dl>
      <p className="exam-pass-note">{score.passNote}</p>
    </section>
  );
}

function WrittenReview({ view }: { view: ExamAttemptView }) {
  const result = view.written.result;
  if (!result) return null;
  const scope = view.scope;
  const showListening = scope === "full" || scope === "listening";
  const showReading = scope === "full" || scope === "reading";
  const showWriting = scope === "full" || scope === "writing";
  const itemRows = [
    ...(showListening ? result.listening.results : []),
    ...(showReading ? result.reading.results : []),
  ];
  const hasForm = showWriting && Boolean(result.writingForm);
  const hasWriting = showWriting && Object.values(view.written.responses.writing.texts).some((text) => text.trim());
  const title = scope === "full" ? "Written exam result" : `${SECTION_LABELS[scope]} result`;
  return (
    <section className="exam-written-result" aria-labelledby="written-result-title">
      <h2 id="written-result-title">{title}</h2>
      <p>{result.note}</p>
      <ul className="exam-result-summary">
        {showListening && <li>Hören: {result.listening.raw} / {result.listening.maxRaw}</li>}
        {showReading && <li>Lesen: {result.reading.raw} / {result.reading.maxRaw}</li>}
        {showWriting && result.writingForm && <li>Formular: {result.writingForm.raw} / {result.writingForm.maxRaw}</li>}
        {scope === "full" && view.aiFeedback && <li>Auto-scored total: {result.objectiveRaw} raw points</li>}
        {scope === "writing" && !result.writingForm && view.aiFeedback && <li>Your short texts were submitted for AI-tutor feedback.</li>}
      </ul>
      {!view.aiFeedback && showWriting && (
        <p>{scope === "full"
          ? "There is no total and no pass or fail: Schreiben and Sprechen are not marked, so a total would be a guess."
          : "Your texts are not marked. Use the example answers and the checklist below."}</p>
      )}
      {hasWriting && view.aiFeedback && (
        <details className="exam-review-details">
          <summary>Your submitted writing</summary>
          {Object.entries(view.written.responses.writing.texts).map(([taskId, text]) => (
            <div key={taskId}>
              <h3>{writingTaskLabel(taskId)}</h3>
              <p lang="de" className="exam-submitted-text">{text || "—"}</p>
            </div>
          ))}
        </details>
      )}
      {(hasForm || itemRows.length > 0) && (
        <details className="exam-review-details">
          <summary>Review correct answers</summary>
          {hasForm && result.writingForm && (
            <ul className="exam-form-review">
              {result.writingForm.results.map((field) => (
                <li key={field.fieldId} className={field.correct ? "is-correct" : "is-wrong"}>
                  <span>{field.label}: </span>
                  <strong lang="de">{field.answer || "—"}</strong>
                  <span>{field.correct ? "✓" : "✗"}</span>
                </li>
              ))}
            </ul>
          )}
          {itemRows.length > 0 && (
            <ol className="exam-item-review">
              {itemRows.map((item, index) => (
                <li key={`${index}-${item.itemId}`} className={item.correct ? "is-correct" : "is-wrong"}>
                  <span className="exam-item-number">{item.number}</span>
                  <span>{item.correct ? "Correct" : `Your answer: ${item.answer ?? "—"} · Correct: ${item.correctAnswer}`}</span>
                  {item.explanation && <small>{item.explanation}</small>}
                </li>
              ))}
            </ol>
          )}
        </details>
      )}
    </section>
  );
}

function StartPanel({ view, onStart }: { view: ExamAttemptView; onStart: () => void }) {
  const isFull = view.scope === "full";
  const sections = isFull ? view.exam.sections : view.exam.sections.filter((section) => section.id === view.scope);
  const label = view.scope === "full" ? "written exam" : SECTION_LABELS[view.scope];
  return (
    <section className="exam-start-panel">
      <h2>Before you start</h2>
      <p>
        <strong>{view.level}</strong> · {view.mode === "timed"
          ? isFull ? "Timed mode: official block timers run once you start." : `With timer: ${sections[0]?.minutes ?? 0} minutes start when you begin.`
          : "Untimed mode: work without a clock; the same play limits apply."}
      </p>
      <ul>
        {sections.map((section) => (
          <li key={section.id}>
            <strong>{SECTION_LABELS[section.id]}</strong> — {section.parts} {section.parts === 1 ? "part" : "parts"}
            {section.items ? `, ${section.items} items` : ""}, {section.minutes} minutes
          </li>
        ))}
      </ul>
      <p>
        {isFull
          ? "Written sections appear in official order. You can move forward to the next section, but not return to an earlier section. Listening audio can only be played the allowed number of times. After submitting the written block you cannot change your answers."
          : "This is a single-module practice attempt. Listening audio can only be played the allowed number of times. After submitting, you cannot change your answers."}
      </p>
      {view.aiFeedback
        ? <p>AI writing and speaking feedback require LeseLaut AI to be active. Your answers are saved even if AI feedback is paused.</p>
        : isFull
          ? <p>Hören, Lesen{view.level === "A1" ? " and the form" : ""} are scored. Free writing and speaking are not marked; you get example answers and a checklist instead.</p>
          : view.scope === "writing" && <p>{view.level === "A1" ? "The form is scored. " : ""}Free writing is not marked; you get example answers and a checklist instead.</p>}
      <button type="button" className="exam-button exam-button-primary" onClick={onStart}>Start {label}</button>
    </section>
  );
}

export function ExamWorkspace({ attemptId }: { attemptId: string }) {
  const [view, setView] = useState<ExamAttemptView | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthorized, setUnauthorized] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [playingPart, setPlayingPart] = useState("");
  const [offset, setOffset] = useState(0);
  const offsetRef = useRef(0);
  const [formDrafts, setFormDrafts] = useState<Record<string, Record<string, string>>>({});
  const [textDrafts, setTextDrafts] = useState<Record<string, string>>({});
  const [transcriptDraft, setTranscriptDraft] = useState("");
  const [recording, setRecording] = useState(false);
  const [recordElapsed, setRecordElapsed] = useState(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedUrl, setRecordedUrl] = useState("");
  /** Finished answers by turn id, kept as in-memory object URLs for self-review only. */
  const [keptRecordings, setKeptRecordings] = useState<Record<string, string>>({});
  const keptRef = useRef<string[]>([]);
  const [expiredHandled, setExpiredHandled] = useState("");
  const [activePart, setActivePart] = useState({ key: "", index: 0 });

  const viewRef = useRef<ExamAttemptView | null>(null);
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ownerRef = useRef<string | null | undefined>(undefined);
  const epochRef = useRef(0);
  const recordingRequestRef = useRef("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const elapsedTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const urlRef = useRef("");
  const draftsInitializedRef = useRef("");
  const stopMediaRef = useRef<() => void>(() => {});
  const discardMediaRef = useRef<() => void>(() => {});

  const stopMedia = useCallback(() => {
    if (recordTimerRef.current) clearTimeout(recordTimerRef.current);
    if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
    if (recorderRef.current?.state === "recording") {
      try { recorderRef.current.stop(); } catch { /* already stopped */ }
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setRecording(false);
  }, []);
  stopMediaRef.current = stopMedia;

  const discardMedia = useCallback(() => {
    if (recordTimerRef.current) clearTimeout(recordTimerRef.current);
    if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.onstop = null;
      recorder.ondataavailable = null;
      if (recorder.state === "recording") {
        try { recorder.stop(); } catch { /* already stopped */ }
      }
    }
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setRecording(false);
  }, []);
  discardMediaRef.current = discardMedia;

  const resetLocalRecording = useCallback(() => {
    setRecordedBlob(null);
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = "";
    setRecordedUrl("");
    setTranscriptDraft("");
    recordingRequestRef.current = "";
  }, []);

  const dropKeptRecordings = useCallback(() => {
    keptRef.current.forEach((url) => URL.revokeObjectURL(url));
    keptRef.current = [];
    setKeptRecordings({});
  }, []);

  const applyView = useCallback((next: ExamAttemptView) => {
    viewRef.current = next;
    setView(next);
    offsetRef.current = Date.parse(next.serverNow) - Date.now();
    setOffset(offsetRef.current);
    if (next.written.status === "in_progress" && next.written.currentSection === "writing" && draftsInitializedRef.current !== next.attemptId) {
      draftsInitializedRef.current = next.attemptId;
      setFormDrafts(next.written.responses.writing.forms);
      setTextDrafts(next.written.responses.writing.texts);
    }
    if (next.written.status === "submitted" && draftsInitializedRef.current !== next.attemptId) {
      draftsInitializedRef.current = next.attemptId;
      setFormDrafts(next.written.responses.writing.forms);
      setTextDrafts(next.written.responses.writing.texts);
    }
    // Time can run out mid-answer: release the microphone.
    if (next.speaking.status === "submitted") discardMediaRef.current();
    if (next.speaking.status === "in_progress") {
      const current = next.speaking.turns.find((turn) => turn.turnId === next.speaking.currentTurnId);
      if (current?.status === "transcribed" && current.transcript !== undefined) setTranscriptDraft(current.transcript);
    }
  }, []);

  const load = useCallback(async (showLoading = false) => {
    const generation = ++epochRef.current;
    if (showLoading) setLoading(true);
    try {
      const response = await authenticatedFetch(`/api/exams/attempts/${attemptId}`);
      const payload = await response.json() as ExamAttemptView & { error?: string };
      if (generation !== epochRef.current) return;
      if (response.status === 401) {
        setUnauthorized(true);
        setView(null);
        return;
      }
      if (!response.ok) throw new Error(payload.error ?? "Could not load the mock exam.");
      setUnauthorized(false);
      setError("");
      if (draftsInitializedRef.current !== attemptId) {
        draftsInitializedRef.current = "";
      }
      applyView(payload);
    } catch (cause) {
      if (generation === epochRef.current) setError(cause instanceof Error ? cause.message : "Could not load the mock exam.");
    } finally {
      if (generation === epochRef.current) setLoading(false);
    }
  }, [applyView, attemptId]);

  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | undefined;
    void browserSession(AbortSignal.timeout(8_000)).then((session) => {
      if (!active) return;
      ownerRef.current = session?.user.id ?? null;
      if (!session) {
        setLoading(false);
        setUnauthorized(true);
        return;
      }
      return load(true);
    }, () => {
      if (!active) return;
      ownerRef.current = null;
      setLoading(false);
      setUnauthorized(true);
    });
    void import("@/app/lib/supabase-client").then(({ supabase }) => {
      if (!active) return;
      const { data } = supabase.auth.onAuthStateChange((_event, session) => {
        const id = session?.user.id ?? null;
        if (id === ownerRef.current) return;
        ownerRef.current = id;
        epochRef.current++;
        discardMediaRef.current();
        resetLocalRecording();
        dropKeptRecordings();
        draftsInitializedRef.current = "";
        setFormDrafts({});
        setTextDrafts({});
        viewRef.current = null;
        setView(null);
        setError("");
        setPlayingPart("");
        if (!id) {
          setUnauthorized(true);
          setLoading(false);
          return;
        }
        void load(true);
      });
      unsubscribe = () => data.subscription.unsubscribe();
    });
    return () => {
      active = false;
      // Invalidate any in-flight request or queued action from this attempt.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      epochRef.current++;
      unsubscribe?.();
      discardMediaRef.current();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      // eslint-disable-next-line react-hooks/exhaustive-deps
      keptRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [attemptId, dropKeptRecordings, load, resetLocalRecording]);

  const act = useCallback((body: Record<string, unknown>, audio?: Blob): Promise<ExamAttemptView | null> => {
    const expectedGeneration = epochRef.current;
    const expectedOwner = ownerRef.current;
    const stale = () => expectedGeneration !== epochRef.current || expectedOwner !== ownerRef.current;
    const task = queueRef.current.then(async () => {
      if (stale()) return null;
      const current = viewRef.current;
      if (!current) return null;
      const action = typeof body.action === "string" ? body.action : "transcribe-turn";
      setBusy(action);
      setError("");
      try {
        let response: Response;
        if (audio) {
          const form = new FormData();
          form.set("audio", speakingAudioFile(audio));
          form.set("version", String(current.version));
          form.set("turnId", String(body.turnId ?? ""));
          form.set("requestId", String(body.requestId ?? ""));
          form.set("consent", "true");
          response = await authenticatedFetch(`/api/exams/attempts/${attemptId}`, {
            method: "POST",
            body: form,
            signal: AbortSignal.timeout(65_000),
          });
        } else {
          const longAction = action === "evaluate-writing" || action === "evaluate-speaking";
          response = await authenticatedFetch(`/api/exams/attempts/${attemptId}`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ...body, version: current.version }),
            signal: AbortSignal.timeout(longAction ? 65_000 : 20_000),
          });
        }
        const payload = await response.json() as ExamAttemptView & { error?: string };
        if (stale()) return null;
        if (response.status === 401) {
          setUnauthorized(true);
          return null;
        }
        if (payload.attemptId) applyView(payload);
        if (!response.ok) {
          setError(payload.error ?? "The mock-exam action could not be saved.");
          return payload.attemptId ? payload : null;
        }
        return payload;
      } catch (cause) {
        if (stale()) return null;
        setError(cause instanceof Error && cause.name === "TimeoutError"
          ? "The request timed out. Your saved answers are safe; reload and continue."
          : cause instanceof Error ? cause.message : "The mock-exam action could not be saved.");
        return null;
      } finally {
        if (!stale()) setBusy("");
      }
    });
    queueRef.current = task.catch(() => null);
    return task;
  }, [applyView, attemptId]);

  // Daily reading/audio/speaking deadline reload: the server submits at the deadline.
  useEffect(() => {
    if (!view || view.mode !== "timed") return;
    const current = view;
    const deadlines = [
      current.written.status === "in_progress" ? current.written.writtenDeadlineAt : undefined,
      current.speaking.status === "in_progress" ? current.speaking.deadlineAt : undefined,
    ].filter((value): value is string => Boolean(value));
    if (!deadlines.length) return;
    const check = () => {
      for (const deadline of deadlines) {
        const remaining = Date.parse(deadline) - (Date.now() + offsetRef.current);
        if (remaining <= 0 && expiredHandled !== deadline) {
          setExpiredHandled(deadline);
          void load();
          return;
        }
      }
    };
    const id = setInterval(check, 1000);
    check();
    return () => clearInterval(id);
  }, [expiredHandled, load, view]);

  // Debounced writing autosave.
  useEffect(() => {
    if (!view || view.written.status !== "in_progress" || view.written.currentSection !== "writing") return;
    const timer = setTimeout(() => {
      void (async () => {
        const current = viewRef.current;
        if (!current || current.written.currentSection !== "writing" || current.written.status !== "in_progress") return;
        const savedForms = current.written.responses.writing.forms;
        const savedTexts = current.written.responses.writing.texts;
        for (const [formId, values] of Object.entries(formDrafts)) {
          for (const [fieldId, value] of Object.entries(values)) {
            if ((savedForms[formId]?.[fieldId] ?? "") !== value) {
              await act({ action: "save-form", fieldId, value });
            }
          }
        }
        for (const [taskId, value] of Object.entries(textDrafts)) {
          if ((savedTexts[taskId] ?? "") !== value) {
            await act({ action: "save-text", taskId, value });
          }
        }
      })();
    }, 750);
    return () => clearTimeout(timer);
    // Deliberately keyed to local drafts; view updates after saves clear the diff.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formDrafts, textDrafts, view?.written.currentSection, view?.written.status]);

  async function flushWriting() {
    const current = viewRef.current;
    if (!current || current.written.currentSection !== "writing") return;
    for (const [formId, values] of Object.entries(formDrafts)) {
      for (const [fieldId, value] of Object.entries(values)) {
        if ((current.written.responses.writing.forms[formId]?.[fieldId] ?? "") !== value) {
          await act({ action: "save-form", fieldId, value });
        }
      }
    }
    for (const [taskId, value] of Object.entries(textDrafts)) {
      const latest = viewRef.current;
      if ((latest?.written.responses.writing.texts[taskId] ?? "") !== value) {
        await act({ action: "save-text", taskId, value });
      }
    }
  }

  async function playPart(part: PublicPart) {
    const result = await act({ action: "play-listening", partId: part.id });
    if (!result || !part.audioSrc) return;
    const audio = audioRef.current;
    if (!audio) return;
    audio.src = part.audioSrc;
    setPlayingPart(part.id);
    try {
      await audio.play();
    } catch {
      setPlayingPart("");
      setError("Audio could not start. Check that audio playback is allowed and try again.");
    }
  }

  function stopAudio() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setPlayingPart("");
  }

  function startRecording(maxSeconds: number) {
    if (busy || recording) return;
    setError("");
    resetLocalRecording();
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("Recording is not supported in this browser.");
        const media = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = media;
        const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((type) => MediaRecorder.isTypeSupported(type));
        const capture = new MediaRecorder(media, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 64000 });
        const chunks: Blob[] = [];
        let total = 0;
        recorderRef.current = capture;
        const started = Date.now();
        setRecordElapsed(0);
        elapsedTimerRef.current = setInterval(() => setRecordElapsed(Math.floor((Date.now() - started) / 1000)), 500);
        capture.ondataavailable = (event) => {
          total += event.data.size;
          chunks.push(event.data);
          if (total > MAX_SPEAKING_AUDIO_BYTES && capture.state === "recording") capture.stop();
        };
        capture.onstop = () => {
          if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
          media.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
          setRecording(false);
          if (total > MAX_SPEAKING_AUDIO_BYTES) {
            setError("Recording was too large. Record a shorter answer.");
            return;
          }
          const blob = new Blob(chunks, { type: capture.mimeType || "audio/webm" });
          const problem = speakingAudioProblem(blob);
          if (problem) { setError(problem); return; }
          setRecordedBlob(blob);
          const blobUrl = URL.createObjectURL(blob);
          urlRef.current = blobUrl;
          setRecordedUrl(blobUrl);
          if (!viewRef.current?.aiFeedback) return;
          recordingRequestRef.current = crypto.randomUUID();
          const turnId = viewRef.current?.speaking.currentTurnId;
          if (!turnId) return;
          void transcribe(blob, turnId, recordingRequestRef.current);
        };
        capture.onerror = () => {
          if (elapsedTimerRef.current) clearInterval(elapsedTimerRef.current);
          setRecording(false);
          setError("Recording stopped unexpectedly. Please record again.");
        };
        capture.start(1000);
        setRecording(true);
        recordTimerRef.current = setTimeout(() => {
          if (capture.state === "recording") capture.stop();
        }, Math.min(maxSeconds * 1000, 180_000));
      } catch (cause) {
        stopMedia();
        setError(cause instanceof Error ? cause.message : "Microphone permission was unavailable.");
      }
    })();
  }

  async function transcribe(blob: Blob, turnId: string, requestId: string) {
    const result = await act({ action: "transcribe-turn", turnId, requestId }, blob);
    if (!result) return;
    const turn = result.speaking.turns.find((candidate) => candidate.turnId === turnId);
    if (turn?.status === "transcribed" && turn.transcript !== undefined) setTranscriptDraft(turn.transcript);
  }

  async function confirmTurn(skip: boolean) {
    const current = viewRef.current;
    const turnId = current?.speaking.currentTurnId;
    if (!turnId) return;
    const result = await act({ action: "confirm-turn", turnId, transcript: skip ? "" : transcriptDraft, skip });
    if (result) {
      const saved = result.speaking.turns.find((turn) => turn.turnId === turnId)?.status === "recorded";
      if (saved && urlRef.current) {
        const url = urlRef.current;
        urlRef.current = "";
        keptRef.current.push(url);
        setKeptRecordings((previous) => ({ ...previous, [turnId]: url }));
      }
      resetLocalRecording();
      setRecordElapsed(0);
    }
  }

  if (loading) {
    return <div className="exam-workspace exam-workspace-message"><p>Loading mock exam…</p></div>;
  }
  if (unauthorized) {
    return (
      <div className="exam-workspace exam-workspace-message">
        <h1>Sign in required</h1>
        <p><Link href={learningSignIn(`/exams/attempts/${attemptId}`)}>Sign in or create an account</Link> to open this mock exam.</p>
        <p><Link href="/exams">Back to mock exams</Link></p>
      </div>
    );
  }
  if (!view) {
    return (
      <div className="exam-workspace exam-workspace-message">
        <h1>Mock exam unavailable</h1>
        {error && <p className="exam-error" role="alert">{error}</p>}
        <button type="button" className="exam-button" onClick={() => void load(true)}>Reload</button>
        <p><Link href="/exams">Back to mock exams</Link></p>
      </div>
    );
  }

  const writtenOrder = writtenOrderForView(view);
  const currentSection = view.written.currentSection;
  const sectionIndex = currentSection ? writtenOrder.indexOf(currentSection) : -1;
  const isLastSection = sectionIndex === writtenOrder.length - 1;
  const speakingTurns = view.content.speaking.parts.flatMap((part) => part.turns.map((turn) => ({ ...turn, partTitle: part.title })));
  const currentTurn = speakingTurns.find((turn) => turn.id === view.speaking.currentTurnId);
  const currentTurnResult = view.speaking.turns.find((turn) => turn.turnId === view.speaking.currentTurnId);
  const isLastTurn = view.speaking.turns.filter((turn) => turn.confirmed).length >= view.speaking.turns.length - 1;
  const progressLabel = currentSection
    ? view.scope === "full"
      ? `${SECTION_LABELS[currentSection]} · Section ${sectionIndex + 1} of ${writtenOrder.length}`
      : `${SECTION_LABELS[currentSection]} practice`
    : "";
  const sectionParts = currentSection === "listening"
    ? view.content.listening.parts
    : currentSection === "reading"
      ? view.content.reading.parts
      : currentSection === "writing"
        ? view.content.writing.parts
        : [];
  const partKey = `${view.attemptId}:${currentSection ?? ""}`;
  const safePartIndex = sectionParts.length
    ? Math.min(activePart.key === partKey ? activePart.index : 0, sectionParts.length - 1)
    : 0;
  const selectPart = (index: number) => setActivePart({ key: partKey, index });
  const partLabels = sectionParts.map((_, index) => `Teil ${index + 1}`);
  const submitLabel = view.scope === "full" ? "Submit written exam" : `Submit ${currentSection ? SECTION_LABELS[currentSection] : "module"}`;
  const submitConfirm = view.scope === "full"
    ? "Submit the written exam? You cannot change your answers afterwards."
    : `Submit ${currentSection ? SECTION_LABELS[currentSection] : "this module"}? You cannot change your answers afterwards.`;
  const showSpeaking = view.scope === "speaking" || (view.scope === "full" && view.written.status === "submitted");
  const showWrittenResult = view.written.status === "submitted" && view.scope !== "speaking";
  const showWritingFeedback = view.written.status === "submitted" && (view.scope === "full" || view.scope === "writing");
  const showFooter = view.written.status === "submitted" || (view.scope === "speaking" && view.speaking.status === "submitted");

  return (
    <div className="exam-workspace">
      <ExamHeader view={view} offset={offset} />
      {error && <p className="exam-error" role="alert">{error}</p>}

      {view.written.status === "not_started" && view.scope !== "speaking" && (
        <StartPanel view={view} onStart={() => void act({ action: "start-written" })} />
      )}

      {view.written.status === "in_progress" && currentSection && (
        <>
          <div className="exam-section-bar">
            <div>
              <strong>{progressLabel}</strong>
              {view.mode === "untimed" && <span>Untimed — no clock is running.</span>}
            </div>
            <div className="exam-section-actions">
              {busy && <span className="exam-saving" role="status">Saving…</span>}
              {!isLastSection ? (
                <button
                  type="button"
                  className="exam-button"
                  disabled={Boolean(busy)}
                  onClick={() => void (async () => {
                    stopAudio();
                    if (currentSection === "writing") await flushWriting();
                    await act({ action: "next-section" });
                  })()}
                >
                  Next section: {SECTION_LABELS[writtenOrder[sectionIndex + 1]]}
                </button>
              ) : (
                <button
                  type="button"
                  className="exam-button exam-button-primary"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    if (!window.confirm(submitConfirm)) return;
                    void (async () => {
                      if (currentSection === "writing") await flushWriting();
                      await act({ action: "submit-written" });
                    })();
                  }}
                >
                  {submitLabel}
                </button>
              )}
            </div>
          </div>

          {currentSection === "listening" && view.content.listening.parts.length > 0 && (
            <>
              <PartTabs labels={partLabels} active={safePartIndex} onSelect={selectPart} />
              <ListeningOrReading
                section="listening"
                content={view.content}
                answers={view.written.responses.listening}
                disabled={Boolean(busy)}
                onAnswer={(itemId, value) => void act({ action: "save-answer", section: "listening", itemId, value })}
                audioRef={audioRef}
                playingPart={playingPart}
                onPlay={(part) => void playPart(part)}
                onAudioEnded={() => setPlayingPart("")}
                activePart={view.content.listening.parts[safePartIndex]}
              />
            </>
          )}
          {currentSection === "reading" && view.content.reading.parts.length > 0 && (
            <>
              <PartTabs labels={partLabels} active={safePartIndex} onSelect={selectPart} />
              <ListeningOrReading
                section="reading"
                content={view.content}
                answers={view.written.responses.reading}
                disabled={Boolean(busy)}
                onAnswer={(itemId, value) => void act({ action: "save-answer", section: "reading", itemId, value })}
                activePart={view.content.reading.parts[safePartIndex]}
              />
            </>
          )}
          {currentSection === "writing" && view.content.writing.parts.length > 0 && (
            <div className="exam-section">
              <div className="exam-instruction" lang="de">{view.content.writing.instruction}</div>
              <PartTabs labels={partLabels} active={safePartIndex} onSelect={selectPart} />
              <WritingEditor
                parts={view.content.writing.parts}
                forms={formDrafts}
                texts={textDrafts}
                disabled={false}
                activePart={view.content.writing.parts[safePartIndex]}
                onFormChange={(formId, fieldId, value) => setFormDrafts((previous) => ({
                  ...previous,
                  [formId]: { ...(previous[formId] ?? {}), [fieldId]: value },
                }))}
                onTextChange={(taskId, value) => setTextDrafts((previous) => ({ ...previous, [taskId]: value }))}
              />
            </div>
          )}
        </>
      )}

      {showWrittenResult && (
        <>
          <WrittenReview view={view} />
          {showWritingFeedback && !view.aiFeedback && <WritingSelfReview view={view} />}
          {showWritingFeedback && view.aiFeedback && (
            <WritingFeedbackPanel
              view={view}
              busy={busy === "evaluate-writing"}
              onEvaluate={() => void act({ action: "evaluate-writing", requestId: crypto.randomUUID() })}
            />
          )}
        </>
      )}

      {showSpeaking && view.speaking.status === "not_started" && (
        <section className="exam-start-panel">
          <h2>Sprechen</h2>
          <p lang="de">{view.content.speaking.instruction}</p>
          <p>{view.mode === "timed" ? `Timed speaking: ${view.exam.speakingMinutes} minutes start when you begin.` : "Untimed speaking: record one answer per turn at your own pace."} {view.aiFeedback
            ? "Each recording is transcribed once, then you can correct the transcript before confirming. Raw audio is not stored on the server."
            : "Your recordings stay in this browser tab and are never uploaded. At the end you can replay them next to example answers."}</p>
          <button type="button" className="exam-button exam-button-primary" disabled={Boolean(busy)} onClick={() => void act({ action: "start-speaking" })}>
            Start speaking
          </button>
        </section>
      )}

      {showSpeaking && view.speaking.status === "in_progress" && currentTurn && (
        <section className="exam-speaking-turn">
          <p className="exam-eyebrow">{currentTurn.partTitle} · Turn {view.speaking.turns.filter((turn) => turn.confirmed).length + 1} of {view.speaking.turns.length}</p>
          <h2>{currentTurn.title}</h2>
          <p className="exam-part-instruction" lang="de">{currentTurn.instruction}</p>
          <div className="exam-speaking-prompt" lang="de">{currentTurn.prompt}</div>
          {currentTurn.partnerText && <div className="exam-partner-text"><strong>Partnerin / Partner:</strong> <span lang="de">{currentTurn.partnerText}</span></div>}

          {recording ? (
            <div className="exam-recording-box">
              <p role="timer">Recording · {formatTime(recordElapsed)} / {formatTime(currentTurn.maxSeconds)}</p>
              <button type="button" className="exam-button exam-button-primary" onClick={stopMedia}>Stop recording</button>
            </div>
          ) : currentTurnResult?.status === "transcribed" && currentTurnResult.transcript !== undefined ? (
            <div className="exam-transcript-box">
              {recordedUrl && <audio controls src={recordedUrl}>Your recording</audio>}
              <label>
                <span>Check the transcript. Correct only speech-recognition mistakes; then confirm.</span>
                <textarea lang="de" rows={4} maxLength={2000} value={transcriptDraft} onChange={(event) => setTranscriptDraft(event.target.value)} />
              </label>
              <div className="exam-actions-row">
                <button type="button" className="exam-button exam-button-primary" disabled={Boolean(busy) || !transcriptDraft.trim()} onClick={() => void confirmTurn(false)}>
                  {busy === "confirm-turn" ? "Saving…" : isLastTurn ? "Confirm & finish speaking" : "Confirm & next turn"}
                </button>
                <button type="button" className="exam-button" disabled={Boolean(busy)} onClick={() => void (async () => {
                  const turnId = currentTurn.id;
                  const result = await act({ action: "discard-turn", turnId });
                  if (result) {
                    resetLocalRecording();
                    setRecordElapsed(0);
                  }
                })()}>
                  Record again
                </button>
              </div>
            </div>
          ) : recordedBlob && !view.aiFeedback ? (
            <div className="exam-recording-box">
              <audio controls src={recordedUrl} aria-label="Your recording" />
              <div className="exam-actions-row">
                <button type="button" className="exam-button exam-button-primary" disabled={Boolean(busy)} onClick={() => void confirmTurn(false)}>
                  {busy === "confirm-turn" ? "Saving…" : isLastTurn ? "Finish speaking" : "Next turn"}
                </button>
                <button type="button" className="exam-button" disabled={Boolean(busy)} onClick={() => { resetLocalRecording(); setRecordElapsed(0); }}>Record again</button>
              </div>
            </div>
          ) : recordedBlob ? (
            <div className="exam-recording-box">
              {recordedUrl && <audio controls src={recordedUrl}>Your recording</audio>}
              <p>{busy === "transcribe-turn" ? "Transcribing your answer…" : "Transcription did not finish. Record again or retry."}</p>
              {busy !== "transcribe-turn" && (
                <div className="exam-actions-row">
                  <button type="button" className="exam-button exam-button-primary" onClick={() => {
                    const newId = crypto.randomUUID();
                    recordingRequestRef.current = newId;
                    void transcribe(recordedBlob, currentTurn.id, newId);
                  }}>Retry transcription</button>
                  <button type="button" className="exam-button" onClick={() => { resetLocalRecording(); setRecordElapsed(0); }}>Record again</button>
                </div>
              )}
            </div>
          ) : busy === "transcribe-turn" ? (
            <p className="exam-status-pill">Transcribing your answer…</p>
          ) : (
            <div className="exam-actions-row">
              <button type="button" className="exam-button exam-button-primary" disabled={Boolean(busy)} onClick={() => startRecording(currentTurn.maxSeconds)}>
                Record answer ({currentTurn.maxSeconds}s max)
              </button>
              <button type="button" className="exam-button" disabled={Boolean(busy)} onClick={() => void confirmTurn(true)}>
                Skip this turn
              </button>
            </div>
          )}
          <p className="exam-privacy-note">{view.aiFeedback
            ? "Audio is sent only for transcription and is not stored on the server. Only your confirmed transcript is evaluated. Transcribing and feedback each use exam AI allowance units."
            : "Your recording is never uploaded. No microphone? Say your answer aloud and skip the turn."}</p>
        </section>
      )}

      {view.speaking.status === "submitted" && !view.aiFeedback && <SpeakingSelfReview view={view} recordings={keptRecordings} />}
      {showSpeaking && view.speaking.status === "submitted" && view.aiFeedback && (
        <SpeakingFeedbackPanel
          view={view}
          busy={busy === "evaluate-speaking"}
          onEvaluate={() => void act({ action: "evaluate-speaking", requestId: crypto.randomUUID() })}
        />
      )}

      {view.scope === "full" && <ScorePanel view={view} />}

      {showFooter && (
        <div className="exam-actions-row exam-footer-actions">
          <button type="button" className="exam-button" disabled={Boolean(busy)} onClick={() => void load()}>Reload saved state</button>
          <Link className="exam-button" href={`/exams/${view.examId}`}>Back to test overview</Link>
          <Link className="exam-button" href="/exams">All mock tests</Link>
        </div>
      )}
    </div>
  );
}
