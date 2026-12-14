import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { loadAllBundles, parseBundleDir, ROOT } from "./parse-bundles.mjs";

test("parses all 12 ready-to-post daily bundles cleanly with valid files and IST timestamps", () => {
  const bundles = loadAllBundles();
  assert.ok(bundles.length >= 12, `Expected at least 12 bundles, got ${bundles.length}`);

  const seenJobIds = new Set();
  for (const b of bundles) {
    assert.match(b.date, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(b.jobs.length >= 2, `Bundle ${b.bundleId} should have at least 2 jobs`);

    for (const job of b.jobs) {
      assert.ok(!seenJobIds.has(job.jobId), `Duplicate jobId: ${job.jobId}`);
      seenJobIds.add(job.jobId);
      assert.ok(fs.existsSync(job.videoPath), `Missing video for ${job.jobId}: ${job.videoPath}`);
      assert.match(job.publishAtISO, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\+05:30$/);

      if (job.kind === "yt_long") {
        assert.ok(job.title.length > 10 && job.title.length <= 100, `Bad YT title length: ${job.title}`);
        assert.ok(job.description.includes("https://leselaut.com/"), `Missing leselaut.com link in ${job.jobId}`);
        assert.ok(job.thumbnailPath && fs.existsSync(job.thumbnailPath), `Missing thumbnail for ${job.jobId}`);
        assert.ok(job.tags.length >= 5, `Expected tags for ${job.jobId}`);
        assert.ok(job.playlist && !job.playlist.includes("\n"), `Expected single-line playlist for ${job.jobId}`);
        for (const [field, text] of [["description", job.description], ["pinnedComment", job.pinnedComment || ""]]) {
          assert.doesNotMatch(
            text,
            /FACEBOOK NATIVE UPLOAD|ManyChat:|SHORTS\s*&\s*REELS|={5,}|\.mp4\b/i,
            `Internal workflow text leaked into ${job.jobId}.${field}`
          );
        }
      } else if (job.kind === "yt_short") {
        assert.ok(job.title.length > 5 && job.title.length <= 100, `Bad YT short title: ${job.title}`);
        assert.ok(job.description.length > 20, `Missing YT short description for ${job.jobId}`);
      } else if (job.kind === "fb_long") {
        assert.ok(job.title.length > 5, `Missing FB title for ${job.jobId}`);
        assert.ok(job.fbFirstComment.includes("https://leselaut.com/"), `Missing FB first comment URL for ${job.jobId}`);
      } else if (job.kind === "meta_reel") {
        const lines = job.caption.split("\n").filter((l) => l.trim().length > 0);
        assert.ok(lines.length >= 2, `Truncated IG/FB reel caption (${lines.length} line) for ${job.jobId}: ${job.caption}`);
        assert.ok(job.caption.includes("#LeseLaut"), `Missing #LeseLaut hashtag in ${job.jobId}: ${job.caption}`);
        if (job.manychatKeyword) {
          assert.ok(
            job.caption.includes(job.manychatKeyword),
            `Missing ManyChat keyword "${job.manychatKeyword}" in ${job.jobId} caption`
          );
        }
        assert.ok(!job.caption.includes(" /  / "), `Unnormalized slash breaks in ${job.jobId}`);
        assert.ok(job.fbFirstComment.includes("https://leselaut.com/"), `Missing FB reel 1st comment URL for ${job.jobId}`);
      }
    }
  }
});

test("parses and validates v3 multi-slot manifests", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "leselaut-manifest-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const date = "2026-12-15";
  const dir = path.join(root, `${date}_Day02_Tue`);
  fs.mkdirSync(dir);
  const job = (kind, time, slot) => ({
    kind, slot, publishAtISO: `${date}T${time}:00+05:30`, videoPath: "test.mp4",
  });
  const first = job("yt_short", "12:30", 1);
  const second = job("yt_short", "19:30", 2);
  const third = job("yt_short", "09:30", 3);
  const long = job("yt_long", "17:00");
  const instagram = job("meta_reel", "20:00", 1);
  const facebook = {
    ...job("fb_reel", "20:30", 1), caption: "Share with a friend",
    fbFirstComment: "Practise at https://leselaut.com/",
  };
  const write = (...jobs) => fs.writeFileSync(path.join(dir, "bundle_manifest.json"), JSON.stringify({ jobs }));
  write(long, first, second, instagram, facebook);
  const [bundle] = loadAllBundles({ bundlesRoot: root, onlyDate: date });
  assert.deepEqual(bundle.jobs.map(({ jobId }) => jobId), [
    "yt_long", "yt_short_1", "yt_short_2", "meta_reel_1", "fb_reel_1",
  ].map((id) => `${date}:${id}`));
  const native = bundle.jobs.at(-1);
  assert.equal(native.platform, "meta");
  assert.equal(native.destination, "facebook");
  assert.equal(native.videoPath, path.join(dir, "test.mp4"));
  assert.equal(native.timeIST, "20:30");
  assert.equal(native.caption, facebook.caption);
  assert.equal(native.fbFirstComment, facebook.fbFirstComment);
  assert.equal(bundle.jobs[3].destination, "instagram");

  write(first, second, third, instagram, facebook);
  assert.equal(parseBundleDir(dir).jobs.filter((j) => j.kind === "yt_short").length, 3);
  write(long, first, second, third);
  assert.throws(() => parseBundleDir(dir), /At most 3 YouTube jobs/);
  write(first, { ...second, slot: 1 });
  assert.throws(() => parseBundleDir(dir), /Duplicate jobId/);
  for (const time of [
    `${date}T12:30:00Z`, `${date}T25:30:00+05:30`, "2026-12-16T12:30:00+05:30",
  ]) {
    write({ ...first, publishAtISO: time });
    assert.throws(() => parseBundleDir(dir), /Invalid IST timestamp/);
  }
  write({ ...facebook, caption: "Visit leselaut.com" });
  assert.throws(() => parseBundleDir(dir), /link-free caption/);
  write({ ...facebook, fbFirstComment: "https://example.com/leselaut.com" });
  assert.throws(() => parseBundleDir(dir), /leselaut\.com/);
  for (const reel of [instagram, facebook]) {
    write({ ...reel, caption: "Watch on YouTube" });
    assert.throws(() => parseBundleDir(dir), /Watch on YouTube/);
  }
});

