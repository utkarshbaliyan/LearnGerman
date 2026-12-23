export type ExamLevel = "A1" | "A2";
export type ExamMode = "timed" | "untimed";
export type WrittenSectionId = "listening" | "reading" | "writing";
export type ExamSectionId = WrittenSectionId | "speaking";
/** Full exam follows the official written order and then Speaking; module scopes practise one section on its own. */
export type ExamScope = "full" | ExamSectionId;

export interface ExamOption {
  id: string;
  text: string;
}

export interface ExamItem {
  id: string;
  number: number;
  prompt: string;
  /** Item-specific text or notices. Shared passages live on the part. */
  context?: string;
  options: ExamOption[];
  correct: string;
  explanation?: string;
}

export interface ExamExample {
  prompt: string;
  context?: string;
  answer: string;
}

export interface ReadingPart {
  id: string;
  instruction: string;
  example?: ExamExample;
  passage?: string;
  items: ExamItem[];
}

export interface ListeningPart {
  id: string;
  instruction: string;
  audioSrc?: string;
  /** How many times the learner may play this part. Official listening parts are heard once or twice. */
  playLimit: 1 | 2;
  /** Server-only transcript. Never sent to the browser during an attempt. */
  transcript: string;
  example?: ExamExample;
  items: ExamItem[];
}

export interface WritingFormField {
  id: string;
  label: string;
  accepted: string[];
  hint?: string;
}

export interface WritingFormPart {
  kind: "form";
  id: string;
  title: string;
  instruction: string;
  context: string;
  fields: WritingFormField[];
  example?: { label: string; value: string };
}

export interface WritingTextPart {
  kind: "text";
  id: string;
  title: string;
  instruction: string;
  prompt: string;
  points: string[];
  minWords: number;
  maxWords: number;
  targetWords: string;
}

export type WritingPart = WritingFormPart | WritingTextPart;

export interface SpeakingTurn {
  id: string;
  part: 1 | 2 | 3;
  title: string;
  instruction: string;
  /** Card text, keywords or examiner prompt shown in German. */
  prompt: string;
  /** Fixed simulated partner/examiner turn. Not generative AI. */
  partnerText?: string;
  maxSeconds: number;
}

export interface SpeakingPart {
  part: 1 | 2 | 3;
  title: string;
  instruction: string;
  turns: SpeakingTurn[];
}

export interface ExamDefinition {
  id: string;
  level: ExamLevel;
  number: number;
  version: number;
  title: string;
  writtenMinutes: number;
  speakingMinutes: number;
  writtenOrder: WrittenSectionId[];
  sectionMinutes: Record<WrittenSectionId, number>;
  listening: { instruction: string; parts: ListeningPart[] };
  reading: { instruction: string; parts: ReadingPart[] };
  writing: { instruction: string; parts: WritingPart[] };
  speaking: { instruction: string; parts: SpeakingPart[] };
}

/** Public catalogue entry. Safe to send to the browser before an attempt starts. */
export interface ExamSummary {
  id: string;
  level: ExamLevel;
  number: number;
  title: string;
  writtenMinutes: number;
  speakingMinutes: number;
  writtenOrder: WrittenSectionId[];
  sectionMinutes: Record<WrittenSectionId, number>;
  sections: { id: ExamSectionId; label: string; parts: number; items?: number; minutes: number }[];
  available: boolean;
}

export interface ItemResult {
  itemId: string;
  number: number;
  answer: string | null;
  correctAnswer: string;
  correct: boolean;
  explanation?: string;
}

export interface ObjectiveScore {
  raw: number;
  maxRaw: number;
  correct: number;
  results: ItemResult[];
}

export interface FormScore {
  raw: number;
  maxRaw: number;
  results: { fieldId: string; label: string; answer: string; correct: boolean }[];
}

export interface WritingBands {
  taskId: string;
  /** A1: three content bands (0, 1.5 or 3) plus communicative design (0, 0.5 or 1). */
  a1Content?: { band: 0 | 1.5 | 3; evidence: string; feedback: string }[];
  a1Design?: { band: 0 | 0.5 | 1; feedback: string };
  /** A2: task fulfilment and language, each 0, 0.5, 2, 3.5 or 5. */
  a2Fulfilment?: { band: 0 | 0.5 | 2 | 3.5 | 5; feedback: string };
  a2Language?: { band: 0 | 0.5 | 2 | 3.5 | 5; feedback: string };
  wordCount: number;
  belowMinimumLength: boolean;
  raw: number;
  maxRaw: 10;
  feedback: string;
  corrections: { original: string; corrected: string; explanation: string }[];
  correctedText: string;
}

export interface SpeakingBands {
  /** A1 part 1 (0, 1.5, 3), part 2 and 3 (0, 3, 6). */
  a1?: { part1: 0 | 1.5 | 3; part2: 0 | 3 | 6; part3: 0 | 3 | 6 };
  /** A2 criteria. Pronunciation is deliberately not assessed from a transcript. */
  a2?: {
    part1: { fulfilment: number; language: number };
    part2: { fulfilment: number; language: number };
    part3: { fulfilment: number; language: number };
    pronunciation: "not_assessed";
  };
  raw: number;
  maxRaw: 15 | 20;
  maxOfficialRaw: 15 | 25;
  feedback: string;
  strengths: string[];
  improvements: string[];
  correctedAnswer: string;
}

export interface WritingEvaluation {
  status: "pending" | "complete" | "failed";
  requestId?: string;
  error?: string;
  submittedTexts?: { texts: Record<string, string>; forms: Record<string, Record<string, string>> };
  tasks: WritingBands[];
  raw: number;
  maxRaw: number;
}

