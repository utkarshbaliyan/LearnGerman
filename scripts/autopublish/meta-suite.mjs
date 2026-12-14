import path from "node:path";
import { humanPause, logLine, saveDiagnosticScreenshot } from "./browser.mjs";
import { AuthRequiredError } from "./youtube-studio.mjs";

function formatDateForPlaceholder(isoDate, placeholder = "") {
  const [y, m, d] = isoDate.split("-");
  if (/dd\/mm/i.test(placeholder)) {
    return `${d}/${m}/${y}`;
  }
  return `${m}/${d}/${y}`;
}

function splitTime12h(time24) {
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const meridiem = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return {
    hour12: String(h12).padStart(2, "0"),
    minute: mStr.padStart(2, "0"),
    meridiem,
  };
}

export async function ensureMetaLoggedIn(page) {
  logLine("meta", "Checking Meta Business Suite session...");
  await page.goto("https://business.facebook.com/latest/home", {
    waitUntil: "domcontentloaded",
    timeout: 60_000,
  });
  await page.waitForTimeout(4000);

  const url = page.url();
  const loginButtonVisible = await page
    .locator('a:has-text("Log in"), button:has-text("Log In"), input[name="email"], input[name="pass"]')
    .first()
    .isVisible({ timeout: 3000 })
    .catch(() => false);

  if (
    url.includes("/login") ||
    url.includes("checkpoint") ||
    url.includes("two_step_verification") ||
    loginButtonVisible
  ) {
    throw new AuthRequiredError(
      "Meta Business Suite is not logged in. Run: node scripts/autopublish/cli.mjs login"
    );
  }
  logLine("meta", `Session active (${url})`);
}

async function fillMetaScheduleDateTime(page, isoDate, timeIST) {
  const { hour12, minute, meridiem } = splitTime12h(timeIST);

  const dateInputs = page.locator(
    'input[placeholder*="mm/dd/yyyy" i], input[placeholder*="dd/mm/yyyy" i], input[aria-label*="Date" i]'
  );
  const dateCount = await dateInputs.count();
  if (dateCount === 0) {
    throw new Error("Could not find Meta Business Suite schedule date input.");
  }

  let filledDateCount = 0;
  for (let i = 0; i < dateCount; i++) {
    const inp = dateInputs.nth(i);
    if (!(await inp.isVisible().catch(() => false))) continue;
    const placeholder = (await inp.getAttribute("placeholder").catch(() => "")) || "";
    const formatted = formatDateForPlaceholder(isoDate, placeholder);
    await inp.click();
    await page.keyboard.press("Meta+A");
    await page.keyboard.type(formatted, { delay: 30 });
    await page.keyboard.press("Enter");
    await humanPause(300, 600);
    const readBack = ((await inp.inputValue().catch(() => "")) || "").trim();
    if (!readBack.includes(isoDate.slice(0, 4))) {
      throw new Error(
        `Safety abort: Meta date input read back "${readBack}" after typing "${formatted}" (placeholder="${placeholder}").`
      );
    }
    filledDateCount++;
  }
  if (filledDateCount === 0) {
    throw new Error("No visible Meta Business Suite schedule date inputs were found.");
  }

  const hourInputs = page.locator('input[aria-label*="hours" i], input[role="spinbutton"][aria-label*="Hour" i]');
  const minInputs = page.locator('input[aria-label*="minutes" i], input[role="spinbutton"][aria-label*="Minute" i]');
  const merInputs = page.locator('input[aria-label*="meridiem" i], input[aria-label*="AM/PM" i], input[role="spinbutton"][aria-label*="AM" i]');

  const hour24 = String(Number(timeIST.split(":")[0])).padStart(2, "0");
  const hCount = await hourInputs.count();
  let filledTimeCount = 0;
  for (let i = 0; i < hCount; i++) {
    const hInp = hourInputs.nth(i);
    if (!(await hInp.isVisible().catch(() => false))) continue;

    const hasMeridiem =
      i < (await merInputs.count()) && (await merInputs.nth(i).isVisible().catch(() => false));
    const expectedHour = hasMeridiem ? hour12 : hour24;

    await hInp.click();
    await page.keyboard.press("Meta+A");
    await page.keyboard.type(expectedHour, { delay: 40 });
    await humanPause(150, 300);
    const hVal = ((await hInp.inputValue().catch(() => "")) || (await hInp.getAttribute("aria-valuenow").catch(() => "")) || "").trim();
    if (!hVal || Number(hVal) !== Number(expectedHour)) {
      throw new Error(`Safety abort: Meta hour spinbutton read "${hVal}", expected "${expectedHour}" (${hasMeridiem ? "12h" : "24h"}).`);
    }

    if (i >= (await minInputs.count()) || !(await minInputs.nth(i).isVisible().catch(() => false))) {
      throw new Error("Safety abort: Meta minute spinbutton is missing or not visible.");
    }
    const mInp = minInputs.nth(i);
    await mInp.click();
    await page.keyboard.press("Meta+A");
    await page.keyboard.type(minute, { delay: 40 });
    await humanPause(150, 300);
    const mVal = ((await mInp.inputValue().catch(() => "")) || (await mInp.getAttribute("aria-valuenow").catch(() => "")) || "").trim();
    if (!mVal || Number(mVal) !== Number(minute)) {
      throw new Error(`Safety abort: Meta minute spinbutton read "${mVal}", expected "${minute}".`);
    }

    if (hasMeridiem) {
      const merInp = merInputs.nth(i);
      await merInp.click();
      await page.keyboard.press("Meta+A");
      await page.keyboard.type(meridiem, { delay: 40 });
      await humanPause(150, 300);
      const merVal = ((await merInp.inputValue().catch(() => "")) || (await merInp.getAttribute("aria-valuetext").catch(() => "")) || "").trim().toUpperCase();
      if (merVal && !merVal.includes(meridiem.toUpperCase())) {
        throw new Error(`Safety abort: Meta meridiem input read "${merVal}", expected "${meridiem}".`);
      }
    }
    filledTimeCount++;
  }
  if (filledTimeCount === 0) {
    throw new Error("No visible Meta Business Suite schedule time inputs were found.");
  }
  logLine("meta", `Verified schedule inputs (${filledTimeCount} picker(s)): ${isoDate} ${timeIST} IST`);
}

