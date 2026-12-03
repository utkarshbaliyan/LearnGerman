---
name: leselaut-web-ui-audit
description: >-
  Repeatable UI, UX, information architecture, copy-purity, and viral-benchmark
  auditor for the LeseLaut website (leselaut.com). Use whenever auditing or
  rating the website, checking for unrelated/off-brand/stale text on About or
  other pages, reorganizing navigation or page content, comparing LeseLaut to
  viral language-learning websites, or verifying UI quality after any website
  change before shipping.
---

# LeseLaut Website UI, Content & Viral Benchmark Audit Skill

A repeatable quality gate for **leselaut.com** designed to run **after every website change** (new pages, copy edits, navigation tweaks, or styling updates).

**Rule:** Before shipping UI or content changes, run the automated codebase audit, inspect any changed pages against the **100-point rubric**, and compare key flows against **viral language-learning benchmarks** (`>= 85/100` with **zero P0 blockers** to `SHIP`).

---

## Step 1: Run the Automated Website UI & Copy Audit

Run the bundled Python auditor from the repository root:

```bash
python3 .agents/skills/leselaut-web-ui-audit/scripts/audit_site_ui.py
```

Useful flags:
- `--routes /about /course /` — audit specific routes only (defaults to all public routes in `app/`).
- `--save-baseline /tmp/leselaut-ui-baseline.json` — save a score snapshot before making edits.
- `--compare /tmp/leselaut-ui-baseline.json` — diff current findings and scores against a saved baseline after edits.
- `--json /tmp/leselaut-ui-audit.json` — write full structured findings to JSON.

The script automatically checks every public page, `SiteHeader`, and `SiteFooter` for:
1. **Unrelated / Internal / Off-Brand Copy Leaks:** Developer/CI jargon (`GitHub`, `automated schema`, `link checks`, `Vinext`, `SQLite`, `IDS grammis`), trust-eroding self-sabotaging beta/AI disclaimers (`beta project`, `can contain errors`, `still needs independent teacher review`), and duplicated disclaimers across pages.
2. **Stale Taglines & Hardcoded Counts:** Hardcoded numbers (`654 stories`, `144 interactive`) that drift from live data, or pages/footers that omit flagship viral hooks (A1 Animated Video Course, LeseLaut Café Podcasts).
3. **Information Architecture & Navigation Drift:** Duplicate `SiteHeader active="..."` claims across competing pages (e.g. `/course` vs `/video-course`), wrong active tabs (e.g. `/about` highlighting `today`), top-nav overcrowding (`> 6` primary links), and overlapping route purposes.
4. **Visual & Design System Parity:** Plain text-wall pages (`discovery-guide` / `information-page` with zero hero, visual media, or primary CTA) vs. modern showcase pages (`vc-showcase-hero`), plus hardcoded inline hex colors that bypass `app/platform-colours.css` and break dark mode.
5. **Accessibility & Conversion Hygiene:** Missing or duplicate `<h1>`, images missing `alt`/`width`/`height`, missing above-the-fold primary CTA, and missing cross-links into the learning loop.

---

## Step 2: Inspect Flagged Pages & Live Visuals

1. Open every page flagged with **P0** or **P1** findings using `read_file` to verify exact copy, layout structure, and user intent.
2. When a local dev server (`npm run dev`) or live URL (`https://leselaut.com`) is running and visual layout changed, also inspect **Desktop (`1440×900`)** and **Mobile (`390×844`)** in both **Light** and **Dark** themes (via the `browser` subagent or `LESELAUT_LAYOUT_AUDIT=1`).
3. Verify LeseLaut invariants from `CLAUDE.md`:
   - Shared light/dark palette stays in `app/platform-colours.css`, responsive overrides in `app/responsive.css`.
   - Account/theme controls belong in the top-right menu (`SiteMenu`).
   - Footer stays concise (`About`, `Privacy`, `Help & contact`).

---

## Step 3: Score & Compare Against Viral Language-Learning Websites

Read both reference guides before assigning final ratings:
- [ui-audit-rubric.md](./references/ui-audit-rubric.md) — **100-point rubric** across 5 pillars:
  1. **Information Architecture & Navigation Clarity (20 pts)**
  2. **Copy Purity, Brand Voice & Page Relevance (25 pts)**
  3. **Visual Hierarchy, Design Consistency & Theme Polish (20 pts)**
  4. **Viral Shareability, Trust & Conversion Funnel (20 pts)**
  5. **Mobile UX, Accessibility & Technical Hygiene (15 pts)**
- [viral-benchmarks.md](./references/viral-benchmarks.md) — side-by-side teardown against category-leading viral sites (**Duolingo**, **Seedlang**, **DW Nicos Weg**, **LingQ / Readlang**, **Easy German**).

### Verdict Thresholds
- **SHIP (`>= 85` & 0 P0s):** Clean, cohesive, viral-ready experience.
- **POLISH (`70–84` & 0 P0s):** Functional, but has noticeable IA, copy, or visual gaps vs. top competitors.
- **HOLD (`< 70` or ANY P0 blocker):** Fix P0 issues (unrelated copy leaks, broken/conflicting navigation, missing CTAs, dark-mode breaks) and re-run Step 1 before shipping.

---

## Step 4: Output Format

Always present audit results in this compact, actionable structure:

1. **Executive Scoreboard:** Overall Score (`XX/100`), Pillar Breakdown, Verdict (`SHIP` / `POLISH` / `HOLD`), and Delta vs. previous baseline (if `--compare` was used).
2. **Per-Page Rating Table:** Route | IA & Nav | Copy Purity | Visual Polish | Viral Fit | Score | Primary Issue.
3. **Unrelated, Stale & Misplaced Copy Findings:** Exact file + line number, quoted offending text, why it hurts trust/focus, and concrete fix (delete, move to `/privacy` or `/support`, or rewrite).
4. **Viral Competitor Gap Matrix:** How LeseLaut compares right now to **Duolingo**, **Seedlang**, **DW Nicos Weg**, **LingQ**, and **Easy German** across Homepage, Navigation, Course Hub, About Page, and Trust Signals.
5. **Prioritized Action Plan:**
   - **P0 Blockers (Fix Now):** Exact file + line + fix.
   - **P1 High-Impact Reorg & Redesign:** Page consolidation, nav simplification, visual parity upgrades.
   - **P2 Polish:** Micro-copy, social proof, and delight upgrades.
