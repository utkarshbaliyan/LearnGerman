# Page speed and phone install

## Keep heavy data out of the first download

- `app/vocabulary/model.ts` holds vocabulary types, labels and classification. Browser
  components import it, never `data.ts`. The Vocabulary page is sent with the A1 words;
  the full catalogue loads after the page. Plain A1 words can be marked straight away.
  Everything else waits, because merging older progress needs every word.
- `app/grammar/outline.ts` is server-only and gives the course overview its titles and
  practice-set names. `lesson-player.tsx` brings lesson text and exercises when a lesson opens.
- `app/video-course/episode-index.ts` is for browser components. `course.ts` holds full
  lessons. After changing an episode title or releasing full practice, update
  `data/episode-index.json`.
- `build/initial-data-vite-plugin.ts` stops Vinext 0.0.50 from downloading a long page's data
  twice when its script starts before the HTML has finished. Review it when upgrading Vinext.
- Vocabulary has no `loading.tsx`: a loading screen hides the server-sent words until all of
  them have arrived. Its heading loads `topic-shopping.webp`, not the whole topic atlas.
- `tests/page-weight.test.mjs` fails if any of these drift.

## Install and offline

- `app/manifest.ts`, `public/icon-512.png` and `public/icon-maskable-512.png` make the site
  installable. Icons come from `scripts/build-social-assets.py`.
- The top-right menu shows "Install app" where the browser offers installation, and
  written steps on iPhone and iPad.
- `public/sw.js` stores only `public/offline.html`. It must not cache pages, API replies,
  audio or progress. Bump `CACHE` in it when the offline page changes. To retire it, ship
  a worker that unregisters itself; deleting the file leaves installed copies running.
