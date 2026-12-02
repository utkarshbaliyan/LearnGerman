---
name: leselaut-content-qa
description: >-
  Pre-publish quality assurance and viral potential auditor for LeseLaut YouTube
  long-form videos, Podcasts, YouTube Shorts, Instagram Reels, Carousels, Stories,
  Thumbnails, and daily upload bundles. Use whenever auditing, reviewing, or
  checking content before posting, or after rendering new videos, thumbnails, or
  social assets.
---

# LeseLaut Content QA & Viral Audit Skill

A strict, pre-publish quality gate for every LeseLaut asset (YouTube + Instagram).
**Rule:** Nothing gets uploaded until it passes both **Automated Technical Checks** (audio, video, safe zones, metadata) and **Multimodal Visual + Viral Rubric Inspection** (`>= 85/100` with **zero P0 blockers**).

---

## Step 1: Run Automated Technical Probe

Run the bundled auditor script on a single file or an entire daily bundle folder:

```bash
python3 .agents/skills/leselaut-content-qa/scripts/audit_content.py \
  --target "<path-to-file-or-folder>" \
  --frames-dir "/tmp/leselaut-qa-frames" \
  --safe-zone-overlay
```

Optional `--type` override (auto-detected from filename/dimensions if omitted):
`yt-long` | `podcast` | `course` | `compilation` | `yt-short` | `ig-reel-tier1` | `ig-reel-tier2` | `thumbnail` | `carousel` | `story`

The script automatically checks:
- **Video container & framing:** Resolution (`1920x1080`, `1080x1920`, `1280x720`, `1080x1350`), aspect ratio, `yuv420p`, FPS (`>= 24`), file size (`< 2 MB` for thumbnails).
- **Duration discipline:** Shorts `15–45s`, IG Tier-1 `12–24s`, IG Tier-2 `15–32s`, Podcasts `12–18m`, Courses `14–22m`.
- **Audio engineering:** Exact `48 kHz` sample rate, `-14.0 LUFS` (±1.5 LU) integrated loudness, `<= -1.0 dBTP` true peak (no clipping), opening hook silence (`<= 0.5s` at `0.0s`), and mid-video dead air detection.
- **Caption & platform hygiene:** Flags banned cross-platform leaks (`"Watch on YouTube"`, `"Tag X/60"`, `"all PDFs free forever"`), verifies ManyChat trigger keywords on IG captions and `leselaut.com` funnel links.
- **Key-frame extraction + Safe-Zone Overlays:** Extracts `0.2s` (hook), `2.5s` (3s hold), `50%` (mid-frame), and `92%` (CTA/loop) frames plus red safe-zone overlay copies (`*_safezone.png`).

---

## Step 2: Visual & Safe-Zone Inspection

Use `read_file` on the extracted `*_safezone.png` frames (and thumbnails/carousels) to visually inspect:
1. **0.2s Hook Frame:** Immediate visual action/conflict/question? Zero slow static title cards?
2. **Safe Zones (Red Boxes):**
   - **IG Reels (`1080x1920`):** Zero text/subtitles/buttons in Top (`y=0–90`), Bottom (`y=1480–1920`), or Right rail (`x=930–1080`).
   - **YT Shorts (`1080x1920`):** Zero text clipped on right edge (`x=920–1080`) or bottom (`y=1500–1920`).
   - **Thumbnails (`1280x720`):** Zero text/logo inside YouTube's bottom-right timestamp box (`x=1040–1280, y=610–720`), no pill text overflow (e.g., `B1 Intermediate`), unique scene/expression (not a recycled template).
3. **Typography & Overlap:** Dual subtitles crisp and legible on mobile? Sidebar text readable? No overlapping nameplates or callout boxes?

---

## Step 3: Score Viral Potential, Retention & YPP Safety

Read [audit-rubric.md](./references/audit-rubric.md) when scoring an asset and assign a **0–100 QA Score** across 5 pillars:
1. **Technical & Audio Polish (20 pts)**
2. **0–3s Hook & Packaging / CTR (25 pts)**
3. **Retention, Pacing & Visual Variety (20 pts)**
4. **Platform-Native Fit & Viral Shareability (20 pts)**
5. **YPP Safety, Brand Trust & Conversion Funnel (15 pts)**

### Verdict Thresholds
- **SHIP (`>= 85` & 0 P0s):** Ready to schedule/upload.
- **POLISH (`70–84` & 0 P0s):** Fix P1 items if time allows, or ship with noted A/B test.
- **HOLD (`< 70` or ANY P0 blocker):** Do **not** post. List exact file + line/timestamp fixes and re-run Step 1 after patching.

---

## Step 4: Output Format

Always present audit results in this compact structure:
1. **Scoreboard Table:** Asset | Type | Tech/Audio | Visual/SafeZone | Viral Score | Verdict (`SHIP` / `POLISH` / `HOLD`).
2. **P0 Blockers (Must Fix Before Upload):** Exact file, timestamp/pixel coordinates, and root-cause script (`podcast_engine.py`, `ep_engine.py`, `shorts.py`, `thumbs.py`, etc.).
3. **P1 High-Leverage Upgrades:** Specific hook, title, thumbnail, or pacing tweaks to raise CTR / Stayed-to-Watch / Sends-per-Reach.