test("requires SHIP approval with zero blockers and a current video hash", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "leselaut-approval-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const date = "2026-12-15";
  const dir = path.join(root, `${date}_Day02_Tue`);
  fs.mkdirSync(dir);
  const video = path.join(dir, "test.mp4");
  const bytes = Buffer.from("approved video");
  fs.writeFileSync(video, bytes);
  const approvedSha256 = createHash("sha256").update(bytes).digest("hex");
  const job = {
    kind: "yt_short", slot: 1, publishAtISO: `${date}T12:30:00+05:30`,
    videoPath: "test.mp4",
  };
  const write = (jobFields, manifestFields) => fs.writeFileSync(
    path.join(dir, "bundle_manifest.json"), JSON.stringify({ ...manifestFields, jobs: [{ ...job, ...jobFields }] }),
  );
  const report = (status, p0, extra = {}) => fs.writeFileSync(
    path.join(dir, "qa.json"),
    JSON.stringify([{
      name: "test.mp4",
      type: "yt-short",
      sha256: approvedSha256,
      status,
      gate_version: "2.2",
      score: 92,
      p0,
      eligible_for_promotion: status === "SHIP" && Array.isArray(p0) && p0.length === 0,
      audited_at: "2026-12-14T12:00:00Z",
      checks: {
        skip_audio: false,
        audio_verified: true,
        fluency_verified: true,
        pitch_verified: true,
        loudness_verified: true,
        visual_verified: true,
        chapters_verified: null,
        language_share_verified: null,
      },
      ...extra,
    }]),
  );

  write({}, { requireApproval: true });
  assert.throws(() => parseBundleDir(dir), /Missing QA approval report/);
  write({ approvedSha256 });
  assert.throws(() => parseBundleDir(dir), /Missing QA approval report/);
  write({ approvalReportPath: "qa.json" });
  assert.throws(() => parseBundleDir(dir), /Missing QA approval report/);
  report("HOLD", []);
  assert.throws(() => parseBundleDir(dir), /SHIP/);
  report("SHIP", ["Audio glitch"]);
  assert.throws(() => parseBundleDir(dir), /P0/);
  report("SHIP", [], { score: 40, gate_version: undefined });
  assert.throws(() => parseBundleDir(dir), /gate_version|score/);
  report("SHIP", []);
  assert.equal(parseBundleDir(dir).jobs.length, 1);
  write({ approvedSha256: "0".repeat(64), approvalReportPath: "qa.json" });
  assert.throws(() => parseBundleDir(dir), /SHA-256 mismatch/);
  write({ approvedSha256 }, { requireApproval: true, approvalReportPath: "qa.json" });
  assert.equal(parseBundleDir(dir).jobs.length, 1);
  fs.appendFileSync(video, "changed");
  assert.throws(() => parseBundleDir(dir), /SHA-256 mismatch/);
});

test("checks chapter timestamps against the actual video", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "leselaut-chapters-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const date = "2026-12-15";
  const dir = path.join(root, `${date}_Day02_Tue`);
  fs.mkdirSync(dir);
  const video = spawnSync("ffmpeg", [
    "-v", "error", "-f", "lavfi", "-i", "color=size=16x16:duration=1",
    "-c:v", "mpeg4", path.join(dir, "test.mp4"),
  ], { encoding: "utf8" });
  assert.equal(video.status, 0, video.stderr);
  fs.writeFileSync(path.join(dir, "bundle_manifest.json"), JSON.stringify({ jobs: [{
    kind: "yt_short", slot: 1, publishAtISO: `${date}T12:30:00+05:30`,
    videoPath: "test.mp4", chaptersPath: "chapters.json",
  }] }));
  const chapters = (seconds) => fs.writeFileSync(
    path.join(dir, "chapters.json"), JSON.stringify([{ title: "Start", seconds }]),
  );
  chapters(0);
  assert.equal(parseBundleDir(dir).jobs.length, 1);
  for (const timestamp of [1.01, -1, "0:02"]) {
    chapters(timestamp);
    assert.throws(() => parseBundleDir(dir), /Invalid chapter timestamp/);
  }
});

test("dry-runs the Plan v3 CSV builder before renders are available", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "leselaut-calendar-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const calendar = path.join(root, "calendar.csv");
  fs.writeFileSync(calendar, [
    "Date,YT_Long_1700_IST,YT_Short_1230_IST,YT_Short_1930_IST,Meta_Reel_2000_IST,FB_Reel_2030_IST,FB_Reel_2030_IST_Caption",
    '2026-12-15,long.mp4,one.mp4,two.mp4,two.mp4,two.mp4,"Share, learn and practise"',
  ].join("\r\n"));
  const args = [path.join(ROOT, "scripts/build-v3-daily-bundles.mjs"), "--calendar", calendar, "--dry-run"];
  const missing = spawnSync(process.execPath, args, { encoding: "utf8" });
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /Missing media/);
  const dryRun = spawnSync(process.execPath, [...args, "--allow-missing-media"], { encoding: "utf8" });
  assert.equal(dryRun.status, 0, dryRun.stderr);
  assert.match(dryRun.stdout, /2026-12-15_Day01_Tue \| 5 jobs/);
});
