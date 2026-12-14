import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  validateChaptersFile,
  validateHumanApproval,
  validatePodcastLanguageReport,
  validateTechnicalApproval,
} from "./approval-contract.mjs";
import { runDueComments, runScheduleQueue } from "./cli.mjs";
import { enforceMetaDestination } from "./meta-suite.mjs";
import {
  loadAllBundles,
  parseBundleDir,
  revalidateJobBeforeDispatch,
  ROOT,
} from "./parse-bundles.mjs";
import { loadState, saveState } from "./state.mjs";
import { AuthRequiredError, DailyLimitError } from "./youtube-studio.mjs";

const FIXTURES_PATH = path.join(ROOT, "scripts", "autopublish", "approval-fixtures.json");
const BUILD_V3_SCRIPT = path.join(ROOT, "scripts", "build-v3-daily-bundles.mjs");

function sha256Buffer(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function resolvePlaceholders(value, validName, validSha) {
  if (Array.isArray(value)) {
    return value.map((item) => resolvePlaceholders(item, validName, validSha));
  }
  if (value !== null && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = resolvePlaceholders(v, validName, validSha);
    }
    return out;
  }
  if (value === "__VALID_NAME__") return validName;
  if (value === "__VALID_SHA__") return validSha;
  return value;
}

function buildJobForAssetType(assetType, videoName, date, extra = {}) {
  if (assetType === "yt-short") {
    return {
      kind: "yt_short",
      slot: 1,
      publishAtISO: `${date}T12:30:00+05:30`,
      videoPath: videoName,
      assetType: "yt-short",
      title: "German Short Lesson #shorts",
      description: "Practice on https://leselaut.com/",
      pinnedComment: "Free study pack 👉 https://leselaut.com/",
      ...extra,
    };
  }
  if (assetType === "course") {
    return {
      kind: "yt_long",
      contentKind: "course",
      publishAtISO: `${date}T17:00:00+05:30`,
      videoPath: videoName,
      assetType: "course",
      title: "A1 German Course Episode",
      description: "Practice on https://leselaut.com/",
      tags: ["learn german", "german a1", "deutsch lernen", "leselaut", "a1"],
      pinnedComment: "Free flashcards 👉 https://leselaut.com/",
      ...extra,
    };
  }
  if (assetType === "podcast") {
    return {
      kind: "yt_long",
      contentKind: "podcast",
      publishAtISO: `${date}T17:00:00+05:30`,
      videoPath: videoName,
      assetType: "podcast",
      title: "LeseLaut A1 Podcast",
      description: "Practice on https://leselaut.com/",
      tags: ["learn german", "german podcast", "deutsch lernen", "leselaut", "a1"],
      pinnedComment: "Free transcript 👉 https://leselaut.com/",
      ...extra,
    };
  }
  throw new Error(`Unsupported fixture asset_type: ${assetType}`);
}

function makeValidTechnicalRecord(name, sha, assetType = "yt-short") {
  return {
    name,
    type: assetType,
    status: "SHIP",
    gate_version: "2.2",
    score: 94,
    p0: [],
    eligible_for_promotion: true,
    audited_at: "2026-12-14T12:00:00Z",
    sha256: sha,
    checks: {
      skip_audio: false,
      audio_verified: true,
      fluency_verified: true,
      pitch_verified: true,
      loudness_verified: true,
      visual_verified: true,
      chapters_verified: assetType === "course" || assetType === "podcast" ? true : null,
      language_share_verified: assetType === "podcast" ? true : null,
    },
  };
}

function makeValidHumanApproval(name, sha) {
  return {
    name,
    sha256: sha,
    listening: {
      approved: true,
      reviewer: "Utkarsh Baliyan",
      reviewed_at: "2026-12-14T12:10:00Z",
    },
    visual: {
      approved: true,
      reviewer: "Utkarsh Baliyan",
      reviewed_at: "2026-12-14T12:12:00Z",
    },
    editorial: {
      approved: true,
      reviewer: "Utkarsh Baliyan",
      reviewed_at: "2026-12-14T12:15:00Z",
    },
  };
}

function makeValidLanguageShare(episodeId, assetName) {
  return {
    episode_id: episodeId,
    asset_name: assetName,
    mode: "german_only",
    german_share_pct: 100,
    first_pass_german_pct: 100,
    english_speech_s: 0,
    other_speech_s: 0,
    first_pass_english_speech_s: 0,
    flagged_lines: [],
    passes_pod01_gate: true,
  };
}

function createTinyMp4(outPath, durationSec = 2) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const res = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      `color=size=16x16:duration=${durationSec}`,
      "-c:v",
      "mpeg4",
      outPath,
    ],
    { encoding: "utf8" }
  );
  assert.equal(res.status, 0, `ffmpeg failed for ${outPath}: ${res.stderr}`);
}

function createBundleWithApprovedJobs(bundleDir, date, jobSpecs, { includeHuman = true } = {}) {
  fs.mkdirSync(bundleDir, { recursive: true });
  const jobs = [];
  for (const spec of jobSpecs) {
    const videoName = spec.videoName;
    const videoPath = path.join(bundleDir, videoName);
    const isLong = spec.kind === "yt_long" || spec.kind === "fb_long";
    if (!fs.existsSync(videoPath)) {
      if (spec.realVideo || isLong) {
        createTinyMp4(videoPath, spec.durationSec ?? 1);
      } else {
        fs.writeFileSync(videoPath, Buffer.from(`media-${bundleDir}-${videoName}`, "utf8"));
      }
    }
    const sha = sha256Buffer(fs.readFileSync(videoPath));
    const assetType = spec.assetType || (isLong ? "course" : "yt-short");
    const qaName = `${path.basename(videoName, ".mp4")}_qa.json`;
    fs.writeFileSync(
      path.join(bundleDir, qaName),
      JSON.stringify([makeValidTechnicalRecord(videoName, sha, assetType)], null, 2)
    );
    const humanName = `${path.basename(videoName, ".mp4")}_human.json`;
    if (includeHuman) {
      fs.writeFileSync(
        path.join(bundleDir, humanName),
        JSON.stringify(makeValidHumanApproval(videoName, sha), null, 2)
      );
    }
    let chaptersName = null;
    if (isLong && !spec.skipChapters) {
      chaptersName = `${path.basename(videoName, ".mp4")}_chapters.json`;
      fs.writeFileSync(
        path.join(bundleDir, chaptersName),
        JSON.stringify([{ title: "Intro", seconds: 0 }], null, 2)
      );
    }
    let langName = null;
    if (assetType === "podcast" && !spec.skipLanguageShare) {
      langName = `${path.basename(videoName, ".mp4")}_language_share.json`;
      fs.writeFileSync(
        path.join(bundleDir, langName),
        JSON.stringify(makeValidLanguageShare(spec.episodeId || "A1-P01", videoName), null, 2)
      );
    }

    const job = {
      kind: spec.kind,
      ...(spec.slot !== undefined ? { slot: spec.slot } : {}),
      publishAtISO: spec.publishAtISO,
      videoPath: videoName,
      approvedSha256: sha,
      approvalReportPath: qaName,
      ...(includeHuman ? { humanApprovalPath: humanName } : {}),
      ...(chaptersName ? { chaptersPath: chaptersName } : {}),
      ...(langName ? { languageSharePath: langName } : {}),
      ...(spec.extra || {}),
    };
    jobs.push(job);
  }
  fs.writeFileSync(
    path.join(bundleDir, "bundle_manifest.json"),
    JSON.stringify(
      {
        version: 3,
        requireApproval: true,
        ...(includeHuman ? { requireHumanApproval: true } : {}),
        jobs,
      },
      null,
      2
    )
  );
  return bundleDir;
}

