import { getD1 } from "@/db";
import { boundedBody } from "@/app/lib/request-body";
import { createExamAttempt, ExamError, getExamAttemptView, isExamScope } from "@/app/lib/mock-exams/service";
import { examOwnerId } from "@/app/lib/mock-exams/owner";
import { listExamAttempts, readExamQuota } from "@/app/lib/mock-exams/store";
import type { ExamMode } from "@/app/lib/mock-exams/types";

export const dynamic = "force-dynamic";
const headers = { "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex" };
const fail = (error: string, status = 400) => Response.json({ error }, { status, headers });

export async function GET(request: Request) {
  const ownerId = await examOwnerId(request);
  if (!ownerId) return fail("Open the mock exams in a browser to see your attempts.", 401);
  const db = await getD1();
  const [attempts, quota] = await Promise.all([listExamAttempts(db, ownerId), readExamQuota(db, ownerId)]);
  return Response.json({ attempts, quota }, { headers });
}

export async function POST(request: Request) {
  const ownerId = await examOwnerId(request);
  if (!ownerId) return fail("Open the mock exams in a browser to start an attempt.", 401);
  try {
    const bytes = await boundedBody(request, 4_000);
    if (!bytes) return fail("Invalid mock-exam request.", 413);
    const body = JSON.parse(new TextDecoder().decode(bytes)) as { examId?: unknown; mode?: unknown; scope?: unknown };
    const examId = typeof body.examId === "string" ? body.examId : "";
    const mode = body.mode === "timed" || body.mode === "untimed" ? body.mode as ExamMode : null;
    if (!mode) return fail("Choose timed or untimed mode.");
    const scope = body.scope === undefined ? "full" : body.scope;
    if (!isExamScope(scope)) return fail("Choose a valid exam section.");
    const db = await getD1();
    const stored = await createExamAttempt(db, ownerId, examId, mode, scope);
    const result = await getExamAttemptView(db, ownerId, stored.record.attemptId);
    return Response.json(result.view, { status: 201, headers });
  } catch (cause) {
    if (cause instanceof ExamError) return fail(cause.message, cause.status);
    return fail("Could not start the mock exam. Try again.", 500);
  }
}
