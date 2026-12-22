"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { browserSession } from "@/app/lib/browser-session";
import { authenticatedFetch } from "@/app/lib/authenticated-fetch";
import type { ExamMode, ExamSummary } from "@/app/lib/mock-exams/types";

type AttemptSummary = {
  attemptId: string;
  examId: string;
  level: string;
  mode: string;
  writtenStatus: string;
  speakingStatus: string;
  updatedAt: string;
};

const SECTION_LABELS: Record<string, string> = {
  listening: "Hören",
  reading: "Lesen",
  writing: "Schreiben",
};

function attemptStatus(attempt: AttemptSummary) {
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

export function ExamsCatalog({ exams }: { exams: ExamSummary[] }) {
  const router = useRouter();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [attempts, setAttempts] = useState<AttemptSummary[]>([]);
  const [busyId, setBusyId] = useState("");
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
    if (!window.confirm("Delete this saved attempt and its feedback? This cannot be undone.")) return;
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

  async function start(examId: string, mode: ExamMode) {
    if (busyId) return;
    setBusyId(`${examId}:${mode}`);
    setError("");
    try {
      const response = await authenticatedFetch("/api/exams/attempts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ examId, mode }),
      });
      const payload = await response.json() as { attemptId?: string; error?: string };
      if (response.status === 401) {
        setSignedIn(false);
        setError("Sign in to start a mock exam.");
        return;
      }
      if (!response.ok || !payload.attemptId) throw new Error(payload.error ?? "Could not start the mock exam.");
      router.push(`/exams/attempts/${payload.attemptId}`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start the mock exam.");
    } finally {
      setBusyId("");
    }
  }

  const levels: ExamSummary["level"][] = ["A1", "A2"];

  return (
    <div className="exam-catalog">
      <section className="exam-catalog-intro">
        <p className="exam-eyebrow">Goethe-Zertifikat practice</p>
        <h1>Mock exams · A1 and A2</h1>
        <p>
          Five complete original mock tests for each level. Each test follows the official section order, task types,
          item counts and timers. Choose <strong>timed</strong> mode for exam conditions or <strong>untimed</strong> mode to
          work at your own pace. Reading, Listening and the A1 form task are scored automatically. Writing and Speaking
          receive AI-tutor corrections and practice rubric scores.
        </p>
        <p className="exam-disclaimer">
          Practice estimates only: LeseLaut is not affiliated with the Goethe-Institut. Scores are not official Goethe
          results. Sign in is required to start or resume an attempt.
        </p>
        {signedIn === false && (
          <p className="exam-signin-note">
            <Link href="/account">Sign in</Link> to start a mock exam and save your progress.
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
                  <strong>{attemptTitle(attempt.examId)}</strong>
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
        <section key={level} className="exam-catalog-level" aria-labelledby={`exam-level-${level}`}>
          <div className="exam-catalog-level-head">
            <h2 id={`exam-level-${level}`}>{level} mock tests</h2>
            <p>
              {level === "A1"
                ? "Written exam 65 minutes · Speaking 15 minutes"
                : "Written exam 90 minutes · Speaking 15 minutes"}
            </p>
          </div>
          <div className="exam-card-grid">
            {exams.filter((exam) => exam.level === level).map((exam) => (
              <article key={exam.id} className="exam-card">
                <div className="exam-card-head">
                  <span className={`exam-level-badge exam-level-${exam.level.toLowerCase()}`}>{exam.level}</span>
                  <h3>{exam.title}</h3>
                </div>
                <dl className="exam-card-structure">
                  {exam.sections.map((section) => (
                    <div key={section.id}>
                      <dt>{SECTION_LABELS[section.id] ?? section.label}</dt>
                      <dd>
                        {section.parts} {section.parts === 1 ? "part" : "parts"}
                        {section.items ? ` · ${section.items} items` : ""}
                        {" · "}
                        {section.minutes} min
                      </dd>
                    </div>
                  ))}
                  <div>
                    <dt>Sprechen</dt>
                    <dd>{exam.sections.find((section) => section.id === "speaking")?.parts ?? 3} parts · {exam.speakingMinutes} min</dd>
                  </div>
                </dl>
                <div className="exam-card-actions">
                  <button
                    type="button"
                    className="exam-button exam-button-primary"
                    disabled={Boolean(busyId) || signedIn === false}
                    onClick={() => void start(exam.id, "timed")}
                  >
                    {busyId === `${exam.id}:timed` ? "Starting…" : "Start timed"}
                  </button>
                  <button
                    type="button"
                    className="exam-button"
                    disabled={Boolean(busyId) || signedIn === false}
                    onClick={() => void start(exam.id, "untimed")}
                  >
                    {busyId === `${exam.id}:untimed` ? "Starting…" : "Untimed"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
