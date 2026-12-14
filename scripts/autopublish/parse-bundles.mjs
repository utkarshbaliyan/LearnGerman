#!/usr/bin/env node
/**
 * Parses LeseLaut daily upload bundles under:
 *   youtube-course/ready-to-post/daily-bundles/<YYYY-MM-DD>_Day<NN>_<Weekday>/
 *
 * Returns a fully structured, validated manifest for every platform job:
 *   - yt_long      (YouTube Studio 16:9 scheduled at 17:00 IST + pinned comment)
 *   - fb_long      (Meta Business Suite Facebook Page 16:9 scheduled at 18:00 IST + 1st comment)
 *   - yt_short     (YouTube Studio Short scheduled at 19:30 IST + Related Video link)
 *   - meta_reel    (Meta Business Suite simultaneous IG + FB Reel scheduled at 20:00 IST + FB 1st comment)
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CURRENT_GATE_VERSION,
  inferAssetTypeFromJob,
  sha256File,
  validateChaptersFile,
  validateHumanApproval,
  validatePodcastLanguageReport,
  validateTechnicalApproval,
} from "./approval-contract.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, "..", "..");
export const BUNDLES_ROOT = path.join(ROOT, "youtube-course", "ready-to-post", "daily-bundles");
export const V3_BUNDLES_ROOT = path.join(ROOT, "youtube-course", "ready-to-post", "daily-bundles-v3");
export { CURRENT_GATE_VERSION, sha256File };

const FOLDER_RE = /^(\d{4}-\d{2}-\d{2})_Day(\d+)_([A-Za-z]+)$/;
const MANIFEST_KINDS = new Map([
  ["yt_long", ["youtube", 1]],
  ["fb_long", ["meta", 1]],
  ["yt_short", ["youtube", 3]],
  ["meta_reel", ["meta", 3]],
  ["fb_reel", ["meta", 2]],
]);
const IST_TIMESTAMP = /^(\d{4}-\d{2}-\d{2})T((?:[01]\d|2[0-3]):[0-5]\d):[0-5]\d\+05:30$/;
const LINK = /(?:\b[a-z][a-z0-9+.-]*:\/\/|\b(?:[a-z0-9-]+\.)+[a-z]{2,63}\b)/i;

function validatePlatformCopy(job, includesFacebookReel = job.kind === "fb_reel") {
  if (job.platform === "meta" && /\bwatch\s+on\s+youtube\b/i.test(job.caption ?? "")) {
    throw new Error(`Invalid platform copy in ${job.jobId}: Watch on YouTube`);
  }
  if (includesFacebookReel && (typeof job.caption !== "string" || LINK.test(job.caption) ||
      !/\bhttps?:\/\/(?:www\.)?leselaut\.com(?=[/?#\s]|$)/i.test(job.fbFirstComment ?? ""))) {
    throw new Error(`Facebook Reel ${job.jobId} requires a link-free caption and a leselaut.com URL in fbFirstComment`);
  }
}

function isWithinDir(targetPath, baseDir) {
  const rel = path.relative(path.resolve(baseDir), path.resolve(targetPath));
  return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
}

function resolveContainedPath(bundleDir, rawPath, label, { allowDryRunExternal = false } = {}) {
  if (typeof rawPath !== "string" || !rawPath.trim()) {
    throw new Error(`Missing ${label}`);
  }
  if (rawPath.includes("\0")) {
    throw new Error(`Invalid null byte in ${label}`);
  }
  const resolved = path.resolve(bundleDir, rawPath);
  if (allowDryRunExternal) {
    return resolved;
  }
  if (path.isAbsolute(rawPath)) {
    throw new Error(`Absolute paths are not allowed for ${label}: ${rawPath}`);
  }
  const absBundle = path.resolve(bundleDir);
  const tmpRoot = path.resolve(os.tmpdir());
  const realTmpRoot = fs.existsSync(tmpRoot) ? fs.realpathSync(tmpRoot) : tmpRoot;
  const trustedRoots = [
    path.join(ROOT, "youtube-course"),
    path.dirname(absBundle),
    path.dirname(path.dirname(absBundle)),
  ];
  const withinTrusted = trustedRoots.some((root) => isWithinDir(resolved, root));
  // If bundle is inside OS temp dir, also forbid escaping outside the OS temp sandbox root!
  const inTmp = isWithinDir(absBundle, tmpRoot) || isWithinDir(absBundle, realTmpRoot);
  if (!withinTrusted || (inTmp && !isWithinDir(resolved, tmpRoot) && !isWithinDir(resolved, realTmpRoot))) {
    throw new Error(`Path escapes trusted root for ${label}: ${rawPath}`);
  }
  return resolved;
}

function validateApproval(job, manifest, bundleDir, { requireHumanApproval = false } = {}) {
  const reportRel = job.approvalReportPath ?? manifest.approvalReportPath;
  if (typeof reportRel !== "string" || !reportRel.trim()) {
    throw new Error(`Missing QA approval report for ${job.jobId}`);
  }
  const reportPath = resolveContainedPath(bundleDir, reportRel, `QA approval report for ${job.jobId}`);
  if (!fs.existsSync(reportPath)) {
    throw new Error(`Missing QA approval report for ${job.jobId}: ${reportPath}`);
  }
  const expectedAssetType = inferAssetTypeFromJob(job);
  const { actualSha256 } = validateTechnicalApproval(job.videoPath, reportPath, {
    expectedSha256: Object.hasOwn(job, "approvedSha256") ? job.approvedSha256 : null,
    expectedAssetType,
    expectedInputSha256: job.inputSha256 ?? null,
    label: job.jobId,
  });

  const mustCheckHuman = Boolean(
    requireHumanApproval ||
    manifest?.requireHumanApproval === true ||
    Object.hasOwn(job, "humanApprovalPath") ||
    Object.hasOwn(manifest || {}, "humanApprovalPath")
  );
  let resolvedHumanPath = null;
  if (mustCheckHuman) {
    const humanRel = job.humanApprovalPath ?? manifest?.humanApprovalPath;
    if (typeof humanRel !== "string" || !humanRel.trim()) {
      throw new Error(`Missing separate human review approval (listening/visual/editorial) for ${job.jobId}`);
    }
    resolvedHumanPath = resolveContainedPath(bundleDir, humanRel, `human review approval for ${job.jobId}`);
    validateHumanApproval(job.videoPath, resolvedHumanPath, {
      expectedSha256: actualSha256,
      label: job.jobId,
    });
  }

  return {
    resolvedApprovalReportPath: reportPath,
    resolvedHumanApprovalPath: resolvedHumanPath,
    verifiedSha256: actualSha256,
  };
}

function validateChapters(job, bundleDir) {
  const chaptersPath = resolveContainedPath(bundleDir, job.chaptersPath, `chaptersPath for ${job.jobId}`);
  return validateChaptersFile(chaptersPath, job.videoPath, { label: job.jobId });
}

function validateLanguageShare(job, bundleDir) {
  const langPath = resolveContainedPath(bundleDir, job.languageSharePath, `languageSharePath for ${job.jobId}`);
  return validatePodcastLanguageReport(langPath, job.videoPath, {
    allowExperimental9010: false,
    label: job.jobId,
  });
}

export function revalidateJobBeforeDispatch(job, { requireHumanApproval = true } = {}) {
  if (!job || typeof job !== "object") {
    throw new Error("Cannot dispatch empty job");
  }
  if (!MANIFEST_KINDS.has(job.kind)) {
    throw new Error(`Unsupported job kind before dispatch: ${job.kind}`);
  }
  if (!job.approvalReportPath) {
    throw new Error(`Refusing live dispatch without QA approvalReportPath for ${job.jobId}`);
  }
  const expectedAssetType = inferAssetTypeFromJob(job);
  const { actualSha256 } = validateTechnicalApproval(job.videoPath, job.approvalReportPath, {
    expectedSha256: job.approvedSha256 ?? job.verifiedSha256 ?? null,
    expectedAssetType,
    expectedInputSha256: job.inputSha256 ?? null,
    label: job.jobId,
  });
  if (requireHumanApproval) {
    if (!job.humanApprovalPath) {
      throw new Error(`Refusing live dispatch without separate human review approval for ${job.jobId}`);
    }
    validateHumanApproval(job.videoPath, job.humanApprovalPath, {
      expectedSha256: actualSha256,
      label: job.jobId,
    });
  }
  if (job.kind === "yt_long" || job.kind === "fb_long") {
    if (!job.chaptersPath) {
      throw new Error(`Refusing live dispatch without chaptersPath for long-form job ${job.jobId}`);
    }
    validateChaptersFile(job.chaptersPath, job.videoPath, { label: job.jobId });
  }
  if (expectedAssetType === "podcast") {
    if (!job.languageSharePath) {
      throw new Error(`Refusing live dispatch without POD-01 languageSharePath for podcast job ${job.jobId}`);
    }
    validatePodcastLanguageReport(job.languageSharePath, job.videoPath, {
      allowExperimental9010: false,
      label: job.jobId,
    });
  }
  return { verifiedSha256: actualSha256 };
}

export function parseManifestJobs(
  manifest,
  bundleDir,
  date,
  { requireApproval = false, requireHumanApproval = false } = {}
) {
  if (!Array.isArray(manifest?.jobs) || manifest.jobs.length === 0) {
    throw new Error(`Expected a nonempty jobs array in ${bundleDir}/bundle_manifest.json`);
  }
  if (manifest?.allowMissingMedia === true && (requireApproval || requireHumanApproval)) {
    throw new Error(`Draft manifest with allowMissingMedia=true cannot pass strict approval (${bundleDir})`);
  }
  const ids = new Set();
  const counts = new Map();
  const bundleId = path.basename(bundleDir);
  return manifest.jobs.map((job) => {
    const { kind, publishAtISO, videoPath } = job ?? {};
    const config = MANIFEST_KINDS.get(kind);
    if (!config) throw new Error(`Unknown job kind ${kind} in ${bundleId}`);
    const [platform, max] = config;
    const prefix = `${date}:${kind}`;
    const jobId = job.jobId ?? (max === 1 ? prefix : `${prefix}_${job.slot}`);
    const idPattern = new RegExp(`^${prefix}${max === 1 ? "" : `_[1-${max}]`}$`);
    if (typeof jobId !== "string" || !idPattern.test(jobId)) throw new Error(`Invalid jobId ${jobId}`);
    if (ids.has(jobId)) throw new Error(`Duplicate jobId: ${jobId}`);
    ids.add(jobId);
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
    if ((counts.get("yt_long") ?? 0) + (counts.get("yt_short") ?? 0) > 3) {
      throw new Error(`At most 3 YouTube jobs per day are allowed (${date})`);
    }
    const timestamp = typeof publishAtISO === "string" && publishAtISO.match(IST_TIMESTAMP);
    const calendarDay = new Date(`${date}T00:00:00Z`);
    if (!timestamp || timestamp[1] !== date || !Number.isFinite(calendarDay.valueOf()) ||
        calendarDay.toISOString().slice(0, 10) !== date ||
        (kind === "yt_long" && publishAtISO.slice(11, 19) !== "17:00:00")) {
      throw new Error(`Invalid IST timestamp for ${jobId}: ${publishAtISO}`);
    }
    if (job.platform !== undefined && job.platform !== platform) throw new Error(`Invalid platform for ${jobId}`);
    if (typeof videoPath !== "string" || !videoPath.trim()) throw new Error(`Missing videoPath for ${jobId}`);
    const expectedDestination =
      kind === "meta_reel" ? "instagram" :
      (kind === "fb_reel" || kind === "fb_long") ? "facebook" :
      undefined;
    if (job.destination !== undefined && expectedDestination && job.destination !== expectedDestination) {
      throw new Error(`Invalid destination "${job.destination}" for ${jobId} (expected "${expectedDestination}")`);
    }
    const allowDryRunExternal = manifest?.allowMissingMedia === true && !requireApproval && !requireHumanApproval;
    const resolvedVideoPath = resolveContainedPath(bundleDir, videoPath, `videoPath for ${jobId}`, { allowDryRunExternal });
    const resolvedThumbPath = job.thumbnailPath
      ? resolveContainedPath(bundleDir, job.thumbnailPath, `thumbnailPath for ${jobId}`, { allowDryRunExternal })
      : null;
    const parsed = {
      ...job, jobId, bundleId, date, platform, timeIST: timestamp[2],
      videoPath: resolvedVideoPath,
      thumbnailPath: resolvedThumbPath,
      ...(expectedDestination ? { destination: expectedDestination } : {}),
    };
    validatePlatformCopy(parsed);
    const strictApproval = Boolean(
      requireApproval ||
      manifest.requireApproval === true ||
      Object.hasOwn(job, "approvedSha256") ||
      Object.hasOwn(job, "approvalReportPath") ||
      Object.hasOwn(manifest, "approvalReportPath")
    );
    if (strictApproval) {
      const approvalInfo = validateApproval(parsed, manifest, bundleDir, { requireHumanApproval });
      parsed.approvalReportPath = approvalInfo.resolvedApprovalReportPath;
      if (approvalInfo.resolvedHumanApprovalPath) {
        parsed.humanApprovalPath = approvalInfo.resolvedHumanApprovalPath;
      }
      parsed.verifiedSha256 = approvalInfo.verifiedSha256;
    } else if (requireHumanApproval) {
      throw new Error(`Human review approval requires strict technical QA approval for ${jobId}`);
    }
    if (Object.hasOwn(job, "chaptersPath") && job.chaptersPath) {
      validateChapters(parsed, bundleDir);
      parsed.chaptersPath = resolveContainedPath(bundleDir, job.chaptersPath, `chaptersPath for ${jobId}`);
    } else if (strictApproval && (kind === "yt_long" || kind === "fb_long")) {
      throw new Error(`Missing required chaptersPath for strict long-form job ${jobId}`);
    }
    const inferredType = inferAssetTypeFromJob(parsed);
    if (Object.hasOwn(job, "languageSharePath") && job.languageSharePath) {
      validateLanguageShare(parsed, bundleDir);
      parsed.languageSharePath = resolveContainedPath(bundleDir, job.languageSharePath, `languageSharePath for ${jobId}`);
    } else if (strictApproval && inferredType === "podcast") {
      throw new Error(`Missing required POD-01 languageSharePath for strict podcast job ${jobId}`);
    }
    return parsed;
  });
}

function cleanLines(text) {
  return text.replace(/\r\n/g, "\n").trim();
}

function normalizePodcastCaption(raw, hashtags) {
  let out = raw
    .replace(/\s*\/\s+\/\s*/g, "\n\n")
    .replace(/\s+\/\s+/g, "\n")
    .trim();
  if (hashtags && !out.includes("#LeseLaut")) {
    out = `${out}\n\n${hashtags}`;
  }
  return out;
}

