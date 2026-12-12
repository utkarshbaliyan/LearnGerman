# Learner journey audit · 12 December 2026

## Release decision

Hold promotion of any lesson with an unavailable player, inaccurate resource claims or unverified delivery. The successful page and media probes in [the scheduled monitor](../scripts/site-health-check.mjs) cover different failure modes from a learner pressing Play, completing an exercise and returning for review.

## Reproducible findings and acceptance checks

| Priority | Observed in the December review | Acceptance check for the next release |
| --- | --- | --- |
| P0 | The A1 First 24 Hours companion and Episode 2 offered Play and returned a removed-video message inside the player. | Follow each public link in a fresh browser. Require playback, seek to a chapter, then start a matching task. Show an accurate availability state and keep valid activities accessible until playback works. |
| P0 | The root layout initializes a production tag container independently of the analytics preferences described in Privacy. | Test a fresh visit, decline, opt-in, revocation, private routes, client navigation and a hard reload. Check outgoing requests, storage and the no-script path. Enforce the published choices for every provider. |
| P1 | Home counts all planned episodes as videos. The full-practice lookup covers episodes 1–8. Later pages mix ready and forthcoming copy. | Derive playable video, full practice, partial practice, worksheet and exam labels independently. Test one example of every state across home, course, companion, metadata and dashboard. |
| P1 | The course landing page suggests Episode 1 ahead of the beginner material labelled as a prerequisite. Generic vocabulary opens across levels. | In both themes at 390 × 844 and 1440 × 900, a new learner can start one level-appropriate task without signing in. A returning learner can resume. |
| P1 | Eight of nine podcast quiz keys point to the second option. The E1 writing checklist can count an unfinished introduction and miss a natural contraction. | Test answer order, plausible distractors and evidence. Add teacher-reviewed accepted and rejected phrases, including “Ich bin.” and “Wie geht’s Ihnen?”. Label heuristic checks as guidance. |
| P1 | The dashboard uses first pass time for review selection and falls back to the first episode after all available tests pass. | With two due episodes, reviewing the first advances to the next. Preserve first pass, best score and latest attempt. Show a caught-up state and clarify which progress stays in this browser. |
| P1 | The podcast companion inherits the Stories active tab. Shared video fallback copy can suggest missing resources. | Keep Podcasts active on these companions and expose only resources present for that item. Check keyboard access and compact controls on phones. |
| P2 | Video metadata has a watch-page URL in the media file field and lacks the upload date. | Use verified publication dates and playable embeds. Include a file URL only if one is actually available. Validate a released and an upcoming lesson against [Google’s video guidance](https://developers.google.com/search/docs/appearance/structured-data/video). |

## Evidence and ownership

- **Content editor** records the stable lesson ID, final duration, exact chapter cues, reviewed answers, source dates for factual claims and actual companion resources. Verify a fresh-context task using [the existing pilot](reception/REVIEW.md).
- **Release operator** ties QA to the final file digest and asset version. Record speech and layout review separately. Reject missing checks, mismatched versions, timestamps beyond the end and internal directions in exported captions. After publication, confirm each destination from a viewer account.
- **Engineering** runs the [responsive checks](RESPONSIVE_QA.md) and the consent cases above, then exercises the release states in [course.ts](../app/video-course/course.ts), [the player](../app/video-course/video-embed.tsx), [the dashboard](../app/video-course/course-dashboard.tsx) and [progress storage](../app/video-course/progress.ts).
- **Reviewer** records the revision, tested URL, time, browser, expected and observed result, owner and retest date for each issue. Keep operational logs, learner records and account-specific evidence private.

The December sample covered 11 public routes in two themes and two viewport sizes. All 44 renders passed basic layout checks. Playback, consent and learning checks require separate evidence. A later retest supersedes these dated observations.