async function waitForMetaUploadReady(page, maxMinutes = 15) {
  // Give Meta's React uploader time to mount the progress bar before polling
  await page.waitForTimeout(4000);
  const deadline = Date.now() + maxMinutes * 60_000;
  while (Date.now() < deadline) {
    const uploading = await page
      .locator('text=/Uploading\\s+\\d+%|Processing\\s+\\d+%/i, [role="progressbar"]')
      .first()
      .isVisible({ timeout: 2000 })
      .catch(() => false);
    if (!uploading) {
      return;
    }
    logLine("meta", "Waiting for video upload to finish in Meta Business Suite...");
    await page.waitForTimeout(5000);
  }
  throw new Error(`Timed out after ${maxMinutes}m waiting for Meta Business Suite video upload.`);
}

async function assertNoMetaAlert(page, contextLabel) {
  const alert = page.locator('[role="alert"]').first();
  if (await alert.isVisible({ timeout: 2000 }).catch(() => false)) {
    const msg = ((await alert.textContent().catch(() => "")) || "").trim();
    if (/error|couldn't|failed|invalid|must be|at least|unable/i.test(msg)) {
      throw new Error(`Meta Business Suite validation error (${contextLabel}): ${msg}`);
    }
  }
}

function assertFutureSchedule(job) {
  const publishMs = new Date(job.publishAtISO).getTime();
  if (Number.isNaN(publishMs) || publishMs < Date.now() + 20 * 60_000) {
    throw new Error(
      `Refusing to schedule ${job.jobId} at ${job.publishAtISO} — Meta requires at least 20 minutes in the future.`
    );
  }
}