function parseUploadInstructions(filePath) {
  const result = { related: "", manychat: "", fbUrl: "", longTitleSummary: "" };
  if (!fs.existsSync(filePath)) return result;
  const txt = fs.readFileSync(filePath, "utf8");
  const relMatch = txt.match(/-\s*YT Related Video Link:\s*(.+)/);
  if (relMatch) result.related = relMatch[1].trim();
  const mcMatch = txt.match(/-\s*IG ManyChat Keyword:\s*(.+)/);
  if (mcMatch) result.manychat = mcMatch[1].trim();
  const fbMatch = txt.match(/-\s*FB First Comment URL:\s*(.+)/);
  if (fbMatch) result.fbUrl = fbMatch[1].trim();
  const longMatch = txt.match(/1\.\s*LONG-FORM\s*\([^)]+\):\s*\n\s*(.+)/);
  if (longMatch) result.longTitleSummary = longMatch[1].trim();
  return result;
}

const SECTION_BOUNDARIES = [
  /^TITLE\b/i,
  /^DESCRIPTION\b/i,
  /^PINNED COMMENT\b/i,
  /^TAGS\b/i,
  /^UPLOAD SETTINGS\b/i,
  /^FACEBOOK NATIVE UPLOAD\b/i,
  /^SHORTS\s*&\s*REELS\b/i,
  /^={5,}/,
];

