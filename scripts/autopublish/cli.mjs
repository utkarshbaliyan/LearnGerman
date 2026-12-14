#!/usr/bin/env node
/**
 * LeseLaut Cross-Platform Auto-Publisher CLI
 *
 * Automates scheduling & post-publish comments across:
 *   - YouTube Studio (16:9 Long-Form + Thumbnail + Playlist + Shorts + Related Video + Pinned Comment)
 *   - Meta Business Suite (Instagram + Facebook simultaneous Reels + FB Native 16:9 Long-Form + FB 1st Comment)
 *
 * Commands:
 *   node scripts/autopublish/cli.mjs status
 *   node scripts/autopublish/cli.mjs dry-run [--date YYYY-MM-DD]
 *   node scripts/autopublish/cli.mjs login
 *   node scripts/autopublish/cli.mjs schedule [--date YYYY-MM-DD] [--platform youtube|meta|all] [--headless] [--max-jobs N]
 *   node scripts/autopublish/cli.mjs comments [--headless]
 *   node scripts/autopublish/cli.mjs tick [--headless]
 *   node scripts/autopublish/cli.mjs install-daemon
 *   node scripts/autopublish/cli.mjs uninstall-daemon
 *   node scripts/autopublish/cli.mjs pause | resume
 */

import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  launchPersistentBrowser,
  logLine,
  notifyMac,
  resolveBrowserExecutable,
} from "./browser.mjs";
import {
  ensureMetaLoggedIn,
  postFacebookFirstComment,
  scheduleFacebookLongVideo,
  scheduleFacebookReel,
  scheduleMetaReel,
} from "./meta-suite.mjs";
import {
  loadAllBundles,
  revalidateJobBeforeDispatch,
  ROOT,
  V3_BUNDLES_ROOT,
} from "./parse-bundles.mjs";
import {
  acquireLock,
  ensureRuntimeDirs,
  getJobState,
  isPaused,
  isTerminalOrScheduled,
  loadState,
  LOGS_DIR,
  PAUSE_PATH,
  PROFILE_DIR,
  setPaused,
  STATE_PATH,
  updateJobState,
} from "./state.mjs";
import {
  AuthRequiredError,
  DailyLimitError,
  ensureYouTubeLoggedIn,
  postAndPinYouTubeComment,
  scheduleYouTubeJob,
} from "./youtube-studio.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LAUNCH_LABEL = "com.leselaut.autopublish";
const PLIST_PATH = path.join(os.homedir(), "Library", "LaunchAgents", `${LAUNCH_LABEL}.plist`);
const MAX_ATTEMPTS = 3;

function parseArgs(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i++;
      }
    } else {
      positional.push(arg);
    }
  }
  return { command: positional[0] || "help", flags };
}