// ---------------------------------------------------------------------------
// 1. Technical (18 cases) + Human (5 cases) shared approval fixture contract
// ---------------------------------------------------------------------------

test("1. enforces all 18 technical + 5 human approval fixtures in approval-contract & parseBundleDir", (t) => {
  const fixtureDoc = JSON.parse(fs.readFileSync(FIXTURES_PATH, "utf8"));
  assert.equal(fixtureDoc.cases.length, 18, "Expected 18 technical approval cases");
  assert.equal(fixtureDoc.human_approval_cases.length, 5, "Expected 5 human approval cases");

  const root = fs.mkdtempSync(path.join(os.tmpdir(), "leselaut-fixtures-all-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const date = "2026-12-15";
  const filenameByType = {
    "yt-short": "short_fixture.mp4",
    course: "LeseLaut_A1_E02_v2.mp4",
    podcast: "LeseLaut_A1-P01_podcast.mp4",
  };

  for (const tc of fixtureDoc.cases) {
    const caseDir = path.join(root, "tech", tc.id, `${date}_Day01_Tue`);
    fs.mkdirSync(caseDir, { recursive: true });
    const videoName = filenameByType[tc.asset_type];
    const videoPath = path.join(caseDir, videoName);
    const isLongFixture = tc.asset_type === "course" || tc.asset_type === "podcast";
    if (isLongFixture) {
      createTinyMp4(videoPath, 1);
    } else {
      fs.writeFileSync(videoPath, Buffer.from(`fixture-video-${tc.id}`, "utf8"));
    }
    const validSha = sha256Buffer(fs.readFileSync(videoPath));

    const resolved = resolvePlaceholders(tc.record, videoName, validSha);
    const reportPayload = Array.isArray(resolved) ? resolved : [resolved];
    const reportPath = path.join(caseDir, "qa.json");
    fs.writeFileSync(reportPath, JSON.stringify(reportPayload, null, 2));

    const extraJob = {};
    if (isLongFixture) {
      fs.writeFileSync(path.join(caseDir, "chapters.json"), JSON.stringify([{ title: "Start", seconds: 0 }]));
      extraJob.chaptersPath = "chapters.json";
    }
    if (tc.asset_type === "podcast") {
      fs.writeFileSync(
        path.join(caseDir, "language_share.json"),
        JSON.stringify(makeValidLanguageShare("A1-P01", videoName))
      );
      extraJob.languageSharePath = "language_share.json";
    }

    // Direct contract check
    if (tc.expected_valid) {
      const res = validateTechnicalApproval(videoPath, reportPath, { expectedAssetType: tc.asset_type });
      assert.equal(res.actualSha256, validSha);
    } else {
      assert.throws(
        () => validateTechnicalApproval(videoPath, reportPath, { expectedAssetType: tc.asset_type }),
        `validateTechnicalApproval should reject ${tc.id}: ${tc.reason}`
      );
    }

    // parseBundleDir check
    fs.writeFileSync(
      path.join(caseDir, "bundle_manifest.json"),
      JSON.stringify({
        requireApproval: true,
        approvalReportPath: "qa.json",
        jobs: [buildJobForAssetType(tc.asset_type, videoName, date, extraJob)],
      })
    );
    if (tc.expected_valid) {
      const parsed = parseBundleDir(caseDir, { requireApproval: true, requireHumanApproval: false });
      assert.equal(parsed.jobs.length, 1);
      assert.equal(parsed.jobs[0].verifiedSha256, validSha);
    } else {
      assert.throws(
        () => parseBundleDir(caseDir, { requireApproval: true, requireHumanApproval: false }),
        `parseBundleDir should throw for ${tc.id}: ${tc.reason}`
      );
    }
  }

  for (const hc of fixtureDoc.human_approval_cases) {
    const caseDir = path.join(root, "human", hc.id, `${date}_Day01_Tue`);
    fs.mkdirSync(caseDir, { recursive: true });
    const videoName = "human_fixture.mp4";
    const videoPath = path.join(caseDir, videoName);
    const bytes = Buffer.from(`human-fixture-${hc.id}`, "utf8");
    fs.writeFileSync(videoPath, bytes);
    const validSha = sha256Buffer(bytes);

    const qaPath = path.join(caseDir, "qa.json");
    fs.writeFileSync(qaPath, JSON.stringify([makeValidTechnicalRecord(videoName, validSha, "yt-short")]));
    const humanPath = path.join(caseDir, "human.json");
    const resolvedHuman = resolvePlaceholders(hc.approval, videoName, validSha);
    fs.writeFileSync(humanPath, JSON.stringify(resolvedHuman, null, 2));

    if (hc.expected_valid) {
      const out = validateHumanApproval(videoPath, humanPath, { expectedSha256: validSha });
      assert.equal(out.actualSha256, validSha);
    } else {
      assert.throws(
        () => validateHumanApproval(videoPath, humanPath, { expectedSha256: validSha }),
        `validateHumanApproval should reject ${hc.id}: ${hc.reason}`
      );
    }

    // Strict parse with requireHumanApproval: true
    fs.writeFileSync(
      path.join(caseDir, "bundle_manifest.json"),
      JSON.stringify({
        requireApproval: true,
        requireHumanApproval: true,
        approvalReportPath: "qa.json",
        humanApprovalPath: "human.json",
        jobs: [buildJobForAssetType("yt-short", videoName, date)],
      })
    );
    if (hc.expected_valid) {
      const parsed = parseBundleDir(caseDir, { requireApproval: true, requireHumanApproval: true });
      assert.equal(parsed.jobs.length, 1);
    } else {
      assert.throws(
        () => parseBundleDir(caseDir, { requireApproval: true, requireHumanApproval: true }),
        `parseBundleDir(..., requireHumanApproval: true) should reject ${hc.id}`
      );
    }
  }

  // Confirm strict parse & revalidateJobBeforeDispatch fail when human approval is omitted altogether
  const noHumanDir = path.join(root, "no-human", `${date}_Day01_Tue`);
  createBundleWithApprovedJobs(
    noHumanDir,
    date,
    [
      {
        kind: "yt_short",
        slot: 1,
        publishAtISO: `${date}T12:30:00+05:30`,
        videoName: "no_human.mp4",
        extra: { title: "Short", description: "Desc" },
      },
    ],
    { includeHuman: false }
  );
  const parsedNoHuman = parseBundleDir(noHumanDir, { requireApproval: true, requireHumanApproval: false });
  assert.throws(
    () => parseBundleDir(noHumanDir, { requireApproval: true, requireHumanApproval: true }),
    /Missing separate human review approval/
  );
  assert.throws(
    () => revalidateJobBeforeDispatch(parsedNoHuman.jobs[0], { requireHumanApproval: true }),
    /Refusing live dispatch without separate human review approval/
  );
});

// ---------------------------------------------------------------------------
// 2. Chapter format normalization & rejection
// ---------------------------------------------------------------------------

test("2. normalizes valid chapter formats and rejects malformed/out-of-range/mismatched chapters", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "leselaut-chapters-v2-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const date = "2026-12-15";
  const dir = path.join(root, `${date}_Day01_Tue`);
  fs.mkdirSync(dir, { recursive: true });
  const videoPath = path.join(dir, "test.mp4");
  createTinyMp4(videoPath, 2);

  const validFormats = [
    [{ title: "Start", seconds: 0 }, { title: "Next", seconds: 0.5 }],
    { asset_name: "test.mp4", chapters: [{ title: "Start", start: 0 }] },
    [[0, "Start"], [0.5, "Next"]],
  ];

  const chaptersPath = path.join(dir, "chapters.json");
  fs.writeFileSync(
    path.join(dir, "bundle_manifest.json"),
    JSON.stringify({
      jobs: [
        {
          kind: "yt_short",
          slot: 1,
          publishAtISO: `${date}T12:30:00+05:30`,
          videoPath: "test.mp4",
          chaptersPath: "chapters.json",
        },
      ],
    })
  );

  for (const payload of validFormats) {
    fs.writeFileSync(chaptersPath, JSON.stringify(payload));
    const res = validateChaptersFile(chaptersPath, videoPath);
    assert.ok(res.chapters.length >= 1);
    assert.equal(parseBundleDir(dir).jobs.length, 1);
  }

  // Missing file
  fs.unlinkSync(chaptersPath);
  assert.throws(() => validateChaptersFile(chaptersPath, videoPath), /Missing chapters file/);
  assert.throws(() => parseBundleDir(dir), /Missing chapters file/);

  // Malformed JSON
  fs.writeFileSync(chaptersPath, "{bad json");
  assert.throws(() => validateChaptersFile(chaptersPath, videoPath), /Malformed JSON/);

  const badPayloads = [
    { name: "empty array", data: [], re: /Invalid or empty chapters/ },
    { name: "string timestamp", data: [{ title: "Start", seconds: "0:02" }], re: /Invalid chapter timestamp/ },
    { name: "negative timestamp", data: [{ title: "Start", seconds: -1 }], re: /Invalid chapter timestamp/ },
    { name: "duplicate timestamp", data: [[0.5, "A"], [0.5, "B"]], re: /Invalid chapter timestamp/ },
    { name: "unordered timestamp", data: [[0.8, "A"], [0.2, "B"]], re: /Invalid chapter timestamp/ },
    { name: "out of range", data: [{ title: "Start", seconds: 0 }, { title: "Past", seconds: 2.5 }], re: /Invalid chapter timestamp/ },
    { name: "mismatched asset_name", data: { asset_name: "other.mp4", chapters: [{ title: "Start", start: 0 }] }, re: /asset mismatch/i },
  ];

  for (const { name, data, re } of badPayloads) {
    fs.writeFileSync(chaptersPath, JSON.stringify(data));
    assert.throws(() => validateChaptersFile(chaptersPath, videoPath), re, `validateChaptersFile should reject ${name}`);
    assert.throws(() => parseBundleDir(dir), re, `parseBundleDir should reject ${name}`);
  }
});

// ---------------------------------------------------------------------------
// 3. Podcast language report enforcement (POD-01)
// ---------------------------------------------------------------------------

test("3. enforces POD-01 german_only language share report in validatePodcastLanguageReport", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "leselaut-pod01-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const videoPath = path.join(root, "LeseLaut_A1-P01.mp4");
  fs.writeFileSync(videoPath, "podcast-bytes");
  const reportPath = path.join(root, "LeseLaut_A1-P01_language_share.json");

  const clean = makeValidLanguageShare("A1-P01", "LeseLaut_A1-P01.mp4");
  fs.writeFileSync(reportPath, JSON.stringify(clean, null, 2));
  assert.equal(validatePodcastLanguageReport(reportPath, videoPath).mode, "german_only");

  const invalidCases = [
    { label: "english_speech_s > 0", patch: { english_speech_s: 1.5 }, re: /POD-01/ },
    { label: "german_share_pct < 100", patch: { german_share_pct: 99.2 }, re: /POD-01/ },
    { label: "first_pass_german_pct < 100", patch: { first_pass_german_pct: 98.5 }, re: /POD-01/ },
    { label: "english_spoken_line in flagged_lines", patch: { flagged_lines: [{ reason: "english_spoken_line", text: "Hi" }] }, re: /POD-01/ },
    { label: "90_10 in release mode", patch: { mode: "90_10", target_german_pct: 90, german_share_pct: 95, first_pass_german_pct: 95, passes_90_10_gate: true }, re: /90_10|german_only/i },
    { label: "missing first_pass_german_pct", patch: { first_pass_german_pct: undefined }, re: /missing whole-episode or first-pass/i },
    { label: "mismatched episode_id", patch: { episode_id: "A1-P02" }, re: /mismatched episode_id/i },
    { label: "mismatched asset_name", patch: { asset_name: "LeseLaut_A1-P02.mp4" }, re: /mismatched asset_name/i },
  ];

  for (const { label, patch, re } of invalidCases) {
    const candidate = { ...clean, ...patch };
    if (Object.hasOwn(patch, "first_pass_german_pct") && patch.first_pass_german_pct === undefined) {
      delete candidate.first_pass_german_pct;
    }
    fs.writeFileSync(reportPath, JSON.stringify(candidate, null, 2));
    assert.throws(
      () => validatePodcastLanguageReport(reportPath, videoPath),
      re,
      `validatePodcastLanguageReport must reject ${label}`
    );
  }
});