function extractSection(lines, startRe, endRes = SECTION_BOUNDARIES) {
  const startIdx = lines.findIndex((l) => startRe.test(l.trim()));
  if (startIdx === -1) return "";
  const out = [];
  for (let i = startIdx + 1; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (endRes.some((re) => re.test(trimmed))) break;
    out.push(lines[i]);
  }
  return out.join("\n").trim();
}

function parseLongUploadText(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw.replace(/\r\n/g, "\n").split("\n");

  const title = extractSection(lines, /^TITLE\b/i).split("\n")[0]?.trim() || "";
  const description = extractSection(lines, /^DESCRIPTION\b/i);
  const pinnedComment = extractSection(lines, /^PINNED COMMENT\b/i);
  const tagsRaw = extractSection(lines, /^TAGS\b/i);
  let tags = tagsRaw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  if (tags.length < 5) {
    const hashTags = [...description.matchAll(/#([A-Za-z0-9ÄÖÜäöüß]+)/g)].map((m) =>
      m[1].replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()
    );
    const fallback = [
      "learn german",
      "german a1",
      "german for beginners",
      "deutsch lernen",
      "leselaut",
      ...hashTags,
    ];
    tags = [...new Set([...tags, ...fallback])];
  }

  const settingsBlock = extractSection(lines, /^UPLOAD SETTINGS\b/i);
  const playlistMatch = settingsBlock.match(/-\s*Playlist:[ \t]*([^\n]+)/i);
  let playlist = playlistMatch ? playlistMatch[1].trim() : "";
  playlist = playlist.replace(/\s*\(Official YouTube Course[^)]*\)/i, "").trim();
  if (!playlist && /\bA1\b|\bEp\s*\d+/i.test(title)) {
    playlist = "Learn German A1 Complete Course";
  }

  const notifyLine = settingsBlock.match(/-\s*Distribution\s*\/\s*Notify subscribers:[ \t]*([^\n]+)/i)?.[1] || "";
  const notifySubscribers =
    /\bCHECKED\b/i.test(notifyLine) && !/\bUNCHECKED\b|\bOFF\b|\bNO\b/i.test(notifyLine);

  const fbBlock = extractSection(lines, /^FACEBOOK NATIVE UPLOAD\b/i);
  const fbTitle = fbBlock.match(/-\s*Title:[ \t]*([^\n]+)/i)?.[1]?.trim() || title;
  const fbPostCopy = fbBlock.match(/-\s*Post Copy:[ \t]*([^\n]+)/i)?.[1]?.trim() || "";
  const fbFirstComment = fbBlock.match(/-\s*FIRST COMMENT[^:]*:[ \t]*([^\n]+)/i)?.[1]?.trim() || "";

  return {
    title,
    description,
    pinnedComment,
    tags,
    playlist,
    notifySubscribers,
    category: "Education",
    fbTitle,
    fbPostCopy,
    fbFirstComment,
  };
}

