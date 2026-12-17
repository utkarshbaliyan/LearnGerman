# Free visitor analytics

Open [Cloudflare Web Analytics](https://dash.cloudflare.com/?to=/:account/web-analytics),
select **leselaut.com**, and choose the reporting period. The **Visits** and
**Page views** tabs show traffic, popular public paths, referrals, countries,
browsers and devices. Reports can take a few minutes to appear.

## What the numbers mean

- A visit starts from an external website or a direct page load. Page views
  include public-page navigation within the site. Neither number is a count of
  deduplicated people, signed-in accounts, or currently active users.
- Guests and signed-in visitors can both be measured after opting in. Declines,
  Do Not Track, Global Privacy Control and blockers create coverage gaps.
- Collection begins after this release and consent. There is no historical
  visitor reconstruction. Operator/test visits are included; the dashboard's
  bot filter is not a guarantee that every automated request is excluded.
- This service does not support custom events. It cannot report which person
  learned words, completed a story or maintained a streak. Saved-account counts
  and learner progress are separate data, not visitor counts.

## Installation and privacy

Hosting stays on AWS; DNS and proxy settings are unchanged. Cloudflare's site
setting must remain **Enable with JS Snippet installation**. Automatic injection
would bypass the application's opt-in gate and can create duplicate collection.
The public, ingestion-only beacon ID is in
`deploy/cloudflare/analytics-public.json`; it is not a Cloudflare API credential.
No new package, AWS service, paid plan or paid browser monitoring is activated.

Since November 2026 there is no automatic consent popup: the choice is offered
from Privacy → Analytics preferences and a home page invitation. Both providers
stay off unless separately enabled. The existing preferences UI gates the official Cloudflare beacon on approved
production hostnames and public paths only. Its new provider-specific consent
key never reuses an AWS opt-in; an existing opt-out remains effective. The
180-day choice does not change Supabase sessions, theme or learning storage.

Cloudflare's SDK has no supported unload API. `analytics-boundary.js` loads in
the document head before application code and prevents private pages from
sharing a document with an active beacon: public/private transitions use normal
document navigation. It covers links, push/replace state, back/forward and the
Navigation API, including the older SDK History API fallback. Public-to-public
navigation remains automatic SPA measurement. Collection fails closed if the
guard did not load. A narrowly derived CSP blocks analytics before private
navigation or opt-out reload, preserving existing application connections.

The site uses `Referrer-Policy: strict-origin` so same-origin account/auth paths
cannot leak through the next public document's referrer. Cloudflare strips page
and referrer query strings/fragments; its performance measurements can include
element selectors and largest-image URLs. No account identifiers, answers,
session replay or custom learner events are configured. Reports can be accessed
for six months and may be sampled. Cloudflare necessarily processes connection
information; this is not a claim that no IP address is processed.

## Verify, stop or roll back

1. On a fresh browser, public pages offer analytics but do not load the beacon
   before **Allow performance analytics**. Existing AWS declines remain declined. Privacy
   signals take precedence over consent.
2. After allowing, check successful requests to
   `https://cloudflareinsights.com/cdn-cgi/rum`, public SPA page views and the
   dashboard. Account/auth/AI pages must not load a beacon or transmit events.
3. **Privacy → Analytics preferences → Decline analytics** blocks new telemetry
   and reloads, retaining login and learning progress. Cross-tab declines do the
   same in already-open tabs.
4. Production checks still require `/api/telemetry/config` to report AWS RUM
   disabled, alongside database readiness, auth boundaries and audio seeking.
5. To stop site-wide ingestion, select **Disable** in Cloudflare's Manage site.
   To stop newly loaded clients in code, set the public configuration's
   `enabled` to false, pass CI and deploy. Already-open documents can continue
   until refreshed; use the provider setting for an ingestion stop.
6. Reverting this release uses the existing checked AWS release rollback; it
   does not migrate or replace learner data. Keep Cloudflare manual installation
   and AWS RUM disabled. A Cloudflare outage must never block the learning UI.

Official references: [setup](https://developers.cloudflare.com/web-analytics/get-started/),
[visit definition](https://developers.cloudflare.com/web-analytics/data-metrics/high-level-metrics/),
[SPA tracking](https://developers.cloudflare.com/web-analytics/get-started/web-analytics-spa/),
[collection](https://developers.cloudflare.com/web-analytics/data-metrics/data-origin-and-collection/),
[limitations and retention](https://developers.cloudflare.com/web-analytics/faq/).

## First-party learning analytics

The owner’s live view at /admin/live separates three different measures:
consent-free **unique browsers** (server estimate from real page views only),
**signed-in learners** (distinct accounts that synced or saved progress), and
the **opted-in browser sample**. Successful API syncs never create visitors.
Unique browsers use a short-lived anonymous daily browser token that expires
at IST midnight, with a rotating network + browser hash fallback when cookies
are unavailable; only salted hashes are stored, then deleted after yesterday.
The dashboard labels the opt-in panel as a sample so a zero there is not
mistaken for zero site traffic. A fresh learning opt-in enables a random UUID
for 90 days. Declining removes it. Do Not Track, Global Privacy Control,
missing navigation protection and private routes block sends. Old performance
opt-ins never enable learning analytics.

The AWS recorder stores one row per hashed browser ID per IST day in
traffic.sqlite and expires rows after 90 calendar days. No learner database
migration or new service is required. The browser posts fixed categories to
/api/insights without credentials. The endpoint ignores recognized bots and
limits writes per viewer and globally. These are self-reported observations.
Automation, shared devices, opt-in bias, cleared storage, failed requests and
multiple browsers all affect counts. Never use them for account authorization.

- Daily, weekly and monthly counts include today. A browser that signs in
  during the day counts in the signed-in group only.
- First source uses a supported utm_source or referrer at first measurement.
  Earlier acquisition cannot be reconstructed. Signup conversion counts new
  browsers that later show a confirmed account created since consent.
- Return rates use the latest 30 eligible first-visit dates per interval.
  The exact return date must have ended. No eligible cohort displays a dash.
- Time estimates count focused 15-second intervals on supported learning
  routes until a minute of inactivity. Completions count first story marks.
  Practice counts saved vocabulary guesses and flashcard ratings.

Verify with a disposable local database and a browser mapped to the local
standalone build. Check the absence of requests before opt-in and after
decline, complete a story, and confirm one browser across repeat page loads.
Headless browser signatures are excluded from the stored counts.
