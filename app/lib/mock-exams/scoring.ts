import type {
  ExamDefinition,
  ExamItem,
  FormScore,
  ObjectiveScore,
  SpeakingEvaluation,
  WritingBands,
  WritingEvaluation,
  WritingFormPart,
  WritingTextPart,
} from "./types";

export const A1_WRITTEN_WEIGHT = 1.66;
export const A2_SECTION_WEIGHT = 1.25;

function safeRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function normalizeFieldAnswer(value: string): string {
  return value
    .normalize("NFC")
    .trim()
    .toLocaleLowerCase("de-DE")
    .replace(/[.,;:!?]+$/u, "")
    .replace(/\s+/gu, " ");
}

export function fieldAnswerMatches(answer: string, accepted: string[]): boolean {
  const normalized = normalizeFieldAnswer(answer);
  if (!normalized) return false;
  return accepted.some((value) => normalizeFieldAnswer(value) === normalized);
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/u).filter((token) => /[\p{L}\p{N}]/u.test(token)).length;
}

export function scoreObjective(items: ExamItem[], answers: Record<string, string> = {}): ObjectiveScore {
  const results = items.map((item) => {
    const supplied = typeof answers[item.id] === "string" ? answers[item.id].trim() : "";
    const answer = supplied || null;
    return {
      itemId: item.id,
      number: item.number,
      answer,
      correctAnswer: item.correct,
      correct: answer === item.correct,
      explanation: item.explanation,
    };
  });
  return {
    raw: results.filter((item) => item.correct).length,
    maxRaw: items.length,
    correct: results.filter((item) => item.correct).length,
    results,
  };
}

export function scoreWritingForm(part: WritingFormPart, answers: Record<string, string> = {}): FormScore {
  const results = part.fields.map((field) => {
    const answer = typeof answers[field.id] === "string" ? answers[field.id] : "";
    return { fieldId: field.id, label: field.label, answer, correct: fieldAnswerMatches(answer, field.accepted) };
  });
  return { raw: results.filter((item) => item.correct).length, maxRaw: results.length, results };
}

export function writingTextPart(definition: ExamDefinition, partId: string): WritingTextPart | undefined {
  return definition.writing.parts.find((part): part is WritingTextPart => part.kind === "text" && part.id === partId);
}

export function formPart(definition: ExamDefinition, partId: string): WritingFormPart | undefined {
  return definition.writing.parts.find((part): part is WritingFormPart => part.kind === "form" && part.id === partId);
}

export function allItems(definition: ExamDefinition): ExamItem[] {
  return [
    ...definition.listening.parts.flatMap((part) => part.items),
    ...definition.reading.parts.flatMap((part) => part.items),
  ];
}

export function calculateWrittenBase(definition: ExamDefinition, responses: ExamAttemptResponses) {
  const listening = scoreObjective(definition.listening.parts.flatMap((part) => part.items), responses.listening);
  const reading = scoreObjective(definition.reading.parts.flatMap((part) => part.items), responses.reading);
  const form = formPart(definition, "form");
  const writingForm = form ? scoreWritingForm(form, responses.writing.forms[form.id] ?? {}) : undefined;
  const objectiveRaw = listening.raw + reading.raw + (writingForm?.raw ?? 0);
  return { listening, reading, writingForm, objectiveRaw };
}

type ExamAttemptResponses = {
  listening: Record<string, string>;
  reading: Record<string, string>;
  writing: { forms: Record<string, Record<string, string>>; texts: Record<string, string> };
};

const A1_CONTENT_BANDS = new Set([0, 1.5, 3]);
const A1_DESIGN_BANDS = new Set([0, 0.5, 1]);
const A2_BANDS = new Set([0, 0.5, 2, 3.5, 5]);

function validCorrections(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const entry = item as Record<string, unknown>;
    if (typeof entry.original !== "string" || typeof entry.corrected !== "string" || typeof entry.explanation !== "string") return [];
    if (!entry.original.trim() || !entry.explanation.trim()) return [];
    return [{ original: entry.original.slice(0, 300), corrected: entry.corrected.slice(0, 300), explanation: entry.explanation.slice(0, 600) }];
  }).slice(0, 8);
}

/**
 * Validates provider output against the official A1 part 2 bands and computes
 * the raw score ourselves. Intermediate values outside the form are rejected.
 */
