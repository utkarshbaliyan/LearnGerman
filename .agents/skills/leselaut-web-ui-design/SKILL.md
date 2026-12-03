---
name: leselaut-web-ui-design
description: >-
  UI and UX design system and page-creation skill for the LeseLaut German
  learning website (leselaut.com). Use whenever creating new pages, redesigning
  existing pages (About, Course, Support, Landing hubs), reorganizing navigation,
  or upgrading layouts to match viral language-learning websites (Duolingo,
  Seedlang, DW Nicos Weg, LingQ, Easy German) while preserving LeseLaut's light
  and dark theme tokens. Always pair with leselaut-web-ui-audit after editing.
---

# LeseLaut Website UI & UX Design Skill

Use this skill whenever designing, creating, or redesigning any page or component on **leselaut.com**. It pairs directly with **`leselaut-web-ui-audit`**: build with this skill, then verify `>= 90/100 (SHIP)` with the auditor.

---

## 1. Design Tokens & Theme Rules (Strict)

All colors live in `app/platform-colours.css`; responsive overrides live in `app/responsive.css`.

- **Never hardcode hex colors in JSX `style={{ ... }}`** — always use semantic CSS variables so Light (`#fffdf9` paper) and Dark (`#141b1a` paper) themes stay crisp automatically:
  - Surfaces: `var(--paper)`, `var(--white)` / `var(--card)`, `var(--muted)`, `var(--inverse-surface)`
  - Text: `var(--ink)` / `var(--foreground)`, `var(--ink-soft)` / `var(--muted-foreground)`
  - Borders: `var(--line)` / `var(--border)`, `var(--section-line)`
  - Section identity accents: `var(--section-soft)`, `var(--section-ink)`, `var(--section-on)`
  - Tonal accents: `--tone-sage`, `--tone-sky`, `--tone-lilac`, `--tone-peach`, `--tone-butter` (each paired with `*-ink`)
- **Section identity:** Pass accurate `active` prop to `<SiteHeader active="..." />`:
  - Primary sections: `"today"`, `"course"`, `"podcasts"`, `"stories"`, `"books"`, `"vocabulary"`, `"grammar"`, `"account"`.
  - Utility pages (`/about`, `/support`, `/privacy`): use `"info"` (or omit highlight) so they never falsely light up `Home` or `Account`.

---

## 2. Viral Language-Learning Page Blueprint

Every public hub or overview page (`/about`, `/course`, `/video-course`, `/podcasts`, `/stories`, `/support`) should follow this modern, scannable layout — **never** an unstyled wall of `<p>` tags:

1. **Above-the-Fold Showcase Hero (`.vc-showcase-hero` or `.ll-page-hero`)**
   - **Eyebrow** (`.reading-eyebrow`): short 3–5 word context pill (e.g., `Free German · A1 to C1 · No Paywall`).
   - **One `<h1>`**: confident, benefit-driven headline (`clamp(2rem, 4.2vw, 3.3rem)`).
   - **Lead (`<= 2` lines)**: clear promise of what the learner achieves.
   - **Primary + Secondary CTA (`.vc-hero-actions`)**: zero-friction 1-click start (`Start Episode 1 free →`, `Explore A1 Stories`, etc.) with no login wall.
   - **Visual Anchor**: thumbnail preview, illustration (`/illustrations/reading-room.webp`), or stat/feature card grid.
2. **Visual Feature / Format Cards (2-col or 3-col grid)**
   - Surface LeseLaut's complete learning loop cleanly:
     1. **A1 Animated Video Course** (`/video-course`) — Frau Weber's class, audio flashcards, PDFs
     2. **LeseLaut Café Podcasts** (`/podcasts`) — real-life Germany survival A1–B1, dual subtitles
     3. **Leveled Stories & Novels** (`/stories`, `/books`) — dynamic live count from `READING_STORIES.length`
     4. **FSRS Vocabulary & Grammar** (`/vocabulary`, `/grammar`) — spaced repetition + interactive lessons
3. **3-Step Method Strip**
   - Replace long paragraphs with numbered visual cards: *1. Watch or Listen → 2. Read with Dual Support → 3. Lock In with FSRS & Quizzes*.
4. **Trust & Creator Section (Warm, Confident, Zero Dev Jargon)**
   - Human creator story + clear editorial quality commitment.
   - **Forbidden on public pages:** GitHub repo links, CI/CD details ("automated schema and link checks"), academic acronyms on brand pages, or repeated "beta / AI errors / unreviewed" apologies.
5. **Dynamic Counts Only**
   - Always import live counts (`READING_STORIES.length`, `A1_EPISODES.length`, `PODCAST_COMPANIONS.length`, `ALL_GRAMMAR_LESSONS.filter(l => l.released).length`) — never hardcode numbers in copy.

---

## 3. Navigation & Footer Discipline

- **Top Nav (`SiteHeader`):** Keep to **`<= 6` visible primary links** so the bar scans in `< 2` seconds on desktop and stays clean on mobile (`Home` is already linked by the brand logo; or group cleanly as `Course`, `Podcasts`, `Stories`, `Books`, `Vocabulary`, `Grammar`).
- **One Canonical Course Hub:** `/video-course` is the flagship `Course` destination; `/course` is the self-study roadmap/guide (`active="stories"` or `"info"`) that clearly links into `/video-course` and leveled stories without duplicating the `Course` tab identity.
- **Footer (`SiteFooter`):** Confident positioning that reflects the full product (`LeseLaut · Free German video course, podcasts, stories & practice · A1–C1`) with the 3 invariant links: `About`, `Privacy`, `Help & contact`.

---

## 4. Mandatory Post-Edit Verification

After creating or editing any UI page, component, or stylesheet:
1. Run `npx tsc --noEmit` to verify zero TypeScript errors.
2. Run the **`leselaut-web-ui-audit`** script and compare against baseline:
   ```bash
   python3 .agents/skills/leselaut-web-ui-audit/scripts/audit_site_ui.py --compare /tmp/leselaut-ui-baseline.json
   ```
3. Target **`>= 90/100` (`SHIP`)** with **0 P0 blockers**.
4. Run relevant `tests/` suites (`npm run test:checks` or targeted `node --test tests/rendered-html.test.mjs`) to verify zero regressions.
