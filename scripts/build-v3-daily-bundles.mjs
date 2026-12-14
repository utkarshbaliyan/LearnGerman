#!/usr/bin/env node
/**
 * Builds Plan v3 multi-slot daily bundles (bundle_manifest.json) under:
 *   youtube-course/ready-to-post/daily-bundles-v3/<YYYY-MM-DD>_Day<NN>_<Weekday>/
 *
 * Supports BOTH CSV schemas:
 *   1. Explicit timed-MP4 columns (e.g. YT_Long_1700_IST, YT_Short_1230_IST,
 *      Meta_Reel_2000_IST, FB_Reel_2030_IST) with relative/absolute .mp4 paths.
 *   2. Canonical LeseLaut_Reconciled_Calendar_v3.csv columns
 *      (YT_Long_1700_IST, Short_Morning_0930_IST, Short_Midday_1230_1500_IST,
 *      Short_Evening_1930YT_2000IG_IST, FB_Native_1300_2030_IST), auto-resolving
 *      episode codes (E02, M1, A1-P01, 100D01, GD01, WORT01, MOCK01...) to canonical
 *      promoted ready-to-post MP4 paths.
 *
 * Safety invariants:
 *   - --allow-missing-media is ONLY permitted with --dry-run (never writes manifests).
 *   - Never falls back to samples_v3 when building real/live bundles.
 *   - Real bundle writes enforce strict technical QA approval (Gate v2.2) and embed
 *     approvedSha256 + approvalReportPath (+ humanApprovalPath when present).
 */
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { parseManifestJobs, ROOT, sha256File, V3_BUNDLES_ROOT } from "./autopublish/parse-bundles.mjs";

const { values } = parseArgs({
  options: {
    calendar: { type: "string", default: path.join(ROOT, "youtube-course/plans/LeseLaut_Reconciled_Calendar_v3.csv") },
    output: { type: "string", default: V3_BUNDLES_ROOT },
    "ready-root": { type: "string", default: path.join(ROOT, "youtube-course/ready-to-post") },
    "episodes-json-dir": { type: "string", default: path.join(ROOT, "youtube-course/production/episodes_json") },
    "dry-run": { type: "boolean" },
    "allow-missing-media": { type: "boolean" },
    "require-approval": { type: "boolean" },
    "require-human-approval": { type: "boolean" },
    "max-days": { type: "string" },
  },
});

if (values["allow-missing-media"] && !values["dry-run"]) {
  throw new Error("--allow-missing-media is planning-only and requires --dry-run; refusing to write live manifests without verified media");
}

const calendar = path.resolve(values.calendar);
const output = path.resolve(values.output);
const readyRoot = path.resolve(values["ready-root"]);
const episodesJsonDir = path.resolve(values["episodes-json-dir"]);
const allowMissing = Boolean(values["allow-missing-media"]);
const strictApproval = !allowMissing && (Boolean(values["require-approval"]) || !values["dry-run"]);
const strictHumanApproval = !allowMissing && Boolean(values["require-human-approval"]);

const maxDays = values["max-days"] ? Number(values["max-days"]) : null;
if (maxDays !== null && (!Number.isInteger(maxDays) || maxDays < 1)) {
  throw new Error(`Invalid --max-days value: ${values["max-days"]}`);
}

function readCsv(csv) {
  const rows = [];
  let row = [];
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/y;
  csv = csv.replace(/^\uFEFF/, "");
  while (field.lastIndex < csv.length) {
    const offset = field.lastIndex;
    const match = field.exec(csv);
    if (!match) throw new Error(`Invalid CSV field at offset ${offset}`);
    const [, quoted, plain, separator] = match;
    row.push(quoted === undefined ? plain.trim() : quoted.replace(/""/g, '"').trim());
    if (separator !== ",") {
      if (row.some(Boolean)) rows.push(row);
      row = [];
    } else if (field.lastIndex === csv.length) {
      rows.push([...row, ""]);
    }
  }
  return rows;
}

