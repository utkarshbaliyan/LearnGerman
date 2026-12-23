import { ProviderRequestError } from "@/app/api/tutor/_errors";
import { transcribeGerman } from "@/app/api/tutor/_shared";
import { EXAM_AI_ENABLED } from "@/app/lib/feature-availability";
import { getExamModelAnswers } from "./content/model-answers";
import { getExamDefinition, getExamSummary, summarizeExam } from "./registry";
import { evaluateSpeaking, evaluateWriting } from "./evaluator";
import {
  a1WrittenPass,
  buildScoreSummary,
  formPart,
  scoreObjective,
  scoreWritingForm,
  writingRaw,
  writingTextPart,
} from "./scoring";
import {
  countExamAttempts,
  readExamAttempt,
  readExamQuota,
  reserveExamQuota,
  saveExamAttempt,
  type StoredExamAttempt,
} from "./store";
import type {
  ExamAttemptRecord,
  ExamAttemptView,
  ExamDefinition,
  ExamMode,
  ExamQuotaView,
  ExamScope,
  ExamSummary,
  PublicExamContent,
  PublicPart,
  PublicWritingPart,
  WrittenSectionId,
} from "./types";

export class ExamError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export type ExamWarning = { message: string; status: number };
export type ExamActionResult = { stored: StoredExamAttempt; warning?: ExamWarning };

const AI_ACTIONS = ["evaluate-writing", "transcribe-turn", "evaluate-speaking"];

const REQUEST_ID = /^[a-zA-Z0-9-]{16,80}$/;

function definitionFor(record: ExamAttemptRecord): ExamDefinition {
  const definition = getExamDefinition(record.examId);
  if (!definition) throw new ExamError("Unknown mock exam.", 404);
  if (definition.version !== record.contentVersion) throw new ExamError("This mock exam was updated. Start a new attempt.", 409);
  return definition;
}

function nowIso() {
  return new Date().toISOString();
}

function allSpeakingTurns(definition: ExamDefinition) {
  return definition.speaking.parts.flatMap((part) => part.turns);
}

export function recordScope(record: Pick<ExamAttemptRecord, "scope">): ExamScope {
  return record.scope ?? "full";
}

const VALID_SCOPES: ExamScope[] = ["full", "listening", "reading", "writing", "speaking"];

export function isExamScope(value: unknown): value is ExamScope {
  return typeof value === "string" && (VALID_SCOPES as string[]).includes(value);
}

/** Sections available in this attempt: all written sections for a full exam, otherwise the practised module. */
export function writtenOrderFor(definition: ExamDefinition, record: Pick<ExamAttemptRecord, "scope">): WrittenSectionId[] {
  const scope = recordScope(record);
  if (scope === "full") return definition.writtenOrder;
  return scope === "speaking" ? [] : [scope];
}

export async function createExamAttempt(db: D1Database, userId: string, examId: string, mode: ExamMode, scope: ExamScope = "full"): Promise<StoredExamAttempt> {
  const definition = getExamDefinition(examId);
  if (!definition) throw new ExamError("Unknown mock exam.", 404);
  if (mode !== "timed" && mode !== "untimed") throw new ExamError("Choose timed or untimed mode.");
  if (!isExamScope(scope)) throw new ExamError("Choose a valid exam section.");
  if (await countExamAttempts(db, userId) >= 50) throw new ExamError("You have 50 saved mock-exam attempts. Delete old attempts before starting another.", 409);
  const now = nowIso();
  const record: ExamAttemptRecord = {
    attemptId: crypto.randomUUID(),
    examId: definition.id,
    contentVersion: definition.version,
    mode,
    scope,
    createdAt: now,
    updatedAt: now,
    written: {
      status: "not_started",
      currentIndex: 0,
      listeningPlays: {},
      responses: { listening: {}, reading: {}, writing: { forms: {}, texts: {} } },
    },
    speaking: {
      status: "not_started",
      currentTurnIndex: 0,
      turns: allSpeakingTurns(definition).map((turn) => ({ turnId: turn.id, status: "empty" })),
    },
    requests: [],
  };
  const stored: StoredExamAttempt = { record, version: 0, createdAt: now, updatedAt: now };
  if (!await saveExamAttempt(db, userId, stored)) throw new ExamError("Could not start the mock exam. Try again.", 409);
  return stored;
}

