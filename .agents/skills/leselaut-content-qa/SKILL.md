---
name: leselaut-content-qa
description: >-
  Pre-publish quality assurance and viral potential auditor for LeseLaut YouTube
  long-form videos, Podcasts, YouTube Shorts, Instagram Reels, Carousels, Stories,
  Thumbnails, and daily upload bundles. Use whenever auditing, reviewing, or
  checking content before posting, or after rendering new videos, thumbnails, or
  social assets.
---

# LeseLaut Content QA & Viral Audit Skill (Gate v2.2)

A strict, fail-closed pre-publish quality gate for every LeseLaut asset (YouTube, Instagram, and Facebook).
**Rule:** Nothing gets uploaded until it passes **100% Full-Duration Automated Audio/Video Checks (`gate_version: 2.2`, unlowerable `>= 85/100` floor, `0 P0 blockers`, never `--skip-audio`)**, **Direct Human/Audio Spot-Check Listening**, and **Separate Authentic Editorial + Visual Safe-Zone Approval** bound to the exact final file SHA-256. Keep technical scores and editorial/listening verdicts distinct; any edit invalidates prior approvals.

---

## Step 1: Run Hardened Full-Duration Technical Probe

Run the bundled **100-Point Pre-Publish Gate (`audit_content.py`)** on a single file or an entire bundle folder. Pass `--promote <ready-to-upload-dir>` to enforce the **Hard Gate** (only assets scoring `>= 85/100` with **zero P0 blockers** are copied to ready-to-post; any `HOLD` or `POLISH` asset is blocked with exit code `2`):

```bash
python3 .agents/skills/leselaut-content-qa/scripts/audit_content.py \
  --target "<path-to-file-or-folder>" \
  --frames-dir "/tmp/leselaut-qa-frames" \
  --safe-zone-overlay \
  --promote "<ready-to-post-folder>"
```

Optional flags:
- `--dry-voice <path-to-voice.wav>` — Also audit the pre-mix dry voice stem before music mixing (strongly recommended for course/podcast renders).
- `--type <type>` — Override auto-detection: `yt-long` | `podcast` | `course` | `compilation` | `yt-short` | `ig-reel-tier1` | `ig-reel-tier2` | `fb-reel` | `thumbnail` | `carousel` | `story`.
- `--json-out <path>` — Save full structured report including exact `defect_timestamps`.

### What the Hardened Gate Enforces (Fail-Closed)
1. **Video Quality & Framing (15 pts):** Resolution, `yuv420p`, FPS `>= 24`, bitrate, and vertical letterbox bar detection.
2. **0–3s Hook & Opening Energy (15 pts):** Opening silence (`<= 0.3s` ideal, `> 0.6s` P0 in `audit_content.py`) and `0.2s → 2.5s` visual motion (`SSIM` frozen-card detector).
3. **Retention & Camera Pacing (15 pts):** Scene-cut rhythm (`scdet`) catching both frozen slideshows and hyperactive camera ping-pong.
4. **Voice Clarity, Adult Pitch & Full-Duration Speech Integrity (15 pts — Fail-Closed):**
   - Scans **100% of the audio track** (never truncated to 90s) using vocal-band (`300–3400 Hz`) filtering so background music beds cannot mask broken speech.
   - **Fail-closed:** If `fluency.py` or `pitch.py` fails or is missing, immediately raises a **P0 blocker** (never defaults to 0 defects).
   - **Strict P0 blockers (with exact `MM:SS` timestamps):**
     - Vocal-band micro-dropouts `> 3.0/min` (P1 `> 1.5/min`)
     - Abruptly cut/clipped word endings `> 3.0/min` (P1 `> 1.5/min`)
     - Digital clicks, pops, or waveform discontinuities `> 2.0/min` (P1 `> 0.5/min`)
     - Any digital clipping burst (`clipping_bursts > 0`)
     - Squeaky kid-like voice pitch (`median F0 > 240 Hz`)