// ---------------------------------------------------------------------------
// 4. build-v3-daily-bundles.mjs safety & v3 root wiring
// ---------------------------------------------------------------------------

test("4. enforces build-v3-daily-bundles.mjs dry-run/approval safety and builds valid v3 bundles", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "leselaut-build-v3-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const readyRoot = path.join(root, "ready-to-post");
  const epJsonDir = path.join(root, "episodes_json");
  const outNoDryRun = path.join(root, "out-blocked");
  const outReal = path.join(root, "daily-bundles-v3");
  fs.mkdirSync(epJsonDir, { recursive: true });

  // Vertical JSON spec for 100D01 so episodes-json-dir mapping is exercised
  fs.writeFileSync(
    path.join(epJsonDir, "100D01_day01.json"),
    JSON.stringify({ ep_id: "100D01", filename: "100D01_Day01_Master.mp4" })
  );

  const calPath = path.join(root, "calendar_v3.csv");
  fs.writeFileSync(
    calPath,
    [
      "Date,YT_Long_1700_IST,Short_Morning_0930_IST,Short_Midday_1230_1500_IST,Short_Evening_1930YT_2000IG_IST,FB_Native_1300_2030_IST,YT_Related_Video,IG_Keywords,Primary_Destination",
      '2026-12-15,"E02: Bürgeramt",-,GD01,100D01,"100D01 (20:30)","E02: Bürgeramt","GD01|DAY01",https://leselaut.com/video-course/a1/episode-2',
      '2026-12-17,"A1-P01: Kann ich mit Karte zahlen?",-,MOCK01,100D02,"MOCK01 (20:30)","A1-P01: Podcast","MOCK01|DAY02",https://leselaut.com/podcast/a1-p01',
    ].join("\n")
  );

  // A. --allow-missing-media WITHOUT --dry-run must exit nonzero and write zero files
  const blockedRes = spawnSync(
    process.execPath,
    [
      BUILD_V3_SCRIPT,
      "--calendar", calPath,
      "--output", outNoDryRun,
      "--ready-root", readyRoot,
      "--episodes-json-dir", epJsonDir,
      "--allow-missing-media",
    ],
    { encoding: "utf8" }
  );
  assert.notEqual(blockedRes.status, 0, "--allow-missing-media without --dry-run must fail");
  assert.match(blockedRes.stderr, /requires --dry-run/);
  assert.equal(fs.existsSync(outNoDryRun), false, "Refused run must write zero files");

  // Populate isolated temp readyRoot with real 2s MP4s, QA v2.2 reports, human approvals, chapters, and POD-01 report
  const assets = [
    {
      rel: "a1-course/E02_v2/LeseLaut_A1_E02_v2.mp4",
      code: "E02",
      type: "course",
      chapters: true,
      podcastId: null,
    },
    {
      rel: "podcasts/Podcast_A1-P01/LeseLaut_A1-P01.mp4",
      code: "A1-P01",
      type: "podcast",
      chapters: true,
      podcastId: "A1-P01",
    },
    {
      rel: "v3-launch-verticals/100D01_Day01_Master.mp4",
      code: "100D01",
      type: "yt-short",
      chapters: false,
      podcastId: null,
    },
    {
      rel: "v3-launch-verticals/GD01.mp4",
      code: "GD01",
      type: "yt-short",
      chapters: false,
      podcastId: null,
    },
    {
      rel: "v3-launch-verticals/MOCK01.mp4",
      code: "MOCK01",
      type: "yt-short",
      chapters: false,
      podcastId: null,
    },
    {
      rel: "v3-launch-verticals/100D02.mp4",
      code: "100D02",
      type: "yt-short",
      chapters: false,
      podcastId: null,
    },
  ];

  for (const asset of assets) {
    const abs = path.join(readyRoot, asset.rel);
    createTinyMp4(abs, 2);
    const sha = sha256Buffer(fs.readFileSync(abs));
    const dir = path.dirname(abs);
    const stem = path.basename(abs, ".mp4");
    const name = path.basename(abs);
    fs.writeFileSync(
      path.join(dir, `${asset.code}_QA_GATE_REPORT.json`),
      JSON.stringify([makeValidTechnicalRecord(name, sha, asset.type)], null, 2)
    );
    fs.writeFileSync(
      path.join(dir, `${asset.code}_HUMAN_APPROVAL.json`),
      JSON.stringify(makeValidHumanApproval(name, sha), null, 2)
    );
    if (asset.chapters) {
      fs.writeFileSync(
        path.join(dir, `${stem}_chapters.json`),
        JSON.stringify([{ title: "Intro", seconds: 0 }, { title: "Story", seconds: 0.8 }], null, 2)
      );
    }
    if (asset.podcastId) {
      fs.writeFileSync(
        path.join(dir, `${stem}_language_share.json`),
        JSON.stringify(makeValidLanguageShare(asset.podcastId, name), null, 2)
      );
    }
  }

  // B. Build real v3 bundles with strict technical + human approval
  const buildRes = spawnSync(
    process.execPath,
    [
      BUILD_V3_SCRIPT,
      "--calendar", calPath,
      "--output", outReal,
      "--ready-root", readyRoot,
      "--episodes-json-dir", epJsonDir,
      "--require-approval",
      "--require-human-approval",
    ],
    { encoding: "utf8" }
  );
  assert.equal(buildRes.status, 0, `build-v3-daily-bundles failed: ${buildRes.stderr}\n${buildRes.stdout}`);

  const loaded = loadAllBundles({
    bundlesRoot: outReal,
    requireApproval: true,
    requireHumanApproval: true,
  });
  assert.equal(loaded.length, 2);
  for (const bundle of loaded) {
    const rawManifest = JSON.parse(fs.readFileSync(path.join(bundle.dir, "bundle_manifest.json"), "utf8"));
    assert.equal(rawManifest.requireApproval, true);
    assert.equal(rawManifest.requireHumanApproval, true);
    for (const job of rawManifest.jobs) {
      assert.match(job.approvedSha256, /^[0-9a-f]{64}$/);
      assert.ok(job.approvalReportPath, `Missing approvalReportPath on ${job.jobId}`);
      assert.ok(job.humanApprovalPath, `Missing humanApprovalPath on ${job.jobId}`);
    }
  }

  // C. Rejects building without approval reports when not --allow-missing-media
  fs.unlinkSync(path.join(readyRoot, "v3-launch-verticals", "GD01_QA_GATE_REPORT.json"));
  const outMissingApproval = path.join(root, "out-missing-approval");
  const missingApprovalRes = spawnSync(
    process.execPath,
    [
      BUILD_V3_SCRIPT,
      "--calendar", calPath,
      "--output", outMissingApproval,
      "--ready-root", readyRoot,
      "--episodes-json-dir", epJsonDir,
    ],
    { encoding: "utf8" }
  );
  assert.notEqual(missingApprovalRes.status, 0, "Building without QA approval report must fail");
  assert.match(missingApprovalRes.stderr, /Missing QA approval report/);
  assert.equal(fs.existsSync(outMissingApproval), false, "Failed build must write zero manifests");
});