export async function syncExamDeadlines(db: D1Database, userId: string, stored: StoredExamAttempt): Promise<{ stored: StoredExamAttempt; expiredWritten: boolean; expiredSpeaking: boolean }> {
  let expiredWritten = false, expiredSpeaking = false;
  const current = stored;
  try {
    const definition = definitionFor(current.record);
    const now = Date.now();
    const written = current.record.written;
    if (written.status === "in_progress" && current.record.mode === "timed" && written.writtenDeadlineAt && now >= Date.parse(written.writtenDeadlineAt)) {
      submitWritten(current, definition, written.writtenDeadlineAt, true);
      expiredWritten = true;
    }
    const speaking = current.record.speaking;
    if (speaking.status === "in_progress" && current.record.mode === "timed" && speaking.deadlineAt && now >= Date.parse(speaking.deadlineAt)) {
      speaking.status = "submitted";
      speaking.submittedAt = speaking.deadlineAt;
      expiredSpeaking = true;
    }
    if (expiredWritten || expiredSpeaking) {
      if (!await saveExamAttempt(db, userId, current)) {
        const latest = await readExamAttempt(db, userId, current.record.attemptId);
        if (latest) return { stored: latest, expiredWritten: false, expiredSpeaking: false };
      }
    }
  } catch {
    // Deadline processing must not expose internal failures; route revalidates on mutation.
  }
  return { stored: current, expiredWritten, expiredSpeaking };
}

export function publicContent(definition: ExamDefinition, record: ExamAttemptRecord): PublicExamContent {
  const scope = recordScope(record);
  const written = record.written;
  const submitted = written.status === "submitted";
  const current = written.status === "in_progress" ? writtenOrderFor(definition, record)[written.currentIndex] : undefined;
  const unlocked = (section: WrittenSectionId) => scope === "full"
    ? submitted || current === section
    : scope === section;
  const stripItem = (item: ExamDefinition["reading"]["parts"][number]["items"][number], answered: string | undefined) => ({
    id: item.id,
    number: item.number,
    prompt: item.prompt,
    ...(item.context ? { context: item.context } : {}),
    options: item.options,
    ...(answered ? { answered } : {}),
  });
  const listeningParts: PublicPart[] = unlocked("listening")
    ? definition.listening.parts.map((part) => ({
      id: part.id,
      instruction: part.instruction,
      ...(part.example ? { example: part.example } : {}),
      ...(part.audioSrc ? { audioSrc: part.audioSrc } : {}),
      playLimit: part.playLimit,
      playsUsed: record.written.listeningPlays[part.id] ?? 0,
      items: part.items.map((item) => stripItem(item, record.written.responses.listening[item.id])),
    }))
    : [];
  const readingParts: PublicPart[] = unlocked("reading")
    ? definition.reading.parts.map((part) => ({
      id: part.id,
      instruction: part.instruction,
      ...(part.example ? { example: part.example } : {}),
      ...(part.passage ? { passage: part.passage } : {}),
      items: part.items.map((item) => stripItem(item, record.written.responses.reading[item.id])),
    }))
    : [];
  const writingParts: PublicWritingPart[] = unlocked("writing")
    ? definition.writing.parts.map((part): PublicWritingPart => part.kind === "form"
      ? { ...part, fields: part.fields.map((field) => ({ id: field.id, label: field.label, ...(field.hint ? { hint: field.hint } : {}) })) }
      : part)
    : [];
  const speakingAvailable = scope === "speaking"
    ? true
    : scope === "full" && (submitted || record.speaking.status !== "not_started");
  return {
    listening: { instruction: definition.listening.instruction, parts: listeningParts },
    reading: { instruction: definition.reading.instruction, parts: readingParts },
    writing: { instruction: definition.writing.instruction, parts: writingParts },
    speaking: { instruction: definition.speaking.instruction, parts: speakingAvailable ? definition.speaking.parts : [] },
  };
}