5. **Music, Stereo Mix & Audio Eng. (15 pts):** `48 kHz`, stereo `2 ch`, `-14.0 ± 1.5 LUFS`, `<= -1.0 dBTP`, healthy `LRA`, zero mid-video dead air (`> 3.5s`).
6. **Length & Format Discipline (10 pts):** Course `8.5–16m` (`< 8.5m` P0), Podcast `8.5–20m` (covers A1 `9:00–10:00`, A2 `10:30–12:00`, B1 `13:00–15:00` targets cleanly), Verticals (`yt-short`, `ig-reel-tier1`, `ig-reel-tier2`, `fb-reel`): `15–54.00s` Plan v3 / `shorts_v3` sweet spot with a hard **`> 54.00s` P0 cap across all three platforms**. Matching asset-bound `*_chapters.json` (mandatory for course & podcast) and `*_language_share.json` (mandatory for podcast: POD-01 `german_only` 100% spoken German across first pass and whole episode; `90_10` strictly experimental only) are enforced as P0 gates.
7. **Packaging, Metadata & Hygiene (10 pts):** Paired thumbnail, caption leaks (`"Watch on YouTube"`, `"Tag X/60"`), ManyChat CTA, `leselaut.com` link.
8. **Viral Potential Readiness (5 pts):** Composite viral readiness bonus.
9. **Atomic Promotion & Digest Recording (`gate_version: 2.2`):** `--promote` refuses `--skip-audio` and `--min-score < 85`, stages the full package, re-hashes staged copies before commit, and blocks promotion (leaving destination untouched) if any asset fails (`HOLD`/`POLISH`), unreadable FPS (`<= 0`), or analyzer exception occurs. Every JSON record stores `sha256`, `audited_at`, `gate_version: "2.2"`, `eligible_for_promotion`, and `checks`; modifying a file or input invalidates prior approval.
10. **Mandatory Editorial & Human Checks (Not Automated in `audit_content.py`):** Verify chapter timestamps against actual runtime, confirm SHA-256 matches the final file being scheduled, confirm **POD-01 German-only spoken audio** (with measured first-pass and full-episode language-share report), confirm zero dark sales end cards on verticals, and confirm a single collision-free CTA/keyword.

---

## Step 2: Mandatory Audio Spot-Check + Visual & Safe-Zone Inspection

When `--frames-dir` is passed, `audit_content.py` extracts both **PNG frames** (`*_safezone.png`) and up to **3 short 5-second WAV spot-check clips** (opening `0–5s`, midpoint, and worst detected defect timestamp).

For high-stakes uploads (or full daily bundles), pair this with **Gate 3** of `leselaut-multi-agent-gate` (parallel Audio Auditor, Visual/Safe-Zone Auditor, and Viral/Retention Critic), or inspect directly with `read_file`:

1. **Direct Audio Listening (`read_file` on extracted `*.wav` clips):**
   - Confirm smooth, natural, unbroken German/English speech.
   - Reject (`HOLD`) on any robotic stutter, garbled syllable, voice crack, click/pop, abrupt word cut, or music overpowering speech.
2. **Visual & Safe-Zone Inspection (`read_file` on `*_safezone.png` & thumbnails):**
   - **0.2s Hook Frame:** Immediate visual action/conflict/question? Zero slow static title cards?
   - **IG Reels (`1080x1920`):** Zero essential text/subtitles/buttons outside `x < 925, y: 90–1470`; zero dark sales end cards; faces/forms never cropped off-frame.
   - **YT Shorts (`1080x1920`):** Zero text clipped outside `x < 920, y < 1500`; Related Video explicitly attached and viewer-verified.
   - **Thumbnails (`1280x720`):** Zero text/logo inside YouTube's bottom-right timestamp box (`x=1040–1280, y=610–720`), no pill text overflow, unique scene/expression.
   - **Typography & Overlap:** Dual subtitles crisp and legible on mobile? No overlapping nameplates or callout boxes?

---

## Step 3: Score Viral Potential, Retention & YPP Safety

Read [audit-rubric.md](./references/audit-rubric.md) when scoring an asset and assign a **0–100 QA Score** across 5 pillars:
1. **Technical & Audio Polish (20 pts)**
2. **0–3s Hook & Packaging / CTR (25 pts)**
3. **Retention, Pacing & Visual Variety (20 pts)**
4. **Platform-Native Fit & Viral Shareability (20 pts)**
5. **YPP Safety, Brand Trust & Conversion Funnel (15 pts)**

### Verdict Thresholds
- **SHIP (`>= 85`, 0 P0s, AND audio spot-checks clean):** Ready to schedule/upload.
- **POLISH (`70–84` & 0 P0s):** Fix P1 items if time allows, or ship with noted A/B test.
- **HOLD (`< 70`, ANY P0 blocker, or ANY audible speech break):** Do **not** post. List exact file, `MM:SS` timestamp/pixel coordinates, and root-cause script (`neural_voices.py`, `podcast_engine.py`, `ep_engine.py`, `shorts.py`, `thumbs.py`, etc.), then re-run Step 1 after patching.

---

## Step 4: Output Format

Always present audit results in this compact structure:
1. **Scoreboard Table:** Asset | Type | Audio/Speech Integrity | Visual/SafeZone | Viral Score | Verdict (`SHIP` / `POLISH` / `HOLD`).
2. **P0 Blockers (Must Fix Before Upload):** Exact file, `MM:SS` timestamp or pixel coordinates, and root-cause script.
3. **P1 High-Leverage Upgrades:** Specific hook, title, thumbnail, or pacing tweaks to raise CTR / Stayed-to-Watch / Sends-per-Reach.