export interface SpeakingEvaluation {
  status: "pending" | "complete" | "failed";
  requestId?: string;
  error?: string;
  bands?: SpeakingBands;
}

export interface WrittenResult {
  listening: ObjectiveScore;
  reading: ObjectiveScore;
  writingForm?: FormScore;
  listeningRaw: number;
  readingRaw: number;
  writingFormRaw: number;
  objectiveRaw: number;
  note: string;
}

export type PublicWritingFormField = Omit<WritingFormField, "accepted">;
export type PublicWritingPart =
  | (Omit<WritingFormPart, "fields"> & { fields: PublicWritingFormField[] })
  | WritingTextPart;

export interface ExamQuotaView {
  day: string;
  used: number;
  limit: number;
  remaining: number;
}

export interface ScoreSummary {
  listeningRaw: number;
  listeningMaxRaw: number;
  readingRaw: number;
  readingMaxRaw: number;
  writingRaw: number;
  writingMaxRaw: number;
  writingFormRaw?: number;
  writingPending: boolean;
  listeningPoints?: number;
  readingPoints?: number;
  writingPoints?: number;
  writtenRaw: number;
  writtenMaxRaw: number;
  writtenPoints: number;
  writtenMaxPoints: 75;
  writtenPassThreshold: number;
  writtenPass?: boolean;
  speakingRaw?: number;
  speakingAssessedMax?: number;
  speakingOfficialMax?: number;
  speakingPoints?: number;
  speakingAssessedPoints?: number;
  speakingMaxPoints: 25;
  totalPoints?: number;
  maxPoints: 100;
  pass?: boolean;
  passNote: string;
}

export interface PublicItem extends Omit<ExamItem, "correct" | "explanation"> {
  answered?: string | null;
}

export interface PublicPart {
  id: string;
  instruction: string;
  example?: ExamExample;
  passage?: string;
  audioSrc?: string;
  playLimit?: 1 | 2;
  playsUsed?: number;
  items: PublicItem[];
}

export interface PublicExamContent {
  listening: { instruction: string; parts: PublicPart[] };
  reading: { instruction: string; parts: PublicPart[] };
  writing: { instruction: string; parts: PublicWritingPart[] };
  speaking: { instruction: string; parts: SpeakingPart[] };
}

export interface ExamAttemptView {
  attemptId: string;
  examId: string;
  level: ExamLevel;
  mode: ExamMode;
  scope: ExamScope;
  exam: ExamSummary;
  serverNow: string;
  version: number;
  written: {
    status: "not_started" | "in_progress" | "submitted";
    currentSection?: WrittenSectionId;
    sectionStartedAt?: string;
    sectionDeadlineAt?: string;
    writtenDeadlineAt?: string;
    startedAt?: string;
    submittedAt?: string;
    listeningPlays: Record<string, number>;
    responses: {
      listening: Record<string, string>;
      reading: Record<string, string>;
      writing: { forms: Record<string, Record<string, string>>; texts: Record<string, string> };
    };
    result?: WrittenResult;
  };
  speaking: {
    status: "not_started" | "in_progress" | "submitted";
    startedAt?: string;
    deadlineAt?: string;
    submittedAt?: string;
    currentTurnId?: string;
    turns: {
      turnId: string;
      status: "empty" | "recorded" | "transcribed";
      transcript?: string;
      confirmed?: boolean;
      recordedAt?: string;
    }[];
    result?: SpeakingEvaluation;
  };
  /** False while exam AI is switched off: no marking, transcription, totals or pass/fail. */
  aiFeedback: boolean;
  /** Example answers by task/turn id. Present only after the matching section is submitted. */
  modelAnswers: { writing?: Record<string, string>; speaking?: Record<string, string> };
  writingEvaluation?: WritingEvaluation;
  score?: ScoreSummary;
  quota?: ExamQuotaView;
  content: PublicExamContent;
}

export interface ExamAttemptRecord {
  attemptId: string;
  examId: string;
  contentVersion: number;
  mode: ExamMode;
  /** Missing on older saved attempts, which are full exams. */
  scope?: ExamScope;
  createdAt: string;
  updatedAt: string;
  written: {
    status: "not_started" | "in_progress" | "submitted";
    currentIndex: number;
    sectionStartedAt?: string;
    sectionDeadlineAt?: string;
    writtenDeadlineAt?: string;
    startedAt?: string;
    submittedAt?: string;
    listeningPlays: Record<string, number>;
    responses: {
      listening: Record<string, string>;
      reading: Record<string, string>;
      writing: { forms: Record<string, Record<string, string>>; texts: Record<string, string> };
    };
    result?: WrittenResult;
  };
  speaking: {
    status: "not_started" | "in_progress" | "submitted";
    startedAt?: string;
    deadlineAt?: string;
    submittedAt?: string;
    currentTurnIndex: number;
    turns: {
      turnId: string;
      status: "empty" | "recorded" | "transcribed";
      transcript?: string;
      confirmed?: boolean;
      recordedAt?: string;
      /** Provider request already used for this turn; prevents duplicate transcription charges. */
      requestId?: string;
    }[];
    result?: SpeakingEvaluation;
  };
  writingEvaluation?: WritingEvaluation;
  /** Internal request log for idempotency and provider-call recovery. */
  requests?: { id: string; kind: "writing" | "speaking" | "transcription"; status: "pending" | "complete" | "failed"; createdAt: string; turnId?: string }[];
}
