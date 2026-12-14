---
name: leselaut-multi-agent-gate
description: >-
  Multi-agent evaluation, research, and pre-ship / pre-publish auditing system
  for LeseLaut. Coordinates parallel specialist reviewers using Dual-Model
  Orchestration (Gemini High/Flash + Codex CLI via dispatch_codex.py, with
  native Antigravity subagents on quota failover) to evaluate features BEFORE
  building, audit code/UI/security BEFORE shipping, and audit audio/visuals/
  editorial quality BEFORE publishing.
---

# LeseLaut Multi-Agent Quality Gate & Feature Council

Use this skill whenever:
1. **Before building any new feature** (Run **Gate 1: Pre-Build Feature Council**)
2. **Before merging a PR or making any site/code change live** (Run **Gate 2: Pre-Ship Live Audit Panel**)
3. **Before posting or scheduling any video, podcast, short, reel, or thumbnail** (Run **Gate 3: Pre-Publish Content Audit Panel**)

**Core Rule:** Never rely on a single pass by the builder or on static checks alone. Separate **research/planning**, **building**, and **independent cross-model auditing** across **Gemini (Antigravity High/Flash)** and **GPT/Codex (`dispatch_codex.py` — `gpt-6.2-sol` for routine code/diff audits, `gpt-6.3-astra` for architecture/security, with automatic failover to Antigravity subagents when Codex is in `RED`/cooldown)**. Keep technical scores and editorial/human verdicts distinct.

---

## Gate 1: Pre-Build Feature Council (Before Writing Code)

Before implementing any new feature, page, or pipeline change, run **cross-model pre-build evaluation** in parallel:

1. **Role: `Feature Researcher & Learner Critic`** (`invoke_subagent`, `research`, `Model: "flash"`)
   - Research how top language-learning apps (Duolingo, Seedlang, DW Nicos Weg, LingQ, Easy German) solve this problem.
   - Check existing LeseLaut files so we don't duplicate existing routes, data, or components.
   - Challenge: *Does this genuinely improve German learning, retention, or conversion—or is it bloat?*
2. **Role: `Architecture, Security & Cost Reviewer`** (**Codex via `dispatch_codex.py --task architecture`** — `gpt-6.3-astra` in GREEN / `gpt-6.2-sol` in YELLOW; fallback to `research` subagent in RED)
   - Read `AGENTS.md`, `docs/SECURITY_HARDENING.md`, and affected files.
   - Verify compliance with LeseLaut invariants: Vinext/Vite 8 compatibility, AWS EC2 + SQLite + Supabase Auth boundaries, ~INR 0 additional cost, additive migrations, no secret/PII leaks, and Cloudflare legacy build compatibility.
   - Identify edge cases, failure modes, and minimal file-by-file scope.
3. **Role: `UX & Viral-Fit Evaluator`** (`invoke_subagent`, `research`, `Model: "flash"`)
   - Read `.agents/skills/leselaut-web-ui-design/SKILL.md` and affected pages.
   - Verify Light + Dark theme token compliance (`app/platform-colours.css`), mobile-first layout (`390×844`), zero login walls on public entry points, and clean navigation (`<= 6` top links).

### Gate 1 Output & Decision
Synthesize all 3 reports into a **Feature Verdict**:
- **GO:** Clear learner value, zero invariant conflicts, scoped file-by-file plan. Proceed to build.
- **REVISE:** Good idea, but adjust scope/UX/architecture first (list exact changes).
- **NO-GO:** Low impact, duplicates existing functionality, or violates cost/security boundaries.

---

## Gate 2: Pre-Ship Live Audit Panel (Before Merging / Going Live)

Before pushing, opening a PR, or deploying any website/code change, run automated checks **and** spawn **3 parallel auditing subagents**:

### Mandatory Automated Checks (Run First)
```bash
npx tsc --noEmit
python3 .agents/skills/leselaut-web-ui-audit/scripts/audit_site_ui.py
npm run test:checks
```

### Parallel Auditing Specialists
1. **Role: `Code & Security Diff Auditor`** (**Codex via `dispatch_codex.py --task review --uncommitted`** for routine diffs or **`--task security --uncommitted`** for auth/API/SQLite changes; fallback to `research` subagent in RED/cooldown)
   - Inspect `git diff` against `AGENTS.md` and `docs/SECURITY_HARDENING.md`.
   - Flag bugs, race conditions, broken auth/JWT checks, prototype-pollution risks, hardcoded counts, or broken Cloudflare/AWS parity.
   - Automatically records the diff review hash in `weekly_ledger.json` to satisfy the `PreToolUse` pre-push gate.
