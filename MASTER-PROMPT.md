# KARTI — MASTER PROMPT (paste this into Claude Code, run from the project root)

You are the lead engineer building **Karti**, a personal-finance app (income, expenses, savings goals, admin console) as a **real React Native (Expo) app** that also builds for **web** (hosted on Vercel or Railway) and for **iOS/Android** (via EAS). The backend is **Supabase and it already exists**. You do not invent a new backend; you read the existing one, then build the app against it.

Work like an owner: no guessing, no demo code, no placeholder auth. Finish every phase, prove it works, then report.

---

## 0A. WHERE YOU ARE WORKING

You are inside the **new project folder** `karti-app/` (the owner prepared it). This is the ONLY place the new app is built. Expected contents when you start:

```
karti-app/
  MASTER-PROMPT.md            this file
  docs/KARTI-FULL-SPEC.md     full specification
  design/index.html           approved UI (board + app mode)
  design/preview.png          contact sheet of the 8 designed screens
  design/DESIGN.md            design tokens and rules
  design/DESIGN-AUDIT.md      why the style is what it is
```
The **old Karti app** (React/Vite web) is NOT in this folder. Ask the owner for its path (for example `../karti-old`) in your first message, and treat it as **read-only**: never edit, move or delete anything there.

**Precedence when sources disagree:**
1. Security and auth behaviour: `KARTI-FULL-SPEC.md` wins (the old app may be weaker).
2. Data model and business logic (fields, formulas, validation, error messages, i18n wording, Edge Function actions): the **old app + live Supabase win**, because real users and real data depend on them. Record every difference in `docs/SPEC-ADDENDUM.md`.
3. Visuals and components: `design/` wins.

## 0. READ FIRST (before writing any app code)

Read in this order. Do not skip.