export function buildAttemptView(definition: ExamDefinition, stored: StoredExamAttempt, quota?: ExamQuotaView): ExamAttemptView {
  const record = stored.record;
  const scope = recordScope(record);
  const writtenOrder = writtenOrderFor(definition, record);
  const written = record.written;
  const speaking = record.speaking;
  const writingEvaluation = EXAM_AI_ENABLED && written.status === "submitted" ? record.writingEvaluation : undefined;
  const speakingResult = EXAM_AI_ENABLED && speaking.status === "submitted" ? speaking.result : undefined;
  const answers = getExamModelAnswers(definition.id);
  const showWritingAnswers = written.status === "submitted" && (scope === "full" || scope === "writing");
  const showSpeakingAnswers = speaking.status === "submitted";
  // Totals and pass/fail need marked writing and speaking.
  const score = EXAM_AI_ENABLED && scope === "full" && written.status === "submitted"
    ? buildScoreSummary(definition, { responses: written.responses, result: written.result }, writingEvaluation, speakingResult)
    : undefined;
  const currentTurn = speaking.status === "in_progress" ? allSpeakingTurns(definition)[speaking.currentTurnIndex] : undefined;
  return {
    attemptId: record.attemptId,
    examId: record.examId,
    level: definition.level,
    mode: record.mode,
    scope,
    exam: summarizeExam(definition),
    serverNow: nowIso(),
    version: stored.version,
    written: {
      status: written.status,
      currentSection: written.status === "in_progress" ? writtenOrder[written.currentIndex] : undefined,
      sectionStartedAt: written.sectionStartedAt,
      sectionDeadlineAt: written.sectionDeadlineAt,
      writtenDeadlineAt: written.writtenDeadlineAt,
      startedAt: written.startedAt,
      submittedAt: written.submittedAt,
      listeningPlays: written.listeningPlays,
      responses: written.responses,
      result: written.status === "submitted" ? written.result : undefined,
    },
    speaking: {
      status: speaking.status,
      startedAt: speaking.startedAt,
      deadlineAt: speaking.deadlineAt,
      submittedAt: speaking.submittedAt,
      currentTurnId: currentTurn?.id,
      turns: speaking.turns.map((turn, index) => ({
        turnId: turn.turnId,
        status: index <= speaking.currentTurnIndex || speaking.status === "submitted" ? turn.status : "empty",
        transcript: index <= speaking.currentTurnIndex || speaking.status === "submitted" ? turn.transcript : undefined,
        confirmed: index < speaking.currentTurnIndex || (speaking.status === "submitted" && turn.confirmed) || turn.confirmed,
        recordedAt: turn.recordedAt,
      })),
      result: speakingResult,
    },
    aiFeedback: EXAM_AI_ENABLED,
    modelAnswers: {
      ...(showWritingAnswers ? { writing: answers.writing } : {}),
      ...(showSpeakingAnswers ? { speaking: answers.speaking } : {}),
    },
    writingEvaluation,
    score,
    quota: EXAM_AI_ENABLED ? quota : undefined,
    content: publicContent(definition, record),
  };
}

export async function getExamAttemptView(db: D1Database, userId: string, attemptId: string) {
  let stored = await readExamAttempt(db, userId, attemptId);
  if (!stored) throw new ExamError("Mock-exam attempt not found.", 404);
  const synced = await syncExamDeadlines(db, userId, stored);
  stored = synced.stored;
  const definition = definitionFor(stored.record);
  const quota = EXAM_AI_ENABLED ? await readExamQuota(db, userId) : undefined;
  const view = buildAttemptView(definition, stored, quota);
  return { stored, definition, view, expiredWritten: synced.expiredWritten, expiredSpeaking: synced.expiredSpeaking };
}

function objectiveItems(definition: ExamDefinition, section: "listening" | "reading") {
  const parts = section === "listening" ? definition.listening.parts : definition.reading.parts;
  return parts.flatMap((part) => part.items);
}

