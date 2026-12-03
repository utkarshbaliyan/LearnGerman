# LeseLaut Pre-Publish Audit Rubric (0–100 Points)

Use this rubric alongside `scripts/audit_content.py` output and visual inspection of extracted frames.

---

## Automatic P0 Blockers (Instant HOLD Regardless of Score)

Any single item below = **HOLD** until fixed:
- **Audio defect:** Sample rate != `48000 Hz` on newly rendered master, severe loudness mismatch (`< -18 LUFS` or `> -10.5 LUFS`), audible clipping (`> -0.3 dBTP`), or `> 1.0s` dead silence at `0.0s` on a Short/Reel.
- **Wrong platform leak:** Instagram Reel mentions `"YouTube"`, `"Link in description"`, `"Subscribe"`, or shows `"Tag X/60"`.
- **Generic intro in Short/Reel:** Podcast Short starts with or cuts into *"Welcome to LeseLaut Café!"* instead of staying inside the conflict/hook.
- **Safe-zone collision:** Essential subtitles, quiz options, or CTA buttons sit inside the IG bottom (`y > 1470`) or right (`x > 925`) UI dead zones, or text clips off-frame.
- **Thumbnail defect:** Recycled identical template frame/pose across episodes, text overflowing pill/badge, or logo/text covered by YouTube's bottom-right timestamp (`x=1040–1280, y=610–720`).
- **Monetization/Funnel violation:** Caption or CTA promises *"all PDFs/exercises free forever"* instead of taste-first free access (`Episode 1 + 120 exercises`).
- **TTS pronunciation glitch:** Raw symbols (`€3.50`, `3 A1`, `leselaut.com`) spoken awkwardly by German TTS.

---

## 5-Pillar Scoring Breakdown (100 Points Total)

### 1. Technical & Audio Polish (20 pts)
- **5 pts:** Exact resolution, aspect ratio, `yuv420p`, `>= 24 fps`.
- **5 pts:** `48 kHz` AAC audio, `-14.0 LUFS ± 1.5 LU`, True Peak `<= -1.0 dBTP`.
- **5 pts:** Zero dead air (`<= 0.5s` opening silence; no awkward pauses), clean transitions.
- **5 pts:** Natural voice pacing/pronunciation in first 30s (no robotic ear fatigue).

### 2. 0–3s Hook & Packaging / CTR (25 pts)
- **10 pts:** Spoken conflict, surprising mistake, or curiosity question starts at **`0.0s`** (no static title card).
- **10 pts:** Thumbnail / Cover frame has high emotional contrast, clear focal subject, `<= 4` bold words, and instant curiosity gap (distinct from the title, not repeating it verbatim).
- **5 pts:** Title/Caption headline creates urgency or relatable tension (*"Never say this in Germany"*, *"Why 38% of your salary vanishes"*).

### 3. Retention, Pacing & Visual Variety (20 pts)
- **7 pts:** Visual state changes frequently enough to prevent fatigue (Shorts/Reels: every `2–4s`; Long-form: camera zoom/close-up or scene beat every `20–30s`).
- **7 pts:** Tight duration discipline (Shorts `15–45s`, IG Tier-1 `12–22s`, IG Tier-2 `18–30s`, Podcasts `12–18m`).
- **6 pts:** Dual subtitles + visual aids (karaoke highlight, `der/die/das` cards, countdown timers `<= 3s`) are readable on a phone screen with zero UI overlap.

### 4. Platform-Native Fit & Viral Shareability (20 pts)
- **YouTube Long-Form:** Clear binge pathway (`Related Video` / Playlist / Chapter markers), mid-roll friendly pacing, strong search + browse appeal.
- **YouTube Shorts:** Hub-and-spoke bridge to a `Related Video` (Podcast, `E01`, or Mini-Compilation); high Stayed-to-Watch (`> 65%` potential).
- **Instagram Reels:**
  - *Tier 1 (AI Viral Series):* Full-bleed 9:16 visual thumb-stop, seamless loop engineered, high **DM-share ("Sends per Reach")** trigger (*"Send this to anyone moving to Germany"*).
  - *Tier 2 (LeseLaut Cuts):* High **Save** value (2/3 answers revealed, BOSS #3 in comments) + ManyChat keyword CTA (`A1`, `CASH`, `RENT`, `TAX`, `SURVIVE`, `WORDS`, `ROAST`, `PDF`, `QUIZ`).

### 5. YPP Safety, Brand Trust & Conversion Funnel (15 pts)
- **5 pts:** Passes YouTube "Inauthentic Content" standards (unique thumbnail, varied cold open, clear human editorial/educational structure).
- **5 pts:** Consistent LeseLaut visual identity and accurate, natural German (zero spelling/grammar errors in German text).
- **5 pts:** Clean taste-first funnel to `leselaut.com` (or ManyChat keyword) without spammy claims.

---

## 14-Day Live Performance Feedback Loop
When auditing already-published assets against YouTube Studio / IG Insights:
- **YT Long-Form CTR < 4.5% (48h):** Thumbnail + Title P0 redesign.
- **YT Long-Form 30s Retention < 65%:** Cut cold open shorter; start on action at `0.0s`.
- **YT Short Stayed-to-Watch < 65%:** Rewrite first 2 seconds or retire format.
- **IG Tier-1 3s Hold < 65% or Sends/Reach < 1.5%:** Upgrade visual hook or DM-share relatability.