export function normalizeA1WritingBand(taskId: string, value: unknown, answer: string): WritingBands {
  const raw = safeRecord(value);
  const content = Array.isArray(raw.contentPoints) ? raw.contentPoints : [];
  if (content.length !== 3) throw new Error("A1 writing feedback must score all three content points");
  const a1Content = content.map((item, index) => {
    const entry = safeRecord(item);
    const band = Number(entry.band);
    if (!A1_CONTENT_BANDS.has(band)) throw new Error(`Invalid A1 content band for point ${index + 1}`);
    return {
      band: band as 0 | 1.5 | 3,
      evidence: typeof entry.evidence === "string" ? entry.evidence.slice(0, 300) : "",
      feedback: typeof entry.feedback === "string" && entry.feedback.trim() ? entry.feedback.slice(0, 600) : "Keine Rückmeldung.",
    };
  });
  const designRaw = safeRecord(raw.communicativeDesign);
  const designBand = Number(designRaw.band);
  if (!A1_DESIGN_BANDS.has(designBand)) throw new Error("Invalid A1 communicative design band");
  const design = {
    band: designBand as 0 | 0.5 | 1,
    feedback: typeof designRaw.feedback === "string" && designRaw.feedback.trim() ? designRaw.feedback.slice(0, 600) : "Keine Rückmeldung.",
  };
  const empty = !answer.trim();
  return {
    taskId,
    a1Content: empty ? a1Content.map((item) => ({ ...item, band: 0 as const })) : a1Content,
    a1Design: empty ? { ...design, band: 0 as const } : design,
    wordCount: countWords(answer),
    belowMinimumLength: false,
    raw: empty ? 0 : a1Content.reduce((sum, item) => sum + item.band, 0) + design.band,
    maxRaw: 10,
    feedback: typeof raw.feedback === "string" ? raw.feedback.slice(0, 1200) : "",
    corrections: validCorrections(raw.corrections),
    correctedText: typeof raw.correctedText === "string" ? raw.correctedText.slice(0, 4000) : "",
  };
}

export function normalizeA2WritingBand(taskId: string, value: unknown, answer: string, minimumWords: number): WritingBands {
  const raw = safeRecord(value);
  const fulfilmentRaw = safeRecord(raw.taskFulfilment ?? raw.fulfilment);
  const languageRaw = safeRecord(raw.language);
  const fulfilmentBand = Number(fulfilmentRaw.band);
  const languageBand = Number(languageRaw.band);
  if (!A2_BANDS.has(fulfilmentBand)) throw new Error("Invalid A2 task fulfilment band");
  if (!A2_BANDS.has(languageBand)) throw new Error("Invalid A2 language band");
  const wordCount = countWords(answer);
  // Official A2 rule: fewer than 50% of the required words (10 in part 1, 15 in
  // part 2) or a missed topic yields 0 for task fulfilment and therefore 0 for the task.
  const belowMinimumLength = wordCount < minimumWords;
  const forcedZero = !answer.trim() || belowMinimumLength || fulfilmentBand === 0;
  const effectiveFulfilment = forcedZero ? 0 : fulfilmentBand;
  const effectiveLanguage = forcedZero ? 0 : languageBand;
  return {
    taskId,
    a2Fulfilment: {
      band: effectiveFulfilment as 0 | 0.5 | 2 | 3.5 | 5,
      feedback: typeof fulfilmentRaw.feedback === "string" ? fulfilmentRaw.feedback.slice(0, 800) : "",
    },
    a2Language: {
      band: effectiveLanguage as 0 | 0.5 | 2 | 3.5 | 5,
      feedback: typeof languageRaw.feedback === "string" ? languageRaw.feedback.slice(0, 800) : "",
    },
    wordCount,
    belowMinimumLength,
    raw: forcedZero ? 0 : effectiveFulfilment + effectiveLanguage,
    maxRaw: 10,
    feedback: belowMinimumLength
      ? `Zu kurz: ${wordCount} Wörter. Weniger als 50 % der geforderten Länge ergibt 0 Punkte für diese Aufgabe.`
      : typeof raw.feedback === "string" ? raw.feedback.slice(0, 1200) : "",
    corrections: validCorrections(raw.corrections),
    correctedText: typeof raw.correctedText === "string" ? raw.correctedText.slice(0, 4000) : "",
  };
}

