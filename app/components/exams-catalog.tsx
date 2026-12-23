"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { browserSession } from "@/app/lib/browser-session";
import { authenticatedFetch } from "@/app/lib/authenticated-fetch";
import { learningSignIn } from "@/app/lib/learning-path";
import { EXAM_AI_ENABLED } from "@/app/lib/feature-availability";
import type { ExamSummary } from "@/app/lib/mock-exams/types";

type AttemptSummary = {
  attemptId: string;
  examId: string;
  level: string;
  mode: string;
  scope: string;
  writtenStatus: string;
  speakingStatus: string;
  updatedAt: string;
};

const SECTION_LABELS: Record<string, string> = {
  listening: "Hören",
  reading: "Lesen",
  writing: "Schreiben",
  speaking: "Sprechen",
};

function attemptScopeLabel(scope: string) {
  return scope === "full" ? "Full exam" : `${SECTION_LABELS[scope] ?? scope} practice`;
}

function attemptStatus(attempt: AttemptSummary) {
  if (attempt.scope === "speaking") {
    if (attempt.speakingStatus === "not_started") return "Not started";
    if (attempt.speakingStatus === "in_progress") return "Speaking in progress";
    return "Speaking submitted";
  }
  if (attempt.scope !== "full") {
    if (attempt.writtenStatus === "not_started") return "Not started";
    if (attempt.writtenStatus === "in_progress") return `${attemptScopeLabel(attempt.scope)} in progress`;
    return `${attemptScopeLabel(attempt.scope)} submitted`;
  }
  if (attempt.writtenStatus === "not_started") return "Not started";
  if (attempt.writtenStatus === "in_progress") return "Written exam in progress";
  if (attempt.speakingStatus === "submitted") return "All sections submitted";
  if (attempt.speakingStatus === "in_progress") return "Speaking in progress";
  return "Written exam submitted";
}

function attemptTitle(examId: string) {
  const match = /^(a1|a2)-test-(\d+)$/.exec(examId);
  if (match) return `${match[1].toUpperCase()} · Test ${match[2]}`;
  return examId;
}

function testStatus(examId: string, attempts: AttemptSummary[]) {
  const examAttempts = attempts.filter((attempt) => attempt.examId === examId);
  if (!examAttempts.length) return "Not started";
  const latest = examAttempts[0];
  if (latest.scope === "full" && latest.speakingStatus === "submitted") return "Complete";
  return attemptStatus(latest);
}

export function ExamsCatalog({ exams }: { exams: ExamSummary[] }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [deletingId, setDeletingId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void browserSession(AbortSignal.timeout(8_000)).then((session) => {
      if (!active) return;
      setSignedIn(Boolean(session));
      if (!session) return;
      return authenticatedFetch("/api/exams/attempts").then(async (response) => {
        if (!response.ok) return;
        const payload = await response.json() as { attempts?: AttemptSummary[] };
        if (active) setAttempts(payload.attempts ?? []);
      }).catch(() => {});
    }, () => { if (active) setSignedIn(false); });
    return () => { active = false; };
  }, []);

  async function removeAttempt(attemptId: string) {
    if (deletingId) return;
    if (!window.confirm("Delete this saved attempt? This cannot be undone.")) return;
    setDeletingId(attemptId);
    setError("");
    try {
      const response = await authenticatedFetch(`/api/exams/attempts/${attemptId}`, { method: "DELETE" });
      const payload = await response.json() as { error?: string };
      if (response.status === 401) {
        setSignedIn(false);
        setError("Sign in to manage your mock exams.");
        return;
      }
      if (!response.ok) throw new Error(payload.error ?? "Could not delete the attempt.");
      setAttempts((previous) => previous.filter((attempt) => attempt.attemptId !== attemptId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the attempt.");
    } finally {
      setDeletingId("");
    }
  }

  const levels: ExamSummary["level"][] = ["A1", "A2"];

  return (
    <div className="exam-catalog">
      <section className="exam-catalog-intro">
        <p className="exam-eyebrow">Goethe-Zertifikat practice</p>
        <h1>Goethe mock exams for A1 and A2</h1>
        <p>
          Five complete original mock tests for each level. Open a test to practise a single module with or without a
          timer, or take the full exam in official order. Reading, Listening and the A1 form task are scored
          automatically.{" "}
          {EXAM_AI_ENABLED
            ? "Writing and Speaking receive AI-tutor corrections and practice rubric scores."
            : "Writing and Speaking are not marked: you compare your answers with examples and a checklist, so there is no total or pass/fail."}
        </p>
        <p className="exam-disclaimer">
          LeseLaut is not affiliated with the Goethe-Institut. Scores are for practice only. You need a free account to
          start or resume an attempt.
        </p>
        <p className="exam-guide-links">
          <Link href="/exams/a1">A1 exam format and sample tasks</Link>
          <Link href="/exams/a2">A2 exam format and sample tasks</Link>
        </p>
        {signedIn === false && (
          <p className="exam-signin-note">
            <Link href={learningSignIn("/exams")}>Sign in</Link> to start a mock exam and save your progress.
          </p>
        )}
      </section>

      {error && <p className="exam-error" role="alert">{error}</p>}

      {attempts.length > 0 && (
        <section className="exam-attempts" aria-labelledby="exam-attempts-title">
          <h2 id="exam-attempts-title">Your recent attempts</h2>
          <ul>
            {attempts.map((attempt) => (
              <li key={attempt.attemptId}>
                <div>
                  <strong>{attemptTitle(attempt.examId)} · {attemptScopeLabel(attempt.scope)}</strong>
                  <span>{attempt.mode === "timed" ? "Timed" : "Untimed"} · {attemptStatus(attempt)}</span>
                </div>
                <div className="exam-attempt-actions">
                  <Link href={`/exams/attempts/${attempt.attemptId}`}>Open</Link>
                  <button type="button" className="exam-link-button" disabled={Boolean(deletingId)} onClick={() => void removeAttempt(attempt.attemptId)}>
                    {deletingId === attempt.attemptId ? "Deleting…" : "Delete"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {levels.map((level) => (
        <section key={level} id={`exam-level-${level.toLowerCase()}`} className="exam-catalog-level" aria-labelledby={`exam-level-${level}`}>
          <div className="exam-catalog-level-head">
            <h2 id={`exam-level-${level}`}>{level} mock tests</h2>
            <p>
              {level === "A1"
                ? "Written exam 65 minutes · Speaking 15 minutes"
                : "Written exam 90 minutes · Speaking 15 minutes"}
            </p>
          </div>
          <div className="exam-test-list">
            {exams.filter((exam) => exam.level === level).map((exam) => {
              const status = testStatus(exam.id, attempts);
              const complete = status === "Complete";
              return (
                <Link key={exam.id} href={`/exams/${exam.id}`} className="exam-test-row">
                  <div className="exam-test-row-main">
                    <span className={`exam-level-badge exam-level-${exam.level.toLowerCase()}`}>{exam.level}</span>
                    <div>
                      <h3>{exam.title}</h3>
                      <p>
                        {exam.sections.map((section) => `${SECTION_LABELS[section.id]} ${section.minutes} min`).join(" · ")}
                      </p>
                    </div>
                  </div>
                  <span className={`exam-test-status ${complete ? "is-complete" : status === "Not started" ? "" : "is-progress"}`}>
                    {status}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
