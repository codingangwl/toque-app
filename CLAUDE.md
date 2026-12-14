# Toque

PWA (Vite + vanilla JS, no framework) that alerts a business owner about Google Maps reviews that
look offensive, discriminatory or spam, so the owner can reply or report them. It never hides or
decides anything on its own: the owner decides. Deployed on Vercel; `main` auto-deploys, other
branches get preview deployments (behind Vercel Deployment Protection).

Current phase: **manual-data pilot** with one real business (see `docs/PILOT.md`). Reviews are
typed in by the owner; no Google API, no scraping, no backend. `docs/plan-google-business-api.md`
is reference for a later phase only.

## Commands

- `npm run dev`: dev server (no service worker in dev)
- `npm run build`: production build; also emits `/sw.js` with the precache list (see `vite.config.js`)
- `npm test`: all `src/**/*.test.js` with `node:test`. `node src/detector.test.js` runs one file.
- `npm run feedback-cases -- <backup.json>`: drafts detector test cases from pilot feedback

`npm run build` and `npm test` must pass before every commit.

## Conventions

- Code, identifiers, comments and commit messages in **English**. Every user-facing string in
  **Spanish (Colombia)**. Older fields kept their Spanish names (`estado`, `accion`, `motivos`,
  and status values such as `reportada`); don't rename them, but name new code in English.
- The developer (Angell) is a data analyst learning JavaScript: prefer plain, readable code over
  clever code, comment the *why*, and keep `docs/PILOT_WALKTHROUGH.md` in sync when adding files
  or important functions.
- Keep logic pure and testable (`schema.js`, `pilot.js`, `csv.js`, `detector.js`): no DOM, no
  `localStorage`, time passed in as a parameter. Add tests for new pure logic.
- Pilot functions return new objects and never mutate their input (undo relies on it).
- Extend what exists instead of rebuilding it. Reuse the design tokens in `src/style.css` (dark
  green, gold `--oro`, bougainvillea `--rosa`). Mobile-first; inputs at 16px or more (iOS zoom);
  respect safe-area insets.
- **No new dependencies without asking first.**

## Storage

- Keys: `toque:demo` (demo statuses), `toque:pilot` (pilot reviews), `toque:settings`. Demo and
  pilot data must never share a key. The legacy `review-alert:estados` (schema v1) is migrated on
  startup.
- Everything stored is wrapped as `{ schemaVersion, ... }` (`SCHEMA_VERSION` in `src/schema.js`).
  To change a stored shape: bump `SCHEMA_VERSION`, add a migration in `schema.js`, test it in
  `schema.test.js`, and never overwrite data whose `schemaVersion` is newer than the code.
- All reads and writes go through `src/storage.js`, which handles disabled storage, quota errors
  and corrupted JSON (kept aside under `<key>:corrupt`).

## iOS install guard

On iOS, a Safari tab and the installed app have separate storage (and Safari may evict tab data
after 7 days), so in an iOS browser tab the pilot form and "Editar" are hidden behind an
"Instala Toque primero…" notice (`src/platform.js`, decided once at startup in `main.js`).
Android and desktop are never blocked. The guard has **no exceptions** (no testing override):
iOS testing happens on production after merge, not on the protected preview.

## Privacy (non-negotiable)

- No real review data (text, names, notes) in the repo, tests, fixtures, logs, screenshots or
  commit messages. Test cases from pilot feedback must be rewritten as invented sentences first.
- Exports (`toque-piloto-*.csv`, `toque-copia-*.json`) are gitignored; keep them outside the repo.
- No analytics, trackers or network calls that include review text. The app makes no requests to
  third parties at all: fonts are self-hosted in `public/fonts/` (OFL licenses next to them). Keep it
  that way; don't add CDN links.
- CSV excludes text and notes unless "Incluir texto" is ticked, and never includes author names.

## Git

- Work on a feature branch with small commits; push it so Vercel builds a preview.
- Do **not** merge to `main` and do **not** force-push: Angell tests the preview (desktop/Android)
  and merges; iOS install testing happens on production after merge.
- Don't touch Vercel settings or secrets.

## Out of scope for the pilot

Backend, auth, database, push notifications, Google API calls, scraping, payments, redesign.
