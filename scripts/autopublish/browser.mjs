import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ensureRuntimeDirs, LOGS_DIR, PROFILE_DIR, RUNTIME_DIR } from "./state.mjs";

function findPlaywrightChromium() {
  const roots = [
    path.join(os.homedir(), "Library", "Caches", "ms-playwright"),
    path.join(os.homedir(), ".cache", "ms-playwright"),
  ];
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    const dirs = fs.readdirSync(root).filter((d) => d.startsWith("chromium-")).sort().reverse();
    for (const d of dirs) {
      const candidates = [
        path.join(root, d, "chrome-mac-arm64", "Google Chrome for Testing.app", "Contents", "MacOS", "Google Chrome for Testing"),
        path.join(root, d, "chrome-mac", "Chromium.app", "Contents", "MacOS", "Chromium"),
        path.join(root, d, "chrome-mac-arm64", "Chromium.app", "Contents", "MacOS", "Chromium"),
      ];
      for (const c of candidates) {
        if (fs.existsSync(c)) return c;
      }
    }
  }
  return null;
}

const BROWSER_CANDIDATES = [
  process.env.AUTOPUBLISH_BROWSER_BIN,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
].filter(Boolean);

export function resolveBrowserExecutable() {
  if (process.env.AUTOPUBLISH_BROWSER_BIN && fs.existsSync(process.env.AUTOPUBLISH_BROWSER_BIN)) {
    return process.env.AUTOPUBLISH_BROWSER_BIN;
  }
  const pwChromium = findPlaywrightChromium();
  if (pwChromium) return pwChromium;
  for (const bin of BROWSER_CANDIDATES) {
    if (fs.existsSync(bin)) return bin;
  }
  throw new Error(
    `No Chromium-based browser found. Checked:\n${BROWSER_CANDIDATES.join("\n")}\nSet AUTOPUBLISH_BROWSER_BIN if installed elsewhere.`
  );
}

async function loadPlaywright() {
  const entry = path.join(RUNTIME_DIR, "node_modules", "playwright-core", "index.mjs");
  const cjsEntry = path.join(RUNTIME_DIR, "node_modules", "playwright-core", "index.js");
  if (fs.existsSync(entry)) {
    return import(pathToFileURL(entry).href);
  }
  if (fs.existsSync(cjsEntry)) {
    return import(pathToFileURL(cjsEntry).href);
  }
  throw new Error(
    `playwright-core is not installed in ${RUNTIME_DIR}. Run:\n  npm --prefix "${RUNTIME_DIR}" install --no-audit --no-fund`
  );
}

export async function launchPersistentBrowser({ headless = false } = {}) {
  ensureRuntimeDirs();
  const pw = await loadPlaywright();
  const chromium = pw.chromium || pw.default?.chromium;
  if (!chromium) throw new Error("Failed to load chromium from playwright-core.");

  const executablePath = resolveBrowserExecutable();
  const singletonLock = path.join(PROFILE_DIR, "SingletonLock");
  if (fs.existsSync(singletonLock)) {
    try {
      const target = fs.readlinkSync(singletonLock);
      const pidMatch = target.match(/-(\d+)$/);
      if (pidMatch) {
        const pid = Number(pidMatch[1]);
        let alive = false;
        try {
          process.kill(pid, 0);
          alive = true;
        } catch (e) {
          if (e.code === "EPERM") {
            alive = true;
          } else if (e.code === "ESRCH") {
            fs.unlinkSync(singletonLock);
          }
        }
        if (alive) {
          throw new Error(
            `Autopublish Brave profile is already open in PID ${pid}. Close that window before running again.`
          );
        }
      }
    } catch (err) {
      if (err.message?.includes("already open")) throw err;
    }
  }

  const args = [
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-infobars",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    "--lang=en-US",
  ];
  if (headless) {
    args.push("--headless=new");
  }

  const contextOptions = {
    executablePath,
    headless: false, // use --headless=new via args when headless=true
    ignoreDefaultArgs: ["--enable-automation", "--use-mock-keychain"],
    args,
    viewport: { width: 1440, height: 900 },
    locale: "en-US",
    timezoneId: "Asia/Kolkata",
    acceptDownloads: false,
  };
  if (headless) {
    // Avoid exposing "HeadlessChrome" in the User-Agent string
    contextOptions.userAgent =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  }

  const context = await chromium.launchPersistentContext(PROFILE_DIR, contextOptions);

  context.setDefaultTimeout(30_000);
  context.setDefaultNavigationTimeout(60_000);
  return context;
}

export function notifyMac(title, message) {
  if (process.platform !== "darwin") return;
  try {
    const cleanTitle = String(title).replace(/["\\]/g, " ");
    const cleanMsg = String(message).replace(/["\\]/g, " ").slice(0, 220);
    execFileSync(
      "osascript",
      ["-e", `display notification "${cleanMsg}" with title "${cleanTitle}"`],
      { stdio: "ignore", timeout: 5000 }
    );
  } catch {
    // non-fatal
  }
}

export function pruneOldLogs(maxAgeDays = 14) {
  ensureRuntimeDirs();
  const cutoff = Date.now() - maxAgeDays * 86_400_000;
  for (const name of fs.readdirSync(LOGS_DIR)) {
    if (!name.endsWith(".png")) continue;
    const full = path.join(LOGS_DIR, name);
    try {
      if (fs.statSync(full).mtimeMs < cutoff) fs.unlinkSync(full);
    } catch {
      // ignore
    }
  }
}

export async function saveDiagnosticScreenshot(page, label) {
  ensureRuntimeDirs();
  pruneOldLogs(14);
  const ts = new Date().toISOString().replace(/[:.]/g, "-");
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60);
  const filePath = path.join(LOGS_DIR, `${ts}_${safeLabel}.png`);
  try {
    await page.screenshot({ path: filePath, fullPage: true });
    fs.chmodSync(filePath, 0o600);
    return filePath;
  } catch {
    return null;
  }
}

export function logLine(prefix, message) {
  const ts = new Date().toLocaleTimeString("en-GB", {
    timeZone: "Asia/Kolkata",
    hour12: false,
  });
  console.log(`[${ts} IST] [${prefix}] ${message}`);
}

export async function humanPause(minMs = 450, maxMs = 1100) {
  const ms = Math.floor(minMs + Math.random() * (maxMs - minMs));
  await new Promise((r) => setTimeout(r, ms));
}
