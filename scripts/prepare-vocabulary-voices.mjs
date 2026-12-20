#!/usr/bin/env node
/**
 * Build resumable Qwen rendering queues for any vocabulary words that do not
 * have recorded audio yet. Existing MP3s and rendered WAVs are never queued.
 * Run with: node scripts/prepare-vocabulary-voices.mjs
 */
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const queueDir = path.join(root, "youtube-course/production/voices/vocab");
const wavDir = path.join(queueDir, "out");
const mp3Dir = path.join(root, "public/audio/vocabulary");
mkdirSync(queueDir, { recursive: true });
mkdirSync(wavDir, { recursive: true });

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
  const { vocabularyAudioFile } = await vite.ssrLoadModule("/app/lib/vocabulary-audio.ts");
  const audioFile = (file) => file.replace(/\.(?:mp3|wav)$/, "");
  const existing = new Set([
    ...readdirSync(mp3Dir).filter((file) => file.endsWith(".mp3")).map(audioFile),
    ...readdirSync(wavDir).filter((file) => file.endsWith(".wav") && statSync(path.join(wavDir, file)).size >= 2000).map(audioFile),
  ]);

  const totals = {};
  for (const level of ["A1", "A2", "B1", "B2", "C1"]) {
    const words = ALL_VOCABULARY.filter((word) => word.level === level);
    const needed = {};
    for (const word of words) {
      const file = vocabularyAudioFile(word.id);
      if (existing.has(file)) continue;
      needed[file] = { who: "T", lang: "de", text: word.german };
    }
    const destination = path.join(queueDir, `needed_${level}.json`);
    writeFileSync(destination, JSON.stringify(needed, null, 2) + "\n");
    totals[level] = { total: words.length, queued: Object.keys(needed).length };
    console.log(`${level}: ${words.length} words, ${Object.keys(needed).length} queued -> ${path.relative(root, destination)}`);
  }
  const queued = Object.values(totals).reduce((sum, level) => sum + level.queued, 0);
  console.log(`${ALL_VOCABULARY.length} words total, ${queued} queued for rendering.`);
  if (!existsSync(wavDir)) throw new Error("Rendered WAV directory was not created.");
} finally {
  await vite.close();
}
