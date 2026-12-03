# LeseLaut Website UI & Content Audit Rubric (100 Points)

Use this rubric after running `scripts/audit_site_ui.py` to rate the overall site and individual pages.

---

## Pillar 1: Information Architecture & Navigation Clarity (20 pts)

- **Top-bar simplicity (0–6 pts):** Primary nav has `<= 6` crystal-clear destinations with zero overlap. Every nav label maps 1:1 to a single canonical hub (no competing `/course` vs. `/video-course` ambiguity).
- **Accurate active-state signaling (0–4 pts):** `SiteHeader active="..."` accurately reflects the current section. Utility pages (`/about`, `/privacy`, `/support`) do NOT falsely highlight `Home`/`Today` or `Account`.
- **Clear learning journey / hierarchy (0–6 pts):** A brand-new A1 learner knows in `< 3 seconds` where to start; returning learners can jump straight to Video Course, Podcasts, Stories, Vocabulary, or Grammar without guessing the difference between overlapping routes.
- **Footer & cross-linking discipline (0–4 pts):** Footer tagline accurately reflects the full product (Video Course, Podcasts, Stories, Books, Vocab, Grammar — not an outdated "beta stories" label). Cross-links move learners forward in the funnel instead of sending them to dead ends.

## Pillar 2: Copy Purity, Brand Voice & Page Relevance (25 pts)

- **Zero unrelated / internal / developer leaks (0–10 pts):** Public learner-facing pages NEVER expose internal engineering details (GitHub repo links, CI/CD checks, "automated schema, audio, and link checks", linguistics database acronyms like "IDS grammis", or internal TODOs). Keep technical/source attribution tucked cleanly on dedicated `/vocabulary/sources` or `/grammar/reference` pages — not on `/about` or landing hubs.
- **Confident, learner-first tone — no self-sabotaging disclaimers (0–8 pts):** Avoid repeating defensive "This is a beta project / AI-assisted material can contain errors / still needs independent teacher review" blocks across `/about`, `/support`, `/course`, and the footer. A single calm, tasteful accuracy/feedback note on `/support` (or a subtle one-liner on `/about`) is enough; never undermine trust right next to a CTA.
- **Dynamic, up-to-date product representation (0–4 pts):** No hardcoded counts (`654 stories`, `144 lessons`) that drift out of sync with actual data. Every overview page reflects LeseLaut's current flagship pillars (A1 Animated Video Course + LeseLaut Café Podcasts + Leveled Stories + Novels + FSRS Vocab + Grammar).
- **Scannable, benefit-driven microcopy (0–3 pts):** Short paragraphs (`<= 3` lines), strong subheadings, bullets/cards instead of dense prose walls.

## Pillar 3: Visual Hierarchy, Design Consistency & Theme Polish (20 pts)

- **Cross-page design parity (0–8 pts):** Utility and discovery pages (`/about`, `/course`, `/support`, `/stories`, `/books`) share the same modern visual polish, spacing rhythm, card hierarchy, and typography as the flagship showcase pages (`/video-course`, `/podcasts`). No jarring jump from rich illustrated cards to raw unstyled HTML text walls.
- **Above-the-fold clarity (0–6 pts):** Every major page has a clear visual anchor (eyebrow, strong `<h1>`, 1–2 line lead, primary CTA, and visual preview/illustration where appropriate) visible without scrolling on desktop and mobile.
- **Light & Dark theme discipline (0–6 pts):** Zero hardcoded inline hex colors (`style={{ background: '#...' }}`) that break dark mode. All colors flow through `app/platform-colours.css` tokens.

## Pillar 4: Viral Shareability, Trust & Conversion Funnel (20 pts)

- **Zero-friction first action (0–7 pts):** Visitors can start Episode 1, play a Podcast, or read Story 1 in **1 click** with **no login wall**, clearly communicated ("Start free — no account needed").
- **Viral hook visibility (0–7 pts):** LeseLaut's highest-virality assets (Frau Weber's A1 Animated Video Course, LeseLaut Café Real-Life Germany Podcasts, interactive dual-subtitle transcripts, printable PDFs) are surfaced prominently on the Homepage, About page, and Course hub.
- **Social proof, creator warmth & shareability (0–6 pts):** Warm, human brand story (who built it and why learners love it), clear YouTube/community ecosystem tie-in, crisp OG preview cards, and clean shareable URLs.

## Pillar 5: Mobile UX, Accessibility & Technical Hygiene (15 pts)

- **Semantic HTML & heading hierarchy (0–5 pts):** Exactly one `<h1>` per page, logical `<h2>`/`<h3>` nesting, landmarks (`<header>`, `<main>`, `<nav>`, `<footer>`).
- **Media & interaction accessibility (0–5 pts):** All `<img>` elements have meaningful `alt`, explicit `width`/`height` (zero CLS), icon-only controls have `aria-label`, decorative icons use `aria-hidden="true"`.
- **Responsive & zero-overflow layout (0–5 pts):** Nav wraps or collapses cleanly on `390px` mobile without horizontal scroll; touch targets `>= 44px`; fast LCP preload on hero media.

---

## Severity Definitions

- **P0 (Blocker — HOLD):**
  - Internal/engineering jargon or self-sabotaging "unreviewed AI / beta errors" disclaimers on primary brand/trust pages (`/`, `/about`, `/video-course`, `/podcasts`, `/course`).
  - Broken or contradictory navigation (two routes claiming the same nav tab, wrong active nav state, dead links).
  - Hardcoded inline colors breaking Dark Mode on public pages.
  - Missing `<h1>` or missing primary CTA on a flagship landing page.
- **P1 (High-Impact Upgrade):**
  - Overlapping routes that confuse users (`/course` vs `/video-course`).
  - Plain text-wall pages lacking visual hierarchy/cards compared to flagship showcase pages.
  - Top-nav overcrowding (`> 6` items) or outdated footer tagline.
  - Hardcoded content counts that can drift from live data.
- **P2 (Polish):**
  - Copy tightening, social proof blocks, micro-animations, or extra cross-links.

---

## Verdict Scale

| Score | P0 Blockers | Verdict | Meaning |
| :--- | :--- | :--- | :--- |
| `85–100` | `0` | **SHIP** | Cohesive, trustworthy, competitive with top viral language platforms |
| `70–84` | `0` | **POLISH** | Solid base, but visible IA, copy, or visual gaps remain |
| `< 70` | Any (`>= 1`) | **HOLD** | Must resolve P0 blockers before merging/deploying |