function parseShortFromStandardFormat(txt, ytShortFilename, igReelFilename) {
  const normalized = txt.replace(/\r\n/g, "\n");
  const blocks = normalized.split(/(?=^--- .+? ---$)/m);
  const block = blocks.find(
    (b) => b.includes(ytShortFilename) || (igReelFilename && b.includes(igReelFilename))
  );
  if (!block) return null;

  const ytHeader = block.match(/\[YouTube Short[^\]]*Related Video:\s*([^\]|]+)\]/i);
  const relatedVideo = ytHeader ? ytHeader[1].trim() : "";

  const ytSectionMatch = block.match(
    /\[YouTube Short[^\]]*\]([\s\S]*?)(?=\[Instagram & Facebook Reel|\n--- |$)/i
  );
  const ytSection = ytSectionMatch ? ytSectionMatch[1] : "";
  const ytTitle = ytSection.match(/^Title:\s*(.+)$/m)?.[1]?.trim() || "";
  const ytDescMatch = ytSection.match(/^Description:\s*\n([\s\S]*)$/m);
  const ytDescription = ytDescMatch ? ytDescMatch[1].trim() : "";

  const igSectionMatch = block.match(/\[Instagram & Facebook Reel[^\]]*\]([\s\S]*?)(?=\n--- |$)/i);
  const igSection = igSectionMatch ? igSectionMatch[1] : "";
  const igLines = igSection.split("\n");
  const capStart = igLines.findIndex((l) => /^Caption:\s*$/.test(l.trim()));
  let igCaption = "";
  if (capStart !== -1) {
    const capBuf = [];
    for (let i = capStart + 1; i < igLines.length; i++) {
      if (/^(ManyChat Keyword:|Facebook First Comment:|--- )/.test(igLines[i].trim())) break;
      capBuf.push(igLines[i]);
    }
    igCaption = capBuf.join("\n").trim();
  }
  const manychatKeyword = igSection.match(/^ManyChat Keyword:\s*(.+)$/m)?.[1]?.trim() || "";
  const fbFirstComment = igSection.match(/^Facebook First Comment:\s*(.+)$/m)?.[1]?.trim() || "";

  return {
    ytTitle,
    ytDescription,
    relatedVideo,
    igCaption,
    manychatKeyword,
    fbFirstComment,
  };
}