function formatBytesMB(filePath) {
  const bytes = fs.statSync(filePath).size;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function cmdDryRun(flags) {
  const bundlesRoot = flags["bundles-root"] ? path.resolve(flags["bundles-root"]) : V3_BUNDLES_ROOT;
  const requireHumanApproval = !flags["skip-human-check"];
  const bundles = loadAllBundles({
    bundlesRoot,
    onlyDate: flags.date || null,
    requireApproval: true,
    requireHumanApproval,
  });
  const state = loadState(flags["state-path"] || STATE_PATH);
  let errors = 0;
  let totalJobs = 0;
  const now = Date.now();

  console.log(`\n=== LeseLaut Auto-Publisher Dry-Run (${bundles.length} v3 bundles) ===`);
  console.log(`Bundles root: ${bundlesRoot}`);
  console.log(`State file:   ${flags["state-path"] || STATE_PATH}`);
  console.log(`Profile dir:  ${PROFILE_DIR}`);
  console.log(`Kill switch:  ${isPaused() ? "PAUSED" : "active"}\n`);

  for (const b of bundles) {
    console.log(`[${b.bundleId}]`);
    for (const job of b.jobs) {
      totalJobs++;
      const rec = getJobState(state, job.jobId);
      const st = rec?.status || "pending";
      const fileOk = fs.existsSync(job.videoPath);
      const thumbOk = !job.thumbnailPath || fs.existsSync(job.thumbnailPath);
      const publishMs = new Date(job.publishAtISO).getTime();
      const inFuture = publishMs > now + 20 * 60_000;

      if (!fileOk) {
        errors++;
        console.log(`  x [${job.kind.padEnd(9)}] MISSING VIDEO: ${job.videoPath}`);
        continue;
      }
      if (!thumbOk) {
        errors++;
        console.log(`  x [${job.kind.padEnd(9)}] MISSING THUMB: ${job.thumbnailPath}`);
      }
      const sizeStr = formatBytesMB(job.videoPath);
      const timeFlag = inFuture ? "future-ok" : "PAST/SOON";
      console.log(
        `  - [${job.kind.padEnd(9)}] ${st.padEnd(10)} | ${job.publishAtISO} (${timeFlag}) | ${path.basename(job.videoPath)} (${sizeStr})`
      );
      if (job.kind === "yt_long") {
        console.log(`      Title:    ${job.title}`);
        console.log(`      Playlist: ${job.playlist || "(none)"} · Tags: ${(job.tags || []).length} · Pinned comment: ${job.pinnedComment ? "yes" : "no"}`);
      } else if (job.kind === "yt_short") {
        console.log(`      Title:    ${job.title}`);
        console.log(`      Related:  ${job.relatedVideoQuery || "(none)"}`);
      } else if (job.kind === "fb_long") {
        console.log(`      FB Title: ${job.title}`);
        console.log(`      1st Cmt:  ${job.fbFirstComment}`);
      } else if (job.kind === "fb_reel") {
        console.log(`      Dest:     facebook (native Reel)`);
        console.log(`      Caption:  ${(job.caption || "").split("\n")[0]}`);
        console.log(`      1st Cmt:  ${job.fbFirstComment}`);
      } else if (job.kind === "meta_reel") {
        console.log(`      Dest:     instagram (exclusive Reel)`);
        console.log(`      Caption:  ${(job.caption || "").split("\n")[0]}`);
        console.log(`      ManyChat: ${job.manychatKeyword || "(none)"}`);
      }
    }
  }

  console.log(`\nDry-run summary: ${totalJobs} jobs across ${bundles.length} bundles, ${errors} errors.`);
  if (errors > 0) process.exitCode = 1;
}

function cmdStatus(flags = {}) {
  const bundlesRoot = flags["bundles-root"] ? path.resolve(flags["bundles-root"]) : V3_BUNDLES_ROOT;
  const bundles = loadAllBundles({
    bundlesRoot,
    requireApproval: true,
    requireHumanApproval: false,
  });
  const state = loadState(flags["state-path"] || STATE_PATH);
  const counts = { pending: 0, scheduled: 0, published: 0, failed: 0, auth_required: 0, other: 0 };

  console.log(`\n=== LeseLaut Auto-Publisher Status ===`);
  console.log(`Paused: ${isPaused() ? `YES (${PAUSE_PATH})` : "No"}`);
  console.log(`Daemon: ${fs.existsSync(PLIST_PATH) ? `Installed (${PLIST_PATH})` : "Not installed"}\n`);

  for (const b of bundles) {
    const parts = [];
    for (const j of b.jobs) {
      const rec = getJobState(state, j.jobId);
      const st = rec?.status || "pending";
      if (st in counts) counts[st]++;
      else counts.other++;
      const cmtTag =
        rec?.commentPosted
          ? "+cmt"
          : st === "scheduled" && (j.pinnedComment || j.fbFirstComment)
            ? "(cmt-pending)"
            : "";
      parts.push(`${j.kind}:${st}${cmtTag}`);
    }
    console.log(`  ${b.bundleId.padEnd(22)}  ${parts.join("  |  ")}`);
  }

  console.log(
    `\nTotals: pending=${counts.pending} scheduled=${counts.scheduled} published=${counts.published} failed=${counts.failed} auth_required=${counts.auth_required}`
  );
}

async function cmdLogin() {
  const release = acquireLock("login");
  try {
    ensureRuntimeDirs();
    const browserBin = resolveBrowserExecutable();
    logLine(
      "login",
      "Opening STOCK Brave Browser (no Playwright/CDP attached) so Google Sign-In & Meta work cleanly..."
    );

    console.log("\n======================================================================");
    console.log("ONE-TIME LOGIN SETUP (Stock Brave Browser is now open)");
    console.log("  Tab 1: YouTube Studio      -> https://studio.youtube.com");
    console.log("  Tab 2: Meta Business Suite -> https://business.facebook.com/latest/home");
    console.log("");
    console.log("1. Sign in to BOTH YouTube Studio (Lese Laut) and Meta Business Suite (@leselaut).");
    console.log("2. Once both dashboards are open, CLOSE/QUIT that Brave window (Cmd+Q).");
    console.log("   The script will automatically verify both saved sessions right after!");
    console.log("======================================================================\n");

    // Spawn plain stock Brave directly (no automation flags or CDP pipe) so Google never blocks sign-in
    await new Promise((resolve, reject) => {
      const child = spawn(
        browserBin,
        [
          `--user-data-dir=${PROFILE_DIR}`,
          "--no-first-run",
          "--no-default-browser-check",
          "https://studio.youtube.com",
          "https://business.facebook.com/latest/home",
        ],
        { stdio: "ignore" }
      );
      child.on("error", reject);
      child.on("exit", () => resolve());
    });

    logLine("login", "Stock Brave closed. Verifying saved sessions via Playwright...");
    let ytOk = false;
    let metaOk = false;
    let context;
    try {
      context = await launchPersistentBrowser({ headless: true });
      const page = context.pages()[0] || (await context.newPage());
      try {
        await ensureYouTubeLoggedIn(page);
        ytOk = true;
      } catch (err) {
        logLine("login", `YouTube check failed: ${err.message}`);
      }
      try {
        await ensureMetaLoggedIn(page);
        metaOk = true;
      } catch (err) {
        logLine("login", `Meta check failed: ${err.message}`);
      }
    } finally {
      if (context) await context.close().catch(() => {});
    }

    const state = loadState();
    state.meta.lastLoginCheck = new Date().toISOString();
    state.meta.youtubeLoggedIn = ytOk;
    state.meta.metaLoggedIn = metaOk;
    for (const rec of Object.values(state.jobs)) {
      if (rec.status === "auth_required") {
        if ((rec.platform === "youtube" && ytOk) || (rec.platform === "meta" && metaOk)) {
          rec.status = "pending";
        }
      }
    }
    const { saveState } = await import("./state.mjs");
    saveState(state);

    console.log(`\nLogin verification: YouTube=${ytOk ? "OK" : "NOT LOGGED IN"} · Meta=${metaOk ? "OK" : "NOT LOGGED IN"}`);
    if (!ytOk || !metaOk) {
      process.exitCode = 1;
    }
  } finally {
    release();
  }
}

export async function runScheduleQueue({
  bundlesRoot = V3_BUNDLES_ROOT,
  statePath = STATE_PATH,
  onlyDate = null,
  platformFilter = "all",
  headless = false,
  maxJobs = Infinity,
  horizonDays = 30,
  existingContext = null,
  requireApproval = true,
  requireHumanApproval = true,
  nowMs = Date.now(),
  adapters = null,
  preloadedBundles = null,
  onBeforeDispatch = null,
} = {}) {
  const io = {
    launchPersistentBrowser: adapters?.launchPersistentBrowser || launchPersistentBrowser,
    scheduleYouTubeJob: adapters?.scheduleYouTubeJob || scheduleYouTubeJob,
    scheduleFacebookLongVideo: adapters?.scheduleFacebookLongVideo || scheduleFacebookLongVideo,
    scheduleMetaReel: adapters?.scheduleMetaReel || scheduleMetaReel,
    scheduleFacebookReel: adapters?.scheduleFacebookReel || scheduleFacebookReel,
    notifyMac: adapters?.notifyMac || notifyMac,
    logLine: adapters?.logLine || logLine,
  };

  const bundles =
    preloadedBundles ||
    loadAllBundles({
      bundlesRoot,
      onlyDate,
      requireApproval,
      requireHumanApproval,
    });
  const state = loadState(statePath);
  const now = nowMs;
  const horizonMs = horizonDays * 86_400_000;

  // Build lookup of known YouTube Long-Form titles per bundle date/code for Related Video search
  const pendingJobs = [];
  let invalidJobsCount = 0;
  const rank = { yt_long: 1, yt_short: 2, fb_long: 3, meta_reel: 4, fb_reel: 5 };
  for (const b of bundles) {
    // Ensure yt_long runs before yt_short on the same day so Related Video exists!
    const ordered = [...b.jobs].sort((a, c) => (rank[a.kind] || 99) - (rank[c.kind] || 99));
    for (const job of ordered) {
      if (platformFilter !== "all" && job.platform !== platformFilter) continue;
      const rec = getJobState(state, job.jobId);
      if (isTerminalOrScheduled(rec)) continue;
      // Never auto-retry a job left mid-upload from a crash (could create duplicates on YT or Meta)
      if (rec?.status === "uploading" || rec?.status === "needs_review") {
        io.logLine(
          "runner",
          `Skipping ${job.jobId} (status=${rec.status}): verify in studio/planner before retrying to avoid duplicate uploads.`
        );
        continue;
      }
      if (rec && (rec.attempts || 0) >= MAX_ATTEMPTS && rec.status === "failed") continue;
      if (rec?.videoUrl && rec.status !== "scheduled") {
        io.logLine("runner", `Skipping ${job.jobId}: videoUrl already exists (${rec.videoUrl}) — inspect in YouTube Studio before retrying.`);
        continue;
      }
      const publishMs = Date.parse(job.publishAtISO);
      if (!Number.isFinite(publishMs)) {
        invalidJobsCount++;
        io.logLine("runner", `ERROR: Rejecting ${job.jobId} due to invalid publishAtISO: "${job.publishAtISO}"`);
        continue;
      }
      if (publishMs < now + 20 * 60_000) continue; // skip past/too-soon items
      if (!onlyDate && publishMs > now + horizonMs) continue;
      pendingJobs.push(job);
    }
  }

  if (invalidJobsCount > 0) {
    process.exitCode = 1;
  }

  if (pendingJobs.length === 0) {
    io.logLine("runner", "No pending future jobs to schedule right now.");
    return { scheduledCount: 0, failedCount: invalidJobsCount, skippedCount: 0 };
  }

  const batch = pendingJobs.slice(0, maxJobs);
  io.logLine("runner", `Found ${pendingJobs.length} pending job(s); running ${batch.length} in this pass.`);

  const context = existingContext || (await io.launchPersistentBrowser({ headless }));
  const blockedPlatforms = new Set();
  const failedLongDates = new Set();
  let scheduledCount = 0;
  let failedCount = invalidJobsCount;
  let skippedCount = 0;

  try {
    for (const job of batch) {
      if (blockedPlatforms.has(job.platform)) {
        io.logLine("runner", `Skipping ${job.jobId} because ${job.platform} requires login or hit daily limit.`);
        skippedCount++;
        continue;
      }
      if (job.kind === "yt_short" && failedLongDates.has(job.date)) {
        io.logLine("runner", `Skipping ${job.jobId} because parent yt_long for ${job.date} failed in this pass.`);
        skippedCount++;
        continue;
      }

      if (typeof onBeforeDispatch === "function") {
        await onBeforeDispatch(job);
      }

      const prev = getJobState(state, job.jobId);

      // Re-validate strict QA + human approval + current file SHA-256 immediately before dispatch!
      try {
        if (!["yt_long", "yt_short", "fb_long", "meta_reel", "fb_reel"].includes(job.kind)) {
          throw new Error(`Unsupported job kind "${job.kind}" for ${job.jobId}`);
        }
        if (requireApproval) {
          revalidateJobBeforeDispatch(job, { requireHumanApproval });
        }
      } catch (err) {
        failedCount++;
        if (job.kind === "yt_long") failedLongDates.add(job.date);
        updateJobState(
          state,
          job.jobId,
          {
            platform: job.platform,
            kind: job.kind,
            bundleId: job.bundleId,
            publishAtISO: job.publishAtISO,
            status: "failed",
            attempts: (prev?.attempts || 0) + 1,
            lastError: `Pre-dispatch gate failed: ${err.message}`,
          },
          statePath
        );
        io.logLine("runner", `BLOCKED ${job.jobId}: ${err.message}`);
        continue;
      }

      // Open a clean isolated tab per job and auto-accept beforeunload dialogs on teardown
      const page = await context.newPage();
      if (typeof page.on === "function") {
        page.on("dialog", (d) => d.accept().catch(() => {}));
      }

      updateJobState(
        state,
        job.jobId,
        {
          platform: job.platform,
          kind: job.kind,
          destination: job.destination || null,
          bundleId: job.bundleId,
          publishAtISO: job.publishAtISO,
          status: "uploading",
          attempts: (prev?.attempts || 0) + 1,
          lastError: null,
        },
        statePath
      );

      try {
        if (job.kind === "yt_long" || job.kind === "yt_short") {
          const result = await io.scheduleYouTubeJob(page, job, {
            onVideoCreated: (videoUrl) => {
              updateJobState(state, job.jobId, { videoUrl }, statePath);
            },
          });
          updateJobState(
            state,
            job.jobId,
            {
              status: "scheduled",
              scheduledAt: new Date(now).toISOString(),
              videoUrl: result.videoUrl || getJobState(state, job.jobId)?.videoUrl || "",
              thumbnailUploaded: result.thumbnailUploaded ?? null,
              relatedAttached: result.relatedAttached ?? null,
              confirmationScreenshot: result.confirmationScreenshot || null,
              commentPosted: false,
            },
            statePath
          );
          scheduledCount++;
        } else if (job.kind === "fb_long") {
          const result = await io.scheduleFacebookLongVideo(page, { ...job, destination: "facebook" });
          if (result.skipped) {
            updateJobState(
              state,
              job.jobId,
              {
                status: "skipped",
                lastError: result.reason,
                commentPosted: true,
              },
              statePath
            );
          } else {
            updateJobState(
              state,
              job.jobId,
              {
                status: "scheduled",
                destination: "facebook",
                scheduledAt: new Date(now).toISOString(),
                verifiedInPlanner: result.verifiedInPlanner,
                confirmationScreenshot: result.confirmationScreenshot || null,
                commentPosted: false,
              },
              statePath
            );
            scheduledCount++;
          }
        } else if (job.kind === "meta_reel") {
          const result = await io.scheduleMetaReel(page, { ...job, destination: "instagram" });
          updateJobState(
            state,
            job.jobId,
            {
              status: "scheduled",
              destination: "instagram",
              scheduledAt: new Date(now).toISOString(),
              verifiedInPlanner: result.verifiedInPlanner,
              confirmationScreenshot: result.confirmationScreenshot || null,
              commentPosted: true, // Instagram Reels never receive a Facebook 1st comment
            },
            statePath
          );
          scheduledCount++;
        } else if (job.kind === "fb_reel") {
          const result = await io.scheduleFacebookReel(page, { ...job, destination: "facebook" });
          updateJobState(
            state,
            job.jobId,
            {
              status: "scheduled",
              destination: "facebook",
              scheduledAt: new Date(now).toISOString(),
              verifiedInPlanner: result.verifiedInPlanner,
              confirmationScreenshot: result.confirmationScreenshot || null,
              commentPosted: false,
            },
            statePath
          );
          scheduledCount++;
        } else {
          throw new Error(`Unsupported job kind "${job.kind}" for ${job.jobId}`);
        }
      } catch (err) {
        if (err instanceof DailyLimitError || err.code === "DAILY_LIMIT") {
          blockedPlatforms.add(job.platform);
          // Leave job pending with 0 attempt penalty so next day's launchd tick picks it up automatically
          updateJobState(
            state,
            job.jobId,
            {
              status: "pending",
              attempts: Math.max(0, prev?.attempts || 0),
              lastError: err.message,
            },
            statePath
          );
          io.logLine("runner", `DAILY LIMIT (${job.platform}): ${err.message}`);
        } else if (err instanceof AuthRequiredError || err.code === "AUTH_REQUIRED") {
          blockedPlatforms.add(job.platform);
          updateJobState(
            state,
            job.jobId,
            {
              status: "auth_required",
              lastError: err.message,
            },
            statePath
          );
          io.logLine("runner", `AUTH REQUIRED (${job.platform}): ${err.message}`);
          io.notifyMac(
            "LeseLaut Auto-Publisher: Login Needed",
            `${job.platform} session expired. Run: node scripts/autopublish/cli.mjs login`
          );
        } else {
          failedCount++;
          if (job.kind === "yt_long") failedLongDates.add(job.date);
          const isAmbiguousMetaSubmit =
            job.platform === "meta" &&
            /planner|verify|verif|schedule|submit|timeout|post/i.test(err.message || "");
          const nextStatus = isAmbiguousMetaSubmit ? "needs_review" : "failed";
          updateJobState(
            state,
            job.jobId,
            {
              status: nextStatus,
              lastError: err.message,
              screenshotPath: err.screenshotPath || null,
            },
            statePath
          );
          io.logLine("runner", `${nextStatus.toUpperCase()} ${job.jobId}: ${err.message}`);
          if (err.screenshotPath) {
            io.logLine("runner", `Diagnostic screenshot saved: ${err.screenshotPath}`);
          }
          io.notifyMac("LeseLaut Auto-Publisher Error", `${job.jobId} (${nextStatus}): ${err.message}`);
        }
      } finally {
        if (typeof page.close === "function") {
          await page.close({ runBeforeUnload: false }).catch(() => {});
        }
      }
    }
  } finally {
    if (!existingContext && typeof context.close === "function") {
      await context.close().catch(() => {});
    }
  }

  return { scheduledCount, failedCount, skippedCount };
}

export async function runDueComments({
  bundlesRoot = V3_BUNDLES_ROOT,
  statePath = STATE_PATH,
  headless = true,
  existingContext = null,
  requireApproval = true,
  requireHumanApproval = true,
  nowMs = Date.now(),
  adapters = null,
} = {}) {
  const io = {
    launchPersistentBrowser: adapters?.launchPersistentBrowser || launchPersistentBrowser,
    postAndPinYouTubeComment: adapters?.postAndPinYouTubeComment || postAndPinYouTubeComment,
    postFacebookFirstComment: adapters?.postFacebookFirstComment || postFacebookFirstComment,
    logLine: adapters?.logLine || logLine,
  };
  const bundles = loadAllBundles({ bundlesRoot, requireApproval, requireHumanApproval });
  const state = loadState(statePath);
  const now = nowMs;
  const dueJobs = [];

  for (const b of bundles) {
    for (const job of b.jobs) {
      const rec = getJobState(state, job.jobId);
      if (!rec || rec.status !== "scheduled" || rec.commentPosted) continue;
      if ((rec.commentAttempts || 0) >= MAX_ATTEMPTS) continue;
      const publishMs = new Date(job.publishAtISO).getTime();
      // Wait 3 minutes past publish time so video is live
      if (now < publishMs + 3 * 60_000) continue;
      // Don't try comments on very old posts (> 72h past publish)
      if (now > publishMs + 72 * 3600_000) continue;

      if (job.platform === "youtube" && job.pinnedComment && rec.videoUrl) {
        dueJobs.push({ job, rec });
      } else if ((job.kind === "fb_reel" || job.kind === "fb_long") && job.fbFirstComment) {
        dueJobs.push({ job, rec });
      }
    }
  }

  if (dueJobs.length === 0) {
    io.logLine("comments", "No post-publish comments are due right now.");
    return 0;
  }

  io.logLine("comments", `Found ${dueJobs.length} due post-publish comment(s).`);
  const context = existingContext || (await io.launchPersistentBrowser({ headless }));
  const page = (typeof context.pages === "function" && context.pages()[0]) || (await context.newPage());
  let postedCount = 0;

  try {
    for (const { job, rec } of dueJobs) {
      try {
        if (job.platform === "youtube") {
          const res = await io.postAndPinYouTubeComment(page, job, rec.videoUrl, {
            onCommentSubmitted: () => {
              updateJobState(
                state,
                job.jobId,
                {
                  status: "published",
                  commentPosted: true,
                  commentPostedAt: new Date(now).toISOString(),
                },
                statePath
              );
            },
          });
          if (res.posted) {
            updateJobState(
              state,
              job.jobId,
              {
                status: "published",
                commentPosted: true,
                commentPinned: res.pinned,
                commentPostedAt: new Date(now).toISOString(),
              },
              statePath
            );
            postedCount++;
          } else {
            updateJobState(
              state,
              job.jobId,
              {
                commentAttempts: (rec.commentAttempts || 0) + 1,
                commentLastError: res.reason || "Not live yet",
              },
              statePath
            );
          }
        } else if (job.kind === "fb_reel" || job.kind === "fb_long") {
          const res = await io.postFacebookFirstComment(page, job);
          if (res.posted) {
            updateJobState(
              state,
              job.jobId,
              {
                status: "published",
                commentPosted: true,
                commentPostedAt: new Date(now).toISOString(),
              },
              statePath
            );
            postedCount++;
          } else {
            updateJobState(
              state,
              job.jobId,
              {
                commentAttempts: (rec.commentAttempts || 0) + 1,
                commentLastError: res.reason || "Post not found yet",
              },
              statePath
            );
          }
        }
      } catch (err) {
        const latest = getJobState(state, job.jobId);
        if (!latest?.commentPosted) {
          updateJobState(
            state,
            job.jobId,
            {
              commentAttempts: (rec.commentAttempts || 0) + 1,
              commentLastError: err.message,
            },
            statePath
          );
        }
        io.logLine("comments", `Comment error on ${job.jobId}: ${err.message}`);
      }
    }
  } finally {
    if (!existingContext && typeof context.close === "function") {
      await context.close().catch(() => {});
    }
  }
  return postedCount;
}

function xmlEscape(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resolveStableNodePath() {
  for (const candidate of ["/opt/homebrew/bin/node", "/usr/local/bin/node", process.execPath]) {
    if (candidate && fs.existsSync(candidate)) return candidate;
  }
  return process.execPath;
}

function cmdInstallDaemon() {
  ensureRuntimeDirs();
  const nodeBin = resolveStableNodePath();
  const cliPath = path.join(__dirname, "cli.mjs");
  const outLog = path.join(LOGS_DIR, "launchd-stdout.log");
  const errLog = path.join(LOGS_DIR, "launchd-stderr.log");

  const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${xmlEscape(LAUNCH_LABEL)}</string>
  <key>ProgramArguments</key>
  <array>
    <string>${xmlEscape(nodeBin)}</string>
    <string>${xmlEscape(cliPath)}</string>
    <string>tick</string>
    <string>--headless</string>
  </array>
  <key>WorkingDirectory</key>
  <string>${xmlEscape(ROOT)}</string>
  <key>StartInterval</key>
  <integer>1800</integer>
  <key>RunAtLoad</key>
  <false/>
  <key>StandardOutPath</key>
  <string>${xmlEscape(outLog)}</string>
  <key>StandardErrorPath</key>
  <string>${xmlEscape(errLog)}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin</string>
    <key>TZ</key>
    <string>Asia/Kolkata</string>
  </dict>
</dict>
</plist>
`;

  fs.mkdirSync(path.dirname(PLIST_PATH), { recursive: true });
  fs.writeFileSync(PLIST_PATH, plist, "utf8");

  const uid = process.getuid();
  try {
    execFileSync("launchctl", ["bootout", `gui/${uid}`, PLIST_PATH], { stdio: "ignore" });
  } catch {
    // not loaded yet
  }
  try {
    execFileSync("launchctl", ["bootstrap", `gui/${uid}`, PLIST_PATH], { stdio: "inherit" });
  } catch {
    // Retry once after 1s if launchd was still unloading the previous instance
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1000);
    execFileSync("launchctl", ["bootstrap", `gui/${uid}`, PLIST_PATH], { stdio: "inherit" });
  }
  console.log(`\nInstalled & loaded macOS LaunchAgent: ${PLIST_PATH}`);
  console.log(`Runs every 30 minutes (1800s) in Asia/Kolkata timezone using ${nodeBin}.`);
  console.log(`Logs: ${outLog}`);
}

function cmdUninstallDaemon() {
  const uid = process.getuid();
  try {
    execFileSync("launchctl", ["bootout", `gui/${uid}`, PLIST_PATH], { stdio: "ignore" });
  } catch {
    // ignore
  }
  if (fs.existsSync(PLIST_PATH)) {
    fs.unlinkSync(PLIST_PATH);
    console.log(`Unloaded & removed ${PLIST_PATH}`);
  } else {
    console.log("LaunchAgent was not installed.");
  }
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));

  switch (command) {
    case "dry-run":
      cmdDryRun(flags);
      break;
    case "status":
      cmdStatus(flags);
      break;
    case "pause":
      setPaused(true);
      console.log(`Paused auto-publisher (${PAUSE_PATH}). Daemon ticks will skip until resumed.`);
      break;
    case "resume":
      setPaused(false);
      console.log("Resumed auto-publisher.");
      break;
    case "login":
      await cmdLogin(flags);
      break;
    case "schedule": {
      if (isPaused()) {
        console.log(`Auto-publisher is PAUSED (${PAUSE_PATH}). Run 'resume' first.`);
        return;
      }
      if (flags.date && (typeof flags.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(flags.date))) {
        throw new Error(`Invalid --date "${flags.date}". Expected YYYY-MM-DD.`);
      }
      const platformFilter = flags.platform || "all";
      if (!["all", "youtube", "meta"].includes(platformFilter)) {
        throw new Error(`Invalid --platform "${platformFilter}". Expected youtube, meta, or all.`);
      }
      let maxJobs = Infinity;
      if (flags["max-jobs"] !== undefined) {
        maxJobs = Number(flags["max-jobs"]);
        if (!Number.isInteger(maxJobs) || maxJobs <= 0) {
          throw new Error(`Invalid --max-jobs "${flags["max-jobs"]}". Expected a positive integer.`);
        }
      }
      const bundlesRoot = flags["bundles-root"] ? path.resolve(flags["bundles-root"]) : V3_BUNDLES_ROOT;
      const release = acquireLock("schedule");
      try {
        const res = await runScheduleQueue({
          bundlesRoot,
          onlyDate: flags.date || null,
          platformFilter,
          headless: Boolean(flags.headless),
          maxJobs,
          requireApproval: true,
          requireHumanApproval: true,
        });
        logLine("runner", `Pass complete: scheduled=${res.scheduledCount}, failed=${res.failedCount}`);
        if (res.failedCount > 0) process.exitCode = 1;
      } finally {
        release();
      }
      break;
    }
    case "comments": {
      if (isPaused()) return;
      const bundlesRoot = flags["bundles-root"] ? path.resolve(flags["bundles-root"]) : V3_BUNDLES_ROOT;
      const release = acquireLock("comments");
      try {
        const count = await runDueComments({
          bundlesRoot,
          headless: flags.headless !== "false",
          requireApproval: true,
          requireHumanApproval: true,
        });
        logLine("comments", `Posted ${count} post-publish comment(s).`);
      } finally {
        release();
      }
      break;
    }
    case "tick": {
      if (isPaused()) {
        logLine("tick", "Paused via PAUSE file; exiting cleanly.");
        return;
      }
      const bundlesRoot = flags["bundles-root"] ? path.resolve(flags["bundles-root"]) : V3_BUNDLES_ROOT;
      const release = acquireLock("tick");
      try {
        const headless = flags.headless !== "false";
        const res = await runScheduleQueue({
          bundlesRoot,
          headless,
          maxJobs: 4,
          horizonDays: 14,
          requireApproval: true,
          requireHumanApproval: true,
        });
        await runDueComments({
          bundlesRoot,
          headless,
          requireApproval: true,
          requireHumanApproval: true,
        });
        if (res.failedCount > 0) process.exitCode = 1;
      } finally {
        release();
      }
      break;
    }
    case "install-daemon":
      cmdInstallDaemon();
      break;
    case "uninstall-daemon":
      cmdUninstallDaemon();
      break;
    default:
      console.log(`LeseLaut Auto-Publisher CLI

Usage:
  node scripts/autopublish/cli.mjs status
  node scripts/autopublish/cli.mjs dry-run [--date YYYY-MM-DD]
  node scripts/autopublish/cli.mjs login
  node scripts/autopublish/cli.mjs schedule [--date YYYY-MM-DD] [--platform youtube|meta|all] [--headless] [--max-jobs N]
  node scripts/autopublish/cli.mjs comments [--headless]
  node scripts/autopublish/cli.mjs tick [--headless]
  node scripts/autopublish/cli.mjs install-daemon
  node scripts/autopublish/cli.mjs uninstall-daemon
  node scripts/autopublish/cli.mjs pause | resume`);
      process.exit(command === "help" ? 0 : 1);
  }
}

const isDirectCli =
  Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectCli) {
  main().catch((err) => {
    console.error(`[autopublish] Fatal error: ${err.message}`);
    process.exit(1);
  });
}
