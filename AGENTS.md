# AGENTS.md

Microbus fare calculator (حاسبة أجرة الميكروباص) — Arabic RTL, mobile-first React + Vite + TS app. Spec-first repo: most decisions are already made and recorded; do not re-decide them or invent new ones.

## Sources of truth (read in this order)

- `docs/` (8 Arabic files: `00-الفكرة` … `06-السجل`, plus `design.md`) — agreed spec distilled from the PRD + the user's questionnaire answers. Each file's «ناقص» section lists still-open questions. Start here.
- `PRD.md` — original requirements: DB schema (§6.2), security/RLS (§6.3), publish plan (§7), risks (§8).
- `questions.html` — standalone offline questionnaire page at repo root that produced the answers. It is NOT part of the Vite app; don't build, serve, or edit it as app code.
- Precedence: the user's answers (encoded in `docs/`) override the PRD where they conflict. Example: PRD §5 describes one main screen with 3 blocks; the agreed design is 3 screens — الحاسبة / سجل الرحلة / إدارة الخطوط.

## Hard rule: don't invent

Anything still absent from PRD + `docs/` + the implemented code (exact color codes beyond the palette already in `src/index.css`, spacing values beyond the implemented CSS, the Cloudflare Pages deploy URL, final font Cairo vs IBM Plex Sans Arabic — currently the system Arabic stack) is an open question: ask the user and mark it «ناقص»; never fabricate it. Keep names exact: screens الحاسبة, سجل الرحلة, إدارة الخطوط; tables `routes`, `trips`, `payments`; env vars `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`; never expose `service_role` keys client-side.

## Phased delivery — don't jump ahead

1. Local-only (done): the 3 screens on-device via `localStorage`.
2. Supabase sync (code + SQL done; live activation pending user values): `supabase/schema.sql` holds tables + RLS but is not yet applied to a live project. Auth = anonymous guest auto-created → email linked via `updateUser({ email })` (the installed auth-js has no email `linkIdentity`), plus Magic Link sign-in (`signInWithOtp`) for permanent accounts. Guest local data migrates on upgrade/link and syncs on mutation (debounced) and reconnect (PRD §8). Account UI is a header button — no 4th screen.
3. Publish (prep done; dashboard connection pending user): GitHub `main` is pushed including `public/_redirects` SPA routing (PRD §7: build `npm run build`, output `dist`). Connecting the repo in Cloudflare Pages with env vars `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` is a user-dashboard step — no Cloudflare MCP/access from here.

Locked decisions (see `docs/`): app opens on الحاسبة; same screens for الراكب / المحصّل / السائق; payments fully editable/deletable with live totals; a mid-trip fare change applies to future payments only (per-payment fare snapshot); reset («رحلة جديدة / تصفير») archives the trip view-only and its snapshots survive route deletion; denomination buttons are customizable (PRD defaults 10, 20, 50, 100, 200); currency per route, default `EGP`; light + dark mode from phase 1; display uses Arabic-Indic numerals (١٢٣); extra DB columns use the internal local names (`payer_name`, `note`, `fare_amount`; trips `status`, `ended_at`, `route_name`).

## Current code state: complete through phase 3 prep (pushed)

All 3 screens + `App` + the sync layer are implemented; `npm.cmd run build` passes and everything is pushed to `origin/main`. Entrypoints: `src/main.tsx` → `src/App.tsx`; screens in `src/screens/` (Calculator, TripLog, Routes); data/sync in `src/lib.ts`, `src/supabaseClient.ts`, `src/sync.ts`; DB schema in `supabase/schema.sql`. Live Supabase/Cloudflare activation is still pending user-side values (`.env` + dashboard) — without them the app runs local-only by design (`isSupabaseConfigured` false).

## Commands (Windows PowerShell quirks)

- `npm.ps1` is blocked by execution policy and `git` is not on PATH in this shell — use `npm.cmd` (e.g. `npm.cmd install`, `npm.cmd run dev`). Node v26 observed.
- `npm.cmd install` — installs from the committed lockfile (`package-lock.json`).
- `npm.cmd run dev` / `npm.cmd run preview`
- `npm.cmd run build` — `tsc -b && vite build`, output `dist/`. This is the only verification available: no test or lint scripts exist yet.

## Scaffold conventions already in code

- `src/lib.ts` is the shared core: types (`RouteItem`, `Payment`, `Trip`, `AppData`), `loadData`/`saveData` (localStorage key `ogretak-fare-app:v1`), `formatNumber`/`formatMoney` (Eastern Arabic digits, `٬`/`٫` separators), `parseAmount`/`parsePassengers` (inputs accept Arabic-Indic AND Western digits — keep it that way), `round2`, `tripTotals`. Money: expected = fare × passengers; change = paid − expected (negative = deficit).
- `src/sync.ts` + `src/supabaseClient.ts` are the Phase-2 layer: the client is built only from `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` (absent → local-only); `initAuth` auto-creates an anonymous guest, `linkEmail` uses `updateUser({ email })`, `signInByEmailLink` uses `signInWithOtp`, and `syncNow` does pull → merge-by-id (local wins) → upsert → prune. `supabase/schema.sql` must be run by hand in the Supabase SQL Editor (no MCP/service-role access from this repo).
- Styling is plain CSS (`src/index.css`, CSS variables, `[data-theme='dark']` on `<html>`). Tailwind is NOT installed — PRD §6.1 says «يُفضَّل/preferred» only; don't use Tailwind classes unless deliberately adding it.
- `index.html` is the Vite app entry (`lang="ar" dir="rtl"`). Keep mobile-first layout with large touch targets per spec.