function parseShortFromPodcastFormat(txt, ytShortFilename, igReelFilename, fallbackFbUrl) {
  const normalized = txt.replace(/\r\n/g, "\n");
  const hashtags = normalized.match(/^Hashtags:\s*(.+)$/m)?.[1]?.trim() || "";
  const blocks = normalized.split(/(?=^\d+\)\s+YT File:)/m);
  const block = blocks.find(
    (b) => b.includes(ytShortFilename) || (igReelFilename && b.includes(igReelFilename))
  );
  if (!block) return null;

  const ytTitle = block.match(/^\s*YT Title:\s*(.+)$/m)?.[1]?.trim() || "";
  let ytDescription = block.match(/^\s*YT Caption:\s*(.+)$/m)?.[1]?.trim() || "";
  if (hashtags && !ytDescription.includes("#LeseLaut")) {
    ytDescription = `${ytDescription}\n\n${hashtags}`;
  }
  const ytRelatedRaw = block.match(/^\s*YT Related:\s*(.+)$/m)?.[1]?.trim() || "";
  const relatedVideo = ytRelatedRaw.replace(/\s*\(ALWAYS link[^)]*\)/i, "").trim();
  const manychatKeyword = block.match(/^\s*IG Keyword:\s*(.+)$/m)?.[1]?.trim() || "";
  const igCaptionRaw = block.match(/^\s*IG Caption:\s*(.+)$/m)?.[1]?.trim() || "";
  const igCaption = normalizePodcastCaption(igCaptionRaw, hashtags);
  const fbFirstComment = fallbackFbUrl
    ? `Practice this episode free (interactive phrases, transcript & quiz) 👉 ${fallbackFbUrl}`
    : "";

  return {
    ytTitle,
    ytDescription,
    relatedVideo,
    igCaption,
    manychatKeyword,
    fbFirstComment,
  };
}

