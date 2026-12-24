# LeseLaut status

Updated 24 December 2026, at `main` commit `fb675880` (live and healthy when checked).

Read this first to see what is done and what comes next. Setup, architecture and safety
rules are in `CLAUDE.md` and `docs/DEVELOPMENT_HANDOFF.md`.

**Keep it current:** update this file in every pull request that finishes work, changes a
priority or records an owner decision. Move finished items out of "Next".

## Goal and owner decisions

- LeseLaut should be the best free path to studying in Germany, from A1 to B2.
- Mock exams run without AI. AI feedback comes last, and only after the owner approves the costs.
- Guests can hear the first three stories of each level (`FREE_AUDIO_STORIES_PER_LEVEL`).
- No new art styles, no extra stories and no larger C1 word lists for now.
- The owner approved publishing the grammar map without a native speaker's check.

## Done in December 2026

All of this is merged and live. Pull request numbers refer to `utkarshbaliyan/LearnGerman`.

| Area | What changed | Pull request | Read |
| --- | --- | --- | --- |
| Vocabulary review | Due cards come first. A right guess schedules a review and no longer means "learned". | #113 | `docs/DAILY_LEARNING.md` |
| Trust fixes | True video count, no capitals in German headings, free story audio for guests | #114 | `app/lib/reading-path.ts` |
| Mock exams | 5 Goethe A1 and 5 A2 tests, account required, no AI and no pass/fail | #110, #115 | `app/lib/mock-exams/` |
| Story quizzes | 1,016 easier A1/A2 questions, balanced B1/B2 answers, 382 real story goals | #116 | `docs/QUIZZES.md` |
| Exam audio | All 35 listening recordings made again with free, realistic voices | #120 | `docs/EXAM_AUDIO.md` |
| Study path | `/study-in-germany` with four stages, a next step and exam guides | #117 | `app/study-in-germany/` |
| Grammar map | `/maps` with a free PDF on two-way prepositions | #112 | `app/maps/` |
| Speed and install | Smaller pages, "Install app" and an offline page | #118 | `docs/SPEED_AND_INSTALL.md` |
| Vocabulary speed | Main content after 1.6 s, was 3.0 s (local build, simulated slow phone) | #123, #125 | `docs/SPEED_AND_INSTALL.md` |
| Google search | Story translations in the HTML, exam pages, readable grammar URLs | #122 | `docs/SEO.md` |
| Writing and speaking | `/writing-speaking` with 48 A2/B1 tasks, no AI and no account needed | #124 | `app/writing-speaking/` |
| Story translations | English corrected across all 654 stories | #126 | the pull request |
| Deploy tools | Newer upload and download actions, replacing #48 and #49 | #119 | `.github/workflows/ci-deploy.yml` |
| Search fixes | A1/A2 exam guides linked from learning pages; no video offered or mentioned for Episode 2, which stays an interactive lesson; `llms.txt` files updated | not opened yet | `docs/SEO.md` |

#122, #123, #124 and #126 came from other sessions. #123 was read and measured in the session
that wrote this file. The code of #122, #124 and #126 was not reviewed there.

## Next, in order

1. **Vocabulary: mark words sooner.** On a simulated slow phone, words can only be marked after
   about 4.3 s. Start with the scripts in `app/vocabulary/` and the full word list, which loads
   after the page. Measure before and after.
2. **Cache guest pages briefly at CloudFront.** Pages are rendered on every visit
   (`CacheDisabledPolicy` in `deploy/aws/stack.mjs`). Signed-in pages must never be cached. This
   is an infrastructure change, so it needs its own plan and the owner's approval.
3. **Exam readiness per skill,** based on a learner's real results.
4. **B1 and B2 mock exams,** then TestDaF-style practice. Only A1 and A2 exist today.
5. **University topics:** enrolment, housing, visa, seminars and emails to professors. The study
   path covers levels and language exams, not these topics.
6. **AI feedback on writing and speaking.** See the owner decisions above.

## Waiting for the owner

- Pay a German teacher to review the content? Start with the 104 A1 stories. No teacher has
  reviewed stories, quizzes, example answers or the grammar map, and the site says so for
  stories and example answers.
- Keep or close #105, an open draft for local podcast and video audio on the Mac. It changes
  nothing on the website, and a person still has to approve how it sounds.

## Not tested

- A real iPhone or Android phone, including "Install app" and exam audio.
- Signed-in use on the live site. It was only tested locally with test accounts.
- A native speaker listening to all the exam audio. The owner approved samples only.

## Lessons learned

- **A successful deploy may have deployed nothing.** If `main` has moved on, the older run skips
  itself and still reports success. Compare the `release` in `https://leselaut.com/api/health`
  with the commit you expect.
- **Every merge to `main` redeploys the site,** even for documents only.
- **Both builds overwrite `dist/`.** `npm run build` is for the tests, `npm run build:aws` for the
  smoke test. Don't run them at the same time.
- **The full test run is slow.** After `npm run build`, run three parts side by side:

  ```sh
  for i in 1 2 3; do node --test --test-shard=$i/3 tests/*.test.mjs > /tmp/leselaut-test-$i.log 2>&1 & done; wait
  grep -hE "^(#|ℹ) (pass|fail) |^not ok|^✖" /tmp/leselaut-test-*.log
  ```

- **Measure speed before and after.** #118 passed every check but made Vocabulary slower, because
  only its function was tested.
- **Don't add a `loading.tsx` to Vocabulary.** It hides the words until all of them have arrived.
- **Changed audio needs a new file name** (`-v3` after `-v2`). Otherwise people hear a cached copy.
- **Test with browser storage blocked.** The Vocabulary page once went blank in that case.
- **Several sessions work on this repository.** Fetch and check `main` and the open pull requests
  before starting and again before merging.
