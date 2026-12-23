# AGENTS.md

Microbus fare calculator (حاسبة أجرة الميكروباص) — Arabic RTL, mobile-first React + Vite + TS app. Spec-first repo: most decisions are already made and recorded; do not re-decide them or invent new ones.

## Sources of truth (read in this order)

- `docs/` (8 Arabic files: `00-الفكرة` … `06-السجل`, plus `design.md`) — agreed spec distilled from the PRD + the user's questionnaire answers. Each file's «ناقص» section lists still-open questions. Start here.
- `PRD.md` — original requirements: DB schema (§6.2), security/RLS (§6.3), publish plan (§7), risks (§8).
- `questions.html` — standalone offline questionnaire page at repo root that produced the answers. It is NOT part of the Vite app; don't build, serve, or edit it as app code.
- Precedence: the user's answers (encoded in `docs/`) override the PRD where they conflict. Example: PRD §5 describes one main screen with 3 blocks; the agreed design is 3 screens — الحاسبة / سجل الرحلة / إدارة الخطوط.

## Hard rule: don't invent

Anything absent from PRD + `docs/` (color codes, spacing values, nav-button names/placement, extra payment column names, rounding method, guest-upgrade steps, local-storage shape, deploy URL, repo name, final font Cairo vs IBM Plex Sans Arabic) is an open question: ask the user and mark it «ناقص»; never fabricate it. Keep names exact: screens الحاسبة, سجل الرحلة, إدارة الخطوط; tables `routes`, `trips`, `payments`; env vars `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`; never expose `service_role` keys client-side.

## Phased delivery — don't jump ahead

1. Local-only: the 3 screens on-device via `localStorage`. No Supabase code or dependencies yet.
2. Supabase sync: tables + RLS, optional auth (anonymous guest → account upgrade; guest local data migrates and syncs), sync on reconnect (PRD §8).
3. Publish: GitHub `main` → Cloudflare Pages (PRD §7: build `npm run build`, output `dist`, SPA `public/_redirects`).

Locked decisions (see `docs/`): app opens on الحاسبة; same screens for الراكب / المحصّل / السائق; payments fully editable/deletable with live totals; a mid-trip fare change applies to future payments only (per-payment fare snapshot); reset («رحلة جديدة / تصفير») archives the trip view-only and its snapshots survive route deletion; denomination buttons are customizable (PRD defaults 10, 20, 50, 100, 200); currency per route, default `EGP`; light + dark mode from phase 1; display uses Arabic-Indic numerals (١٢٣).

## ⚠️ Current code state: partial scaffold, build is broken

An earlier session was interrupted mid-build. Exists: `package.json`, Vite/TS configs, `index.html`, `src/main.tsx`, `src/lib.ts`, `src/index.css`, `src/screens/Calculator.tsx`. Missing: `src/App.tsx` (imported at `src/main.tsx:3`), the سجل الرحلة and إدارة الخطوط screens, and `node_modules` (no lockfile committed). First coding job: complete `App` + the missing screens against `Calculator`'s props contract (`data`, `onAddPayment`, `onSelectRoute`, `onSetDenominations` — `src/screens/Calculator.tsx:12`) and the `docs/` spec, then install and build to verify.

## Commands (Windows PowerShell quirks)

- `npm.ps1` is blocked by execution policy and `git` is not on PATH in this shell — use `npm.cmd` (e.g. `npm.cmd install`, `npm.cmd run dev`). Node v26 observed.
- `npm.cmd install` — first run; creates the lockfile (none exists yet).
- `npm.cmd run dev` / `npm.cmd run preview`
- `npm.cmd run build` — `tsc -b && vite build`, output `dist/`. This is the only verification available: no test or lint scripts exist yet.

## Scaffold conventions already in code

- `src/lib.ts` is the shared core: types (`RouteItem`, `Payment`, `Trip`, `AppData`), `loadData`/`saveData` (localStorage key `ogretak-fare-app:v1`), `formatNumber`/`formatMoney` (Eastern Arabic digits, `٬`/`٫` separators), `parseAmount`/`parsePassengers` (inputs accept Arabic-Indic AND Western digits — keep it that way), `round2`, `tripTotals`. Money: expected = fare × passengers; change = paid − expected (negative = deficit).
- Styling is plain CSS (`src/index.css`, CSS variables, `[data-theme='dark']` on `<html>`). Tailwind is NOT installed — PRD §6.1 says «يُفضَّل/preferred» only; don't use Tailwind classes unless deliberately adding it.
- `index.html` is the Vite app entry (`lang="ar" dir="rtl"`). Keep mobile-first layout with large touch targets per spec.
