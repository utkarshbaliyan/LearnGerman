# LeseLaut Pre-Publish Audit Rubric (v2.2 · 0–100 Points)

Use this rubric alongside `scripts/audit_content.py` (**Gate v2.2**) output, extracted WAV spot-checks, and `*_safezone.png` frame inspections. Keep **technical pass** and **separate authentic human listening/visual/editorial approval** distinct.

---

## Automatic Technical P0 Blockers (`audit_content.py` v2.2)

Any single item below = automatic **HOLD** until fixed (ineligible for SHIP or `--promote`):
- **Skipped or incomplete analysis:** `--skip-audio`, missing loudness/true-peak measurement, analyzer error, or `--min-score < 85`.
- **Audio defect:** Sample rate != `48000 Hz`, loudness outside `-14.0 ± 1.5 LUFS`, clipping (`> -0.3 dBTP` or clipping bursts), vocal-band micro-dropouts `> 3.0/min`, abrupt word cuts `> 3.0/min`, clicks/pops `> 2.0/min`, squeaky voice pitch (`median F0 > 240 Hz`), or `> 0.6s` opening silence (`> 0.3s` is P1).
- **Duration / framing / metadata defect:** Vertical runtime `> 54.00s` on any platform (`yt-short`, `ig-reel-tier1`, `ig-reel-tier2`, `fb-reel`), missing/invalid/out-of-range `*_chapters.json` on course or podcast, missing/invalid/non-German-only `*_language_share.json` on podcast, unreadable FPS (`<= 0`) or `< 24 fps`, non-`yuv420p`, vertical letterbox bars, or analyzer exception.
- **Wrong platform leak:** Instagram Reel mentions `"YouTube"`, `"Link in description"`, `"Subscribe"`, or `"Tag X/60"`.

## Mandatory Editorial & Human P0 Blockers (Verified Separately)

Any single item below = editorial **HOLD** even if `audit_content.py` returns `SHIP`:
- **Stale or mismatched approval:** Missing/mismatched `sha256` digest against the final scheduled file, skipped audio check, or chapter cues exceeding actual video runtime.
- **Podcast language violation (POD-01):** Any English voiceover in a podcast or podcast extract (every spoken prompt, answer, transition, and CTA must be German, verified via measured first-pass and full-episode language-share report; English belongs only in optional captions and companion transcripts).
- **Internal notes leak:** Captions contain internal Facebook/ManyChat/filename instructions.
- **Generic intro or dark end card in Short/Reel:** Vertical starts with a static agenda/welcome card instead of conflict at `0.0s`, or ends on a dark full-screen sales card instead of keeping the live scene visible.
- **Safe-zone collision or bad crop:** Essential subtitles, quiz options, or CTA buttons sit outside IG (`x < 925, y: 90–1470`) or Shorts (`x < 920, y < 1500`), or vertical crop cuts off the speaker's face or active prop/form.
- **Thumbnail defect:** Recycled identical template frame/pose across episodes, text overflowing pill/badge, or logo/text covered by YouTube's bottom-right timestamp (`x=1040–1280, y=610–720`).
- **Funnel / CTA conflict:** Multiple competing CTAs in one caption (e.g., asking for A/B/C comment *and* a ManyChat keyword), colliding IG keywords, dead/private destination URL, or claims contradicting free guest access on `leselaut.com`.
- **Unverified factual or TTS error:** Unverified German legal/tax/housing/transit claims (must verify against `BGB §551`, `BMG §19`, `EStG §39c`, `bahn.de`) or awkward TTS pronunciation of symbols/numbers/names.

---

## 5-Pillar Scoring Breakdown (100 Points Total)

### 1. Technical & Audio Polish (20 pts)
- **5 pts:** Exact resolution, aspect ratio, `yuv420p`, readable `fps >= 24`, valid `sha256` + matching chapter cues.
- **5 pts:** `48 kHz` stereo AAC, `-14.0 LUFS ± 1.5 LU`, True Peak `<= -1.0 dBTP`.
- **5 pts:** Zero mid-video dead air (`> 3.5s`), opening silence `<= 0.3s`, clean transitions.
- **5 pts:** Natural human-verified speech clarity on headphones and phone speaker (no stutters, dropouts, or music masking).

### 2. 0–3s Hook & Packaging / CTR (25 pts)
- **10 pts:** Spoken conflict, surprising mistake, or learner question starts at `0.0s` (no 14s agenda card or slow welcome).
- **10 pts:** Thumbnail / cover frame has high emotional contrast, clear focal subject, `<= 4` bold words, and instant curiosity gap (distinct from title).
- **5 pts:** Title/caption creates relatable Germany tension and aligns truthfully with the actual episode conflict.

### 3. Retention, Pacing & Learner Action (20 pts)
- **7 pts:** First learner turn inside `20s` with a genuine response pause (`~4s`) and demonstrated answer; story starts by `0:45`.
- **7 pts:** Tight duration discipline (A1 Story-First `9–11m` within `8.5–13.5m` gate; Podcasts by level: `A1 9:00–10:00`, `A2 10:30–12:00`, `B1 13:00–15:00`; Shorts/Reels `15–35s`, podcast cutdowns `15–22s`); no 90–141s vocabulary dumps.
- **6 pts:** Readable mobile subtitles + visual aids (`der/die/das` cards, highlighted forms/documents held long enough to read, varied quiz answer positions).

### 4. Platform-Native Fit & Shareability (20 pts)
- **YouTube Long-Form:** Accurate timeline-generated chapters, working `leselaut.com` companion embed, clear next-episode bridge.
- **YouTube Shorts:** Viewer-verified Related Video link, native framing around speaker/prop, high Stayed-to-Watch potential.
- **Instagram Reels:** Clean `1080×1920` export, loop-friendly ending (no dark end card), strong DM-share (*Sends per Reach*) or *Save* value, single collision-free CTA.

### 5. Brand Trust, Editorial Accuracy & Conversion Funnel (15 pts)
- **5 pts:** Original human editorial structure (passes YouTube authenticity standards; unique scenes and hooks).
- **5 pts:** Natural, accurate German (consistent names like *Herr Sharma*, accurate grammar/spellings, verified Germany facts).
- **5 pts:** Honest, working free-guest funnel to `leselaut.com` (verified destination plays and opens practice cleanly).

---

## Live Performance Feedback Loop (48h & 7d Snapshots)
- **YT Long-Form:** Watch 48h CTR (`> 4.5%`), 30s retention (`> 65%`), dips at vocab/transition blocks, and AVD.
- **YT Shorts:** Watch Stayed-to-Watch (`> 65–70%`) and Related Video clicks.
- **IG Reels:** Watch 3s hold (`> 65%`), watch time, Sends/Reach, Saves/Reach, and profile actions.
- **Funnel:** Compare practice starts per 1,000 reached viewers and Day-7 learner return across matched formats.