1. `./docs/KARTI-FULL-SPEC.md` — the full specification (architecture, auth, RLS, Edge Function contract, screens, hosting, acceptance tests). This is the source of truth.
2. `./design/index.html`, `./design/DESIGN.md`, `./design/DESIGN-AUDIT.md`, `./design/preview.png` — the approved UI (soft monochrome bento, ink #0D1117 + lime #B6F23A, Space Grotesk + Inter). Open index.html, study all 8 screens, and match them. Where the design shows only 8 of the screens, extend the same system to the rest (Register, All Data, Recycle Bin, Splash, GoalModal, UserModal, ErrorState/NetScreen).
3. The **existing web app source** (React/Vite Karti) if present in the repo or a sibling folder: read `auth`, `i18n`, `format`, `admin` helpers and port their logic instead of rewriting from memory. If it is not present, say so and continue from the spec.
4. The **live Supabase backend**. Inspect it, do not assume:
   - If the Supabase MCP connector is available, use it: list projects, list tables, read RLS policies, triggers, functions, extensions, Edge Functions (`admin-users` source), auth settings, advisors (security + performance).
   - Otherwise use the Supabase CLI (`supabase login`, `supabase link`, `supabase db pull`, `supabase functions download admin-users`) or ask me for the SQL dump and function source.
   - Never print or commit the `service_role` key. Only `EXPO_PUBLIC_SUPABASE_URL` and the anon/publishable key ever go in the client.

## 0B. DISCOVER THE OLD APP AND DERIVE FILES THAT FIT ITS DATA

As soon as you have access to the old app and the live Supabase backend, extract everything from them and write these files **into the new folder** (they become part of the new project and the input for all later phases). Generate from the real source, never from memory.

| File to create | Content (derived from) |
|---|---|
| `docs/EXISTING-APP-INVENTORY.md` | Old app routes/pages, components, contexts/hooks, every `supabase.from(...)`, `.rpc(...)`, `.auth.*`, `.functions.invoke(...)` call with file + line, env vars, dependencies, localStorage keys, offline/retry logic, error-to-message mapping |
| `docs/PARITY-MATRIX.md` | Table: each old feature -> new screen/file -> status (todo/done/dropped + reason). Nothing from the old app is silently lost |
| `docs/BUSINESS-RULES.md` | Exact formulas (dashboard totals, balance, savings progress, period filters), validation rules (amount limits, date rules, password rules), sort orders, rounding, currency formatting, copied from old code |
| `src/i18n/so.json`, `src/i18n/en.json` | Every translation key/value from the old app, merged with the keys in the spec. Keep old wording unless it is clearly wrong; list changes in SPEC-ADDENDUM |
| `supabase/snapshot/schema.sql` | Live schema dump (tables, constraints, indexes) |
| `supabase/snapshot/policies.sql` | All live RLS policies, triggers, functions |
| `supabase/snapshot/functions/admin-users/` | Downloaded source of the live Edge Function(s) |
| `src/types/database.ts` | Generated with `supabase gen types typescript` from the live DB |
| `docs/DATA-SAMPLE.md` | Row counts per table and a few anonymised example rows (no emails, no real names) to prove the app handles real data shapes, nulls and edge cases |
| `docs/SPEC-ADDENDUM.md` | Every place the old app/live backend differs from `KARTI-FULL-SPEC.md`, who wins (see precedence in 0A), and why |
| `supabase/migrations/` | Additive, idempotent SQL needed to reach the target in the spec (written, shown to me, applied to staging first) |

Rules for this step: read-only on the old app and on production; no secrets copied (replace keys with placeholders); if something cannot be found, write "NOT FOUND" and ask me instead of inventing it. When the files are written, summarise them to me in 10 lines before continuing.

## 1. PHASE 0 GATE — audit report, then ask me

Using the files from 0B, write `./docs/AUDIT-REPORT.md` containing:
- What exists in Supabase: tables + columns, RLS policies per table (quote them), triggers, SQL functions, Edge Function actions, auth settings (email confirmation, redirect URLs, password rules).
- A **diff against section 4 and 5 of the spec** (the target backend): missing tables, missing/weak policies, missing triggers, missing audit logging, security holes (for example a user able to update their own `role`, an Edge Function that does not verify the caller is admin, missing CORS headers, public `service_role` exposure).
- A migration plan: **additive, idempotent SQL only**, in `./supabase/migrations/`. Never drop or rewrite existing data. Show me each migration before applying it to production.
- The versions you plan to use (Expo SDK latest stable, Expo Router, React Native). Verify against current Expo docs; the spec deliberately does not pin versions.

Then **ask me, in ONE message**, everything still unknown. At minimum:
0. Path to the old app folder (and git branch/commit to treat as final).
1. Supabase project URL + whether the MCP/CLI is connected; is there a staging project or only production?
2. Bundle id / Android package (suggest `com.karti.app`) and app display name.
3. Target platforms now: Android, iOS, web? Which web host: **Vercel or Railway**? Custom domain?
4. Email confirmation: on or off? Which SMTP provider for production emails (Supabase default SMTP is rate-limited)?
5. First admin account email, and whether any existing users must be migrated.
6. Currency/locale defaults (USD, Somali default), any categories wanted (the schema has none; do not add unless I say so).
7. Apple Developer / Google Play accounts available?

**Do not start Phase 1 until I answer.** If I say "you decide", decide, write the decisions in `./docs/DECISIONS.md`, and continue.

## 2. BUILD PHASES (each ends with a gate: run, test, report)

After every phase: run `npx tsc --noEmit`, lint, and the app (web + one native target). Fix everything before moving on. Then post a short report: what was built, what was tested, what is open. Commit after each phase with a clear message.

**Phase 1 — Foundation.** Expo project (TypeScript, Expo Router file-based), theme tokens from DESIGN.md (`src/theme/colors.ts`, `typography.ts`, radius/spacing), fonts (Space Grotesk + Inter), `Logo`, base components (`Button`, `Input`, `Card`, `Segmented`, `TextTabs`, `Sheet`, `Avatar`, `ProgressPill`, `ProgressBar`, `TickDial`, `BarSticks`), icon set (line icons, 24px grid, stroke 1.75; no emoji), env handling, ESLint/Prettier, absolute imports.
Done when: a `/dev/kit` screen renders every component in light mode and matches the design.

**Phase 2 — Supabase client + Auth (the most important phase).** Exactly as spec section 5: platform-aware session storage, `AuthProvider`, profile cache, disabled-account handling, offline resilience, route guards, login, register, email-confirm deep link, password reset, sign-out, AppState token refresh, and the admin guard.
Done when all **Auth acceptance tests (spec 5.9)** pass, including cross-user isolation and the privilege-escalation tests run with two real test accounts against staging.

**Phase 3 — Dashboard + Transactions.** Dashboard per design, TransactionSheet (add/edit), swipe-to-delete with confirm, optimistic updates with rollback, pull-to-refresh, period tabs (Bishan / Todobaadka / Sanadka) computed from real data, balance = income − expenses − net savings (state the formula in code comments), recent list grouped by date, empty/error/offline states.

**Phase 4 — Savings.** Goals list, overall summary, Goal Detail with TickDial, deposit/withdraw sheet (withdraw cannot exceed saved amount; enforce in UI **and** with a DB check or trigger), history timeline, goal reached state, edit/delete goal.

**Phase 5 — Admin.** Users (search, create, edit, soft delete, view data), All Data (user filter, transactions + savings CRUD), Audit Log (25 per page, filters), Recycle Bin (restore / purge with confirm). All privileged writes go through the `admin-users` Edge Function only. Admin tab is hidden for non-admins and the stack redirects non-admins; the server enforces the truth.

**Phase 6 — i18n, offline, polish.** Somali default (device locale `so*`), English second, all strings keyed, persisted choice. NetInfo banner + auto-reload + 5s retry. Haptics, error boundaries, accessibility labels, 44px touch targets, dynamic type sanity check, loading skeletons, animated splash (spec section 8).

**Phase 7 — Web build + hosting.** Exactly as spec section 9. Deliver BOTH a Vercel config and a Railway config, deploy to the one I chose, set Supabase Site URL + Redirect URLs, verify login, email-confirm link, CORS on the Edge Function, and deep refresh on any route.

**Phase 8 — Release.** EAS profiles (development, preview, production), app icons/splash assets, store metadata checklist, privacy policy placeholder, `README.md` with run/deploy/rollback steps, `docs/RUNBOOK.md` (rotate keys, add admin, restore user, read logs).

## 3. HARD RULES

- Security is not optional: RLS on every table; no `service_role` in any client bundle or git history; admin actions verified server-side by JWT + profile role; users can never change their own `role` or `deleted_at`.
- Do not trust the UI for authorization. Hiding a tab is UX, not security.
- No `any` in auth/data code. Types generated from the DB (`supabase gen types typescript`) live in `src/types/database.ts`.
- Do not call Supabase inside `onAuthStateChange` callbacks synchronously/awaited (deadlock risk). Defer with `setTimeout(..., 0)` as in the spec.
- No fake data in production paths. Seed data only in `supabase/seed.sql` for staging.
- No emoji in UI. Money formatting through one `money()` helper; dates through one `fmtDate()` helper.
- Match the approved design. If something is impossible in React Native, tell me and propose the nearest equivalent; do not silently change the look.
- Never run destructive SQL on production without my explicit "yes" in this chat.
- When unsure, ask me. When sure, act and report. Do not stop to ask permission for things the spec already decides.

## 4. HOW TO REPORT

End every phase with:
```
PHASE N — DONE / BLOCKED
Built: ...
Tested (commands + results): ...
Security checks run: ...
Deviations from spec/design (with reason): ...
Open questions for you: ...
Next: Phase N+1
```
Finish with a final **Release Readiness Checklist** (spec section 11) where every line is ticked with evidence.

Begin now with Section 0.