async function verifyScheduledInPlanner(page, snippet) {
  const needle = (snippet || "").split("\n")[0].slice(0, 28).trim();
  if (!needle) return false;
  try {
    await page.goto("https://business.facebook.com/latest/posts/scheduled_posts", {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForTimeout(4500);
    const found = await page
      .getByText(needle, { exact: false })
      .first()
      .isVisible({ timeout: 8000 })
      .catch(() => false);
    logLine("meta", found ? `Verified in Scheduled Posts planner ("${needle}")` : `Warning: "${needle}" not yet visible in planner`);
    return found;
  } catch {
    return false;
  }
}

async function attachVideoViaButtonOrChooser(page, buttonLocators, videoPath) {
  let clickedBtn = null;
  for (const loc of buttonLocators) {
    if (await loc.isVisible({ timeout: 5000 }).catch(() => false)) {
      clickedBtn = loc;
      break;
    }
  }
  if (!clickedBtn) {
    throw new Error("Could not find 'Add Video' / 'Add photo/video' button in Meta Business Suite.");
  }

  // Try clicking button and catching native filechooser directly
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser", { timeout: 6000 }).catch(() => null),
    clickedBtn.click(),
  ]);
  if (chooser) {
    await chooser.setFiles(videoPath);
    return;
  }

  // Otherwise Meta opened a dropdown menu ("Upload from desktop")
  const uploadFromDesktop = page
    .locator('[role="menuitem"]:has-text("Upload from desktop"), div[role="button"]:has-text("Upload from desktop"), span:has-text("Upload from desktop")')
    .first();
  if (await uploadFromDesktop.isVisible({ timeout: 4000 }).catch(() => false)) {
    const [menuChooser] = await Promise.all([
      page.waitForEvent("filechooser", { timeout: 6000 }).catch(() => null),
      uploadFromDesktop.click(),
    ]);
    if (menuChooser) {
      await menuChooser.setFiles(videoPath);
      return;
    }
  }

  // Final fallback: attached file input
  const fileInput = page.locator('input[type="file"][accept*="video"], input[type="file"]').first();
  await fileInput.waitFor({ state: "attached", timeout: 10_000 });
  await fileInput.setInputFiles(videoPath);
}

export async function enforceMetaDestination(page, destination) {
  if (destination !== "instagram" && destination !== "facebook") {
    throw new Error(`Unsupported Meta destination "${destination}". Expected "instagram" or "facebook".`);
  }
  const other = destination === "instagram" ? "facebook" : "instagram";
  const shareToDropdown = page
    .locator('div[aria-haspopup="listbox"], div[role="combobox"], div[role="button"]:has-text("leselaut")')
    .first();
  if (!(await shareToDropdown.isVisible({ timeout: 3000 }).catch(() => false))) {
    throw new Error(`Safety abort: Meta destination selector is not visible; refusing to post without proving exclusive "${destination}" targeting.`);
  }
  await shareToDropdown.click();
  await humanPause(400, 700);
  const menu = page.locator('div[role="dialog"], div[role="menu"], div[role="listbox"]').last();
  const checkboxes = menu.locator('input[type="checkbox"], div[role="checkbox"]');
  const count = await checkboxes.count().catch(() => 0);
  if (count === 0) {
    await page.keyboard.press("Escape").catch(() => {});
    throw new Error(`Safety abort: Meta destination menu exposed 0 checkboxes; cannot verify exclusive "${destination}" selection.`);
  }

  let targetMatches = 0;
  for (let i = 0; i < count; i++) {
    const cb = checkboxes.nth(i);
    const label = ((await cb.textContent().catch(() => "")) || (await cb.getAttribute("aria-label").catch(() => "")) || "").toLowerCase();
    const isTarget = label.includes(destination);
    const isOther = label.includes(other);
    const ariaChecked = await cb.getAttribute("aria-checked").catch(() => null);
    const isChecked = await cb.isChecked().catch(() => ariaChecked === "true");
    if (isTarget) {
      targetMatches++;
      if (targetMatches === 1 && !isChecked) {
        await cb.click();
        await humanPause(200, 400);
      } else if (targetMatches > 1 && isChecked) {
        await cb.click();
        await humanPause(200, 400);
      }
    } else if (isChecked) {
      // Uncheck BOTH the other platform AND any unrecognized/extra destination account
      await cb.click();
      await humanPause(200, 400);
    }
  }

  // Re-verify final checkbox state: EXACTLY 1 target checked, 0 other-platform, 0 unrecognized checked!
  let targetCheckedCount = 0;
  let otherCheckedCount = 0;
  let unknownCheckedCount = 0;
  for (let i = 0; i < count; i++) {
    const cb = checkboxes.nth(i);
    const label = ((await cb.textContent().catch(() => "")) || (await cb.getAttribute("aria-label").catch(() => "")) || "").toLowerCase();
    const ariaChecked = await cb.getAttribute("aria-checked").catch(() => null);
    const isChecked = await cb.isChecked().catch(() => ariaChecked === "true");
    if (!isChecked) continue;
    if (label.includes(destination) && !label.includes(other)) {
      targetCheckedCount++;
    } else if (label.includes(other)) {
      otherCheckedCount++;
    } else {
      unknownCheckedCount++;
    }
  }

  await page.keyboard.press("Escape").catch(() => {});
  await humanPause(300, 500);

  if (targetCheckedCount !== 1) {
    throw new Error(
      `Safety abort: Expected exactly 1 "${destination}" account checked in Meta destination menu (found ${targetCheckedCount}).`
    );
  }
  if (otherCheckedCount > 0 || unknownCheckedCount > 0) {
    throw new Error(
      `Safety abort: Cross-posting guard tripped — "${other}" checked=${otherCheckedCount}, unrecognized checked=${unknownCheckedCount} for "${destination}" job.`
    );
  }
  return { destination, exclusive: true };
}

