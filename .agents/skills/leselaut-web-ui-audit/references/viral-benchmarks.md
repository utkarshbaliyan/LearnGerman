# Viral Language-Learning Website Benchmarks

Compare **LeseLaut** against these 5 category-leading viral German & language-learning websites whenever auditing UI, information architecture, and copy.

---

## Benchmark Matrix

| Dimension | Duolingo | Seedlang | DW Nicos Weg | LingQ / Readlang | Easy German | LeseLaut Target Standard |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Top Nav Items** | 1–2 (Logo + Language/Login) | 4–5 (Learn, Stories, Vocab, Trivia) | 4 (Courses, Levels, Vocab, Grammar) | 4 (Library, Vocabulary, Import, Stats) | 5 (Videos, Podcast, Membership, App, About) | **5–6 max** clean, non-overlapping buckets |
| **Hero Hook** | 1-sentence emotional promise + 1 giant primary CTA | Native video clip + interactive card right above the fold | Level selector (A1/A2/B1) + instant Episode 1 play | "Learn from real content" + interactive reader demo | Warm host faces + YouTube/Podcast showcase | **1-click start** into A1 Video Course, Podcasts, or Stories — no login wall |
| **About Page Tone** | Mission-first, warm, visual milestones, zero dev jargon | Story-driven ("built by Easy German + language lovers"), human faces | Clear educational mission & CEFR structure, zero apologies | Method-first (comprehensible input visual flow) + founder story | Friendly community story, real team, clear mission | **Mission + Method + Cast/Format showcase + Warm creator note** (no GitHub/CI jargon or defensive beta walls) |
| **Content Organization** | Linear path (1 obvious next step) | Grouped cleanly by format (Course / Stories / Vocab) | Strict CEFR ladder (A1 → A2 → B1) with zero duplicate hubs | Library-first with level & topic filters | Unified hub linking YouTube + Podcast + Companion tools | **1 canonical Course hub** (no `/course` vs `/video-course` split) + clear Start Here path |
| **Trust & Confidence** | High confidence, social proof, clean footer | Authentic native audio/video front-and-center | Institutional clarity, structured mastery progress | Clear spaced-repetition loop diagram | Transparent community support, clean FAQ | Confident brand voice, live dynamic stats, single calm feedback link on `/support` |

---

## What Viral Language Sites NEVER Put on Public Pages

1. **Engineering / CI internals on About pages:** Never mention "automated schema, audio, and link checks", GitHub repos, or database internals to language learners. Learners care about *how fast they'll understand real German*, not your CI pipeline.
2. **Self-sabotaging "beta / AI errors / unreviewed" disclaimers repeated everywhere:** Duolingo, Seedlang, and LingQ all use AI/automation, yet none of them open their About page or footer with *"This is a beta project. AI-assisted material can contain errors. The material still needs independent teacher review."* That immediately kills viral shareability and makes learners bounce. Put a brief, constructive *"Spot a typo or translation issue? Let us know"* link on `/support` instead.
3. **Competing pages with the same name:** Never have both `/course` ("Story-based course") and `/video-course` ("Course" in the navbar) competing for the same mental slot. Merge or clearly differentiate them (e.g., `/video-course` = flagship Course, `/course` redirects or becomes `/study-guide`).
4. **Two visual eras on one site:** Viral sites don't have a glossy modern Netflix-style `/video-course` page next to a 1998 unstyled text-wall `/about` page. Every page should feel like the same cohesive product.

## What Viral Language Sites ALWAYS Nail

1. **The 3-Second "Start Here" Test:** A first-time visitor immediately sees: *What is this? Who is it for? What do I click first?*
2. **Ecosystem Unity:** YouTube Video Course + LeseLaut Café Podcasts + Interactive Stories + FSRS Vocabulary all feel like one connected learning loop, cross-linked naturally.
3. **Visual Proof Over Text Explanations:** Show a 3-step visual strip (*Watch → Read & Tap Words → Master with FSRS*) instead of a 4-paragraph wall of prose.
4. **Mobile-First Ergonomics:** Sticky or clean collapsing navigation, generous tap targets, dark/light harmony, and zero horizontal overflow at `390px`.
