import { getD1 } from "@/db";
import { getAuthenticatedUser } from "@/app/lib/supabase-auth";
import { EXAM_AI_ENABLED } from "@/app/lib/feature-availability";
import { boundedBody } from "@/app/lib/request-body";
import { createExamAttempt, ExamError, getExamAttemptView, isExamScope } from "@/app/lib/mock-exams/service";
import { listExamAttempts, readExamQuota } from "@/app/lib/mock-exams/store";
import type { ExamMode } from "@/app/lib/mock-exams/types";

export const dynamic = "force-dynamic";
const headers = { "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex" };
const fail = (error: string, status = 400) => Response.json({ error }, { status, headers });

export async function GET(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return fail("Sign in to see your mock-exam attempts.", 401);
  const db = await getD1();
  const [attempts, quota] = await Promise.all([listExamAttempts(db, user.id), EXAM_AI_ENABLED ? readExamQuota(db, user.id) : undefined]);
  return Response.json({ attempts, quota }, { headers });
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser(request);
  if (!user) return fail("Sign in to start a mock exam.", 401);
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
    const stored = await createExamAttempt(db, user.id, examId, mode, scope);
    const result = await getExamAttemptView(db, user.id, stored.record.attemptId);
    return Response.json(result.view, { status: 201, headers });
  } catch (cause) {
    if (cause instanceof ExamError) return fail(cause.message, cause.status);
    return fail("Could not start the mock exam. Try again.", 500);
  }
}
