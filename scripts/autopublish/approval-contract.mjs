import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const CURRENT_GATE_VERSION = "2.2";
export const MIN_SHIP_SCORE = 85;
export const SHA256_RE = /^[0-9a-f]{64}$/;

const SYNTHETIC_REVIEWER_PATTERNS = [
  /^auto(?:mated|matic|mation)?$/i,
  /^bot$/i,
  /^ai$/i,
  /^system$/i,
  /^script$/i,
  /^synthetic$/i,
  /^unknown$/i,
  /^none$/i,
  /^n\/a$/i,
  /\baudit[\W_]*content(?:\.py)?\b/i,
  /\brun[\W_]*production(?:\.py)?\b/i,
  /\bchatgpt\b/i,
  /\bgemini\b/i,
  /\bcodex\b/i,
  /\bgpt(?:-[0-9a-z.]+)?\b/i,
  /\bclaude\b/i,
  /\bllm\b/i,
  /\bantigravity\b/i,
  /\bbot\b/i,
];

const MAX_FUTURE_SKEW_MS = 5 * 60_000;

export function sha256File(filePath) {
  const hash = createHash("sha256");
  const buffer = Buffer.alloc(1024 * 1024);
  const fd = fs.openSync(filePath, "r");
  try {
    let length;
    while ((length = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) {
      hash.update(buffer.subarray(0, length));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest("hex");
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isValidIsoTimestamp(value, { rejectFuture = true, nowMs = Date.now() } = {}) {
  if (typeof value !== "string" || !value.trim()) return false;
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(trimmed)) {
    return false;
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isFinite(parsed)) return false;
  if (rejectFuture && parsed > nowMs + MAX_FUTURE_SKEW_MS) return false;
  return true;
}

function isValidFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function readJsonFile(filePath, label) {
  if (typeof filePath !== "string" || !filePath.trim() || !fs.existsSync(filePath)) {
    throw new Error(`Missing ${label}: ${filePath || "(empty)"}`);
  }
  const stat = fs.statSync(filePath);
  if (!stat.isFile()) {
    throw new Error(`${label} is not a file: ${filePath}`);
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (err) {
    throw new Error(`Malformed JSON in ${label} (${filePath}): ${err.message}`);
  }
}

export function inferAssetTypeFromJob(job) {
  if (!job || typeof job !== "object") return null;
  const kind = String(job.kind || "");
  if (kind === "yt_short") return "yt-short";
  if (kind === "fb_reel") return "fb-reel";
  if (kind === "meta_reel") return "ig-reel-tier1";
  if (kind === "yt_long" || kind === "fb_long") {
    const ck = typeof job.contentKind === "string" ? job.contentKind.trim().toLowerCase() : "";
    const base = path.basename(String(job.videoPath || "")).toLowerCase();
    const looksPodcast = /podcast|[ab][12]-p\d+/.test(base);
    if (ck === "podcast" || looksPodcast) return "podcast";
    if (ck === "course" || !ck) return "course";
    throw new Error(`Invalid contentKind "${job.contentKind}" for long-form job`);
  }
  return null;
}

export function validateTechnicalApproval(
  mediaPath,
  reportPath,
  {
    expectedSha256 = null,
    expectedAssetType = null,
    expectedInputSha256 = null,
    label = null,
  } = {}
) {
  const ctx = label || path.basename(String(mediaPath || "asset"));
  if (typeof mediaPath !== "string" || !mediaPath.trim() || !fs.existsSync(mediaPath) || !fs.statSync(mediaPath).isFile()) {
    throw new Error(`Missing media file for ${ctx}: ${mediaPath}`);
  }
  const actualSha = sha256File(mediaPath);
  if (expectedSha256 !== null && expectedSha256 !== undefined) {
    if (typeof expectedSha256 !== "string" || !SHA256_RE.test(expectedSha256.toLowerCase()) || expectedSha256.toLowerCase() !== actualSha) {
      throw new Error(`QA approval SHA-256 mismatch for ${ctx}`);
    }
  }

  const raw = readJsonFile(reportPath, `QA approval report for ${ctx}`);
  let entries;
  if (Array.isArray(raw)) {
    entries = raw;
  } else if (isPlainObject(raw)) {
    entries = [raw];
  } else {
    throw new Error(`Malformed QA approval report for ${ctx}: expected object or array`);
  }
  if (entries.length === 0) {
    throw new Error(`Empty QA approval report for ${ctx}`);
  }

  const expectedName = path.basename(mediaPath);
  const matching = entries.filter((entry) => {
    if (!isPlainObject(entry)) return false;
    const nameMatch = typeof entry.name === "string" && entry.name === expectedName;
    const shaMatch = typeof entry.sha256 === "string" && entry.sha256.toLowerCase() === actualSha;
    return nameMatch || shaMatch;
  });

  if (matching.length === 0) {
    throw new Error(`No matching QA approval record for ${ctx} (${expectedName})`);
  }
  if (matching.length > 1) {
    throw new Error(`Ambiguous/duplicate QA approval records (${matching.length}) for ${ctx}`);
  }

  const [record] = matching;

  // Exact basename AND exact SHA-256 must both match (reject wrong filename with matching SHA).
  if (record.name !== expectedName) {
    throw new Error(`QA approval filename mismatch for ${ctx}: expected "${expectedName}", got "${record.name}"`);
  }
  if (typeof record.sha256 !== "string" || !SHA256_RE.test(record.sha256.toLowerCase()) || record.sha256.toLowerCase() !== actualSha) {
    throw new Error(`QA approval SHA-256 mismatch for ${ctx}`);
  }

  // Strict canonical status, gate version, promotion eligibility, score, and zero P0 blockers.
  if (record.status !== "SHIP") {
    throw new Error(`QA approval must have canonical status "SHIP" for ${ctx} (got "${record.status}")`);
  }
  if (Object.hasOwn(record, "verdict") && record.verdict !== "SHIP") {
    throw new Error(`Contradictory QA approval verdict "${record.verdict}" for ${ctx}`);
  }
  if (record.gate_version !== CURRENT_GATE_VERSION) {
    throw new Error(`Stale or missing gate_version for ${ctx}: expected "${CURRENT_GATE_VERSION}", got "${record.gate_version}"`);
  }
  if (!isValidFiniteNumber(record.score) || record.score < MIN_SHIP_SCORE || record.score > 100) {
    throw new Error(`QA approval score must be a finite number in [${MIN_SHIP_SCORE}, 100] for ${ctx} (got ${JSON.stringify(record.score)})`);
  }
  if (!Array.isArray(record.p0)) {
    throw new Error(`QA approval p0 must be an explicit array for ${ctx}`);
  }
  if (record.p0.length !== 0) {
    throw new Error(`QA approval must have zero P0 blockers for ${ctx} (found ${record.p0.length})`);
  }
  for (const alias of ["p0_blockers", "p0Blockers"]) {
    if (Object.hasOwn(record, alias)) {
      const val = record[alias];
      if ((Array.isArray(val) && val.length > 0) || (typeof val === "number" && val > 0)) {
        throw new Error(`Contradictory P0 blocker field "${alias}" in QA approval for ${ctx}`);
      }
    }
  }
  if (record.eligible_for_promotion !== true) {
    throw new Error(`QA approval record is not eligible_for_promotion for ${ctx}`);
  }
  if (!isValidIsoTimestamp(record.audited_at)) {
    throw new Error(`QA approval missing valid ISO audited_at timestamp for ${ctx}`);
  }

  // Required completed checks object.
  const checks = record.checks;
  if (!isPlainObject(checks)) {
    throw new Error(`QA approval missing required checks object for ${ctx}`);
  }
  if (checks.skip_audio !== false) {
    throw new Error(`QA approval cannot pass when checks.skip_audio is not false for ${ctx}`);
  }
  for (const key of ["audio_verified", "fluency_verified", "pitch_verified", "loudness_verified", "visual_verified"]) {
    if (checks[key] !== true) {
      throw new Error(`QA approval missing required check "${key}=true" for ${ctx}`);
    }
  }

  if (typeof record.type !== "string" || !record.type.trim()) {
    throw new Error(`QA approval missing required asset type for ${ctx}`);
  }
  const effectiveType = expectedAssetType || record.type;
  if (expectedAssetType) {
    const verticalSet = new Set(["yt-short", "ig-reel-tier1", "ig-reel-tier2", "fb-reel"]);
    const compatibleVertical = verticalSet.has(expectedAssetType) && verticalSet.has(record.type);
    if (record.type !== expectedAssetType && !compatibleVertical) {
      throw new Error(`QA approval type mismatch for ${ctx}: expected "${expectedAssetType}", got "${record.type}"`);
    }
  }
  if (effectiveType === "course" || effectiveType === "podcast") {
    if (checks.chapters_verified !== true) {
      throw new Error(`QA approval for ${effectiveType} requires checks.chapters_verified=true for ${ctx}`);
    }
  }
  if (effectiveType === "podcast") {
    if (checks.language_share_verified !== true) {
      throw new Error(`QA approval for podcast requires checks.language_share_verified=true for ${ctx}`);
    }
  }

  if (expectedInputSha256) {
    if (typeof record.input_sha256 !== "string" || record.input_sha256.toLowerCase() !== expectedInputSha256.toLowerCase()) {
      throw new Error(`Stale QA approval input fingerprint for ${ctx}`);
    }
  }

  return { record, actualSha256: actualSha };
}

export function isAuthenticHumanReviewer(name) {
  if (typeof name !== "string") return false;
  const trimmed = name.trim();
  if (trimmed.length < 2) return false;
  if (!/[A-Za-zÀ-ÖØ-öø-ÿ]/.test(trimmed)) return false;
  for (const pat of SYNTHETIC_REVIEWER_PATTERNS) {
    if (pat.test(trimmed)) return false;
  }
  return true;
}

export function validateHumanApproval(mediaPath, approvalPath, { expectedSha256 = null, label = null } = {}) {
  const ctx = label || path.basename(String(mediaPath || "asset"));
  if (typeof mediaPath !== "string" || !mediaPath.trim() || !fs.existsSync(mediaPath) || !fs.statSync(mediaPath).isFile()) {
    throw new Error(`Missing media file for human approval check (${ctx}): ${mediaPath}`);
  }
  const actualSha = sha256File(mediaPath);
  if (expectedSha256 && expectedSha256.toLowerCase() !== actualSha) {
    throw new Error(`Human approval SHA-256 mismatch against expected hash for ${ctx}`);
  }

  const raw = readJsonFile(approvalPath, `human review approval for ${ctx}`);
  let entries;
  if (Array.isArray(raw)) {
    entries = raw;
  } else if (isPlainObject(raw)) {
    entries = [raw];
  } else {
    throw new Error(`Malformed human review approval for ${ctx}: expected object or array`);
  }

  const expectedName = path.basename(mediaPath);
  const matching = entries.filter((entry) => {
    if (!isPlainObject(entry)) return false;
    const recName = entry.name ?? entry.asset_name;
    const nameMatch = typeof recName === "string" && recName === expectedName;
    const shaMatch = typeof entry.sha256 === "string" && entry.sha256.toLowerCase() === actualSha;
    return nameMatch || shaMatch;
  });

  if (matching.length !== 1) {
    throw new Error(`Expected exactly one human review approval record for ${ctx} (found ${matching.length})`);
  }

  const [record] = matching;
  const recName = record.name ?? record.asset_name;
  if (record.name !== undefined && record.asset_name !== undefined && record.name !== record.asset_name) {
    throw new Error(`Contradictory name/asset_name in human review approval for ${ctx}`);
  }
  if (recName !== expectedName) {
    throw new Error(`Human review approval filename mismatch for ${ctx}: expected "${expectedName}", got "${recName}"`);
  }
  if (typeof record.sha256 !== "string" || !SHA256_RE.test(record.sha256.toLowerCase()) || record.sha256.toLowerCase() !== actualSha) {
    throw new Error(`Human review approval SHA-256 mismatch for ${ctx}`);
  }

  for (const channel of ["listening", "visual", "editorial"]) {
    const entry = record[channel];
    if (!isPlainObject(entry)) {
      throw new Error(`Missing human ${channel} approval channel for ${ctx}`);
    }
    if (entry.approved !== true) {
      throw new Error(`Human ${channel} approval is not approved=true for ${ctx}`);
    }
    if (!isAuthenticHumanReviewer(entry.reviewer)) {
      throw new Error(`Invalid or synthetic human ${channel} reviewer "${entry.reviewer}" for ${ctx}`);
    }
    if (!isValidIsoTimestamp(entry.reviewed_at)) {
      throw new Error(`Human ${channel} approval missing valid ISO reviewed_at timestamp for ${ctx}`);
    }
  }

  return { record, actualSha256: actualSha };
}

export function normalizeChaptersData(raw, { expectedAssetName = null, label = "chapters" } = {}) {
  let list = null;
  if (Array.isArray(raw)) {
    list = raw;
  } else if (isPlainObject(raw)) {
    if (expectedAssetName) {
      const boundAsset = raw.asset_name ?? raw.video_name ?? raw.file;
      if (typeof boundAsset === "string" && path.basename(boundAsset) !== expectedAssetName) {
        throw new Error(`Chapter file asset mismatch for ${label}: expected "${expectedAssetName}", got "${boundAsset}"`);
      }
    }
    list = raw.chapters;
  }
  if (!Array.isArray(list) || list.length === 0) {
    throw new Error(`Invalid or empty chapters list for ${label}`);
  }

  const normalized = [];
  for (const item of list) {
    let seconds;
    let title;
    if (Array.isArray(item) && item.length === 2) {
      [seconds, title] = item;
    } else if (isPlainObject(item)) {
      seconds = item.seconds ?? item.start ?? item.time_s;
      title = item.title;
    } else {
      throw new Error(`Malformed chapter entry for ${label}`);
    }
    if (!isValidFiniteNumber(seconds)) {
      throw new Error(`Invalid chapter timestamp for ${label}: ${JSON.stringify(seconds)}`);
    }
    if (typeof title !== "string" || !title.trim()) {
      throw new Error(`Invalid or missing chapter title for ${label}`);
    }
    normalized.push({ title: title.trim(), seconds });
  }
  return normalized;
}

export function probeVideoDuration(videoPath) {
  const raw = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=nk=1:nw=1", videoPath],
    { encoding: "utf8" }
  ).trim();
  const duration = Number(raw);
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error(`Invalid video duration from ffprobe for ${videoPath}: "${raw}"`);
  }
  return duration;
}

export function validateChaptersFile(chaptersPath, videoPath, { label = null } = {}) {
  const ctx = label || path.basename(String(videoPath || "video"));
  const raw = readJsonFile(chaptersPath, `chapters file for ${ctx}`);
  const chapters = normalizeChaptersData(raw, {
    expectedAssetName: path.basename(videoPath),
    label: ctx,
  });
  const duration = probeVideoDuration(videoPath);
  let previous = -1;
  for (const ch of chapters) {
    if (ch.seconds < 0 || ch.seconds <= previous || ch.seconds > duration) {
      throw new Error(`Invalid chapter timestamp for ${ctx}: ${ch.seconds} (video duration ${duration}s)`);
    }
    previous = ch.seconds;
  }
  return { chapters, duration };
}

export function validatePodcastLanguageReport(reportPath, videoPath, { allowExperimental9010 = false, label = null } = {}) {
  const ctx = label || path.basename(String(videoPath || "podcast"));
  const raw = readJsonFile(reportPath, `podcast language report for ${ctx}`);
  if (!isPlainObject(raw)) {
    throw new Error(`Malformed podcast language report for ${ctx}`);
  }
  const expectedName = path.basename(videoPath);
  const boundName = raw.asset_name ?? raw.video_name;
  if (typeof boundName !== "string" || !boundName.trim() || path.basename(boundName) !== expectedName) {
    throw new Error(`Podcast language report missing or mismatched asset_name for ${ctx}: expected "${expectedName}", got "${boundName}"`);
  }
  const epIdMatch = expectedName.match(/([AB][12]-P\d{2})/i);
  if (epIdMatch) {
    if (typeof raw.episode_id !== "string" || raw.episode_id.toUpperCase() !== epIdMatch[1].toUpperCase()) {
      throw new Error(`Podcast language report missing or mismatched episode_id for ${ctx}: expected "${epIdMatch[1]}", got "${raw.episode_id}"`);
    }
  }

  const mode = String(raw.mode || "").toLowerCase();
  if (mode !== "german_only" && !(allowExperimental9010 && mode === "90_10")) {
    throw new Error(`Unsupported or experimental podcast language mode "${raw.mode}" for ${ctx} (POD-01 requires german_only)`);
  }

  const wholePct = raw.german_share_pct;
  const fpObj = isPlainObject(raw.first_pass) ? raw.first_pass : null;
  if (raw.first_pass !== undefined && !fpObj) {
    throw new Error(`Malformed first_pass object in podcast language report for ${ctx}`);
  }
  const firstPassPct = raw.first_pass_german_pct ?? fpObj?.german_share_pct;
  if (!isValidFiniteNumber(wholePct) || wholePct < 0 || wholePct > 100 ||
      !isValidFiniteNumber(firstPassPct) || firstPassPct < 0 || firstPassPct > 100) {
    throw new Error(`Podcast language report missing whole-episode or first-pass (or out-of-range) German share for ${ctx}`);
  }
  if (fpObj && Object.hasOwn(fpObj, "german_share_pct") && Object.hasOwn(raw, "first_pass_german_pct") &&
      fpObj.german_share_pct !== raw.first_pass_german_pct) {
    throw new Error(`Contradictory first_pass_german_pct in podcast language report for ${ctx}`);
  }

  if (mode === "german_only") {
    const otherSpeech = [
      raw.english_speech_s ?? 0,
      raw.other_speech_s ?? 0,
      raw.first_pass_english_speech_s ?? 0,
      raw.first_pass_other_speech_s ?? 0,
      fpObj?.english_speech_s ?? 0,
      fpObj?.other_speech_s ?? 0,
    ];
    const flagged = Array.isArray(raw.flagged_lines) ? raw.flagged_lines : null;
    const hasEnglishLeak = !flagged || flagged.some(
      (f) => isPlainObject(f) && (f.reason === "english_spoken_line" || f.reason === "possible_english_in_de" || f.lang === "en")
    );
    if (
      wholePct !== 100 ||
      firstPassPct !== 100 ||
      otherSpeech.some((v) => !isValidFiniteNumber(v) || v !== 0) ||
      hasEnglishLeak ||
      raw.passes_pod01_gate !== true
    ) {
      throw new Error(`POD-01 German-only violation in language report for ${ctx} (whole=${wholePct}%, first_pass=${firstPassPct}%)`);
    }
  } else {
    const target = isValidFiniteNumber(raw.target_german_pct) ? raw.target_german_pct : 90;
    if (target < 90 || target > 100 || wholePct < target || firstPassPct < target || raw.passes_90_10_gate !== true) {
      throw new Error(`Experimental 90/10 language report failed for ${ctx}`);
    }
  }

  return raw;
}
