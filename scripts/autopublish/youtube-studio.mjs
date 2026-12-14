import path from "node:path";
import { humanPause, logLine, saveDiagnosticScreenshot } from "./browser.mjs";

export class AuthRequiredError extends Error {
  constructor(message) {
    super(message);
    this.name = "AuthRequiredError";
    this.code = "AUTH_REQUIRED";
  }
}

export class DailyLimitError extends Error {
  constructor(message) {
    super(message);
    this.name = "DailyLimitError";
    this.code = "DAILY_LIMIT";
  }
}

const MONTHS_EN = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function formatDateForYouTube(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return `${MONTHS_EN[m - 1]} ${d}, ${y}`;
}

function formatTimeForYouTube(time24) {
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

function trimTagsToLimit(tags, maxChars = 480) {
  const kept = [];
  let total = 0;
  for (const tag of tags || []) {
    const clean = tag.replace(/,/g, "").trim();
    if (!clean) continue;
    const cost = clean.length + (kept.length ? 1 : 0);
    if (total + cost > maxChars) break;
    kept.push(clean);
    total += cost;
  }
  return kept.join(",");
}

async function clearAndTypeEditable(page, locator, text) {
  await locator.waitFor({ state: "visible", timeout: 25_000 });
  await locator.click();
  await humanPause(200, 400);
  await page.keyboard.press("Meta+A");
  await page.keyboard.press("Backspace");
  await humanPause(150, 300);
  // Insert text safely (handles multiline + emojis without slow char-by-char typing)
  await locator.fill(text).catch(async () => {
    await page.keyboard.insertText(text);
  });
}

export async function ensureYouTubeLoggedIn(page) {
  logLine("youtube", "Checking YouTube Studio session...");
  await page.goto("https://studio.youtube.com", { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.waitForTimeout(3000);

  const url = page.url();
  if (
    url.includes("accounts.google.com") ||
    url.includes("ServiceLogin") ||
    url.includes("/signin") ||
    url.includes("challenge")
  ) {
    throw new AuthRequiredError(
      "YouTube Studio is not logged in. Run: node scripts/autopublish/cli.mjs login"
    );
  }

  // Wait for Create button or Studio shell
  const createBtn = page.locator(
    '#create-icon, ytcp-button#create-icon, button[aria-label="Create"], ytcp-button:has-text("Create")'
  ).first();
  const visible = await createBtn
    .waitFor({ state: "visible", timeout: 25_000 })
    .then(() => true)
    .catch(() => false);
  if (!visible) {
    const currentUrl = page.url();
    if (currentUrl.includes("accounts.google.com")) {
      throw new AuthRequiredError(
        "YouTube Studio redirected to Google Sign-In. Run: node scripts/autopublish/cli.mjs login"
      );
    }
    const shot = await saveDiagnosticScreenshot(page, "yt_studio_not_ready");
    throw new Error(
      `YouTube Studio Create button not visible at ${currentUrl} (screenshot: ${shot || "none"})`
    );
  }
  logLine("youtube", `Session active (${page.url()})`);
}

async function waitForYouTubeUploadComplete(page, maxMinutes = 25) {
  const deadline = Date.now() + maxMinutes * 60_000;
  let lastLogged = "";
  while (Date.now() < deadline) {
    const progressEl = page
      .locator("ytcp-video-upload-progress .progress-label, span.progress-label")
      .first();
    const text = (await progressEl.textContent().catch(() => ""))?.trim() || "";
    if (text && text !== lastLogged) {
      logLine("youtube", `Upload status: ${text}`);
      lastLogged = text;
    }
    // Check explicit errors FIRST before matching completion keywords
    if (/upload.*failed|abandoned|daily upload limit|rejected|error/i.test(text)) {
      throw new Error(`YouTube Studio upload error: ${text}`);
    }
    // Upload is finished once it stops saying "Uploading" and shows whole-word completion/processing markers
    if (
      text &&
      !/\buploading\b/i.test(text) &&
      (/\b(complete|processing|checks|sd|hd|4k)\b|no issues|100%/i.test(text))
    ) {
      return text;
    }
    await page.waitForTimeout(5000);
  }
  throw new Error(`Timed out after ${maxMinutes}m waiting for YouTube video upload to finish.`);
}

async function selectOrCreatePlaylist(page, playlistName) {
  if (!playlistName) return;
  let opened = false;
  try {
    const trigger = page
      .locator("ytcp-video-metadata-playlists ytcp-text-dropdown-trigger, ytcp-video-metadata-playlists .dropdown-trigger")
      .first();
    if (!(await trigger.isVisible({ timeout: 5000 }).catch(() => false))) return;
    await trigger.scrollIntoViewIfNeeded();
    await trigger.click();
    opened = true;
    await humanPause(500, 900);

    // Wait for visible controls inside the floating playlist menu (outer ytcp-playlist-dialog host can be 0x0)
    const doneBtn = page.locator('ytcp-playlist-dialog .done-button, ytcp-playlist-dialog button:has-text("Done")').first();
    await doneBtn.waitFor({ state: "visible", timeout: 10_000 });

    const targetLower = playlistName.trim().toLowerCase();
    const items = page.locator("ytcp-playlist-dialog #playlists-list li, ytcp-playlist-dialog tp-yt-paper-checkbox, ytcp-playlist-dialog label");
    const count = await items.count();
    let matched = false;
    for (let i = 0; i < count; i++) {
      const labelText = ((await items.nth(i).textContent().catch(() => "")) || "").trim().toLowerCase();
      if (labelText && labelText === targetLower) {
        const checkbox = items.nth(i).locator('ytcp-checkbox-lit, [role="checkbox"]').first();
        const checked = await checkbox.getAttribute("aria-checked").catch(() => null);
        if (checked !== "true") {
          await items.nth(i).click();
        }
        matched = true;
        logLine("youtube", `Selected playlist: "${playlistName}"`);
        break;
      }
    }

    if (!matched) {
      logLine("youtube", `Playlist "${playlistName}" not found — creating it...`);
      const newBtn = page
        .locator('ytcp-playlist-dialog button:has-text("Create playlist"), ytcp-playlist-dialog button:has-text("New playlist"), ytcp-playlist-dialog ytcp-button:has-text("New playlist")')
        .first();
      if (await newBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await newBtn.click();
        await humanPause(400, 700);
        const subNew = page.locator('tp-yt-paper-item:has-text("New playlist"), tp-yt-paper-item:has-text("New course")').first();
        if (await subNew.isVisible({ timeout: 2500 }).catch(() => false)) {
          await subNew.click();
          await humanPause(500, 800);
        }
        const titleInput = page
          .locator('ytcp-playlist-creation-dialog #title-textarea #textbox, ytcp-playlist-creation-dialog textarea, tp-yt-paper-dialog #title-textarea #textbox')
          .first();
        if (await titleInput.isVisible({ timeout: 5000 }).catch(() => false)) {
          await titleInput.click();
          await page.keyboard.insertText(playlistName);
          await humanPause(300, 600);
          const createConfirm = page
            .locator('ytcp-playlist-creation-dialog #create-button, ytcp-playlist-creation-dialog button:has-text("Create"), tp-yt-paper-dialog #create-button')
            .first();
          await createConfirm.click();
          await humanPause(1500, 2200);
          const firstMatch = page.locator("ytcp-playlist-dialog").getByText(playlistName, { exact: false }).first();
          if (await firstMatch.isVisible({ timeout: 5000 }).catch(() => false)) {
            await firstMatch.click();
            logLine("youtube", `Created & selected playlist: "${playlistName}"`);
          }
        }
      }
    }
  } catch (err) {
    logLine("youtube", `Warning: playlist selection skipped (${err.message})`);
  } finally {
    if (opened) {
      const doneBtn = page.locator('ytcp-playlist-dialog .done-button, ytcp-playlist-dialog button:has-text("Done")').first();
      if (await doneBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
        await doneBtn.click().catch(() => {});
      } else {
        await page.keyboard.press("Escape").catch(() => {});
      }
      await humanPause(400, 700);
    }
  }
}

async function attachRelatedVideo(page, relatedQuery) {
  if (!relatedQuery) return { attached: false };
  try {
    const relatedSection = page
      .locator('ytcp-video-metadata-related-video, [aria-label*="Related video" i], button:has-text("Related video")')
      .first();
    if (!(await relatedSection.isVisible({ timeout: 4000 }).catch(() => false))) {
      return { attached: false, reason: "Related video control not shown in upload dialog" };
    }
    await relatedSection.click();
    await humanPause(500, 900);

    const searchInput = page
      .locator('ytcp-video-pick-dialog input[type="search"], ytcp-video-pick-dialog input[placeholder*="Search" i], input[aria-label*="Search your videos" i]')
      .first();
    if (await searchInput.isVisible({ timeout: 8000 }).catch(() => false)) {
      // Search using concise distinct keyword (e.g. "Ep 0", "Ep 1", "A1-P01", "Bürgeramt")
      const searchTerm = relatedQuery
        .replace(/^E0(\d)\b/i, "Ep $1")
        .replace(/\bv2\b/i, "")
        .split("—")[0]
        .trim();
      await searchInput.fill(searchTerm);
      await page.waitForTimeout(1800);

      const firstVideoCard = page
        .locator("ytcp-video-pick-dialog ytcp-entity-card, ytcp-video-pick-dialog .video-row, ytcp-video-pick-dialog #video-list .item")
        .first();
      if (await firstVideoCard.isVisible({ timeout: 6000 }).catch(() => false)) {
        await firstVideoCard.click();
        await humanPause(500, 900);
        logLine("youtube", `Attached Related Video matching "${searchTerm}"`);
        return { attached: true };
      }
      // Close dialog if not found
      const closeBtn = page.locator("ytcp-video-pick-dialog #close-button, ytcp-video-pick-dialog [aria-label='Close']").first();
      if (await closeBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
        await closeBtn.click();
      }
      return { attached: false, reason: `No uploaded video found matching "${searchTerm}" yet` };
    }
    return { attached: false, reason: "Related video search box not visible" };
  } catch (err) {
    return { attached: false, reason: err.message };
  }
}

export async function scheduleYouTubeJob(
  page,
  job,
  { relatedTitleOverride = null, onVideoCreated = null } = {}
) {
  const publishMs = new Date(job.publishAtISO).getTime();
  if (Number.isNaN(publishMs) || publishMs < Date.now() + 15 * 60_000) {
    throw new Error(
      `Refusing to schedule ${job.jobId} at ${job.publishAtISO} — must be at least 15 minutes in the future.`
    );
  }
  await ensureYouTubeLoggedIn(page);

  logLine("youtube", `Starting upload [${job.kind}]: ${path.basename(job.videoPath)}`);
  try {
    // 1. Open Upload modal
    const createBtn = page
      .locator('#create-icon, ytcp-button#create-icon, button[aria-label="Create"]')
      .first();
    await createBtn.click();
    await humanPause(400, 800);

    const uploadMenuItem = page
      .locator('tp-yt-paper-item#text-item-0, tp-yt-paper-item:has-text("Upload videos")')
      .first();
    await uploadMenuItem.click();
    await humanPause(600, 1000);

    // 2. Attach video file
    const fileInput = page.locator('ytcp-uploads-file-picker input[type="file"], input[name="Filedata"]').first();
    await fileInput.waitFor({ state: "attached", timeout: 20_000 });
    await fileInput.setInputFiles(job.videoPath);

    // 3. Wait for Details screen inside ytcp-uploads-dialog (note: outer custom element is 0x0, wait on inner titleBox)
    const dialog = page.locator("ytcp-uploads-dialog").first();
    const titleBox = dialog
      .locator("ytcp-social-suggestions-textbox#title-textarea div#textbox, #title-textarea #textbox")
      .first();
    await titleBox.waitFor({ state: "visible", timeout: 60_000 });
    await humanPause(800, 1200);

    // Capture video URL early using direct youtu.be/shorts href match
    let videoUrl = "";
    const urlLink = dialog.locator('a[href^="https://youtu.be/"], a[href*="youtube.com/shorts/"], .video-url-fadeable a').first();
    if (await urlLink.isVisible({ timeout: 10_000 }).catch(() => false)) {
      videoUrl = ((await urlLink.getAttribute("href")) || (await urlLink.textContent()) || "").trim();
      logLine("youtube", `Assigned URL: ${videoUrl}`);
      if (videoUrl && typeof onVideoCreated === "function") {
        onVideoCreated(videoUrl);
      }
    }

    // Check if YouTube's 24h daily upload limit banner appeared (it can appear slightly after titleBox)
    const checkDailyLimit = async (timeout = 3500) => {
      const hit = await page
        .getByText(/Daily upload limit reached/i)
        .first()
        .isVisible({ timeout })
        .catch(() => false);
      if (hit) {
        throw new DailyLimitError(
          "YouTube Studio daily upload limit reached (wait 24h or complete one-time Verify for Advanced Features). Remaining YouTube jobs paused until next window."
        );
      }
    };
    await checkDailyLimit(4500);

    // 4. Fill Title & Description (strip angle brackets; NEVER press Escape inside upload dialog — it opens "Cancel upload"!)
    const cleanTitle = job.title.replace(/[<>]/g, "").slice(0, 100);
    await clearAndTypeEditable(page, titleBox, cleanTitle);
    await checkDailyLimit(1500);
    await humanPause(300, 600);

    const descBox = dialog
      .locator("ytcp-social-suggestions-textbox#description-textarea div#textbox, #description-textarea #textbox")
      .first();
    await clearAndTypeEditable(page, descBox, job.description.replace(/[<>]/g, "").slice(0, 5000));
    await humanPause(400, 700);

    // 5. Custom Thumbnail (Long-Form only)
    let thumbnailUploaded = false;
    if (job.kind === "yt_long" && job.thumbnailPath) {
      const thumbInput = dialog.locator("ytcp-video-thumbnail-editor input#file-loader, input#file-loader").first();
      if ((await thumbInput.count()) > 0) {
        await thumbInput.setInputFiles(job.thumbnailPath);
        await humanPause(1000, 1600);
        // Check if phone verification popup appeared
        const verifyPopup = page.locator('ytcp-confirmation-dialog:has-text("Verify"), tp-yt-paper-dialog:has-text("phone number")').first();
        if (await verifyPopup.isVisible({ timeout: 2000 }).catch(() => false)) {
          logLine("youtube", "Warning: YouTube channel requires phone verification for custom thumbnails. Dismissing popup.");
          const cancelBtn = verifyPopup.locator('button:has-text("Cancel"), ytcp-button:has-text("Cancel")').first();
          await cancelBtn.click().catch(() => {});
        } else {
          thumbnailUploaded = true;
          logLine("youtube", `Uploaded thumbnail: ${path.basename(job.thumbnailPath)}`);
        }
      }
    }

    // 6. Playlist (Long-Form only)
    if (job.kind === "yt_long" && job.playlist) {
      await selectOrCreatePlaylist(page, job.playlist);
    }

    // 7. Audience: "No, it's not made for kids"
    const notForKids = dialog
      .locator('tp-yt-paper-radio-button[name="VIDEO_MADE_FOR_KIDS_NOT_MFK"]')
      .first();
    await notForKids.scrollIntoViewIfNeeded();
    await notForKids.click();
    await humanPause(300, 600);

    // 8. Related Video (Shorts only)
    let relatedAttached = false;
    if (job.kind === "yt_short" && (relatedTitleOverride || job.relatedVideoQuery)) {
      const rel = await attachRelatedVideo(page, relatedTitleOverride || job.relatedVideoQuery);
      relatedAttached = rel.attached;
      if (!rel.attached) {
        logLine("youtube", `Note: Related Video not attached yet (${rel.reason})`);
      }
    }

    // 9. Show More -> Tags & Notify Subscribers (Long-Form)
    if (job.kind === "yt_long") {
      const showMore = dialog.locator('#toggle-button:has-text("Show more"), ytcp-button#toggle-button').first();
      if (await showMore.isVisible({ timeout: 4000 }).catch(() => false)) {
        await showMore.scrollIntoViewIfNeeded();
        await showMore.click();
        await humanPause(600, 1000);

        if (job.tags && job.tags.length > 0) {
          const tagsInput = dialog.locator('ytcp-form-input-container#tags-container input#text-input, input[placeholder="Add tag"]').first();
          if (await tagsInput.isVisible({ timeout: 5000 }).catch(() => false)) {
            await tagsInput.scrollIntoViewIfNeeded();
            await tagsInput.click();
            await tagsInput.fill(trimTagsToLimit(job.tags));
            await page.keyboard.press("Enter");
            await humanPause(300, 600);
            logLine("youtube", `Added ${job.tags.length} tags`);
          }
        }

        const notifyBox = dialog.locator('#notify-subscribers, ytcp-checkbox-lit#notify-subscribers').first();
        if (await notifyBox.isVisible({ timeout: 3000 }).catch(() => false)) {
          const checked = await notifyBox.getAttribute("aria-checked").catch(() => null);
          const want = job.notifySubscribers !== false ? "true" : "false";
          if (checked && checked !== want) {
            await notifyBox.click();
          }
        }
      }
    }

    // 10. Wait for video upload to finish before advancing to Visibility
    await waitForYouTubeUploadComplete(page);

    // 11. Click Next -> Video elements -> Checks -> Visibility (wait for enabled button & step progress)
    const steps = [
      { name: "Video elements", selector: "ytcp-uploads-video-elements" },
      { name: "Checks", selector: "ytcp-uploads-checks" },
      { name: "Visibility", selector: "ytcp-uploads-review" },
    ];
    for (const step of steps) {
      const nextBtn = dialog.locator("#next-button").first();
      await nextBtn.waitFor({ state: "visible", timeout: 15_000 });
      const isDisabled = await nextBtn.getAttribute("disabled").catch(() => null);
      const ariaDisabled = await nextBtn.getAttribute("aria-disabled").catch(() => null);
      if (isDisabled !== null || ariaDisabled === "true") {
        throw new Error(`YouTube Next button is disabled before step "${step.name}" (missing required field).`);
      }
      await nextBtn.click();
      await dialog.locator(step.selector).first().waitFor({ state: "visible", timeout: 15_000 }).catch(() => {});
      await humanPause(700, 1200);
      logLine("youtube", `Advanced to step: ${step.name}`);
    }

    // 12. Visibility -> Schedule (date + time in IST)
    const scheduleExpand = dialog
      .locator('#second-container-expand-button, tp-yt-paper-radio-button[name="SCHEDULE"], #schedule-radio-button')
      .first();
    await scheduleExpand.waitFor({ state: "visible", timeout: 15_000 });
    await scheduleExpand.click();
    await humanPause(600, 1000);

    // Check timezone label inside schedule section shows IST / GMT+5:30
    const tzText = ((await dialog.locator("ytcp-uploads-review").textContent().catch(() => "")) || "");
    if (/GMT[+-]/i.test(tzText) && !/GMT\+5:30|IST|India/i.test(tzText)) {
      throw new Error(
        `Safety abort: YouTube Studio timezone is not IST/GMT+5:30 (detected dialog text mismatch).`
      );
    }

    const dateStr = formatDateForYouTube(job.date);
    const timeStr = formatTimeForYouTube(job.timeIST);
    const [, expectedMonthNum, expectedDayNum] = job.date.split("-").map(Number);
    const expectedMonthName = MONTHS_EN[expectedMonthNum - 1];
    logLine("youtube", `Setting schedule: ${dateStr} at ${timeStr} IST`);

    // Date picker (narrowly scoped to ytcp-date-picker)
    const dateTrigger = dialog.locator("#datepicker-trigger").first();
    await dateTrigger.click();
    await humanPause(400, 700);
    const dateInput = page.locator("ytcp-date-picker input#textbox, ytcp-date-picker input").first();
    await dateInput.waitFor({ state: "visible", timeout: 10_000 });
    await dateInput.click();
    await page.keyboard.press("Meta+A");
    await page.keyboard.insertText(dateStr);
    await page.keyboard.press("Enter");
    await humanPause(500, 800);

    const triggerText = ((await dateTrigger.textContent().catch(() => "")) || "").trim();
    if (
      triggerText &&
      !(triggerText.includes(String(expectedDayNum)) && triggerText.toLowerCase().includes(expectedMonthName.toLowerCase()))
    ) {
      // Retry with en-GB format ("7 Dec 2026") if en-US was rejected
      const gbDateStr = `${expectedDayNum} ${expectedMonthName} ${job.date.slice(0, 4)}`;
      await dateTrigger.click();
      await humanPause(300, 500);
      await dateInput.click();
      await page.keyboard.press("Meta+A");
      await page.keyboard.insertText(gbDateStr);
      await page.keyboard.press("Enter");
      await humanPause(500, 800);
    }
    const finalDateLabel = ((await dateTrigger.textContent().catch(() => "")) || "").trim();
    if (
      finalDateLabel &&
      !(finalDateLabel.includes(String(expectedDayNum)) && finalDateLabel.toLowerCase().includes(expectedMonthName.toLowerCase()))
    ) {
      throw new Error(
        `Safety abort: YouTube date picker reads "${finalDateLabel}", expected "${dateStr}".`
      );
    }

    // Time picker (supports both 12h "5:00 PM" and 24h "17:00" account locales)
    const normalizeTime24 = (raw) => {
      const m = String(raw || "").trim().match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
      if (!m) return "";
      let h = Number(m[1]);
      const min = m[2];
      const mer = m[3]?.toUpperCase();
      if (mer === "PM" && h < 12) h += 12;
      if (mer === "AM" && h === 12) h = 0;
      if (h < 0 || h > 23) return "";
      return `${String(h).padStart(2, "0")}:${min}`;
    };
    const expected24 = normalizeTime24(job.timeIST);
    const timeInput = dialog.locator("#time-of-day-container input").first();
    await timeInput.waitFor({ state: "visible", timeout: 10_000 });
    await timeInput.click();
    await page.keyboard.press("Meta+A");
    await page.keyboard.insertText(timeStr);
    await page.keyboard.press("Enter");
    await humanPause(500, 900);

    let readBackTime = ((await timeInput.inputValue().catch(() => "")) || "").trim();
    if (normalizeTime24(readBackTime) !== expected24) {
      await timeInput.click();
      await page.keyboard.press("Meta+A");
      await page.keyboard.insertText(job.timeIST);
      await page.keyboard.press("Enter");
      await humanPause(500, 800);
      readBackTime = ((await timeInput.inputValue().catch(() => "")) || "").trim();
    }
    if (!expected24 || normalizeTime24(readBackTime) !== expected24) {
      throw new Error(
        `Safety abort: YouTube time picker reads "${readBackTime}" (normalized "${normalizeTime24(readBackTime)}"), expected "${timeStr}" / "${expected24}".`
      );
    }
    logLine("youtube", `Verified schedule inputs: date="${finalDateLabel}", time="${readBackTime}" (IST)`);

    // Capture final video URL if not captured earlier
    if (!videoUrl) {
      const finalLink = dialog.locator('a[href^="https://youtu.be/"], a[href*="youtube.com/shorts/"], .video-url-fadeable a').first();
      videoUrl = ((await finalLink.getAttribute("href").catch(() => "")) || "").trim();
    }

    // 13. Click Schedule (#done-button) — guard that it explicitly says "Schedule"
    const doneBtn = dialog.locator("#done-button").first();
    await doneBtn.waitFor({ state: "visible", timeout: 15_000 });
    const doneText = ((await doneBtn.textContent().catch(() => "")) || "").trim();
    if (!/schedule/i.test(doneText)) {
      throw new Error(
        `Safety abort: YouTube #done-button reads "${doneText}" instead of "Schedule". Refusing to publish immediately.`
      );
    }
    await doneBtn.click();

    // 14. Wait for confirmation dialog ("Video scheduled" / "We're still checking your content" — wait on visible text, not 0x0 Polymer host)
    await page
      .getByText(/Video scheduled|Your video will be set to public on|We['’]re still checking your content|before your video is published on/i)
      .first()
      .waitFor({ state: "visible", timeout: 45_000 });
    await humanPause(800, 1200);

    if (!videoUrl) {
      const shareUrl = page.locator('#share-url, a[href^="https://youtu.be/"], a[href*="youtube.com/shorts/"]').first();
      videoUrl = ((await shareUrl.getAttribute("href").catch(() => "")) || (await shareUrl.textContent().catch(() => "")) || "").trim();
    }

    const confirmShot = await saveDiagnosticScreenshot(page, `yt_scheduled_${job.jobId}`);
    const closeBtn = page.locator('ytcp-video-share-dialog #close-button, ytcp-uploads-still-processing-dialog #close-button, button:has-text("Got it"), button:has-text("Close")').first();
    await closeBtn.click().catch(() => {});
    await humanPause(500, 800);

    logLine("youtube", `Scheduled successfully! URL=${videoUrl || "captured-in-studio"}`);
    return {
      videoUrl,
      thumbnailUploaded,
      relatedAttached,
      confirmationScreenshot: confirmShot,
    };
  } catch (err) {
    const shot = await saveDiagnosticScreenshot(page, `yt_error_${job.jobId}`);
    err.screenshotPath = shot;
    throw err;
  }
}

function toWatchUrl(videoUrl) {
  // Normalize youtu.be/<id> and youtube.com/shorts/<id> to /watch?v=<id> so #simplebox-placeholder is always present
  const shortMatch = videoUrl.match(/(?:youtu\.be\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/);
  if (shortMatch) {
    return `https://www.youtube.com/watch?v=${shortMatch[1]}`;
  }
  return videoUrl;
}

export async function postAndPinYouTubeComment(page, job, videoUrl, { onCommentSubmitted = null } = {}) {
  if (!job.pinnedComment || !videoUrl) return { posted: false, reason: "Missing comment or URL" };
  const watchUrl = toWatchUrl(videoUrl);
  logLine("youtube", `Posting & pinning first comment on ${watchUrl}...`);
  try {
    await page.goto(watchUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForTimeout(4000);

    // Check if video is actually public yet (valid regex locator, not comma-joined text=)
    const unavailable = await page
      .getByText(/This video is private|Premieres in|Video unavailable/i)
      .first()
      .isVisible({ timeout: 2500 })
      .catch(() => false);
    if (unavailable) {
      return { posted: false, reason: "Video not live yet" };
    }

    // Scroll down so comments load
    await page.evaluate(() => window.scrollBy(0, 600));
    await page.waitForTimeout(2500);

    const placeholder = page.locator("#simplebox-placeholder").first();
    await placeholder.waitFor({ state: "visible", timeout: 20_000 });
    await placeholder.click();
    await humanPause(400, 700);

    const commentBox = page.locator("#contenteditable-root").first();
    await commentBox.click();
    await page.keyboard.insertText(job.pinnedComment);
    await humanPause(400, 700);

    const submitBtn = page.locator("#submit-button button, ytd-button-renderer#submit-button").first();
    await submitBtn.click();
    await page.waitForTimeout(3500);

    // Persist commentPosted immediately so any subsequent pin failure never double-posts
    if (typeof onCommentSubmitted === "function") {
      onCommentSubmitted();
    }

    // Pin ONLY the comment thread whose text matches our posted comment
    let pinned = false;
    const snippet = job.pinnedComment.split("\n")[0].slice(0, 32).trim();
    const ourThread = page
      .locator("ytd-comment-thread-renderer")
      .filter({ hasText: snippet })
      .first();
    const actionMenu = ourThread
      .locator('#action-menu button[aria-label="Action menu"]')
      .first();
    if (await actionMenu.isVisible({ timeout: 10_000 }).catch(() => false)) {
      await actionMenu.click();
      await humanPause(400, 700);
      const pinOption = page.locator('ytd-menu-navigation-item-renderer:has-text("Pin"), tp-yt-paper-item:has-text("Pin")').first();
      if (await pinOption.isVisible({ timeout: 5000 }).catch(() => false)) {
        await pinOption.click();
        await humanPause(400, 700);
        const confirmPin = page.locator('yt-confirm-dialog-renderer #confirm-button button, button[aria-label="Pin"]').first();
        if (await confirmPin.isVisible({ timeout: 5000 }).catch(() => false)) {
          await confirmPin.click();
          pinned = true;
          await page.waitForTimeout(2000);
        }
      }
    }

    const shot = await saveDiagnosticScreenshot(page, `yt_comment_${job.jobId}`);
    logLine("youtube", `Comment posted (pinned=${pinned}) on ${watchUrl}`);
    return { posted: true, pinned, screenshotPath: shot };
  } catch (err) {
    const shot = await saveDiagnosticScreenshot(page, `yt_comment_err_${job.jobId}`);
    err.screenshotPath = shot;
    throw err;
  }
}