function parseShortFromCompactFormat(txt, ytShortFilename, fallbackFbUrl) {
  const stem = ytShortFilename.replace(/\.mp4$/i, "");
  const lines = txt.replace(/\r\n/g, "\n").split("\n");
  const line = lines.find((l) => l.includes(stem));
  if (!line) return null;
  const m = line.match(/\):\s*([^|]+)(?:\|\s*ManyChat:\s*([^|]+))?(?:\|\s*FB 1st comment:\s*(.+))?/i);
  if (!m) return null;
  const hook = m[1].trim();
  const manychatKeyword = (m[2] || "A1").trim();
  const fbUrl = (m[3] || fallbackFbUrl || "https://leselaut.com").trim();
  const epTitle = txt.match(/^TITLE:\s*(.+)$/m)?.[1]?.trim() || "";
  const ytTitle = `${hook} #shorts #learngerman`;
  const ytDescription = `${hook}\n\nPractice free with audio flashcards & exercises on leselaut.com!\n\n#LearnGerman #GermanA1 #LeseLaut #Shorts`;
  const igCaption = `${hook}\n\nComment "${manychatKeyword}" and we'll send you the free German A1 study pack!\n\n#LearnGerman #GermanA1 #DeutschLernen #LeseLaut`;
  const fbFirstComment = `Free study pack, flashcards & interactive exercises 👉 ${fbUrl}`;
  return {
    ytTitle,
    ytDescription,
    relatedVideo: epTitle,
    igCaption,
    manychatKeyword,
    fbFirstComment,
  };
}

function parseShortMetadata(bundleDir, files, ytShortFilename, igReelFilename, instructions) {
  const captionCandidates = [
    ...files.filter((f) => f === "QUIZ_SHORTS_CAPTIONS.txt"),
    ...files.filter((f) => f.endsWith("_shorts_captions.txt")),
    ...files.filter((f) => f.endsWith("_upload_text.txt")),
  ];
  const ytStem = ytShortFilename.replace(/\.mp4$/i, "");

  for (const filename of captionCandidates) {
    const fullPath = path.join(bundleDir, filename);
    const txt = fs.readFileSync(fullPath, "utf8");
    if (
      !txt.includes(ytShortFilename) &&
      !txt.includes(ytStem) &&
      !(igReelFilename && txt.includes(igReelFilename))
    ) {
      continue;
    }
    const parsed = filename.endsWith("_shorts_captions.txt")
      ? parseShortFromPodcastFormat(txt, ytShortFilename, igReelFilename, instructions.fbUrl)
      : (parseShortFromStandardFormat(txt, ytShortFilename, igReelFilename) ||
         parseShortFromCompactFormat(txt, ytShortFilename, instructions.fbUrl));
    if (parsed && parsed.ytTitle && parsed.igCaption) {
      return {
        ...parsed,
        sourceFile: fullPath,
        relatedVideo: parsed.relatedVideo || instructions.related,
        manychatKeyword: parsed.manychatKeyword || instructions.manychat,
        fbFirstComment:
          parsed.fbFirstComment ||
          (instructions.fbUrl ? `Free study pack & flashcards 👉 ${instructions.fbUrl}` : ""),
      };
    }
  }

  throw new Error(
    `Could not parse short/reel metadata for ${ytShortFilename} in ${bundleDir}`
  );
}

