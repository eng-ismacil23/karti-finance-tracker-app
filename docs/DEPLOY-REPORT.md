# Karti — Build, QA & Deployment Report

Date: 2026-11-30
Supabase Project: `kkicozentquatzyxdiws` (`eu-west-1`)
Target Web Host: **Railway** (owner-deployed via `Dockerfile` + `Caddyfile`; `vercel.json` also included)

---

## 1. Automated Verification Results

| Check | Command / Tool | Result |
|---|---|---|
| TypeScript (`strict`) | `npx tsc --noEmit` | **PASS** (0 errors) |
| Unit Tests | `npm run test:unit` (`scripts/unit.test.ts`) | **PASS** (6/6 tests: `toNum`, `money`, `fmtDate`, `inPeriod`, `initials`, balance formula) |
| Web Export (`dist/`) | `npm run export:web` | **PASS** (22 JS bundles, 41 assets, `manifest.webmanifest`, `sw.js`, `icons/*`) |
| Unauth RLS / Edge Fn | `npx tsx scripts/rls-test.ts` | **PASS** (Test 10: anon reads 0 rows; Test 4a: unauth `admin-users` returns 401) |
| Playwright Web QA | `node scripts/qa-web.mjs` | **PASS** (`390x844` & `1440x900`: 0 console errors, 0 page errors, 0 horizontal overflow; screenshots in `docs/qa/`) |
| PWA Asset Headers | Local static server check | **PASS** (`manifest.webmanifest` 200 `application/manifest+json`; `sw.js` 200 `application/javascript`) |

---

## 2. Dashboard First-Open Checklist

- **(a) New user (0 transactions, 0 goals):**
  - Splash holds until fonts + `getSession()` + `loadProfile()` resolve (`app/_layout.tsx`).
  - Hero card displays `$0.00` (never `NaN`, `undefined`, or `null`), `$0 / $0`, and 4 bento tiles (`$0`, `$0`, `$0`, flat weekly bars).
  - Recent Transactions shows the Somali/English empty state card with a `"Ku dar Macaamil"` CTA button.
- **(b) User with data:**
  - Period tabs (`Bishan` / `Todobaadka` / `Sanadka`) filter `transactions` and `savings_entries` by `occurred_on`.
  - Balance formula: `income - expense - (deposit - withdraw)`.
  - Unified recent list merges transactions + savings entries sorted by `occurred_on DESC, created_at DESC`, with edit sheet and delete confirmation.
- **(c) Admin (`profile.role === 'admin' && !profile.deleted_at`):**
  - Bottom tab bar reveals the 4th `Admin` (shield) tab.
  - `app/(tabs)/admin/_layout.tsx` redirects non-admins to `/(tabs)`.
  - Sub-tabs (`Isticmaalayaasha` / `Xogta` / `Diiwaanka` / `Qashinka`) connect to `profiles`, `audit_logs`, and `admin-users` Edge Function.
- **(d) Offline:**
  - `AuthProvider` falls back to `karti_profile_<uid>` in `AsyncStorage` when offline, keeping signed-in users logged in and showing `OfflineBanner`.
  - When no cached profile exists and session/profile fetch fails with a network error, `NetScreen` displays with a 5-second auto-retry and manual retry button.

---

## 3. Owner Pre-Deploy Actions (Railway + Supabase Dashboard)

1. **Apply SQL Migration (once in Supabase SQL Editor):**
   Run `supabase/migrations/20261130000001_karti_hardening.sql` (adds `trg_protect_profile_admin_fields`, `trg_check_savings_entry`, `profiles_deleted_at_idx`; preserves all existing users and data).
2. **Deploy Edge Function `admin-users`:**
   Deploy `supabase/functions/admin-users/index.ts` and set `ALLOWED_ORIGIN=https://<your-railway-domain>` in Supabase Edge Function Secrets.
3. **Configure Supabase Auth URLs:**
   - **Site URL:** `https://<your-railway-domain>`
   - **Redirect URLs:** `https://<your-railway-domain>/**`, `karti://**`, `http://localhost:8081/**`
   - **Email Confirmation:** ON, **Min Password Length:** 8, **Leaked Password Protection:** ON.
4. **Deploy on Railway:**
   - Connect repo to Railway (auto-detects `Dockerfile` + `Caddyfile`).
   - Set Railway Service Variables:
     - `EXPO_PUBLIC_SUPABASE_URL=https://kkicozentquatzyxdiws.supabase.co`
     - `EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key>`
     - `EXPO_PUBLIC_APP_URL=https://<your-railway-domain>`
     - `EXPO_PUBLIC_DEFAULT_LOCALE=so`
5. **Post-Deploy Verification Checklist:**
   - [ ] Login with existing user
   - [ ] Sign up + email confirmation link (`https://<domain>/auth/callback`)
   - [ ] Password reset email link
   - [ ] Admin tab → `admin-users` Edge Function call (CORS OK)
   - [ ] PWA install prompt (`Ku rakib Karti`) on Android Chrome & iOS Safari Share → Add to Home Screen
   - [ ] Deep route refresh (`/savings`, `/admin/users`) returns 200
   - [ ] Offline banner appears when network is disconnected