export function writingRaw(evaluation: WritingEvaluation | undefined): number {
  if (!evaluation || evaluation.status !== "complete") return 0;
  return evaluation.tasks.reduce((sum, task) => sum + task.raw, 0);
}

export type ScoreSummary = import("./types").ScoreSummary;

const A1_FACTOR_NUMERATOR = 166;
const A1_FACTOR_DENOMINATOR = 100;

function a1Scale(raw: number) {
  return Math.round(raw * A1_FACTOR_NUMERATOR / A1_FACTOR_DENOMINATOR);
}

/** The A1 written result is rounded to full points before checking the 35-point threshold. */
export function a1WrittenPass(writtenRaw: number): boolean {
  return Math.min(75, a1Scale(writtenRaw)) >= 35;
}

/** Official A1 conversion: raw points are multiplied by 1.66, added, then rounded once. */
export function scoreA1(input: {
  listening: number;
  reading: number;
  writing: number;
  speaking?: number;
  writingPending?: boolean;
}) {
  const writtenRaw = input.listening + input.reading + input.writing;
  const totalRaw = input.speaking === undefined ? writtenRaw : writtenRaw + input.speaking;
  const scale = a1Scale;
  const writtenPoints = Math.min(75, scale(writtenRaw));
  const writtenPass = a1WrittenPass(writtenRaw);
  const speakingPoints = input.speaking === undefined ? undefined : scale(input.speaking);
  if (input.speaking === undefined || input.writingPending) {
    return {
      writtenPoints,
      writtenPass,
      speakingPoints,
      totalPoints: undefined as number | undefined,
      pass: undefined as boolean | undefined,
      passNote: input.writingPending
        ? "Schreiben wird noch bewertet. Die Gesamtpunktzahl wird danach berechnet."
        : "Sprechen ist noch nicht bewertet. Die Gesamtpunktzahl wird erst nach beiden Prüfungsteilen berechnet.",
    };
  }
  const total = Math.min(100, scale(totalRaw));
  const pass = total >= 60 && writtenPass;
  return {
    writtenPoints,
    writtenPass,
    speakingPoints,
    totalPoints: total,
    pass,
    passNote: !writtenPass
      ? "Weniger als 35 Punkte im schriftlichen Teil: Die Sprechprüfung ist laut offizieller Regel nicht sinnvoll erreichbar."
      : pass
        ? "Bestanden mit mindestens 60 von 100 Punkten und allen Prüfungsteilen."
        : "Nicht bestanden: Es fehlen Punkte bis zur Bestehensgrenze von 60.",
  };
}

/** Official A2 conversion: each written section is out of 25; writing raw is rounded before multiplying by 1.25. */
export function scoreA2(input: {
  listening: number;
  reading: number;
  writing: number;
  speaking?: number;
  writingPending?: boolean;
}) {
  const listeningPoints = input.listening * A2_SECTION_WEIGHT;
  const readingPoints = input.reading * A2_SECTION_WEIGHT;
  const writingPoints = Math.round(input.writing) * A2_SECTION_WEIGHT;
  const writtenPoints = listeningPoints + readingPoints + writingPoints;
  const writtenPass = writtenPoints >= 45;
  if (input.speaking === undefined) {
    return {
      listeningPoints,
      readingPoints,
      writingPoints,
      writtenPoints,
      writtenPass,
      speakingPoints: undefined as number | undefined,
      totalPoints: undefined as number | undefined,
      pass: undefined as boolean | undefined,
      passNote: input.writingPending
        ? "Schreiben wird noch bewertet. Die Gesamtpunktzahl wird danach berechnet."
        : "Sprechen enthält die Aussprache (5 Punkte). Sie kann aus Transkripten nicht zuverlässig bewertet werden; daher wird keine Gesamtpunktzahl und kein Bestehen berechnet.",
    };
  }
  return {
    listeningPoints,
    readingPoints,
    writingPoints,
    writtenPoints,
    writtenPass,
    speakingPoints: undefined as number | undefined,
    totalPoints: undefined as number | undefined,
    pass: undefined as boolean | undefined,
    passNote: "A2-Sprechen enthält die Bewertung der Aussprache (5 Punkte). Aus Transkripten kann sie nicht zuverlässig bewertet werden; deshalb wird keine Gesamtpunktzahl und kein Bestehen berechnet.",
  };
}

export function writtenPassThreshold(level: "A1" | "A2"): number {
  return level === "A1" ? 35 : 45;
}