function submitWritten(stored: StoredExamAttempt, definition: ExamDefinition, submittedAt: string, expired = false) {
  const written = stored.record.written;
  if (written.status !== "in_progress") return;
  const scope = recordScope(stored.record);
  const includes = (section: WrittenSectionId) => scope === "full" || scope === section;
  // Only score and return the modules this attempt actually contains. This avoids
  // leaking correct answers for unattempted sections in module practice.
  const listening = scoreObjective(includes("listening") ? objectiveItems(definition, "listening") : [], written.responses.listening);
  const reading = scoreObjective(includes("reading") ? objectiveItems(definition, "reading") : [], written.responses.reading);
  const form = includes("writing") ? formPart(definition, "form") : undefined;
  const writingForm = form ? scoreWritingForm(form, written.responses.writing.forms[form.id] ?? {}) : undefined;
  const note = scope === "full"
    ? expired ? "Zeit abgelaufen: Der schriftliche Teil wurde mit den gespeicherten Antworten abgegeben." : "Schriftlicher Teil abgegeben."
    : expired ? "Zeit abgelaufen: Das Modul wurde mit den gespeicherten Antworten abgegeben." : "Modul abgegeben.";
  written.result = {
    listening,
    reading,
    ...(writingForm ? { writingForm } : {}),
    listeningRaw: listening.raw,
    readingRaw: reading.raw,
    writingFormRaw: writingForm?.raw ?? 0,
    objectiveRaw: listening.raw + reading.raw + (writingForm?.raw ?? 0),
    note,
  };
  written.status = "submitted";
  written.submittedAt = submittedAt;
}

function validRequestId(value: unknown): value is string {
  return typeof value === "string" && REQUEST_ID.test(value);
}

function snapshotWritingTexts(record: ExamAttemptRecord) {
  return {
    texts: { ...record.written.responses.writing.texts },
    forms: Object.fromEntries(Object.entries(record.written.responses.writing.forms).map(([key, value]) => [key, { ...value }])),
  };
}

function quotaWarning(status = 429): ExamWarning {
  return {
    message: "The daily exam AI allowance is used. Your written work and attempts are saved; try feedback again after midnight UTC.",
    status,
  };
}

async function evaluateWritten(definition: ExamDefinition, record: ExamAttemptRecord) {
  return evaluateWriting(definition, { texts: { ...record.written.responses.writing.texts } });
}

