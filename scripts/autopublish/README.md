# LeseLaut Cross-Platform Auto-Publisher

Zero-cost, persistent-browser automation for scheduling and post-publish commenting across **YouTube Studio** (Long-Form + Thumbnails + Playlists + Shorts + Related Videos + Pinned Comments) and **Meta Business Suite** (simultaneous Instagram + Facebook Reels, native 16:9 Facebook Long-Form, and Facebook First-Comment `leselaut.com` links).

## Security & Storage Layout
- **Runtime & persistent browser profile:** `youtube-course/.autopublish.nosync/` (owner-only `0700`, gitignored via `/youtube-course/`, and `.nosync`-suffixed so macOS iCloud Drive never syncs or corrupts cookies/SQLite databases).
- **State tracker:** `youtube-course/.autopublish.nosync/publish-state.json` (atomic writes + concurrency lockfile).
- **No passwords stored:** You sign in once manually in the visible Brave window. If a session ever expires, the runner pauses that platform and pops up a macOS notification.

## Quick Commands

```sh
# 1. Dry-run validate all ready daily bundles (no browser launched)
node scripts/autopublish/cli.mjs dry-run

# 2. One-time login (opens Brave on YouTube Studio + Meta Business Suite)
node scripts/autopublish/cli.mjs login

# 3. Test-schedule Day 1 (2026-12-07) visibly first
node scripts/autopublish/cli.mjs schedule --date 2026-12-07

# 4. Bulk-schedule all remaining ready bundles (Dec 7 -> Dec 24)
node scripts/autopublish/cli.mjs schedule

# 5. Check live status of every day and platform job
node scripts/autopublish/cli.mjs status

# 6. Install macOS background daemon (runs every 30 min to auto-schedule new bundles & post/pin first comments)
node scripts/autopublish/cli.mjs install-daemon

# Kill switch (pause/resume daemon anytime)
node scripts/autopublish/cli.mjs pause
node scripts/autopublish/cli.mjs resume
```