// ---------------------------------------------------------------------------
// 5. Offline mocked scheduler (runScheduleQueue & runDueComments)
// ---------------------------------------------------------------------------

function makeMockBrowserContext() {
  const fakePage = {
    on() {},
    async close() {},
  };
  return {
    pages() {
      return [fakePage];
    },
    async newPage() {
      return fakePage;
    },
    async close() {},
  };
}

test("5a. runScheduleQueue routes all 5 kinds, enforces pre-dispatch re-hash, deduplicates, and honors IST timing window", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "leselaut-sched-routing-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const bundlesRoot = path.join(root, "bundles");
  const statePath = path.join(root, "state.json");
  const date = "2026-12-20";
  const prevDate = "2026-12-19";
  const nowMs = Date.parse(`${date}T10:00:00+05:30`);

  createBundleWithApprovedJobs(path.join(bundlesRoot, `${prevDate}_Day00_Sat`), prevDate, [
    {
      kind: "yt_short",
      slot: 1,
      publishAtISO: `${prevDate}T09:00:00+05:30`, // past -> SKIP
      videoName: "short_past.mp4",
      extra: { title: "Short Past #shorts", description: "Desc" },
    },
  ]);

  createBundleWithApprovedJobs(path.join(bundlesRoot, `${date}_Day01_Sun`), date, [
    {
      kind: "yt_long",
      publishAtISO: `${date}T17:00:00+05:30`,
      videoName: "long.mp4",
      assetType: "course",
      extra: {
        title: "A1 Course",
        description: "Desc https://leselaut.com/",
        tags: ["learn german"],
        pinnedComment: "Pinned https://leselaut.com/",
      },
    },
    {
      kind: "yt_short",
      slot: 1,
      publishAtISO: `${date}T10:25:00+05:30`, // 25 min in future -> DISPATCH
      videoName: "short_ok.mp4",
      extra: { title: "Short OK #shorts", description: "Desc" },
    },
    {
      kind: "yt_short",
      slot: 2,
      publishAtISO: `${date}T10:15:00+05:30`, // 15 min in future (< 20 min) -> SKIP
      videoName: "short_too_soon.mp4",
      extra: { title: "Short Soon #shorts", description: "Desc" },
    },
    {
      kind: "fb_long",
      publishAtISO: `${date}T18:00:00+05:30`,
      videoName: "fb_long.mp4",
      assetType: "course",
      extra: {
        title: "FB Long",
        caption: "Watch full lesson",
        fbFirstComment: "Practice https://leselaut.com/",
      },
    },
    {
      kind: "meta_reel",
      slot: 1,
      publishAtISO: `${date}T20:00:00+05:30`,
      videoName: "ig_reel.mp4",
      extra: { caption: "IG Reel\n#LeseLaut", manychatKeyword: "DAY01" },
    },
    {
      kind: "fb_reel",
      slot: 1,
      publishAtISO: `${date}T20:30:00+05:30`,
      videoName: "fb_reel.mp4",
      extra: { caption: "Share with a friend", fbFirstComment: "Practice https://leselaut.com/" },
    },
  ]);

  const calls = [];
  const adapters = {
    launchPersistentBrowser: async () => makeMockBrowserContext(),
    scheduleYouTubeJob: async (_page, job) => {
      calls.push({ adapter: "scheduleYouTubeJob", kind: job.kind, jobId: job.jobId, destination: job.destination });
      return { videoUrl: `https://youtube.com/watch?v=${job.kind}` };
    },
    scheduleFacebookLongVideo: async (_page, job) => {
      calls.push({ adapter: "scheduleFacebookLongVideo", kind: job.kind, jobId: job.jobId, destination: job.destination });
      return { verifiedInPlanner: true };
    },
    scheduleMetaReel: async (_page, job) => {
      calls.push({ adapter: "scheduleMetaReel", kind: job.kind, jobId: job.jobId, destination: job.destination });
      return { verifiedInPlanner: true };
    },
    scheduleFacebookReel: async (_page, job) => {
      calls.push({ adapter: "scheduleFacebookReel", kind: job.kind, jobId: job.jobId, destination: job.destination });
      return { verifiedInPlanner: true };
    },
    notifyMac: () => {},
    logLine: () => {},
  };

  const pass1 = await runScheduleQueue({
    bundlesRoot,
    statePath,
    nowMs,
    adapters,
    existingContext: makeMockBrowserContext(),
  });
  assert.deepEqual(pass1, { scheduledCount: 5, failedCount: 0, skippedCount: 0 });
  assert.deepEqual(
    calls.map((c) => [c.adapter, c.kind, c.destination]),
    [
      ["scheduleYouTubeJob", "yt_long", undefined],
      ["scheduleYouTubeJob", "yt_short", undefined],
      ["scheduleFacebookLongVideo", "fb_long", "facebook"],
      ["scheduleMetaReel", "meta_reel", "instagram"],
      ["scheduleFacebookReel", "fb_reel", "facebook"],
    ]
  );

  // Deduplication: second run does zero work
  calls.length = 0;
  const pass2 = await runScheduleQueue({
    bundlesRoot,
    statePath,
    nowMs,
    adapters,
    existingContext: makeMockBrowserContext(),
  });
  assert.deepEqual(pass2, { scheduledCount: 0, failedCount: 0, skippedCount: 0 });
  assert.equal(calls.length, 0);

  // Pre-dispatch re-hash blocks tampered media AFTER queue loading
  const tamperRoot = path.join(root, "tamper-bundles");
  const tamperState = path.join(root, "tamper-state.json");
  createBundleWithApprovedJobs(path.join(tamperRoot, `${date}_Day01_Sun`), date, [
    {
      kind: "yt_short",
      slot: 1,
      publishAtISO: `${date}T19:30:00+05:30`,
      videoName: "tamper.mp4",
      extra: { title: "Tamper #shorts", description: "Desc" },
    },
  ]);
  const tamperCalls = [];
  const tamperRes = await runScheduleQueue({
    bundlesRoot: tamperRoot,
    statePath: tamperState,
    nowMs,
    existingContext: makeMockBrowserContext(),
    adapters: {
      ...adapters,
      scheduleYouTubeJob: async (_p, j) => {
        tamperCalls.push(j.jobId);
        return { videoUrl: "https://youtube.com/shorts/x" };
      },
    },
    onBeforeDispatch: async (job) => {
      fs.appendFileSync(job.videoPath, "TAMPERED_BYTES");
    },
  });
  assert.deepEqual(tamperRes, { scheduledCount: 0, failedCount: 1, skippedCount: 0 });
  assert.equal(tamperCalls.length, 0, "Tampered file must never reach adapter");
  const stTamper = loadState(tamperState);
  assert.equal(stTamper.jobs[`${date}:yt_short_1`].status, "failed");
  assert.match(stTamper.jobs[`${date}:yt_short_1`].lastError, /SHA-256 mismatch/);
});