export async function scheduleMetaReel(page, job) {
  const expectedDestination = job.kind === "fb_reel" ? "facebook" : "instagram";
  if (job.destination && job.destination !== expectedDestination) {
    throw new Error(
      `Destination mismatch for ${job.jobId}: kind="${job.kind}" requires destination="${expectedDestination}", got "${job.destination}"`
    );
  }
  assertFutureSchedule(job);
  await ensureMetaLoggedIn(page);
  logLine("meta", `Starting exclusive ${expectedDestination} Reel schedule: ${path.basename(job.videoPath)}`);

  try {
    await page.goto("https://business.facebook.com/latest/reels_composer", {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    await page.waitForTimeout(4500);

    // 1. Enforce exclusive destination targeting (NEVER cross-post IG <-> FB!)
    await enforceMetaDestination(page, expectedDestination);

    // 2. Upload *_IG.mp4 via "Add Video" button + filechooser
    await attachVideoViaButtonOrChooser(
      page,
      [
        page.locator('div[role="button"]:has-text("Add Video"), button:has-text("Add Video")').first(),
        page.locator('div[role="button"]:has-text("Add video"), button:has-text("Add video")').first(),
      ],
      job.videoPath
    );
    logLine("meta", "Reel video attached; filling caption & waiting for upload...");
    await page.waitForTimeout(3000);

    // 3. Fill Reel caption
    const captionBox = page
      .locator('div[role="textbox"][contenteditable="true"], textarea[placeholder*="Describe your reel" i]')
      .first();
    await captionBox.waitFor({ state: "visible", timeout: 30_000 });
    await captionBox.click();
    await page.keyboard.press("Meta+A");
    await page.keyboard.press("Backspace");
    await page.keyboard.insertText(job.caption);
    await humanPause(500, 900);

    await waitForMetaUploadReady(page, 12);

    // 4. Wait for Next button to become enabled, then advance Create -> Edit -> Share
    for (let step = 0; step < 2; step++) {
      const nextBtn = page.locator('div[role="button"]:has-text("Next"), button:has-text("Next")').last();
      await nextBtn.waitFor({ state: "visible", timeout: 30_000 });
      // Wait up to 90s for upload processing to enable Next
      const enableDeadline = Date.now() + 90_000;
      while (Date.now() < enableDeadline) {
        const disabled = await nextBtn.isDisabled().catch(() => false);
        const ariaDisabled = await nextBtn.getAttribute("aria-disabled").catch(() => null);
        if (!disabled && ariaDisabled !== "true") break;
        await page.waitForTimeout(2000);
      }
      await nextBtn.click();
      logLine("meta", `Clicked Next (step ${step + 1}/2)`);
      await humanPause(1800, 2600);
    }

    // 5. Choose "Schedule" option inside "Scheduling options" segmented bar
    // Safety verify we are on the Scheduling options screen ("Share now" + "Save as draft" visible)
    await page.getByText("Scheduling options", { exact: false }).first().waitFor({ state: "visible", timeout: 15_000 });
    const scheduleOption = page.getByText("Schedule", { exact: true }).first();
    await scheduleOption.waitFor({ state: "visible", timeout: 10_000 });
    await scheduleOption.click();
    logLine("meta", "Clicked 'Schedule' under Scheduling options");
    await humanPause(1000, 1500);

    // 6. Set IST Date & Time
    await fillMetaScheduleDateTime(page, job.date, job.timeIST);
    await humanPause(600, 1000);

    // 7. Click final Schedule submit button (bottom-right primary button, strictly .last() — never Share!)
    const submitCandidates = [
      page.getByRole("button", { name: /^Schedule$/i }).last(),
      page.getByText("Schedule", { exact: true }).last(),
    ];
    let clickedSubmit = false;
    for (const btn of submitCandidates) {
      if (await btn.isVisible({ timeout: 3000 }).catch(() => false)) {
        const lbl = ((await btn.textContent().catch(() => "")) || "").trim();
        if (/^schedule$/i.test(lbl)) {
          await btn.click();
          clickedSubmit = true;
          logLine("meta", "Clicked final 'Schedule' submit button");
          break;
        }
      }
    }
    if (!clickedSubmit) {
      throw new Error("Safety abort: could not locate final 'Schedule' submit button.");
    }
    await page.waitForTimeout(7000);
    await assertNoMetaAlert(page, job.jobId);

    const shot = await saveDiagnosticScreenshot(page, `meta_reel_scheduled_${job.jobId}`);
    const verifiedInPlanner = await verifyScheduledInPlanner(page, job.caption);
    if (!verifiedInPlanner) {
      throw new Error(
        `Meta Reel submit did not appear in Scheduled Posts planner for ${job.jobId}. Inspect screenshot: ${shot}`
      );
    }
    logLine("meta", `Scheduled & verified exclusive ${expectedDestination} Reel for ${job.publishAtISO}`);
    return { confirmationScreenshot: shot, verifiedInPlanner, destination: expectedDestination };
  } catch (err) {
    const shot = await saveDiagnosticScreenshot(page, `meta_reel_err_${job.jobId}`);
    err.screenshotPath = shot;
    throw err;
  }
}

export async function scheduleFacebookReel(page, job) {
  if (job.kind !== "fb_reel") {
    throw new Error(`scheduleFacebookReel only accepts kind="fb_reel" (got "${job.kind}")`);
  }
  return scheduleMetaReel(page, { ...job, destination: "facebook" });
}

export async function scheduleFacebookLongVideo(page, job) {
  assertFutureSchedule(job);
  await ensureMetaLoggedIn(page);
  logLine("meta", `Starting Facebook Native 16:9 Long-Form schedule: ${path.basename(job.videoPath)}`);

  try {
    await page.goto("https://business.facebook.com/latest/composer", {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    await page.waitForTimeout(4500);

    // 1. Enforce exclusive Facebook-only targeting (never attach 16:9 long-form video to Instagram!)
    await enforceMetaDestination(page, "facebook");

    // 2. Upload 16:9 MP4 via Add video / Add photo/video button
    await attachVideoViaButtonOrChooser(
      page,
      [
        page.locator('div[role="button"]:has-text("Add video"), button:has-text("Add video")').first(),
        page.locator('div[role="button"]:has-text("Add photo/video"), button:has-text("Add photo/video")').first(),
      ],
      job.videoPath
    );
    logLine("meta", "Long-form MP4 attached; filling title & post copy...");
    await page.waitForTimeout(3000);

    // 3. Video Title (if visible)
    const titleInput = page
      .locator('input[placeholder*="title" i], input[aria-label*="Video title" i], input[aria-label*="Title" i]')
      .first();
    if (await titleInput.isVisible({ timeout: 10_000 }).catch(() => false)) {
      await titleInput.click();
      await page.keyboard.press("Meta+A");
      await page.keyboard.insertText(job.title);
      await humanPause(300, 600);
    }

    // 4. Post Copy / Description
    const copyBox = page.locator('div[role="textbox"][contenteditable="true"]').first();
    await copyBox.waitFor({ state: "visible", timeout: 20_000 });
    await copyBox.click();
    await page.keyboard.press("Meta+A");
    await page.keyboard.insertText(job.caption);
    await humanPause(400, 700);

    // 5. Custom Thumbnail (if Upload Image control is visible)
    if (job.thumbnailPath) {
      const uploadThumbBtn = page.locator('div[role="button"]:has-text("Upload image"), button:has-text("Upload image")').first();
      if (await uploadThumbBtn.isVisible({ timeout: 4000 }).catch(() => false)) {
        const [chooser] = await Promise.all([
          page.waitForEvent("filechooser", { timeout: 8000 }).catch(() => null),
          uploadThumbBtn.click(),
        ]);
        if (chooser) {
          await chooser.setFiles(job.thumbnailPath);
          logLine("meta", `Uploaded Facebook thumbnail: ${path.basename(job.thumbnailPath)}`);
          await humanPause(800, 1200);
        }
      }
    }

    // 6. Wait for upload completion
    await waitForMetaUploadReady(page, 20);

    // 7. Toggle Scheduling ("Set date and time") ONLY if not already enabled
    const scheduleSwitch = page
      .locator('input[type="checkbox"][aria-label*="Set date and time" i], [role="switch"][aria-label*="Set date and time" i]')
      .first();
    if (await scheduleSwitch.isVisible({ timeout: 8000 }).catch(() => false)) {
      const ariaChecked = await scheduleSwitch.getAttribute("aria-checked").catch(() => null);
      const checked = await scheduleSwitch.isChecked().catch(() => ariaChecked === "true");
      if (!checked) {
        await scheduleSwitch.click();
        await humanPause(600, 1000);
      }
    }

    await fillMetaScheduleDateTime(page, job.date, job.timeIST);
    await humanPause(500, 900);

    // 8. Click Schedule — guard that button explicitly says Schedule
    const scheduleSubmit = page
      .locator('div[role="button"]:has-text("Schedule"), button:has-text("Schedule")')
      .last();
    await scheduleSubmit.waitFor({ state: "visible", timeout: 10_000 });
    const scheduleLabel = ((await scheduleSubmit.textContent().catch(() => "")) || "").trim();
    if (!/schedule/i.test(scheduleLabel)) {
      throw new Error(`Safety abort: Meta Long-Form submit button reads "${scheduleLabel}" instead of "Schedule".`);
    }
    await scheduleSubmit.click();
    await page.waitForTimeout(7000);
    await assertNoMetaAlert(page, job.jobId);

    const shot = await saveDiagnosticScreenshot(page, `fb_long_scheduled_${job.jobId}`);
    const verifiedInPlanner = await verifyScheduledInPlanner(page, job.title || job.caption);
    if (!verifiedInPlanner) {
      throw new Error(
        `Facebook Long-Form submit did not appear in Scheduled Posts planner for ${job.jobId}. Inspect screenshot: ${shot}`
      );
    }
    logLine("meta", `Scheduled & verified Facebook Native Long-Form for ${job.publishAtISO}`);
    return { confirmationScreenshot: shot, verifiedInPlanner };
  } catch (err) {
    const shot = await saveDiagnosticScreenshot(page, `fb_long_err_${job.jobId}`);
    err.screenshotPath = shot;
    throw err;
  }
}

export async function postFacebookFirstComment(page, job) {
  if (!job.fbFirstComment) return { posted: false, reason: "No first comment configured" };
  await ensureMetaLoggedIn(page);

  const searchSnippet = (job.title || job.caption || "").split("\n")[0].slice(0, 36).trim();
  logLine("meta", `Looking for published Facebook post matching "${searchSnippet}" to add first comment...`);

  try {
    await page.goto("https://business.facebook.com/latest/posts/published_posts", {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });
    await page.waitForTimeout(5000);

    // Locate published row matching the title/caption snippet
    const row = page.locator('tr, div[role="row"]').filter({ hasText: searchSnippet }).first();
    if (!(await row.isVisible({ timeout: 10_000 }).catch(() => false))) {
      return { posted: false, reason: `Published post "${searchSnippet}" not visible yet in Meta Business Suite` };
    }

    await row.click();
    await page.waitForTimeout(3000);

    // Look for "View post" link to open native Facebook post or inline comment input
    const commentInput = page
      .locator('div[role="textbox"][aria-label*="Write a comment" i], div[role="textbox"][aria-label*="Comment" i]')
      .first();

    if (!(await commentInput.isVisible({ timeout: 5000 }).catch(() => false))) {
      // Strictly match post permalink URLs — never generic profile links
      const viewPostLink = page
        .locator('a:has-text("View post"), a[href*="/posts/"], a[href*="/videos/"], a[href*="/reel/"], a[href*="permalink"]')
        .first();
      if (await viewPostLink.isVisible({ timeout: 4000 }).catch(() => false)) {
        const href = await viewPostLink.getAttribute("href");
        if (href && /\/(posts|videos|reel|watch)|permalink|story_fbid/i.test(href)) {
          await page.goto(href, { waitUntil: "domcontentloaded", timeout: 60_000 });
          await page.waitForTimeout(4000);
        }
      }
    }

    const activeCommentBox = page
      .locator('div[role="textbox"][aria-label*="Write a comment" i], div[role="textbox"][aria-label*="Comment as" i]')
      .first();
    await activeCommentBox.waitFor({ state: "visible", timeout: 15_000 });
    await activeCommentBox.click();
    await page.keyboard.insertText(job.fbFirstComment);
    await humanPause(300, 600);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(3000);

    const shot = await saveDiagnosticScreenshot(page, `fb_comment_${job.jobId}`);
    logLine("meta", `Posted Facebook first comment for ${job.jobId}`);
    return { posted: true, screenshotPath: shot };
  } catch (err) {
    const shot = await saveDiagnosticScreenshot(page, `fb_comment_err_${job.jobId}`);
    err.screenshotPath = shot;
    throw err;
  }
}
