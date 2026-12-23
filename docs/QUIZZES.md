# Story comprehension quizzes

All 654 story quizzes come from one question bank. **No German teacher has reviewed
any of them.** The site says so under every quiz and on the About page.

| Level | Stories | Questions per story | Total questions |
| --- | ---: | ---: | ---: |
| A1 | 104 | 4 | 416 |
| A2 | 150 | 4 | 600 |
| B1 | 200 | 4 | 800 |
| B2 | 200 | 6 | 1,200 |
| Total | 654 | | 3,016 |

## Rules per level

- **A1 and A2:** short questions about what the story says, mostly in its own words.
  A1 questions have at most 8 words and A2 at most 10. "Show English help" adds
  English to every question and answer. The explanation quotes the story.
- **B1 and B2:** cause, sequence, reference, inference, perspective and summary. At
  least three skills and two questions that connect two source excerpts per quiz.
- Answer length must not give the answer away: in every level the longest option is
  correct in at most 40% of questions, and so is the shortest.

`tests/story-quizzes.test.mjs` enforces these limits, plus the average question length
per level and the share of quiz words that are not in the story (A1/A2).

## Editing questions

A1 and A2 questions are written in `content/reading/quizzes/simple/*.txt`:

```
#12
German question = English | right answer = English | wrong = English | wrong = English | words from the story
```

The right answer always comes first; the compiler spreads the positions. The last field
is an exact excerpt, and the whole sentence around it becomes the evidence and the
explanation. B1 and B2 questions are edited in `content/reading/quizzes/reviewed.json`.
Then run, with Node 22:

```sh
node scripts/compile-story-quizzes.mjs
```

It writes `reviewed.json` and `app/lib/reading-quizzes.json` together, or neither.

## What "reviewed" means here

- `revision: 1` rows keep their earlier automated peer review, tied to the story and
  question hashes.
- `revision: 2` rows were written or edited later by an AI assistant and checked by
  script. They record `teacherReviewed: false`. In B1 and B2, only answer options were
  shortened (`shortenedAnswers` counts them).

Editing a B1/B2 question breaks its hash on purpose, so the record has to be updated too.
After a real teacher review, update `teacherReviewed`, its test and the notice on the site
together.

## Preservation

The question overlay is used by story routes and the retained course chapters.
Story IDs and editions remain unchanged, so previously completed stories stay
completed and can be practised again. The existing all-correct completion rule,
retry flow and percentage scoring work with the expanded counts. No story text,
translation, audio, timing, artwork, saved words, book pages, database migration
or authentication setting is changed by this release.

Some existing source stories contain inconsistent details. Questions avoid using
those inconsistencies as established facts. The manuscripts still need their own
content review; this question update does not claim to resolve all source issues.