test("5b. runScheduleQueue rejects unknown kinds, retries up to MAX_ATTEMPTS, handles DailyLimitError/AuthRequiredError, and skips dependent yt_short", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "leselaut-sched-errors-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const date = "2026-12-21";
  const nowMs = Date.parse(`${date}T10:00:00+05:30`);
  const noopAdapters = {
    launchPersistentBrowser: async () => makeMockBrowserContext(),
    notifyMac: () => {},
    logLine: () => {},
  };

  // Unknown job kind via preloadedBundles -> failedCount: 1, status: failed (never uploading)
  const unknownState = path.join(root, "unknown-state.json");
  const unknownRes = await runScheduleQueue({
    statePath: unknownState,
    nowMs,
    existingContext: makeMockBrowserContext(),
    adapters: noopAdapters,
    preloadedBundles: [
      {
        bundleId: `${date}_Day01_Mon`,
        date,
        jobs: [
          {
            jobId: `${date}:bogus`,
            kind: "bogus_kind",
            platform: "youtube",
            bundleId: `${date}_Day01_Mon`,
            date,
            publishAtISO: `${date}T12:30:00+05:30`,
            videoPath: path.join(root, "missing.mp4"),
          },
        ],
      },
    ],
  });
  assert.equal(unknownRes.failedCount, 1);
  assert.equal(loadState(unknownState).jobs[`${date}:bogus`].status, "failed");

  // Related-video dependency + MAX_ATTEMPTS=3
  const depRoot = path.join(root, "dep-bundles");
  const depState = path.join(root, "dep-state.json");
  createBundleWithApprovedJobs(path.join(depRoot, `${date}_Day01_Mon`), date, [
    {
      kind: "yt_long",
      publishAtISO: `${date}T17:00:00+05:30`,
      videoName: "long.mp4",
      assetType: "course",
      extra: { title: "Long", description: "Desc" },
    },
    {
      kind: "yt_short",
      slot: 1,
      publishAtISO: `${date}T19:30:00+05:30`,
      videoName: "short.mp4",
      extra: { title: "Short #shorts", description: "Desc" },
    },
  ]);

  const ytCalls = [];
  const runDepPass = () =>
    runScheduleQueue({
      bundlesRoot: depRoot,
      statePath: depState,
      nowMs,
      existingContext: makeMockBrowserContext(),
      adapters: {
        ...noopAdapters,
        scheduleYouTubeJob: async (_p, job) => {
          ytCalls.push(job.jobId);
          throw new Error("Transient upload failure");
        },
      },
    });

  // Pass 1: yt_long fails (attempt 1), yt_short is skipped due to parent yt_long failure
  const p1 = await runDepPass();
  assert.equal(p1.failedCount, 1);
  assert.equal(p1.skippedCount, 1);
  assert.deepEqual(ytCalls, [`${date}:yt_long`], "yt_short must NOT be dispatched when yt_long failed");

  // Pass 2 & Pass 3: yt_long retries (attempts 2, 3), while yt_short fails attempt 1/2? Wait: yt_long still fails so yt_short keeps skipping!
  await runDepPass();
  await runDepPass();
  assert.equal(loadState(depState).jobs[`${date}:yt_long`].attempts, 3);
  assert.equal(loadState(depState).jobs[`${date}:yt_long`].status, "failed");

  // Pass 4: yt_long reached MAX_ATTEMPTS=3 so it is skipped from pendingJobs; yt_short runs for the first time (fail 1)
  ytCalls.length = 0;
  await runDepPass();
  assert.deepEqual(ytCalls, [`${date}:yt_short_1`], "yt_long must stop retrying after MAX_ATTEMPTS=3");

  // Exhaust yt_short up to 3 attempts, then verify 4th attempt does 0 calls
  await runDepPass();
  await runDepPass();
  assert.equal(loadState(depState).jobs[`${date}:yt_short_1`].attempts, 3);
  ytCalls.length = 0;
  const pFinal = await runDepPass();
  assert.deepEqual(pFinal, { scheduledCount: 0, failedCount: 0, skippedCount: 0 });
  assert.equal(ytCalls.length, 0);

  // DailyLimitError leaves job pending with 0 attempt penalty and pauses platform
  const dlRoot = path.join(root, "dl-bundles");
  const dlState = path.join(root, "dl-state.json");
  createBundleWithApprovedJobs(path.join(dlRoot, `${date}_Day01_Mon`), date, [
    {
      kind: "yt_short",
      slot: 1,
      publishAtISO: `${date}T12:30:00+05:30`,
      videoName: "s1.mp4",
      extra: { title: "S1 #shorts", description: "Desc" },
    },
    {
      kind: "yt_short",
      slot: 2,
      publishAtISO: `${date}T19:30:00+05:30`,
      videoName: "s2.mp4",
      extra: { title: "S2 #shorts", description: "Desc" },
    },
    {
      kind: "meta_reel",
      slot: 1,
      publishAtISO: `${date}T20:00:00+05:30`,
      videoName: "ig.mp4",
      extra: { caption: "IG\n#LeseLaut" },
    },
  ]);

  const dlRes = await runScheduleQueue({
    bundlesRoot: dlRoot,
    statePath: dlState,
    nowMs,
    existingContext: makeMockBrowserContext(),
    adapters: {
      ...noopAdapters,
      scheduleYouTubeJob: async () => {
        throw new DailyLimitError("YouTube daily limit reached");
      },
      scheduleMetaReel: async () => ({ verifiedInPlanner: true }),
    },
  });
  assert.equal(dlRes.scheduledCount, 1, "Other platform (meta) still schedules");
  assert.equal(dlRes.skippedCount, 1, "Second youtube job skipped after DailyLimitError");
  const dlLoaded = loadState(dlState);
  assert.equal(dlLoaded.jobs[`${date}:yt_short_1`].status, "pending");
  assert.equal(dlLoaded.jobs[`${date}:yt_short_1`].attempts, 0);

  // AuthRequiredError marks auth_required and pauses platform
  const authRoot = path.join(root, "auth-bundles");
  const authState = path.join(root, "auth-state.json");
  createBundleWithApprovedJobs(path.join(authRoot, `${date}_Day01_Mon`), date, [
    {
      kind: "meta_reel",
      slot: 1,
      publishAtISO: `${date}T20:00:00+05:30`,
      videoName: "ig_auth.mp4",
      extra: { caption: "IG\n#LeseLaut" },
    },
    {
      kind: "fb_reel",
      slot: 1,
      publishAtISO: `${date}T20:30:00+05:30`,
      videoName: "fb_auth.mp4",
      extra: { caption: "Share", fbFirstComment: "https://leselaut.com/" },
    },
  ]);

  const authRes = await runScheduleQueue({
    bundlesRoot: authRoot,
    statePath: authState,
    nowMs,
    existingContext: makeMockBrowserContext(),
    adapters: {
      ...noopAdapters,
      scheduleMetaReel: async () => {
        throw new AuthRequiredError("Meta session expired");
      },
    },
  });
  assert.equal(authRes.skippedCount, 1);
  assert.equal(loadState(authState).jobs[`${date}:meta_reel_1`].status, "auth_required");
});