export function parseBundleDir(
  bundleDir,
  { requireApproval = false, requireHumanApproval = false } = {}
) {
  const folderName = path.basename(bundleDir);
  const m = folderName.match(FOLDER_RE);
  if (!m) return null;
  const [, date, day, weekday] = m;
  const files = fs.readdirSync(bundleDir).sort();
  const instructions = parseUploadInstructions(path.join(bundleDir, "UPLOAD_INSTRUCTIONS.txt"));
  if (files.includes("bundle_manifest.json")) {
    const manifest = JSON.parse(fs.readFileSync(path.join(bundleDir, "bundle_manifest.json"), "utf8"));
    return {
      bundleId: folderName, date, day, weekday, dir: bundleDir,
      related: instructions.related, manychat: instructions.manychat, fbUrl: instructions.fbUrl,
      jobs: parseManifestJobs(manifest, bundleDir, date, { requireApproval, requireHumanApproval }),
    };
  }
  if (requireApproval || requireHumanApproval) {
    throw new Error(`Legacy text bundle ${folderName} lacks bundle_manifest.json with QA approval hashes`);
  }

  const mp4s = files.filter((f) => f.endsWith(".mp4"));
  const igReelFile = mp4s.find((f) => f.endsWith("_IG.mp4")) || null;
  const thumbFile = files.find((f) => /_thumbnail\.(png|jpg|jpeg)$/i.test(f)) || null;

  let longVideoFile = null;
  if (thumbFile) {
    const stem = thumbFile.replace(/_thumbnail\.(png|jpg|jpeg)$/i, "");
    longVideoFile = mp4s.find((f) => f === `${stem}.mp4`) || null;
  }
  if (!longVideoFile) {
    // Fallback if thumbnail was missing: detect long-form MP4 by excluding _IG, _sN_, and Quiz shorts
    longVideoFile =
      mp4s.find((f) => !f.endsWith("_IG.mp4") && !/_s\d+_/.test(f) && !/Quiz/i.test(f)) || null;
  }
  const ytShortFile =
    mp4s.find((f) => f !== igReelFile && f !== longVideoFile) || null;

  const jobs = [];

  if (longVideoFile) {
    const uploadTxt = files.find((f) => f.endsWith("_upload_text.txt"));
    if (!uploadTxt) {
      throw new Error(`Long-form video ${longVideoFile} found without *_upload_text.txt in ${folderName}`);
    }
    const meta = parseLongUploadText(path.join(bundleDir, uploadTxt));
    if (!meta.title || !meta.description) {
      throw new Error(`Missing title or description in ${path.join(bundleDir, uploadTxt)}`);
    }

    jobs.push({
      jobId: `${date}:yt_long`,
      platform: "youtube",
      kind: "yt_long",
      bundleId: folderName,
      date,
      timeIST: "17:00",
      publishAtISO: `${date}T17:00:00+05:30`,
      videoPath: path.join(bundleDir, longVideoFile),
      thumbnailPath: thumbFile ? path.join(bundleDir, thumbFile) : null,
      title: meta.title,
      description: meta.description,
      tags: meta.tags,
      playlist: meta.playlist,
      notifySubscribers: meta.notifySubscribers,
      category: meta.category,
      pinnedComment: meta.pinnedComment,
    });

    jobs.push({
      jobId: `${date}:fb_long`,
      platform: "meta",
      kind: "fb_long",
      bundleId: folderName,
      date,
      timeIST: "18:00",
      publishAtISO: `${date}T18:00:00+05:30`,
      videoPath: path.join(bundleDir, longVideoFile),
      thumbnailPath: thumbFile ? path.join(bundleDir, thumbFile) : null,
      title: meta.fbTitle,
      caption: meta.fbPostCopy || meta.title,
      fbFirstComment: meta.fbFirstComment || (instructions.fbUrl ? `Free study pack 👉 ${instructions.fbUrl}` : ""),
    });
  }

  if (ytShortFile || igReelFile) {
    const shortMeta = parseShortMetadata(
      bundleDir,
      files,
      ytShortFile || igReelFile.replace(/_IG\.mp4$/, ".mp4"),
      igReelFile,
      instructions
    );

    if (ytShortFile) {
      jobs.push({
        jobId: `${date}:yt_short`,
        platform: "youtube",
        kind: "yt_short",
        bundleId: folderName,
        date,
        timeIST: "19:30",
        publishAtISO: `${date}T19:30:00+05:30`,
        videoPath: path.join(bundleDir, ytShortFile),
        title: shortMeta.ytTitle,
        description: shortMeta.ytDescription,
        relatedVideoQuery: shortMeta.relatedVideo,
        pinnedComment: instructions.fbUrl
          ? `Free study pack & interactive flashcards 👇\n${instructions.fbUrl}`
          : "",
      });
    }

    if (igReelFile) {
      jobs.push({
        jobId: `${date}:meta_reel`,
        platform: "meta",
        kind: "meta_reel",
        bundleId: folderName,
        date,
        timeIST: "20:00",
        publishAtISO: `${date}T20:00:00+05:30`,
        videoPath: path.join(bundleDir, igReelFile),
        caption: cleanLines(shortMeta.igCaption),
        manychatKeyword: shortMeta.manychatKeyword,
        fbFirstComment: shortMeta.fbFirstComment,
      });
    }
  }

  for (const job of jobs) validatePlatformCopy(job, job.kind === "meta_reel");
  return {
    bundleId: folderName,
    date,
    day,
    weekday,
    dir: bundleDir,
    related: instructions.related,
    manychat: instructions.manychat,
    fbUrl: instructions.fbUrl,
    jobs,
  };
}

