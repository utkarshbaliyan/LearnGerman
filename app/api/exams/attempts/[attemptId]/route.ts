import { getD1 } from "@/db";
import { getAuthenticatedUser } from "@/app/lib/supabase-auth";
import { EXAM_AI_ENABLED } from "@/app/lib/feature-availability";
import { boundedBody } from "@/app/lib/request-body";
import { speakingAudioFile, speakingAudioProblem } from "@/app/lib/speaking-audio";
import { applyExamAction, buildAttemptView, ExamError, getExamAttemptView } from "@/app/lib/mock-exams/service";
import { deleteExamAttempt, readExamQuota } from "@/app/lib/mock-exams/store";
import { getExamDefinition } from "@/app/lib/mock-exams/registry";

export const dynamic = "force-dynamic";
const headers = { "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex" };
const fail = (error: string, status = 400) => Response.json({ error }, { status, headers });

type RouteContext = { params: Promise<{ attemptId: string }> | { attemptId: string } };

function attemptIdFrom(context: RouteContext) {
  return Promise.resolve(context?.params).then((params) => params?.attemptId ?? "");
}

async function requestUser(request: Request) {
  return getAuthenticatedUser(request);
}

export async function GET(request: Request, context: RouteContext) {
  const user = await requestUser(request);
  if (!user) return fail("Sign in to open your mock exam.", 401);
  try {
    const attemptId = await attemptIdFrom(context);
    const result = await getExamAttemptView(await getD1(), user.id, attemptId);
    return Response.json(result.view, { headers });
  } catch (cause) {
    if (cause instanceof ExamError) return fail(cause.message, cause.status);
    return fail("Could not load the mock exam.", 500);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const user = await requestUser(request);
  if (!user) return fail("Sign in to delete your mock exam.", 401);
  try {
    const attemptId = await attemptIdFrom(context);
    const deleted = await deleteExamAttempt(await getD1(), user.id, attemptId);
    if (!deleted) return fail("Mock-exam attempt not found.", 404);
    return Response.json({ deleted: true }, { headers });
  } catch {
    return fail("Could not delete the mock exam.", 500);
  }
}

export async function POST(request: Request, context: RouteContext) {
  const user = await requestUser(request);
  if (!user) return fail("Sign in to continue your mock exam.", 401);
  let body: Record<string, unknown>, audio: File | undefined;
  try {
    const type = request.headers.get("content-type") ?? "";
    const multipart = type.startsWith("multipart/form-data;");
    // Refuse audio before reading it: with exam AI off, recordings stay in the browser.
    if (multipart && !EXAM_AI_ENABLED) return fail("AI feedback is switched off for mock exams.", 403);
    const bytes = await boundedBody(request, multipart ? 5_260_000 : 64_000);
    if (!bytes) return fail("This mock-exam request is too large.", 413);
    if (multipart) {
      const form = await new Response(new Blob([bytes.buffer as ArrayBuffer]), { headers: { "content-type": type } }).formData();
      const file = form.get("audio");
      if (!file || typeof file === "string") return fail("No audio file was received. Record a spoken answer first.");
      const problem = speakingAudioProblem(file);
      if (problem) return fail(problem);
      if (form.get("consent") !== "true") return fail("Recording consent is required.");
      audio = speakingAudioFile(file);
      body = {
        action: "transcribe-turn",
        version: Number(form.get("version")),
        turnId: form.get("turnId"),
        requestId: form.get("requestId"),
      };
    } else {
      body = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    }
  } catch {
    return fail("Invalid mock-exam request.");
  }
  if (!body || typeof body !== "object") return fail("Invalid mock-exam request.");
  try {
    const attemptId = await attemptIdFrom(context);
    const db = await getD1();
    const loaded = await getExamAttemptView(db, user.id, attemptId);
    const stored = loaded.stored;
    const result = await applyExamAction(db, user.id, stored, body, audio);
    const definition = getExamDefinition(result.stored.record.examId);
    if (!definition) throw new ExamError("Unknown mock exam.", 404);
    const quota = EXAM_AI_ENABLED ? await readExamQuota(db, user.id) : undefined;
    const view = buildAttemptView(definition, result.stored, quota);
    if (result.warning) return Response.json({ error: result.warning.message, ...view }, { status: result.warning.status, headers });
    return Response.json(view, { headers });
  } catch (cause) {
    if (cause instanceof ExamError) return fail(cause.message, cause.status);
    return fail("The mock-exam action could not be saved. Try again.", 500);
  }
}
