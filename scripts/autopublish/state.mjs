import fs from "node:fs";
import path from "node:path";
import { ROOT } from "./parse-bundles.mjs";

export const RUNTIME_DIR = path.join(ROOT, "youtube-course", ".autopublish.nosync");
export const PROFILE_DIR = path.join(RUNTIME_DIR, "browser-profile");
export const LOGS_DIR = path.join(RUNTIME_DIR, "logs");
export const LOCK_PATH = path.join(RUNTIME_DIR, "runner.lock");
export const PAUSE_PATH = path.join(RUNTIME_DIR, "PAUSE");
export const STATE_PATH = path.join(RUNTIME_DIR, "publish-state.json");

export function isPaused() {
  return fs.existsSync(PAUSE_PATH);
}

export function setPaused(paused) {
  ensureRuntimeDirs();
  if (paused) {
    fs.writeFileSync(PAUSE_PATH, `Paused at ${new Date().toISOString()}\n`, { mode: 0o600 });
  } else if (fs.existsSync(PAUSE_PATH)) {
    fs.unlinkSync(PAUSE_PATH);
  }
}

export function ensureRuntimeDirs() {
  fs.mkdirSync(RUNTIME_DIR, { recursive: true, mode: 0o700 });
  fs.mkdirSync(PROFILE_DIR, { recursive: true, mode: 0o700 });
  fs.mkdirSync(LOGS_DIR, { recursive: true, mode: 0o700 });
}

export function loadState(statePath = STATE_PATH) {
  if (!fs.existsSync(statePath)) {
    return { version: 1, updatedAt: null, jobs: {}, meta: {} };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(statePath, "utf8"));
    return {
      version: parsed.version || 1,
      updatedAt: parsed.updatedAt || null,
      jobs: parsed.jobs && typeof parsed.jobs === "object" ? parsed.jobs : {},
      meta: parsed.meta && typeof parsed.meta === "object" ? parsed.meta : {},
    };
  } catch (err) {
    throw new Error(`Failed to read ${statePath}: ${err.message}`);
  }
}

export function saveState(state, statePath = STATE_PATH) {
  state.updatedAt = new Date().toISOString();
  const dir = path.dirname(statePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(dir, `.publish-state.tmp.${process.pid}.${Date.now()}`);
  fs.writeFileSync(tmpPath, `${JSON.stringify(state, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  fs.renameSync(tmpPath, statePath);
}

export function getJobState(state, jobId) {
  return state.jobs[jobId] || null;
}

export function updateJobState(state, jobId, patch, statePath = STATE_PATH) {
  const prev = state.jobs[jobId] || { jobId, attempts: 0 };
  state.jobs[jobId] = {
    ...prev,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  saveState(state, statePath);
  return state.jobs[jobId];
}

export function isTerminalOrScheduled(record) {
  if (!record) return false;
  return record.status === "scheduled" || record.status === "published" || record.status === "skipped";
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === "EPERM";
  }
}

export function acquireLock(command = "run") {
  ensureRuntimeDirs();
  const tryCreate = () => {
    const fd = fs.openSync(LOCK_PATH, "wx", 0o600);
    const payload = JSON.stringify(
      { pid: process.pid, command, startedAt: new Date().toISOString() },
      null,
      2
    );
    fs.writeFileSync(fd, `${payload}\n`, "utf8");
    fs.closeSync(fd);
  };

  try {
    tryCreate();
  } catch (err) {
    if (err.code !== "EEXIST") throw err;
    let existing = null;
    try {
      existing = JSON.parse(fs.readFileSync(LOCK_PATH, "utf8"));
    } catch {
      existing = null;
    }
    if (existing && isPidAlive(existing.pid)) {
      throw new Error(
        `Another autopublish process is already running (PID ${existing.pid}, started ${existing.startedAt}, cmd=${existing.command}).`
      );
    }
    // Stale lockfile from crashed process — remove and re-acquire, then verify ownership
    try {
      fs.unlinkSync(LOCK_PATH);
    } catch {
      // ignore race
    }
    tryCreate();
  }

  // Verify our PID actually owns the lockfile (guards against stale-takeover race)
  const owner = JSON.parse(fs.readFileSync(LOCK_PATH, "utf8"));
  if (owner.pid !== process.pid) {
    throw new Error(`Lock contention: owned by PID ${owner.pid}`);
  }

  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    try {
      const current = JSON.parse(fs.readFileSync(LOCK_PATH, "utf8"));
      if (current.pid === process.pid) {
        fs.unlinkSync(LOCK_PATH);
      }
    } catch {
      // ignore
    }
  };

  process.once("exit", release);
  return release;
}