test("5c. runDueComments posts YouTube pinned comments and FB first comments only (NEVER on meta_reel)", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "leselaut-comments-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const bundlesRoot = path.join(root, "bundles");
  const statePath = path.join(root, "state.json");
  const date = "2026-12-20";
  const nowMs = Date.parse(`${date}T21:00:00+05:30`); // > 3m past all publish times on that date

  createBundleWithApprovedJobs(path.join(bundlesRoot, `${date}_Day01_Sun`), date, [
    {
      kind: "yt_long",
      publishAtISO: `${date}T17:00:00+05:30`,
      videoName: "long.mp4",
      assetType: "course",
      extra: { title: "Long", description: "Desc", pinnedComment: "YT Long Pin" },
    },
    {
      kind: "yt_short",
      slot: 1,
      publishAtISO: `${date}T19:30:00+05:30`,
      videoName: "short.mp4",
      extra: { title: "Short #shorts", description: "Desc", pinnedComment: "YT Short Pin" },
    },
    {
      kind: "fb_long",
      publishAtISO: `${date}T18:00:00+05:30`,
      videoName: "fb_long.mp4",
      assetType: "course",
      extra: { title: "FB Long", caption: "Copy", fbFirstComment: "https://leselaut.com/a1" },
    },
    {
      kind: "meta_reel",
      slot: 1,
      publishAtISO: `${date}T20:00:00+05:30`,
      videoName: "ig_reel.mp4",
      extra: {
        caption: "IG\n#LeseLaut",
        fbFirstComment: "https://leselaut.com/should-never-post",
      },
    },
    {
      kind: "fb_reel",
      slot: 1,
      publishAtISO: `${date}T20:30:00+05:30`,
      videoName: "fb_reel.mp4",
      extra: { caption: "Share with a friend", fbFirstComment: "https://leselaut.com/fb-reel" },
    },
  ]);

  saveState(
    {
      version: 1,
      updatedAt: null,
      meta: {},
      jobs: {
        [`${date}:yt_long`]: { status: "scheduled", commentPosted: false, videoUrl: "https://youtube.com/watch?v=1" },
        [`${date}:yt_short_1`]: { status: "scheduled", commentPosted: false, videoUrl: "https://youtube.com/shorts/2" },
        [`${date}:fb_long`]: { status: "scheduled", commentPosted: false },
        [`${date}:meta_reel_1`]: { status: "scheduled", commentPosted: false },
        [`${date}:fb_reel_1`]: { status: "scheduled", commentPosted: false },
      },
    },
    statePath
  );

  const ytComments = [];
  const fbComments = [];
  const posted = await runDueComments({
    bundlesRoot,
    statePath,
    nowMs,
    existingContext: makeMockBrowserContext(),
    adapters: {
      launchPersistentBrowser: async () => makeMockBrowserContext(),
      postAndPinYouTubeComment: async (_p, job) => {
        ytComments.push(job.jobId);
        return { posted: true, pinned: true };
      },
      postFacebookFirstComment: async (_p, job) => {
        fbComments.push(job.jobId);
        return { posted: true };
      },
      logLine: () => {},
    },
  });

  assert.equal(posted, 4);
  assert.deepEqual(ytComments, [`${date}:yt_long`, `${date}:yt_short_1`]);
  assert.deepEqual(fbComments, [`${date}:fb_long`, `${date}:fb_reel_1`]);
  assert.ok(!fbComments.includes(`${date}:meta_reel_1`), "meta_reel must NEVER receive a Facebook 1st comment");
});

