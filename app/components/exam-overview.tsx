"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { browserSession } from "@/app/lib/browser-session";
import { authenticatedFetch } from "@/app/lib/authenticated-fetch";
import { learningSignIn } from "@/app/lib/learning-path";
import { EXAM_AI_ENABLED } from "@/app/lib/feature-availability";
import type { ExamMode, ExamScope, ExamSectionId, ExamSummary } from "@/app/lib/mock-exams/types";

const ENGLISH_LABELS: Record<ExamSectionId, string> = {
  listening: "Listening",
  reading: "Reading",
  writing: "Writing",
  speaking: "Speaking",
};

export function ExamOverview({ exam }: { exam: ExamSummary }) {
  const router = useRouter();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void browserSession(AbortSignal.timeout(8_000)).then((session) => {
      if (active) setSignedIn(Boolean(session));
    }, () => { if (active) setSignedIn(false); });
    return () => { active = false; };
  }, []);

  async function start(mode: ExamMode, scope: ExamScope) {
    if (busyId) return;
    const key = `${scope}:${mode}`;
    setBusyId(key);
    setError("");
    try {
      const response = await authenticatedFetch("/api/exams/attempts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ examId: exam.id, mode, scope }),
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

  const locked = Boolean(busyId) || signedIn === false;
  const totalMinutes = exam.writtenMinutes + exam.speakingMinutes;

  return (
    <div className="exam-overview">
      <p className="exam-eyebrow">
        <Link href={`/exams#exam-level-${exam.level.toLowerCase()}`}>{exam.level} · Goethe-Zertifikat {exam.level}</Link>
      </p>
      <h1>{exam.title}</h1>
      <p className="exam-overview-intro">
        A complete original mock test with the same parts and number of tasks as the real Goethe-Zertifikat {exam.level}.
        Practise one module on its own, or take the full exam in official order.{EXAM_AI_ENABLED ? "" : ` ${exam.level === "A1" ? "Hören, Lesen and the form" : "Hören and Lesen"} are scored. For writing and speaking you get example answers and a checklist, not a mark.`}
      </p>
      <p className="exam-disclaimer">
        LeseLaut is not affiliated with the Goethe-Institut. Scores are for practice only. The listening recordings use AI voices.
      </p>
      {signedIn === false && (
        <p className="exam-signin-note">
          <Link href={learningSignIn(`/exams/${exam.id}`)}>Sign in</Link> to start a mock exam and save your progress.
        </p>
      )}
      {error && <p className="exam-error" role="alert">{error}</p>}

      <div className="exam-module-list">
        {exam.sections.map((section) => {
          const key = `${section.id}:timed`;
          const untimedKey = `${section.id}:untimed`;
          return (
            <section key={section.id} className="exam-module-card" aria-labelledby={`exam-module-${section.id}`}>
              <div className="exam-module-info">
                <h2 id={`exam-module-${section.id}`}>
                  {section.label} <span>{ENGLISH_LABELS[section.id]}</span>
                </h2>
                <p>
                  {section.parts} {section.parts === 1 ? "Teil" : "Teile"}
                  {section.items ? ` · ${section.items} Aufgaben` : ""} · about {section.minutes} min
                </p>
              </div>
              <div className="exam-module-actions">
                <button
                  type="button"
                  className="exam-button exam-button-primary"
                  disabled={locked}
                  onClick={() => void start("timed", section.id)}
                >
                  {busyId === key ? "Starting…" : `With timer (${section.minutes} min)`}
                </button>
                <button
                  type="button"
                  className="exam-button"
                  disabled={locked}
                  onClick={() => void start("untimed", section.id)}
                >
                  {busyId === untimedKey ? "Starting…" : "Without timer"}
                </button>
              </div>
            </section>
          );
        })}

        <section className="exam-module-card exam-module-full" aria-labelledby="exam-module-full">
          <div className="exam-module-info">
            <h2 id="exam-module-full">Full exam</h2>
            <p>All 4 parts in official order, timed · {totalMinutes} min</p>
          </div>
          <div className="exam-module-actions">
            <button
              type="button"
              className="exam-button exam-button-primary"
              disabled={locked}
              onClick={() => void start("timed", "full")}
            >
              {busyId === "full:timed" ? "Starting…" : `Start full exam (${totalMinutes} min)`}
            </button>
            <button
              type="button"
              className="exam-button"
              disabled={locked}
              onClick={() => void start("untimed", "full")}
            >
              {busyId === "full:untimed" ? "Starting…" : "Without timer"}
            </button>
          </div>
        </section>
      </div>

      <p className="exam-overview-back">
        <Link href="/exams">← Back to all mock tests</Link>
      </p>
    </div>
  );
}