function loadShortsJsonFilenames() {
  const map = new Map();
  if (!fs.existsSync(episodesJsonDir)) return map;
  const promotedRoot = path.join(readyRoot, "v3-launch-verticals");
  for (const name of fs.readdirSync(episodesJsonDir)) {
    if (!name.endsWith(".json")) continue;
    try {
      const spec = JSON.parse(fs.readFileSync(path.join(episodesJsonDir, name), "utf8"));
      if (spec.ep_id && spec.filename) {
        map.set(spec.ep_id.toUpperCase(), path.join(promotedRoot, spec.filename));
      }
    } catch {
      // ignore malformed scratch json
    }
  }
  return map;
}

const shortsFilenameMap = loadShortsJsonFilenames();

function findApprovalReport(absVideoPath, code) {
  if (allowMissing) return null;
  const dir = path.dirname(absVideoPath);
  const stem = path.basename(absVideoPath, path.extname(absVideoPath));
  const candidates = [
    ...(code ? [path.join(dir, `${code}_QA_GATE_REPORT.json`)] : []),
    path.join(dir, `${stem}_QA_GATE_REPORT.json`),
    path.join(dir, "QA_GATE_v22_REPORT.json"),
    path.join(dir, "QA_GATE_v21_REPORT.json"),
    path.join(dir, "QA_GATE_REPORT.json"),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function findHumanApproval(absVideoPath, code) {
  if (allowMissing) return null;
  const dir = path.dirname(absVideoPath);
  const stem = path.basename(absVideoPath, path.extname(absVideoPath));
  const candidates = [
    ...(code ? [path.join(dir, `${code}_HUMAN_APPROVAL.json`)] : []),
    path.join(dir, `${stem}_HUMAN_APPROVAL.json`),
    path.join(dir, "HUMAN_APPROVAL.json"),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function findChaptersFile(absVideoPath, code) {
  if (allowMissing) return null;
  const dir = path.dirname(absVideoPath);
  const stem = path.basename(absVideoPath, path.extname(absVideoPath));
  const candidates = [
    path.join(dir, `${stem}_chapters.json`),
    ...(code ? [path.join(dir, `${code}_chapters.json`)] : []),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function findLanguageShareFile(absVideoPath, code) {
  if (allowMissing) return null;
  const dir = path.dirname(absVideoPath);
  const stem = path.basename(absVideoPath, path.extname(absVideoPath));
  const candidates = [
    path.join(dir, `${stem}_language_share.json`),
    ...(code ? [path.join(dir, `${code}_language_share.json`)] : []),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

function resolveEpisodeMedia(cell, isLong) {
  const clean = cell.trim();
  if (/\.mp4$/i.test(clean)) return path.resolve(path.dirname(calendar), clean);
  const code = clean.split(/[:\s(]/)[0].trim().toUpperCase();
  if (isLong) {
    const podMatch = code.match(/^(A1|A2|B1)-P(\d{2})$/);
    if (podMatch) {
      return path.join(readyRoot, `podcasts/Podcast_${code}/LeseLaut_${code}.mp4`);
    }
    const epMatch = code.match(/^E(\d{2})$/);
    if (epMatch) {
      return path.join(readyRoot, `a1-course/${code}_v2/LeseLaut_A1_${code}_v2.mp4`);
    }
    const modMatch = code.match(/^M(\d+)$/);
    if (modMatch) {
      return path.join(readyRoot, `a1-course/${code}_v2/LeseLaut_A1_${code}_v2.mp4`);
    }
    return path.join(readyRoot, `a1-course/${code}/LeseLaut_A1_${code}.mp4`);
  }
  if (shortsFilenameMap.has(code)) return shortsFilenameMap.get(code);
  return path.join(readyRoot, `v3-launch-verticals/${code}.mp4`);
}

function checkAndRelativize(bundleDir, absPath) {
  if (!allowMissing && !fs.statSync(absPath, { throwIfNoEntry: false })?.isFile()) {
    throw new Error(`Missing media: ${absPath}`);
  }
  return path.relative(bundleDir, absPath);
}

function approvalFieldsFor(bundleDir, absVideoPath, code) {
  if (allowMissing) return {};
  const approval = findApprovalReport(absVideoPath, code);
  const human = findHumanApproval(absVideoPath, code);
  const fields = {};
  if (fs.statSync(absVideoPath, { throwIfNoEntry: false })?.isFile()) {
    fields.approvedSha256 = sha256File(absVideoPath);
  }
  if (approval) {
    fields.approvalReportPath = path.relative(bundleDir, approval);
    try {
      const parsedRep = JSON.parse(fs.readFileSync(approval, "utf8"));
      const recs = Array.isArray(parsedRep) ? parsedRep : [parsedRep];
      const match = recs.find((r) => r && r.name === path.basename(absVideoPath));
      if (match && typeof match.input_sha256 === "string" && /^[0-9a-f]{64}$/.test(match.input_sha256)) {
        fields.inputSha256 = match.input_sha256;
      }
    } catch {
      // Malformed report will fail closed in parseManifestJobs
    }
  }
  if (human) {
    fields.humanApprovalPath = path.relative(bundleDir, human);
  }
  return fields;
}

function keywordForCode(code, keywordsList) {
  const upper = code.toUpperCase();
  const dayMatch = upper.match(/^100D(\d{2})$/);
  const wanted = dayMatch ? `DAY${dayMatch[1]}` : upper;
  return keywordsList.find((k) => k.toUpperCase() === wanted) || wanted;
}

const [headers = [], ...rows] = readCsv(fs.readFileSync(calendar, "utf8"));
const explicitSlots = headers
  .flatMap((header) => {
    const match = header.match(/^(yt_long|fb_long|yt_short|meta_reel|ig_reel|fb_reel)_(\d{2})(\d{2})_IST$/i);
    if (!match) return [];
    const kind = match[1].toLowerCase().replace(/^ig_reel$/, "meta_reel");
    return [{ header, kind, time: `${match[2]}:${match[3]}` }];
  })
  .sort((a, b) => a.time.localeCompare(b.time));

const isReconciledV3Schema =
  headers.includes("Short_Evening_1930YT_2000IG_IST") && headers.includes("FB_Native_1300_2030_IST");

if (
  new Set(headers).size !== headers.length ||
  !headers.includes("Date") ||
  (!explicitSlots.length && !isReconciledV3Schema) ||
  !rows.length
) {
  throw new Error("Expected unique headers, Date, timed slot columns (or Plan v3 reconciled columns) and at least one row");
}

const dates = new Set();
const selectedRows = maxDays ? rows.slice(0, maxDays) : rows;
const manifests = selectedRows.map((cells, index) => {
  if (cells.length !== headers.length) throw new Error(`Unexpected column count in calendar record ${index + 2}`);
  const row = Object.fromEntries(headers.map((header, column) => [header, cells[column]]));
  const date = row.Date;
  const day = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(day.valueOf()) || day.toISOString().slice(0, 10) !== date) {
    throw new Error(`Invalid calendar date: ${date}`);
  }
  if (dates.has(date)) throw new Error(`Duplicate calendar date: ${date}`);
  dates.add(date);
  const weekday = day.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
  const bundleDir = path.join(output, `${date}_Day${String(index + 1).padStart(2, "0")}_${weekday}`);
  const slots = new Map();
  const nextSlot = (kind) => {
    const s = (slots.get(kind) ?? 0) + 1;
    slots.set(kind, s);
    return s;
  };
  const destination = row.Primary_Destination || "https://leselaut.com/";
  const keywordsList = (row.IG_Keywords || row.IG_Keyword || "")
    .split("|")
    .map((k) => k.trim())
    .filter(Boolean);

  let jobs = [];

  if (isReconciledV3Schema) {
    const pushShortPair = (cell, ytTime, igTime) => {
      if (!cell || cell === "-") return;
      const code = cell.split(/[:\s(]/)[0].trim().toUpperCase();
      const title = cell.replace(/\s*\(\d{2}:\d{2}\)\s*$/, "").trim();
      const kw = keywordForCode(code, keywordsList);
      const absVideo = resolveEpisodeMedia(cell, false);
      const videoPath = checkAndRelativize(bundleDir, absVideo);
      const approvalFields = approvalFieldsFor(bundleDir, absVideo, code);
      jobs.push({
        kind: "yt_short",
        slot: nextSlot("yt_short"),
        publishAtISO: `${date}T${ytTime}:00+05:30`,
        videoPath,
        ...approvalFields,
        title: `${title} #shorts #learngerman`.slice(0, 100),
        description: `${title}\n\nFree interactive German practice on ${destination}\n\n#LearnGerman #GermanA1 #LeseLaut #Shorts`,
        relatedVideoQuery: row.YT_Related_Video || "",
        pinnedComment: `Free interactive German practice 👉 ${destination}`,
      });
      jobs.push({
        kind: "meta_reel",
        destination: "instagram",
        slot: nextSlot("meta_reel"),
        publishAtISO: `${date}T${igTime}:00+05:30`,
        videoPath,
        ...approvalFields,
        title,
        caption: `${title}\n\nComment "${kw}" for the free German practice pack on leselaut.com!\n\n#LearnGerman #GermanA1 #DeutschLernen #LeseLaut`,
        manychatKeyword: kw,
      });
    };

    // 1. Morning Short (Phase 2: 09:30 IST)
    pushShortPair(row.Short_Morning_0930_IST, "09:30", "09:30");

    // 2. Midday Short (12:30 or explicit (15:00) IST)
    const midday = row.Short_Midday_1230_1500_IST;
    if (midday && midday !== "-") {
      const mTime = midday.match(/\((\d{2}:\d{2})\)/)?.[1] || "12:30";
      pushShortPair(midday, mTime, mTime);
    }

    // 3. Long-Form YouTube (17:00 IST on Tue/Thu/Sat)
    if (row.YT_Long_1700_IST && row.YT_Long_1700_IST !== "-") {
      const title = row.YT_Long_1700_IST.trim();
      const code = title.split(/[:\s(]/)[0].trim().toUpperCase();
      const isPodcast = /^(A1|A2|B1)-P\d{2}$/.test(code);
      const absVideo = resolveEpisodeMedia(title, true);
      const videoPath = checkAndRelativize(bundleDir, absVideo);
      const approvalFields = approvalFieldsFor(bundleDir, absVideo, code);
      const chapters = findChaptersFile(absVideo, code);
      const langReport = isPodcast ? findLanguageShareFile(absVideo, code) : null;
      if (strictApproval && !chapters) {
        throw new Error(`Missing chapters file for long-form episode ${code} (${absVideo})`);
      }
      if (strictApproval && isPodcast && !langReport) {
        throw new Error(`Missing POD-01 language share report for podcast ${code} (${absVideo})`);
      }
      jobs.push({
        kind: "yt_long",
        contentKind: isPodcast ? "podcast" : "course",
        publishAtISO: `${date}T17:00:00+05:30`,
        videoPath,
        ...approvalFields,
        ...(chapters ? { chaptersPath: path.relative(bundleDir, chapters) } : {}),
        ...(langReport ? { languageSharePath: path.relative(bundleDir, langReport) } : {}),
        title: title.slice(0, 100),
        description: `${title}\n\nPractice free on ${destination}\n\n#LearnGerman #GermanA1 #LeseLaut`,
        tags: ["learn german", "german a1", "deutsch lernen", "leselaut", "german story"],
        pinnedComment: `Free interactive flashcards, transcript & exercises 👉 ${destination}`,
      });
    }

    // 4. Evening Anchor Short/Reel (19:30 YT / 20:00 IG)
    pushShortPair(row.Short_Evening_1930YT_2000IG_IST, "19:30", "20:00");

    // 5. Native Facebook Reels (separate Meta Business Suite upload, URL strictly in 1st comment)
    const fbRaw = row.FB_Native_1300_2030_IST || "";
    for (const part of fbRaw.split("|").map((s) => s.trim()).filter((s) => s && s !== "-")) {
      const time = part.match(/\((\d{2}:\d{2})\)/)?.[1] || "20:30";
      const code = part.split(/[\s(]/)[0].trim().toUpperCase();
      const absVideo = resolveEpisodeMedia(code, false);
      const videoPath = checkAndRelativize(bundleDir, absVideo);
      const approvalFields = approvalFieldsFor(bundleDir, absVideo, code);
      jobs.push({
        kind: "fb_reel",
        destination: "facebook",
        slot: nextSlot("fb_reel"),
        publishAtISO: `${date}T${time}:00+05:30`,
        videoPath,
        ...approvalFields,
        title: `${code} — Learn German A1`,
        caption: `${code} — Learn German A1 in under 54 seconds! Send this to a friend preparing for Goethe A1 or moving to Germany.\n\n#LearnGerman #GermanA1 #DeutschLernen #LeseLaut`,
        fbFirstComment: `Free German practice, audio flashcards & exercises 👉 ${destination}`,
      });
    }
  } else {
    jobs = explicitSlots
      .filter(({ header }) => row[header])
      .map(({ header, kind, time }) => {
        const video = row[header];
        if (!/\.mp4$/i.test(video)) throw new Error(`Expected an MP4 path in ${date} ${header}`);
        const absVideo = path.resolve(path.dirname(calendar), video);
        const title = row[`${header}_Title`] || path.basename(video, path.extname(video)).replaceAll("_", " ");
        const approvalFields = approvalFieldsFor(bundleDir, absVideo, null);
        const job = {
          kind,
          publishAtISO: `${date}T${time}:00+05:30`,
          videoPath: checkAndRelativize(bundleDir, absVideo),
          ...approvalFields,
          title,
        };
        if (kind === "meta_reel") job.destination = "instagram";
        if (kind === "fb_reel" || kind === "fb_long") job.destination = "facebook";
        const thumbnail = row[`${header}_ThumbnailPath`];
        if (thumbnail) {
          job.thumbnailPath = checkAndRelativize(bundleDir, path.resolve(path.dirname(calendar), thumbnail));
        }
        const chapters = row[`${header}_ChaptersPath`]
          ? path.resolve(path.dirname(calendar), row[`${header}_ChaptersPath`])
          : (kind === "yt_long" || kind === "fb_long" ? findChaptersFile(absVideo, null) : null);
        if (chapters) {
          job.chaptersPath = checkAndRelativize(bundleDir, chapters);
        }
        const langReport = row[`${header}_LanguageSharePath`]
          ? path.resolve(path.dirname(calendar), row[`${header}_LanguageSharePath`])
          : findLanguageShareFile(absVideo, null);
        if (langReport) {
          job.languageSharePath = checkAndRelativize(bundleDir, langReport);
        }
        if (!kind.endsWith("_long")) job.slot = nextSlot(kind);
        if (kind.startsWith("yt_")) {
          job.description = row[`${header}_Description`] || title;
          job.pinnedComment = destination;
          if (kind === "yt_long") job.tags = [];
          if (kind === "yt_short") job.relatedVideoQuery = row.YT_Related_Video || "";
        } else {
          job.caption = row[`${header}_Caption`] || title;
          if (kind === "meta_reel") job.manychatKeyword = row.IG_Keyword || "";
          if (kind !== "meta_reel") job.fbFirstComment = row[`${header}_FBFirstComment`] || destination;
        }
        return job;
      });
  }

  const manifest = {
    version: 3,
    ...(strictApproval ? { requireApproval: true } : {}),
    ...(strictHumanApproval ? { requireHumanApproval: true } : {}),
    ...(allowMissing ? { allowMissingMedia: true } : {}),
    jobs,
  };
  const parsed = parseManifestJobs(manifest, bundleDir, date, {
    requireApproval: strictApproval,
    requireHumanApproval: strictHumanApproval,
  });
  jobs.forEach((job, idx) => {
    job.jobId = parsed[idx].jobId;
    job.platform = parsed[idx].platform;
    if (parsed[idx].destination) job.destination = parsed[idx].destination;
  });
  return { bundleDir, manifest };
});

for (const { bundleDir, manifest } of manifests) {
  if (!values["dry-run"]) {
    fs.mkdirSync(bundleDir, { recursive: true });
    fs.writeFileSync(path.join(bundleDir, "bundle_manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
  }
  console.log(`${path.basename(bundleDir)} | ${manifest.jobs.length} jobs`);
}
console.log(`${values["dry-run"] ? "Dry run validated" : "Wrote"} ${manifests.length} Plan v3 bundles.`);
