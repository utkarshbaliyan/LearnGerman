#!/usr/bin/env node
/**
 * Audit every vocabulary question prompt and a deterministic sample of generated
 * four-choice questions. Run with: npm run audit:vocab-quiz
 */
import { createServer } from "vite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const vite = await createServer({
  appType: "custom",
  configFile: false,
  root,
  resolve: { alias: { "@": root } },
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, ws: false, watch: null },
});

try {
  const { ALL_VOCABULARY } = await vite.ssrLoadModule("/app/vocabulary/data.ts");
  const { auditVocabularyQuiz, vocabularyQuizPrompt, vocabularyQuizPromptDuplicates } = await vite.ssrLoadModule("/app/vocabulary/quiz.ts");
  const issues = auditVocabularyQuiz(ALL_VOCABULARY);
  const duplicates = vocabularyQuizPromptDuplicates(ALL_VOCABULARY);
  const examples = duplicates.slice(0, 12).map((group) => group.map((word) => `${word.german} (${word.level})`).join(" | "));

  console.log(`Vocabulary words: ${ALL_VOCABULARY.length.toLocaleString("en")}`);
  console.log(`Words using the reverse German-to-English question (shared English prompt): ${new Set(duplicates.flat().map((word) => word.id)).size.toLocaleString("en")}`);
  console.log(`Duplicate English prompts: ${duplicates.length.toLocaleString("en")} groups`);
  if (examples.length) {
    console.log("Examples of shared prompts (asked German-to-English so there is one valid answer):");
    for (const example of examples) console.log(`  ${example}`);
  }
  console.log(`Prompt/choice issues: ${issues.length.toLocaleString("en")}`);
  for (const issue of issues.slice(0, 40)) console.log(`  ${issue.german} — ${issue.issue}`);
  console.log("Sample prompts:");
  for (const word of ALL_VOCABULARY.filter((item) => item.level === "C1").slice(0, 5)) {
    console.log(`  ${word.german} = ${JSON.stringify(word.english)} -> ${JSON.stringify(vocabularyQuizPrompt(word))}`);
  }
  if (issues.length) process.exitCode = 1;
} finally {
  await vite.close();
}