function writtenThresholdFor(level: "A1" | "A2"): number {
  return writtenPassThreshold(level);
}

export function writingWordLimits(part: WritingTextPart): { min: number; max: number } {
  return { min: part.minWords, max: part.maxWords };
}

export function buildScoreSummary(
  definition: ExamDefinition,
  written: {
    responses: ExamAttemptResponses;
    result?: { listeningRaw: number; readingRaw: number; writingFormRaw: number; objectiveRaw: number };
  },
  writingEvaluation?: WritingEvaluation,
  speakingEvaluation?: SpeakingEvaluation,
): ScoreSummary {
  const listeningRaw = written.result?.listeningRaw ?? 0;
  const readingRaw = written.result?.readingRaw ?? 0;
  const writingFormRaw = written.result?.writingFormRaw ?? 0;
  const writingTextRaw = writingRaw(writingEvaluation);
  const writingPending = !writingEvaluation || writingEvaluation.status !== "complete";
  const writingMaxRaw = definition.level === "A1" ? 10 : 20;
  const writingTotalRaw = definition.level === "A1" ? writingFormRaw + writingTextRaw : writingTextRaw;
  const writtenMaxRaw = definition.level === "A1" ? 45 : 60;
  const writtenPassThreshold = writtenThresholdFor(definition.level);
  const listeningMaxRaw = definition.listening.parts.reduce((sum, part) => sum + part.items.length, 0);
  const readingMaxRaw = definition.reading.parts.reduce((sum, part) => sum + part.items.length, 0);

  const speakingBands = speakingEvaluation?.status === "complete" ? speakingEvaluation.bands : undefined;
  const speakingRaw = speakingBands?.raw;

  if (definition.level === "A1") {
    const a1 = scoreA1({ listening: listeningRaw, reading: readingRaw, writing: writingTotalRaw, speaking: speakingRaw, writingPending });
    return {
      listeningRaw,
      listeningMaxRaw,
      readingRaw,
      readingMaxRaw,
      writingRaw: writingTotalRaw,
      writingMaxRaw: 15,
      writingFormRaw,
      writingPending,
      listeningPoints: undefined,
      readingPoints: undefined,
      writingPoints: undefined,
      writtenRaw: listeningRaw + readingRaw + writingTotalRaw,
      writtenMaxRaw,
      writtenPoints: a1.writtenPoints,
      writtenMaxPoints: 75,
      writtenPassThreshold,
      writtenPass: writingPending ? undefined : a1.writtenPass,
      speakingRaw,
      speakingAssessedMax: speakingRaw === undefined ? undefined : 15,
      speakingOfficialMax: 15,
      speakingPoints: a1.speakingPoints,
      speakingAssessedPoints: a1.speakingPoints,
      speakingMaxPoints: 25,
      totalPoints: a1.totalPoints,
      maxPoints: 100,
      pass: writingPending ? undefined : a1.pass,
      passNote: writingPending ? "Schreiben wird noch bewertet. Die Gesamtpunktzahl wird danach berechnet." : a1.passNote,
    };
  }

  const a2 = scoreA2({ listening: listeningRaw, reading: readingRaw, writing: writingTextRaw, speaking: speakingRaw, writingPending });
  return {
    listeningRaw,
    listeningMaxRaw,
    readingRaw,
    readingMaxRaw,
    writingRaw: writingTextRaw,
    writingMaxRaw,
    writingPending,
    listeningPoints: a2.listeningPoints,
    readingPoints: a2.readingPoints,
    writingPoints: a2.writingPoints,
    writtenRaw: listeningRaw + readingRaw + writingTextRaw,
    writtenMaxRaw,
    writtenPoints: a2.writtenPoints,
    writtenMaxPoints: 75,
    writtenPassThreshold,
    writtenPass: writingPending ? undefined : a2.writtenPass,
    speakingRaw,
    speakingAssessedMax: speakingRaw === undefined ? undefined : 20,
    speakingOfficialMax: 25,
    speakingPoints: undefined,
    speakingAssessedPoints: speakingRaw,
    speakingMaxPoints: 25,
    totalPoints: undefined,
    maxPoints: 100,
    pass: undefined,
    passNote: writingPending ? "Schreiben wird noch bewertet. Die Gesamtpunktzahl wird danach berechnet." : a2.passNote,
  };
}
