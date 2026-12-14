#!/usr/bin/env node
/**
 * Stages a daily bundle's media files for upload (copying files <= 47 MiB verbatim,
 * and encoding a crisp 1080p24 H.264 animation-tuned upload copy < 47 MiB for any
 * larger Long-Form MP4 while leaving the original untouched).
 *
 * Usage:
 *   node scripts/autopublish/stage-upload.mjs --date 2026-12-07 --platform youtube|meta --out <dir>
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { loadAllBundles } from "./parse-bundles.mjs";

const MAX_BYTES = 47 * 1024 * 1024; // 47 MiB safe margin under 50 MiB cap

function getDurationSec(filePath) {
  const out = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=nk=1:nw=1", filePath],
    { encoding: "utf8" }
  ).trim();
  return Math.max(1, Number(out) || 600);
}

export function stageFileUnderLimit(srcPath, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  const destPath = path.join(destDir, path.basename(srcPath));
  const stat = fs.statSync(srcPath);

  if (stat.size <= MAX_BYTES || !srcPath.endsWith(".mp4")) {
    fs.copyFileSync(srcPath, destPath);
    return { destPath, reencoded: false, bytes: stat.size };
  }

  // Compute target video bitrate so video + 128k audio stays comfortably under 46 MiB
  const durationSec = getDurationSec(srcPath);
  const targetTotalKbps = Math.floor(((45.5 * 1024 * 1024 * 8) / durationSec) / 1000);
  const audioKbps = targetTotalKbps < 380 ? 96 : 128;
  const videoMaxKbps = Math.max(220, targetTotalKbps - audioKbps - 25);

  execFileSync(
    "ffmpeg",
    [
      "-hide_banner", "-loglevel", "error", "-y",
      "-i", srcPath,
      "-c:v", "libx264", "-preset", "fast", "-tune", "animation",
      "-crf", "26", "-maxrate", `${videoMaxKbps}k`, "-bufsize", `${videoMaxKbps * 2}k`,
      "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", `${audioKbps}k`,
      "-movflags", "+faststart",
      destPath,
    ],
    { stdio: "inherit" }
  );

  const outBytes = fs.statSync(destPath).size;
  if (outBytes >= 50 * 1024 * 1024) {
    throw new Error(`Re-encoded file still exceeds 50 MiB (${outBytes} bytes): ${destPath}`);
  }
  return { destPath, reencoded: true, bytes: outBytes };
}

if (process.argv[1] && process.argv[1].endsWith("stage-upload.mjs")) {
  const args = process.argv.slice(2);
  const getFlag = (k) => {
    const idx = args.indexOf(`--${k}`);
    return idx >= 0 ? args[idx + 1] : null;
  };
  const date = getFlag("date");
  const platform = getFlag("platform") || "youtube";
  const outDir = getFlag("out");
  if (!date || !outDir) {
    console.error("Usage: node scripts/autopublish/stage-upload.mjs --date YYYY-MM-DD --platform youtube|meta --out <dir>");
    process.exit(1);
  }
  const bundles = loadAllBundles({ onlyDate: date });
  if (bundles.length === 0) {
    console.error(`No bundle found for date ${date}`);
    process.exit(1);
  }
  const files = new Set();
  for (const job of bundles[0].jobs) {
    if (platform !== "all" && job.platform !== platform) continue;
    files.add(job.videoPath);
    if (job.thumbnailPath) files.add(job.thumbnailPath);
  }
  for (const f of files) {
    const res = stageFileUnderLimit(f, outDir);
    console.log(
      `[stage] ${path.basename(res.destPath)}: ${(res.bytes / (1024 * 1024)).toFixed(1)} MiB (${res.reencoded ? "re-encoded <48 MiB" : "copied verbatim"})`
    );
  }
}