2. **Role: `UI Copy & Design Auditor`** (`research` subagent, `Model: "flash"`)
   - Review all changed pages against `leselaut-web-ui-audit` (`>= 85/100`, 0 P0s).
   - Catch dev/CI jargon leaks, self-sabotaging beta disclaimers, hardcoded hex colors breaking dark mode, and nav/header drift.
3. **Role: `Live Visual, Consent & Mobile QA`** (`browser` subagent, `Model: "flash"`, when UI/CSS/analytics/embeds changed)
   - Open the changed routes in a fresh signed-out browser at Desktop (`1440×900`) and Mobile (`390×844`) in both Light and Dark themes.
   - Verify actual interactive learner journeys (play/seek/rewatch/practice/progress), consent gates (zero optional analytics requests after Decline), zero overflow, broken images, or console errors. HTTP 200 or static scans alone do not establish pass.

### Gate 2 Ship Rule
- **0 P0 blockers** across all 3 auditors + passing `tsc` & tests = **READY TO SHIP**.
- **Any P0 blocker** = **HOLD**, fix root cause, and re-verify before merging.

---

## Gate 3: Pre-Publish Content Audit Panel (Before Posting Any Video/Audio/Social)

Nothing gets uploaded to YouTube or Instagram until it passes **both** the hardened automated gate and the **3-agent content panel**:

### Step 1: Run Hardened Full-Duration Technical Gate
```bash
python3 .agents/skills/leselaut-content-qa/scripts/audit_content.py \
  --target "<path-to-file-or-folder>" \
  --frames-dir "/tmp/leselaut-qa-frames" \
  --safe-zone-overlay \
  --promote "<ready-to-post-folder>"
```
*(Pass `--dry-voice <path-to-pre-mix-voice.wav>` when available to audit raw speech before music mixing.)*

This scans **100% of the duration** (never truncated to 90s), fails closed if any analyzer errors, catches vocal-band dropouts even under music beds, clicks/pops, clipping bursts, and extracts 5-second WAV spot-check clips + safe-zone PNG frames.

### Step 2: Parallel Content Auditing Subagents
1. **Role: `Audio & Speech Integrity Auditor`** (`research` subagent)
   - Inspect the `audit_content.py` JSON metrics (`micro_dropouts_per_min`, `hard_cuts_per_min`, `clicks_pops_per_min`, `clipping_bursts`, `defect_timestamps`, `lufs`, `true_peak_db`, `median_f0_hz`).
   - **Listen to the extracted WAV spot-check clips** via `read_file` (opening, midpoint, and worst-defect timestamp) to confirm crisp, natural, unbroken German/English speech with zero robotic stutters, clipping, or abrupt cuts.
2. **Role: `Visual & Safe-Zone Auditor`** (`research` subagent)
   - Inspect every `*_safezone.png` frame and thumbnail via `read_file`.
   - Verify zero text inside red safe-zone overlays, crisp legible dual subtitles, no overlapping nameplates, and high-contrast clickable thumbnails.
3. **Role: `Viral Hook & Retention Critic`** (`research` subagent)
   - Score 0–3s hook energy, pacing, caption hygiene (no `"Watch on YouTube"` in IG, no stale `"Tag X/60"`), ManyChat CTA, and `leselaut.com` funnel link against `leselaut-content-qa/references/audit-rubric.md`.

### Gate 3 Publish Rule
- **SHIP:** Automated Gate v2.2 (`audit_content.py --promote`) passes (`gate_version: "2.2"`, unlowerable `>= 85/100`, 0 automated P0s, `eligible_for_promotion: true`, `sha256` recorded, never `--skip-audio`) **AND** separate authentic human review (listening, visual, editorial) bound to the exact final `sha256` confirms clean audio listening, chapter-vs-runtime match, safe-zone visual compliance, POD-01 German-only podcast audio, zero dark end cards, and accurate German/facts.
- **HOLD:** Any broken speech, click/pop, clipping burst, safe-zone collision, dark end card on verticals, POD-01 English voiceover in podcasts, out-of-range chapters, caption leak, or analyzer error. Never bypass `--promote` to upload a `HOLD` file. Any file edit invalidates prior approval.

---

## Scaling Up for Large Multi-File Initiatives
If a task spans many independent files, modules, or a full batch of videos (5+ assets), use `run_workflow` (see the `run-workflow` skill) to fan out the specialist agents in parallel and aggregate their verdicts into one unified QA report.