// ---------------------------------------------------------------------------
// 6. Meta exclusive destination guard (enforceMetaDestination)
// ---------------------------------------------------------------------------

function makeMockMetaPage({ dropdownVisible = true, checkboxes = [], stubbornOther = null, stubbornIndices = [] } = {}) {
  const state = checkboxes.map((cb) => ({ ...cb }));
  const stubbornSet = new Set(stubbornIndices);

  const makeCbLocator = (idx) => ({
    async textContent() {
      return state[idx].label;
    },
    async getAttribute(attr) {
      if (attr === "aria-label") return state[idx].label;
      if (attr === "aria-checked") return String(state[idx].checked);
      return null;
    },
    async isChecked() {
      return state[idx].checked;
    },
    async click() {
      if (stubbornSet.has(idx) || (stubbornOther && state[idx].label.toLowerCase().includes(stubbornOther))) {
        return; // refuses to uncheck
      }
      state[idx].checked = !state[idx].checked;
    },
  });

  const checkboxesLocator = {
    async count() {
      return state.length;
    },
    nth(idx) {
      return makeCbLocator(idx);
    },
  };

  const dropdownLocator = {
    first() {
      return this;
    },
    async isVisible() {
      return dropdownVisible;
    },
    async click() {},
  };

  const menuLocator = {
    last() {
      return this;
    },
    locator() {
      return checkboxesLocator;
    },
  };

  const page = {
    keyboard: {
      async press() {},
    },
    locator(sel) {
      if (sel.includes("aria-haspopup")) return dropdownLocator;
      if (sel.includes("role=\"dialog\"") || sel.includes("role=\"menu\"")) return menuLocator;
      return dropdownLocator;
    },
  };

  return { page, state };
}

test("6. enforceMetaDestination enforces exclusive instagram/facebook selection and aborts on missing/stubborn controls", async () => {
  // Both checked -> enforceMetaDestination("instagram") unchecks Facebook
  const igMock = makeMockMetaPage({
    checkboxes: [
      { label: "Instagram (@leselaut)", checked: true },
      { label: "Facebook (LeseLaut)", checked: true },
    ],
  });
  const igRes = await enforceMetaDestination(igMock.page, "instagram");
  assert.deepEqual(igRes, { destination: "instagram", exclusive: true });
  assert.equal(igMock.state[0].checked, true);
  assert.equal(igMock.state[1].checked, false);

  // Both checked -> enforceMetaDestination("facebook") unchecks Instagram
  const fbMock = makeMockMetaPage({
    checkboxes: [
      { label: "Instagram (@leselaut)", checked: true },
      { label: "Facebook (LeseLaut)", checked: true },
    ],
  });
  const fbRes = await enforceMetaDestination(fbMock.page, "facebook");
  assert.deepEqual(fbRes, { destination: "facebook", exclusive: true });
  assert.equal(fbMock.state[0].checked, false);
  assert.equal(fbMock.state[1].checked, true);

  // Missing selector -> Safety abort
  const missingMock = makeMockMetaPage({ dropdownVisible: false });
  await assert.rejects(
    () => enforceMetaDestination(missingMock.page, "instagram"),
    /Safety abort: Meta destination selector is not visible/
  );

  // Zero checkboxes -> Safety abort
  const zeroMock = makeMockMetaPage({ dropdownVisible: true, checkboxes: [] });
  await assert.rejects(
    () => enforceMetaDestination(zeroMock.page, "facebook"),
    /Safety abort: Meta destination menu exposed 0 checkboxes/
  );

  // Stubborn other checkbox stays checked -> Cross-posting guard abort
  const stubbornMock = makeMockMetaPage({
    checkboxes: [
      { label: "Instagram (@leselaut)", checked: true },
      { label: "Facebook (LeseLaut)", checked: true },
    ],
    stubbornOther: "facebook",
  });
  await assert.rejects(
    () => enforceMetaDestination(stubbornMock.page, "instagram"),
    /Safety abort: Cross-posting guard tripped/
  );

  // Two Instagram accounts checked (2nd refuses to uncheck) -> Safety abort
  const multiIgMock = makeMockMetaPage({
    checkboxes: [
      { label: "Instagram (@leselaut)", checked: true },
      { label: "Instagram (@backup)", checked: true },
    ],
    stubbornIndices: [1],
  });
  await assert.rejects(
    () => enforceMetaDestination(multiIgMock.page, "instagram"),
    /Expected exactly 1 "instagram" account checked.*found 2/
  );

  // Unrecognized checked checkbox that stays checked -> Cross-posting guard abort
  const unknownCheckedMock = makeMockMetaPage({
    checkboxes: [
      { label: "Instagram (@leselaut)", checked: true },
      { label: "Threads (@leselaut)", checked: true },
    ],
    stubbornIndices: [1],
  });
  await assert.rejects(
    () => enforceMetaDestination(unknownCheckedMock.page, "instagram"),
    /Cross-posting guard tripped.*unrecognized checked=1/
  );
});

// ---------------------------------------------------------------------------
// 7. Automated plan-drift check across plans, runbook, and QA skill/rubric
// ---------------------------------------------------------------------------

test("7. verifies plans, runbook, and QA skill/rubric agree on POD-01 german_only, 54.00s vertical cap, Gate v2.2, and Chatterbox default", () => {
  const docs = [
    { rel: "youtube-course/plans/LeseLaut_Master_Content_Plan_v2.md", checkCap: true, checkGate: true, checkTts: true, checkPod: true },
    { rel: "youtube-course/plans/LeseLaut_Podcasts_90_10_Master_Plan.md", checkCap: true, checkGate: true, checkTts: true, checkPod: true },
    { rel: "youtube-course/plans/LeseLaut_Shorts_Reels_Posting_Plan_v3.md", checkCap: true, checkGate: true, checkTts: false, checkPod: true },
    { rel: "youtube-course/PIPELINE_RUNBOOK.md", checkCap: true, checkGate: true, checkTts: true, checkPod: true },
    { rel: ".agents/skills/leselaut-content-qa/SKILL.md", checkCap: true, checkGate: true, checkTts: false, checkPod: true },
    { rel: ".agents/skills/leselaut-content-qa/references/audit-rubric.md", checkCap: true, checkGate: true, checkTts: false, checkPod: true },
  ];

  for (const doc of docs) {
    const abs = path.join(ROOT, doc.rel);
    assert.ok(fs.existsSync(abs), `Missing plan/runbook/skill doc: ${doc.rel}`);
    const text = fs.readFileSync(abs, "utf8");

    if (doc.checkGate) {
      assert.match(text, /v2\.2/, `${doc.rel} must reference Gate v2.2`);
    }
    if (doc.checkCap) {
      assert.match(text, /54(?:\.00)?s/, `${doc.rel} must specify <= 54.00s / 54s vertical cap`);
      assert.doesNotMatch(text, />\s*55s|55s\s+hard\s+cap/i, `${doc.rel} must not contain stale > 55s cap`);
    }
    if (doc.checkPod) {
      assert.match(text, /german_only|German-Only/i, `${doc.rel} must reflect POD-01 german_only policy`);
      assert.doesNotMatch(
        text,
        /default\s+in\s+`?podcast_engine\.py`?[^.\n]*90_10/i,
        `${doc.rel} must not claim 90_10 is the default in podcast_engine.py`
      );
    }
    if (doc.checkTts) {
      assert.match(text, /LESELAUT_TTS=chatterbox|Chatterbox/i, `${doc.rel} must list Chatterbox as default TTS`);
      assert.doesNotMatch(
        text,
        /defaults?\s+(?:to\s+)?`?LESELAUT_TTS=neural`?|`?LESELAUT_TTS=neural`?\s+(?:is\s+(?:the\s+)?)?default|default\s+in\s+`?podcast_engine\.py`?[^.;\n]*neural/i,
        `${doc.rel} must not claim neural is the default TTS backend`
      );
    }
  }
});