export async function applyExamAction(
  db: D1Database,
  userId: string,
  stored: StoredExamAttempt,
  body: Record<string, unknown>,
  audio?: File | null,
): Promise<ExamActionResult> {
  const record = stored.record;
  const definition = definitionFor(record);
  const scope = recordScope(record);
  const writtenOrder = writtenOrderFor(definition, record);
  const action = typeof body.action === "string" ? body.action : "";
  if (!EXAM_AI_ENABLED && AI_ACTIONS.includes(action)) throw new ExamError("AI feedback is switched off for mock exams.", 403);
  const now = nowIso();
  const written = record.written;
  const speaking = record.speaking;
  const expectVersion = () => {
    if (body.version !== stored.version) throw new ExamError("Your saved attempt changed in another tab. Reload before continuing.", 409);
  };
  const save = async () => {
    record.updatedAt = now;
    if (!await saveExamAttempt(db, userId, stored)) throw new ExamError("Your saved attempt changed in another tab. Reload before continuing.", 409);
  };
  const writtenAction = ["start-written", "play-listening", "save-answer", "save-form", "save-text", "next-section", "submit-written"].includes(action);
  if (writtenAction && written.status === "submitted") {
    throw new ExamError("The written section is already submitted. Its answers can no longer be changed.", 409);
  }
  if (written.status === "in_progress" && record.mode === "timed" && written.writtenDeadlineAt && Date.now() >= Date.parse(written.writtenDeadlineAt)) {
    submitWritten(stored, definition, written.writtenDeadlineAt, true);
    await save();
    throw new ExamError("Time is up. The written section was submitted with your saved answers.", 409);
  }
  if (speaking.status === "in_progress" && record.mode === "timed" && speaking.deadlineAt && Date.now() >= Date.parse(speaking.deadlineAt)) {
    speaking.status = "submitted";
    speaking.submittedAt = speaking.deadlineAt;
    await save();
    throw new ExamError("Speaking time is up. The speaking section was submitted.", 409);
  }
  if (action === "start-written") {
    expectVersion();
    if (scope === "speaking") throw new ExamError("Start Speaking directly for this module.", 409);
    if (written.status === "in_progress") return { stored };
    if (written.status !== "not_started") throw new ExamError("The written section was already submitted.", 409);
    const started = new Date();
    const first = writtenOrder[0];
    const blockMinutes = scope === "full" ? definition.writtenMinutes : definition.sectionMinutes[first];
    written.status = "in_progress";
    written.currentIndex = 0;
    written.startedAt = started.toISOString();
    written.sectionStartedAt = started.toISOString();
    written.writtenDeadlineAt = record.mode === "timed" ? new Date(started.getTime() + blockMinutes * 60_000).toISOString() : undefined;
    written.sectionDeadlineAt = record.mode === "timed" ? new Date(started.getTime() + definition.sectionMinutes[first] * 60_000).toISOString() : undefined;
    await save();
    return { stored };
  }
  if (action === "play-listening") {
    expectVersion();
    if (written.status !== "in_progress") throw new ExamError("Start the written section first.", 409);
    if (writtenOrder[written.currentIndex] !== "listening") throw new ExamError("Listening audio is only available in the listening section.", 409);
    const partId = typeof body.partId === "string" ? body.partId : "";
    const part = definition.listening.parts.find((candidate) => candidate.id === partId);
    if (!part) throw new ExamError("Unknown listening part.");
    const used = written.listeningPlays[part.id] ?? 0;
    if (used >= part.playLimit) throw new ExamError(`This part can be played ${part.playLimit === 1 ? "once" : "twice"}.`, 429);
    written.listeningPlays[part.id] = used + 1;
    await save();
    return { stored };
  }
  if (action === "save-answer") {
    expectVersion();
    if (written.status !== "in_progress") throw new ExamError("Start the written section first.", 409);
    const section = body.section;
    if (section !== "listening" && section !== "reading") throw new ExamError("Unknown objective section.");
    if (writtenOrder[written.currentIndex] !== section) throw new ExamError("That section is not open.", 409);
    const itemId = typeof body.itemId === "string" ? body.itemId : "";
    const item = objectiveItems(definition, section).find((candidate) => candidate.id === itemId);
    if (!item) throw new ExamError("Unknown exam item.");
    const value = typeof body.value === "string" ? body.value : "";
    if (value && !item.options.some((option) => option.id === value)) throw new ExamError("Choose one of the available options.");
    if (value) written.responses[section][item.id] = value;
    else delete written.responses[section][item.id];
    await save();
    return { stored };
  }
  if (action === "save-form") {
    expectVersion();
    if (written.status !== "in_progress" || writtenOrder[written.currentIndex] !== "writing") throw new ExamError("The writing section is not open.", 409);
    const form = formPart(definition, "form");
    if (!form) throw new ExamError("This exam has no form task.");
    const fieldId = typeof body.fieldId === "string" ? body.fieldId : "";
    if (!form.fields.some((field) => field.id === fieldId)) throw new ExamError("Unknown form field.");
    if (typeof body.value !== "string" || body.value.length > 300) throw new ExamError("Form answers must be 300 characters or fewer.");
    written.responses.writing.forms[form.id] = { ...(written.responses.writing.forms[form.id] ?? {}), [fieldId]: body.value };
    await save();
    return { stored };
  }
  if (action === "save-text") {
    expectVersion();
    if (written.status !== "in_progress" || writtenOrder[written.currentIndex] !== "writing") throw new ExamError("The writing section is not open.", 409);
    const partId = typeof body.taskId === "string" ? body.taskId : "";
    const part = writingTextPart(definition, partId);
    if (!part) throw new ExamError("Unknown writing task.");
    if (typeof body.value !== "string" || body.value.length > 6000) throw new ExamError("Write no more than 6,000 characters.");
    written.responses.writing.texts[part.id] = body.value;
    await save();
    return { stored };
  }
  if (action === "next-section") {
    expectVersion();
    if (written.status !== "in_progress") throw new ExamError("Start the written section first.", 409);
    if (written.currentIndex >= writtenOrder.length - 1) throw new ExamError("This is the last written section. Submit the written exam instead.", 409);
    written.currentIndex += 1;
    const current = writtenOrder[written.currentIndex];
    written.sectionStartedAt = now;
    written.sectionDeadlineAt = record.mode === "timed" ? new Date(Date.now() + definition.sectionMinutes[current] * 60_000).toISOString() : undefined;
    await save();
    return { stored };
  }
  if (action === "submit-written") {
    expectVersion();
    if (written.status !== "in_progress") throw new ExamError("Start the written section first.", 409);
    submitWritten(stored, definition, now, false);
    await save();
    return { stored };
  }
  if (action === "evaluate-writing") {
    if (scope !== "full" && scope !== "writing") throw new ExamError("Writing feedback is not available for this module.", 409);
    if (written.status !== "submitted") throw new ExamError("Submit the written section before requesting feedback.", 409);
    const existing = record.writingEvaluation;
    if (existing?.status === "complete") return { stored };
    if (existing?.status === "pending" && Date.now() - Date.parse(record.requests?.find((request) => request.id === existing.requestId)?.createdAt ?? "") < 90_000) {
      throw new ExamError("Writing feedback is still processing. Reload shortly.", 409);
    }
    expectVersion();
    if (!validRequestId(body.requestId)) throw new ExamError("A valid request ID is required.");
    if ((record.requests?.length ?? 0) >= 60) throw new ExamError("Too many feedback requests for this attempt. Start a new attempt.", 409);
    const requestId = body.requestId;
    const operation: NonNullable<ExamAttemptRecord["requests"]>[number] = { id: requestId, kind: "writing", status: "pending", createdAt: now };
    record.requests = [...(record.requests ?? []), operation];
    record.writingEvaluation = {
      status: "pending",
      requestId,
      submittedTexts: snapshotWritingTexts(record),
      tasks: [],
      raw: 0,
      maxRaw: definition.level === "A1" ? 10 : 20,
    };
    await save();
    try {
      if (!await reserveExamQuota(db, userId, 1)) {
        operation.status = "failed";
        record.writingEvaluation = { ...record.writingEvaluation, status: "failed", error: quotaWarning().message };
        await save();
        return { stored, warning: quotaWarning() };
      }
      const evaluation = await evaluateWritten(definition, record);
      record.writingEvaluation = { ...evaluation, requestId, submittedTexts: record.writingEvaluation.submittedTexts };
      operation.status = "complete";
      await save();
      return { stored };
    } catch (cause) {
      const status = cause instanceof ProviderRequestError && cause.status === 429 ? 429 : 502;
      const message = status === 429
        ? "Exam AI feedback is paused or the shared provider allowance is used. Your written answers are saved. Try again later."
        : "Writing feedback is temporarily unavailable. Your written answers are saved. Please retry.";
      operation.status = "failed";
      record.writingEvaluation = { status: "failed", requestId, submittedTexts: record.writingEvaluation.submittedTexts, error: message, tasks: [], raw: 0, maxRaw: definition.level === "A1" ? 10 : 20 };
      await save();
      return { stored, warning: { message, status } };
    }
  }
  if (action === "start-speaking") {
    expectVersion();
    if (scope !== "full" && scope !== "speaking") throw new ExamError("Speaking is not part of this module.", 409);
    if (scope !== "speaking" && written.status !== "submitted") throw new ExamError("Submit the written section before starting Speaking.", 409);
    if (speaking.status === "in_progress" || speaking.status === "submitted") return { stored };
    if (scope === "full" && definition.level === "A1" && record.writingEvaluation?.status === "complete" && written.result) {
      const writtenRaw = written.result.listeningRaw + written.result.readingRaw + written.result.writingFormRaw + writingRaw(record.writingEvaluation);
      if (!a1WrittenPass(writtenRaw)) {
        throw new ExamError("Weniger als 35 Punkte im schriftlichen Teil: Laut offizieller A1-Regel ist die Sprechprüfung nicht sinnvoll erreichbar.", 409);
      }
    }
    const turns = speaking.turns.map((turn) => ({ turnId: turn.turnId, status: "empty" as const }));
    record.speaking = {
      status: "in_progress",
      startedAt: now,
      deadlineAt: record.mode === "timed" ? new Date(Date.now() + definition.speakingMinutes * 60_000).toISOString() : undefined,
      currentTurnIndex: 0,
      turns,
    };
    await save();
    return { stored };
  }
  if (action === "transcribe-turn") {
    const requestId = body.requestId;
    const turnId = typeof body.turnId === "string" ? body.turnId : "";
    if (!validRequestId(requestId)) throw new ExamError("A valid request ID is required.");
    const existing = (record.requests ?? []).find((request) => request.id === requestId);
    if (existing) {
      if (existing.kind !== "transcription" || existing.turnId !== turnId) throw new ExamError("This request ID belongs to another response.", 409);
      if (existing.status === "complete") return { stored };
      if (existing.status === "pending" && Date.now() - Date.parse(existing.createdAt) < 90_000) throw new ExamError("Your recording is still being transcribed. Reload shortly.", 409);
      throw new ExamError("That transcription did not finish. Record again with a new request ID.", 409);
    }
    expectVersion();
    if (speaking.status !== "in_progress") throw new ExamError("Start Speaking first.", 409);
    if (!audio) throw new ExamError("Record a spoken answer first.");
    const expectedTurn = allSpeakingTurns(definition)[speaking.currentTurnIndex];
    if (!expectedTurn || expectedTurn.id !== turnId) throw new ExamError("This speaking turn is not current. Reload the attempt.", 409);
    if ((record.requests?.length ?? 0) >= 60) throw new ExamError("Too many feedback requests for this attempt. Start a new attempt.", 409);
    const operation: NonNullable<ExamAttemptRecord["requests"]>[number] = { id: requestId, kind: "transcription", status: "pending", createdAt: now, turnId };
    record.requests = [...(record.requests ?? []), operation];
    await save();
    try {
      if (!await reserveExamQuota(db, userId, 1)) {
        operation.status = "failed";
        await save();
        return { stored, warning: quotaWarning() };
      }
      const transcript = await transcribeGerman(audio);
      if (!transcript.trim() || transcript.length > 2000) throw new Error("Unusable transcript");
      const turn = speaking.turns[speaking.currentTurnIndex];
      turn.status = "transcribed";
      turn.transcript = transcript.trim();
      turn.confirmed = false;
      turn.recordedAt = now;
      turn.requestId = requestId;
      operation.status = "complete";
      await save();
      return { stored };
    } catch (cause) {
      const status = cause instanceof ProviderRequestError && cause.status === 429 ? 429 : 502;
      const message = status === 429
        ? "Exam AI transcription is paused or the shared provider allowance is used. Record again later."
        : "Transcription is temporarily unavailable. Record your answer again. No audio was saved.";
      operation.status = "failed";
      await save();
      return { stored, warning: { message, status } };
    }
  }
  if (action === "confirm-turn") {
    expectVersion();
    if (speaking.status !== "in_progress") throw new ExamError("Start Speaking first.", 409);
    const turnId = typeof body.turnId === "string" ? body.turnId : "";
    const expectedTurn = allSpeakingTurns(definition)[speaking.currentTurnIndex];
    if (!expectedTurn || expectedTurn.id !== turnId) throw new ExamError("This speaking turn is not current. Reload the attempt.", 409);
    const turn = speaking.turns[speaking.currentTurnIndex];
    const finishTurn = async () => {
      turn.confirmed = true;
      speaking.currentTurnIndex += 1;
      if (speaking.currentTurnIndex >= speaking.turns.length) {
        speaking.status = "submitted";
        speaking.submittedAt = now;
      }
      await save();
      return { stored };
    };
    if (!EXAM_AI_ENABLED) {
      // The recording never leaves the browser, so only "answered or skipped" is saved.
      turn.status = body.skip === true ? "empty" : "recorded";
      turn.transcript = undefined;
      return finishTurn();
    }
    if (typeof body.transcript !== "string" || body.transcript.length > 2000) throw new ExamError("Check the transcript before confirming.");
    const skip = body.skip === true;
    const transcript = body.transcript.trim();
    if (!skip && !transcript) throw new ExamError("Record a spoken answer or skip this turn.");
    if (!skip && turn.status !== "transcribed") throw new ExamError("Record and transcribe this turn before confirming.", 409);
    if (skip) {
      turn.status = "empty";
      turn.transcript = undefined;
    } else {
      turn.status = "transcribed";
      turn.transcript = transcript;
    }
    return finishTurn();
  }
  if (action === "discard-turn") {
    expectVersion();
    if (speaking.status !== "in_progress") throw new ExamError("Start Speaking first.", 409);
    const turnId = typeof body.turnId === "string" ? body.turnId : "";
    const expectedTurn = allSpeakingTurns(definition)[speaking.currentTurnIndex];
    if (!expectedTurn || expectedTurn.id !== turnId) throw new ExamError("This speaking turn is not current. Reload the attempt.", 409);
    const turn = speaking.turns[speaking.currentTurnIndex];
    turn.status = "empty";
    delete turn.transcript;
    delete turn.recordedAt;
    delete turn.requestId;
    turn.confirmed = false;
    await save();
    return { stored };
  }
  if (action === "evaluate-speaking") {
    if (scope !== "full" && scope !== "speaking") throw new ExamError("Speaking feedback is not available for this module.", 409);
    if (speaking.status !== "submitted") throw new ExamError("Finish the speaking turns before requesting feedback.", 409);
    const existing = speaking.result;
    if (existing?.status === "complete") return { stored };
    if (existing?.status === "pending" && Date.now() - Date.parse(record.requests?.find((request) => request.id === existing.requestId)?.createdAt ?? "") < 90_000) {
      throw new ExamError("Speaking feedback is still processing. Reload shortly.", 409);
    }
    expectVersion();
    if (!validRequestId(body.requestId)) throw new ExamError("A valid request ID is required.");
    if ((record.requests?.length ?? 0) >= 60) throw new ExamError("Too many feedback requests for this attempt. Start a new attempt.", 409);
    const requestId = body.requestId;
    const operation: NonNullable<ExamAttemptRecord["requests"]>[number] = { id: requestId, kind: "speaking", status: "pending", createdAt: now };
    record.requests = [...(record.requests ?? []), operation];
    speaking.result = { status: "pending", requestId };
    await save();
    try {
      if (!await reserveExamQuota(db, userId, 1)) {
        operation.status = "failed";
        speaking.result = { status: "failed", requestId, error: quotaWarning().message };
        await save();
        return { stored, warning: quotaWarning() };
      }
      const transcripts = speaking.turns.map((turn) => ({ turnId: turn.turnId, transcript: turn.transcript ?? "" }));
      const evaluation = await evaluateSpeaking(definition, transcripts);
      speaking.result = { ...evaluation, requestId };
      operation.status = "complete";
      await save();
      return { stored };
    } catch (cause) {
      const status = cause instanceof ProviderRequestError && cause.status === 429 ? 429 : 502;
      const message = status === 429
        ? "Exam AI feedback is paused or the shared provider allowance is used. Your speaking responses are saved. Try again later."
        : "Speaking feedback is temporarily unavailable. Your speaking responses are saved. Please retry.";
      operation.status = "failed";
      speaking.result = { status: "failed", requestId, error: message };
      await save();
      return { stored, warning: { message, status } };
    }
  }
  throw new ExamError("Unknown mock-exam action.");
}

export function attemptForSummary(record: ExamAttemptRecord): ExamSummary | undefined {
  const definition = getExamDefinition(record.examId);
  return definition ? getExamSummary(definition.id) : undefined;
}
