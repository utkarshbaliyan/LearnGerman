import type { ExamDefinition, ExamSummary, WrittenSectionId } from "./types";
import { a1Test1 } from "./content/a1-test-1";
import { a1Test2 } from "./content/a1-test-2";
import { a1Test3 } from "./content/a1-test-3";
import { a1Test4 } from "./content/a1-test-4";
import { a1Test5 } from "./content/a1-test-5";
import { a2Test1 } from "./content/a2-test-1";
import { a2Test2 } from "./content/a2-test-2";
import { a2Test3 } from "./content/a2-test-3";
import { a2Test4 } from "./content/a2-test-4";
import { a2Test5 } from "./content/a2-test-5";

const DEFINITIONS: ExamDefinition[] = [
  a1Test1, a1Test2, a1Test3, a1Test4, a1Test5,
  a2Test1, a2Test2, a2Test3, a2Test4, a2Test5,
];

export const EXAM_IDS = DEFINITIONS.map((definition) => definition.id);

export function getExamDefinition(id: string): ExamDefinition | undefined {
  return DEFINITIONS.find((definition) => definition.id === id);
}

const SECTION_LABELS: Record<WrittenSectionId | "speaking", string> = {
  listening: "Hören",
  reading: "Lesen",
  writing: "Schreiben",
  speaking: "Sprechen",
};

export function summarizeExam(definition: ExamDefinition): ExamSummary {
  return {
    id: definition.id,
    level: definition.level,
    number: definition.number,
    title: definition.title,
    writtenMinutes: definition.writtenMinutes,
    speakingMinutes: definition.speakingMinutes,
    writtenOrder: definition.writtenOrder,
    sectionMinutes: definition.sectionMinutes,
    sections: [
      ...definition.writtenOrder.map((id) => ({
        id,
        label: SECTION_LABELS[id],
        parts: id === "listening" ? definition.listening.parts.length : id === "reading" ? definition.reading.parts.length : definition.writing.parts.length,
        items: id === "listening" ? definition.listening.parts.reduce((sum, part) => sum + part.items.length, 0)
          : id === "reading" ? definition.reading.parts.reduce((sum, part) => sum + part.items.length, 0) : undefined,
        minutes: definition.sectionMinutes[id],
      })),
      {
        id: "speaking",
        label: SECTION_LABELS.speaking,
        parts: definition.speaking.parts.length,
        minutes: definition.speakingMinutes,
      },
    ],
    available: true,
  };
}

export function listExamSummaries(): ExamSummary[] {
  return DEFINITIONS.map(summarizeExam);
}

export function getExamSummary(id: string): ExamSummary | undefined {
  const definition = getExamDefinition(id);
  return definition ? summarizeExam(definition) : undefined;
}