// ---------------------------------------------------------------------------
// 8. Codex security audit regressions (chapters/lang, path containment, future timestamps, reviewers)
// ---------------------------------------------------------------------------

test("8. enforces Codex security audit repairs: required chapters/lang, path containment, future-dated timestamps, and synthetic reviewers", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "leselaut-codex-audit-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));

  const date = "2026-12-22";

  // A. Omitting chaptersPath on strict yt_long throws in BOTH parseBundleDir and revalidateJobBeforeDispatch
  const noChDir = path.join(root, "no-chapters", `${date}_Day01_Tue`);
  createBundleWithApprovedJobs(noChDir, date, [
    {
      kind: "yt_long",
      publishAtISO: `${date}T17:00:00+05:30`,
      videoName: "course_no_ch.mp4",
      assetType: "course",
      skipChapters: true,
      extra: { title: "Course", description: "Desc" },
    },
  ]);
  assert.throws(
    () => parseBundleDir(noChDir, { requireApproval: true, requireHumanApproval: true }),
    /Missing required chaptersPath/
  );
  assert.throws(
    () =>
      revalidateJobBeforeDispatch(
        {
          jobId: `${date}:yt_long`,
          kind: "yt_long",
          contentKind: "course",
          videoPath: path.join(noChDir, "course_no_ch.mp4"),
          approvalReportPath: path.join(noChDir, "course_no_ch_qa.json"),
          humanApprovalPath: path.join(noChDir, "course_no_ch_human.json"),
        },
        { requireHumanApproval: true }
      ),
    /Refusing live dispatch without chaptersPath/
  );

  // B. Omitting languageSharePath on strict podcast throws in BOTH parseBundleDir and revalidateJobBeforeDispatch
  const noLangDir = path.join(root, "no-lang", `${date}_Day01_Tue`);
  createBundleWithApprovedJobs(noLangDir, date, [
    {
      kind: "yt_long",
      publishAtISO: `${date}T17:00:00+05:30`,
      videoName: "LeseLaut_A1-P01.mp4",
      assetType: "podcast",
      skipLanguageShare: true,
      extra: { contentKind: "podcast", title: "Podcast", description: "Desc" },
    },
  ]);
  assert.throws(
    () => parseBundleDir(noLangDir, { requireApproval: true, requireHumanApproval: true }),
    /Missing required POD-01 languageSharePath/
  );
  assert.throws(
    () =>
      revalidateJobBeforeDispatch(
        {
          jobId: `${date}:yt_long`,
          kind: "yt_long",
          contentKind: "podcast",
          videoPath: path.join(noLangDir, "LeseLaut_A1-P01.mp4"),
          approvalReportPath: path.join(noLangDir, "LeseLaut_A1-P01_qa.json"),
          humanApprovalPath: path.join(noLangDir, "LeseLaut_A1-P01_human.json"),
          chaptersPath: path.join(noLangDir, "LeseLaut_A1-P01_chapters.json"),
        },
        { requireHumanApproval: true }
      ),
    /Refusing live dispatch without POD-01 languageSharePath/
  );

  // C. Path traversal and absolute paths in manifest videoPath / approvalReportPath throw
  const pathBundle = path.join(root, "path-guard", `${date}_Day01_Tue`);
  fs.mkdirSync(pathBundle, { recursive: true });
  const localVid = path.join(pathBundle, "ok.mp4");
  fs.writeFileSync(localVid, "ok");
  const localSha = sha256Buffer(fs.readFileSync(localVid));
  fs.writeFileSync(path.join(pathBundle, "ok_qa.json"), JSON.stringify([makeValidTechnicalRecord("ok.mp4", localSha, "yt-short")]));

  const badPathJobs = [
    { label: "videoPath traversal", patch: { videoPath: "../../../../etc/passwd" }, re: /Path escapes trusted root/ },
    { label: "videoPath absolute", patch: { videoPath: "/tmp/outside.mp4" }, re: /Absolute paths are not allowed/ },
    { label: "approvalReportPath traversal", patch: { approvalReportPath: "../../../../etc/passwd" }, re: /Path escapes trusted root/ },
    { label: "approvalReportPath absolute", patch: { approvalReportPath: "/tmp/outside_qa.json" }, re: /Absolute paths are not allowed/ },
  ];
  for (const { label, patch, re } of badPathJobs) {
    fs.writeFileSync(
      path.join(pathBundle, "bundle_manifest.json"),
      JSON.stringify({
        requireApproval: true,
        jobs: [
          {
            kind: "yt_short",
            slot: 1,
            publishAtISO: `${date}T12:30:00+05:30`,
            videoPath: "ok.mp4",
            approvalReportPath: "ok_qa.json",
            ...patch,
          },
        ],
      })
    );
    assert.throws(
      () => parseBundleDir(pathBundle, { requireApproval: true }),
      re,
      `parseBundleDir must reject ${label}`
    );
  }

  // D. Future-dated approval timestamps & "ChatGPT" / "system" reviewers throw
  const tsDir = path.join(root, "timestamps");
  fs.mkdirSync(tsDir, { recursive: true });
  const tsVid = path.join(tsDir, "ts.mp4");
  fs.writeFileSync(tsVid, "ts");
  const tsSha = sha256Buffer(fs.readFileSync(tsVid));

  const futureQa = path.join(tsDir, "future_qa.json");
  fs.writeFileSync(
    futureQa,
    JSON.stringify([{ ...makeValidTechnicalRecord("ts.mp4", tsSha, "yt-short"), audited_at: "2099-01-01T00:00:00Z" }])
  );
  assert.throws(
    () => validateTechnicalApproval(tsVid, futureQa, { expectedAssetType: "yt-short" }),
    /audited_at/
  );

  const futureHuman = path.join(tsDir, "future_human.json");
  const baseHuman = makeValidHumanApproval("ts.mp4", tsSha);
  fs.writeFileSync(
    futureHuman,
    JSON.stringify({ ...baseHuman, listening: { ...baseHuman.listening, reviewed_at: "2099-01-01T00:00:00Z" } })
  );
  assert.throws(() => validateHumanApproval(tsVid, futureHuman, { expectedSha256: tsSha }), /reviewed_at/);

  for (const syntheticName of ["ChatGPT", "system"]) {
    const synHuman = path.join(tsDir, `syn_${syntheticName}.json`);
    fs.writeFileSync(
      synHuman,
      JSON.stringify({ ...baseHuman, editorial: { ...baseHuman.editorial, reviewer: syntheticName } })
    );
    assert.throws(
      () => validateHumanApproval(tsVid, synHuman, { expectedSha256: tsSha }),
      /synthetic human editorial reviewer/
    );
  }
});