export function loadAllBundles({
  bundlesRoot = BUNDLES_ROOT,
  onlyDate = null,
  requireApproval = false,
  requireHumanApproval = false,
} = {}) {
  if (!fs.existsSync(bundlesRoot)) {
    throw new Error(`Daily bundles directory not found: ${bundlesRoot}`);
  }
  const entries = fs
    .readdirSync(bundlesRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory() && FOLDER_RE.test(d.name))
    .sort((a, b) => a.name.localeCompare(b.name));

  const bundles = [];
  const ids = new Set();
  const youtubeByDate = new Map();
  for (const entry of entries) {
    if (onlyDate && !entry.name.startsWith(`${onlyDate}_`)) continue;
    const parsed = parseBundleDir(path.join(bundlesRoot, entry.name), {
      requireApproval,
      requireHumanApproval,
    });
    if (!parsed) continue;
    for (const job of parsed.jobs) {
      if (ids.has(job.jobId)) throw new Error(`Duplicate jobId: ${job.jobId}`);
      ids.add(job.jobId);
      if (job.platform === "youtube") {
        const total = (youtubeByDate.get(parsed.date) ?? 0) + 1;
        if (total > 3) throw new Error(`At most 3 YouTube jobs per day are allowed (${parsed.date})`);
        youtubeByDate.set(parsed.date, total);
      }
    }
    bundles.push(parsed);
  }
  return bundles;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const onlyDate = process.argv.includes("--date")
    ? process.argv[process.argv.indexOf("--date") + 1]
    : null;
  const bundles = loadAllBundles({ onlyDate });
  let totalJobs = 0;
  for (const b of bundles) {
    console.log(`\n=== ${b.bundleId} (${b.jobs.length} jobs) ===`);
    for (const j of b.jobs) {
      totalJobs++;
      const file = path.basename(j.videoPath);
      const summary = j.title || (j.caption || "").split("\n")[0];
      console.log(`  [${j.kind.padEnd(9)}] ${j.publishAtISO} | ${file} | ${summary.slice(0, 72)}`);
      if (j.kind === "yt_long") {
        console.log(`              playlist="${j.playlist || ""}" tags=${j.tags?.length ?? 0} thumb=${j.thumbnailPath ? "yes" : "no"} pinned=${j.pinnedComment ? "yes" : "no"}`);
      } else if (j.kind === "yt_short") {
        console.log(`              related="${j.relatedVideoQuery}"`);
      } else if (j.kind === "fb_long" || j.kind === "fb_reel") {
        console.log(`              fbFirstComment="${(j.fbFirstComment || "").slice(0, 70)}"`);
      } else if (j.kind === "meta_reel") {
        console.log(`              manychat="${j.manychatKeyword || ""}" fbFirstComment="${(j.fbFirstComment || "").slice(0, 70)}"`);
      }
    }
  }
  console.log(`\nParsed ${bundles.length} bundles -> ${totalJobs} platform jobs with zero errors.`);
}
