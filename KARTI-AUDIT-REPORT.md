# KARTI AUDIT REPORT

## 0. Summary
Karti is a React 18 (Vite) personal expense & savings manager backed by Supabase (Postgres 17, Auth, RLS, and two Deno Edge Functions: `register` and `admin-users`). The codebase is clean, small, and bilingual (`so`/`en`), with offline-resilient profile caching and role-based admin screens (Users, All Data, Audit Log, Recycle Bin).
**Overall health:** Functional for a prototype, but **not production-ready** due to a critical privilege-escalation hole in RLS and missing server-side financial/rate-limit guards.
**Top 5 risks:** (1) Any user can self-promote to `admin` or clear `deleted_at` via `profiles_update_own`; (2) `register` Edge Function has `verify_jwt: false`, auto-confirms emails, and lacks rate limiting; (3) No server-side check prevents withdrawing more than a goal's saved balance; (4) `Dashboard.jsx:132` reads `r.occurred_on` on mapped items that only have `r.date` (renders `Invalid Date`); (5) Leaked-password protection is disabled and `is_admin()`/`is_active_user()` are exposed via RPC.
**Mobile readiness:** **Needs fixes first** — patch `profiles_update_own` / add role-protection trigger, add `karti://` redirect URLs, and align password/email-confirmation rules before shipping React Native.

---

## 1. Method and Access Used
- **Date of audit:** `2026-11-30`
- **Frontend inspection:** Direct read-only file reads of all source files in `c:\Users\HP\Documents\prac prs\karti` (`package.json`, `index.html`, `vite.config.js`, `.env.example`, `.env` key names only, `src/**`).
- **Backend inspection:** **Supabase MCP connector** (`list_projects`, `restore_project`, `get_project`, `execute_sql`, `list_edge_functions`, `get_edge_function`, `get_advisors`). No Supabase CLI dumps or writes were executed; all SQL queries were strictly read-only `SELECT` statements. Note: Project `kkicozentquatzyxdiws` was `INACTIVE` (paused) at start of audit and was restored (`restore_project`) to allow read-only introspection.
- **Could not be inspected:**
  - Supabase Dashboard Auth configuration UI (Site URL, Redirect URLs, SMTP provider, rate-limit thresholds, JWT expiry seconds, sign-up toggle, exact minimum password length in Auth config) — not exposed via `execute_sql` or MCP project tools (`NOT FOUND` in SQL; listed in Section 13).
  - Staging environment: No staging project exists; behavioural tests are marked `NOT RUN`.

---

## 2. Frontend: Stack, Routes, Contexts, Auth Logic

### 2.1 Tech Stack & Configuration
- **Framework:** React `^18.3.1` (`react`, `react-dom`) — `package.json:9-10`
- **Build tool:** Vite `^5.4.0` with `@vitejs/plugin-react` `^4.3.1` — `package.json:14-15`, `vite.config.js:1-3`
- **Router:** `react-router-dom` `^6.26.0` (`BrowserRouter` in `src/main.jsx:11`, `Routes`/`Route`/`Navigate` in `src/App.jsx:1-44`)
- **State management:** React Context API (`AuthProvider` in `src/lib/auth.jsx`, `I18nProvider` in `src/lib/i18n.jsx`) + local component `useState`
- **Backend SDK:** `@supabase/supabase-js` `^2.45.0` (`src/lib/supabase.js:1-5`)
- **Styling:** Plain CSS (`src/styles.css`, imported in `src/main.jsx:7`) + Google Fonts (`Inter`, `Space Grotesk` in `index.html:11`)
- **Scripts (`package.json:6`):** `dev` (`vite`), `build` (`vite build`), `preview` (`vite preview`)
- **Environment variables (names only):**
  - `VITE_SUPABASE_URL` — read in `src/lib/supabase.js:3`, `src/lib/admin.js:7`, `src/pages/Register.jsx:20`
  - `VITE_SUPABASE_ANON_KEY` — read in `src/lib/supabase.js:4`, `src/lib/admin.js:11`, `src/pages/Register.jsx:22`
  - Stored in `.env` (and `.env.example`). Anon key prefix: `sb_pub...` (`<REDACTED>`).

### 2.2 Routes & Access Control (`src/App.jsx:13-43`)
| Path | Component | Guard | Access | Redirect on Fail |
|---|---|---|---|---|
| `/login` | `src/pages/Login.jsx` | `Guest` (`App.jsx:23-28`) | Public (unauthenticated) | `/` if `session` exists; `NetScreen` if `netError`; `div.splash` if `loading` |
| `/register` | `src/pages/Register.jsx` | `Guest` (`App.jsx:23-28`) | Public (unauthenticated) | `/` if `session` exists; `NetScreen` if `netError`; `div.splash` if `loading` |
| `/` | `src/pages/Dashboard.jsx` | `Protected` (`App.jsx:13-18`) | Authenticated (`user` or `admin`) | `/login` if `!session`; `NetScreen` if `netError`; `div.splash` if `loading` |
| `/savings` | `src/pages/Savings.jsx` | `Protected` (`App.jsx:13-18`) | Authenticated (`user` or `admin`) | `/login` if `!session` |
| `/admin/users` | `src/pages/admin/Users.jsx` | `Protected` + `AdminOnly` (`App.jsx:19-22`) | `profile?.role === 'admin'` | `/` if `!isAdmin`; `/login` if `!session` |
| `/admin/data` | `src/pages/admin/AllData.jsx` | `Protected` + `AdminOnly` | `profile?.role === 'admin'` | `/` if `!isAdmin`; `/login` if `!session` |
| `/admin/audit` | `src/pages/admin/AuditLog.jsx` | `Protected` + `AdminOnly` | `profile?.role === 'admin'` | `/` if `!isAdmin`; `/login` if `!session` |
| `/admin/recycle` | `src/pages/admin/RecycleBin.jsx` | `Protected` + `AdminOnly` | `profile?.role === 'admin'` | `/` if `!isAdmin`; `/login` if `!session` |
| `*` | `<Navigate to="/" replace />` | — | Catch-all | `/` |

### 2.3 Contexts & Providers
1. **`I18nProvider` (`src/lib/i18n.jsx:188-201`):**
   - State: `lang` (`'so' | 'en'`), persisted in `localStorage` key `'karti_lang'` (`i18n.jsx:182,192`). Initial default checks `localStorage.getItem('karti_lang')`, else `(navigator.language || '').startsWith('so') ? 'so' : 'en'` (`i18n.jsx:185`).
   - Methods: `setLang(lang)`, `t(key)` (falls back `dict[lang][k] ?? dict.en[k] ?? k`), `authError(err)` (looks up `'err.' + (err?.code || '')`, else `err?.message`, else `t('err.generic')`).
2. **`AuthProvider` (`src/lib/auth.jsx:14-93`):**
   - State: `session`, `authReady`, `profile`, `profUid`, `disabled`, `sessionNetErr`, `profileNetErr`.
   - Derived: `uid = session?.user?.id ?? null`, `blocked = sessionNetErr || profileNetErr`, `loading = !authReady || (!!uid && profUid !== uid)`, `isAdmin = profile?.role === 'admin'`.
   - Exposed value (`auth.jsx:86-91`): `{ session, user, profile, loading, disabled, netError: blocked, retry, isAdmin, refreshProfile }`.
3. **Network Helpers (`src/lib/net.js:1-43`):**
   - `useOnline()`: listens to `window` `'online'`/`'offline'` events.
   - `isNetworkError(err)`: checks `navigator.onLine === false`, `err.name === 'AuthRetryableFetchError'`, `err.status === 0`, or regex `/failed to fetch|networkerror|network request failed|load failed|fetch failed|timed? ?out/`.
   - `errText(err, t)`: returns `t('err.offline')` for network errors, else `err.message || String(err)`.
   - `useReconnect(fn)`: re-runs `fn` on `window` `'online'` and `document` `'visibilitychange'` (when `visibilityState === 'visible'`).

### 2.4 Step-by-Step Auth Logic (`src/lib/auth.jsx`, `Login.jsx`, `Register.jsx`)
1. **Session Restore (`auth.jsx:24-39`):** On mount, `initSession()` calls `supabase.auth.getSession()`. If `isNetworkError(error)` is true, sets `sessionNetErr = true` (keeps stored session and shows `NetScreen`). Otherwise sets `session`, `sessionNetErr = false`, `authReady = true`. Subscribes to `supabase.auth.onAuthStateChange((_e, s) => setSession(s))`.
2. **Profile Load (`auth.jsx:41-69`):** Whenever `authReady` is true and `uid` changes, `loadProfile(uid)` queries `profiles` where `id = uid` (`maybeSingle()`).
   - **On error (network/server):** Reads `localStorage` cache `karti_profile_<uid>`. If cached and `!cached.deleted_at`, uses cached profile so the user stays logged in and retains admin nav. Otherwise sets `profileNetErr = true`.
   - **Disabled / soft-deleted (`!data || data.deleted_at`):** Clears `karti_profile_<uid>`, sets `disabled = true`, `profile = null`, `profUid = id`, and calls `await supabase.auth.signOut()`. `Login.jsx:27` displays `t('login.disabled')`.
   - **Active profile:** Writes `karti_profile_<uid>` to `localStorage`, sets `disabled = false`, `profile = data`, `profUid = id`.
3. **Sign In (`Login.jsx:16-22`):** Calls `supabase.auth.signInWithPassword({ email: email.trim(), password })`. Errors are passed to `authError(error)`. On success, `onAuthStateChange` updates `session` → `loadProfile` runs → `Guest` redirects to `/`.
4. **Sign Up (`Register.jsx:15-36`):** Validates `password.length >= 6`, then `POST`s to `${VITE_SUPABASE_URL}/functions/v1/register` with `{ email: email.trim(), password, full_name: name.trim() }`. The Edge Function creates the user with `email_confirm: true` (skipping email confirmation) and immediately calls `supabase.auth.signInWithPassword`.
5. **Retry / Reconnect (`auth.jsx:72-83`):** When `blocked` (`sessionNetErr || profileNetErr`) is true, a `setInterval(..., 5000)` retries `initSession()` or `loadProfile(uid)` and also listens to `window` `'online'`.
6. **Sign Out (`AppShell.jsx:15`, `NetScreen.jsx:20`):** `AppShell` calls `supabase.auth.signOut()`; `NetScreen` calls `supabase.auth.signOut({ scope: 'local' })` when offline.

### 2.5 Offline Behaviour & UI States
- **Cached keys (`localStorage`):** `karti_profile_<uid>` (JSON of `profiles` row), `karti_lang` (`'so' | 'en'`), `karti_side` (`'0' | '1'` sidebar collapsed state in `AppShell.jsx:16-17`).
- **UI States:**
  - `Protected`/`Guest`: `NetScreen` on `netError`; `div.splash` (`"Karti…"`) on `loading`.
  - `AppShell`: Top offline banner (`div.offbar`) when `!online`.
  - `Dashboard`, `Savings`, `Users`, `AllData`, `AuditLog`, `RecycleBin`: Each handles `loading`, `error` (alert banner), and empty states. `Dashboard` tracks `loaded` so a failed refresh keeps existing rows on screen (`Dashboard.jsx:39`).

### 2.6 Dead Code & Discrepancies
1. **Dead component & missing i18n keys:** `src/components/TxChart.jsx` is never imported anywhere. It references 8 missing i18n keys (`chart.title`, `chart.sub`, `chart.7d`, `chart.30d`, `chart.6m`, `chart.net`, `chart.empty`, `chart.hint`).
2. **Broken date rendering in `Dashboard.jsx:132`:** `items` maps `date: r.occurred_on` (`Dashboard.jsx:54,57`), but JSX renders `fmtDate(r.occurred_on)` (`Dashboard.jsx:132`) where `r.occurred_on` is `undefined`, producing `Invalid Date`.
3. **Dead UI promise in `AppShell.jsx:55-62`:** Non-admin sidebar renders a "Go Premium" card with `<button className="btn">{t('premium.cta')}</button>` that has no `onClick` handler.
4. **Unused translation key:** `reg.confirm` (`i18n.jsx:25,109`) promises email confirmation ("Check your email to confirm your account, then sign in."), whereas `Register.jsx:20-30` auto-confirms via the `register` Edge Function and signs in immediately.
5. **No TODO/FIXME comments** found in `src/`.

---

## 3. Frontend -> Backend Call Table

| file:line | call | table or function | operation | filters | columns / body | error handling |
|---|---|---|---|---|---|---|
| `src/lib/auth.jsx:26` | `supabase.auth.getSession()` | Auth | `getSession` | — | — | `isNetworkError(error)` → `setSessionNetErr(true)` |
| `src/lib/auth.jsx:37` | `supabase.auth.onAuthStateChange` | Auth | listener | — | — | Updates `session` state |
| `src/lib/auth.jsx:43` | `supabase.from('profiles')` | `profiles` | `select` (`maybeSingle`) | `.eq('id', id)` | `*` | Reads `karti_profile_<id>` cache; else `setProfileNetErr(true)` |
| `src/lib/auth.jsx:58` | `supabase.auth.signOut()` | Auth | `signOut` | — | — | Called when `!data \|\| data.deleted_at` |
| `src/components/AppShell.jsx:15` | `supabase.auth.signOut()` | Auth | `signOut` | — | — | None |
| `src/components/NetScreen.jsx:20` | `supabase.auth.signOut({ scope: 'local' })` | Auth | `signOut` | — | — | None |
| `src/pages/Login.jsx:19` | `supabase.auth.signInWithPassword` | Auth | `signInWithPassword` | — | `{ email, password }` | `setError(authError(error))` |
| `src/pages/Register.jsx:20` | `fetch(.../functions/v1/register)` | Edge Fn `register` | `POST` | — | `{ email, password, full_name }` | `setError(authError(out.error))` or `t('err.generic')` |
| `src/pages/Register.jsx:29` | `supabase.auth.signInWithPassword` | Auth | `signInWithPassword` | — | `{ email, password }` | `setError(authError(error))` |
| `src/pages/Dashboard.jsx:33` | `supabase.from('transactions')` | `transactions` | `select` | `.eq('user_id', user.id)` | `*`, ordered `occurred_on DESC, created_at DESC` | `setError(err)` (keeps existing rows) |
| `src/pages/Dashboard.jsx:35` | `supabase.from('savings_goals')` | `savings_goals` | `select` | `.eq('user_id', user.id)` | `id, name` | `setError(err)` |
| `src/pages/Dashboard.jsx:36` | `supabase.from('savings_entries')` | `savings_entries` | `select` | `.eq('user_id', user.id)` | `*` | `setError(err)` |
| `src/pages/Dashboard.jsx:71` | `supabase.from('transactions' \| 'savings_entries')` | `transactions` / `savings_entries` | `delete` | `.eq('id', toDelete.id)` | — | `setError(error)` |
| `src/components/TransactionModal.jsx:35` | `supabase.from('savings_entries')` | `savings_entries` | `insert` | — | `{ goal_id, type: 'deposit', amount, note, occurred_on }` | `setError(errText(res.error, t))` |
| `src/components/TransactionModal.jsx:42` | `supabase.from('transactions')` | `transactions` | `update` | `.eq('id', tx.id)` | `{ type, amount, description, occurred_on }` | `setError(errText(res.error, t))` |
| `src/components/TransactionModal.jsx:43` | `supabase.from('transactions')` | `transactions` | `insert` | — | `{ type, amount, description, occurred_on }` | `setError(errText(res.error, t))` |
| `src/pages/Savings.jsx:27` | `supabase.from('savings_goals')` | `savings_goals` | `select` | `.eq('user_id', user.id)` | `*`, ordered `created_at DESC` | `setError(g.error \|\| e.error)` |
| `src/pages/Savings.jsx:28` | `supabase.from('savings_entries')` | `savings_entries` | `select` | `.eq('user_id', user.id)` | `*`, ordered `occurred_on DESC, created_at DESC` | `setError(g.error \|\| e.error)` |
| `src/pages/Savings.jsx:49` | `supabase.from('savings_goals' \| 'savings_entries')` | `savings_goals` / `savings_entries` | `delete` | `.eq('id', confirm.row.id)` | — | `setError(error)` |
| `src/components/SavingsModals.jsx:20` | `supabase.from('savings_goals')` | `savings_goals` | `update` | `.eq('id', goal.id)` | `{ name, target_amount, target_date }` | `setError(errText(error, t))` |
| `src/components/SavingsModals.jsx:21` | `supabase.from('savings_goals')` | `savings_goals` | `insert` | — | `{ name, target_amount, target_date }` | `setError(errText(error, t))` |
| `src/components/SavingsModals.jsx:65` | `supabase.from('savings_entries')` | `savings_entries` | `update` | `.eq('id', entry.id)` | `{ type, amount, note, occurred_on }` | `setError(errText(error, t))` |
| `src/components/SavingsModals.jsx:66` | `supabase.from('savings_entries')` | `savings_entries` | `insert` | — | `{ type, amount, note, occurred_on, goal_id }` | `setError(errText(error, t))` |
| `src/pages/admin/Users.jsx:69` | `supabase.from('profiles')` | `profiles` | `select` | `.is('deleted_at', null)` | `*`, ordered `created_at ASC` | `setError(errText(error, t))` |
| `src/pages/admin/Users.jsx:27` | `adminCall` (`functions/v1/admin-users`) | Edge Fn `admin-users` | `POST` | — | `{ action: 'create', full_name, email, role, password }` | `setError(authError(err))` |
| `src/pages/admin/Users.jsx:26` | `adminCall` (`functions/v1/admin-users`) | Edge Fn `admin-users` | `POST` | — | `{ action: 'update', user_id, full_name, email, role, password? }` | `setError(authError(err))` |
| `src/pages/admin/Users.jsx:83` | `adminCall` (`functions/v1/admin-users`) | Edge Fn `admin-users` | `POST` | — | `{ action: 'soft_delete', user_id }` | `setError(authError(e))` |
| `src/pages/admin/RecycleBin.jsx:21` | `supabase.from('profiles')` | `profiles` | `select` | `.not('deleted_at', 'is', null)` | `*`, ordered `deleted_at DESC` | `setError(errText(error, t))` |
| `src/pages/admin/RecycleBin.jsx:32` | `adminCall` (`functions/v1/admin-users`) | Edge Fn `admin-users` | `POST` | — | `{ action: 'restore', user_id }` | `setError(authError(e))` |
| `src/pages/admin/RecycleBin.jsx:33` | `adminCall` (`functions/v1/admin-users`) | Edge Fn `admin-users` | `POST` | — | `{ action: 'purge', user_id }` | `setError(authError(e))` |
| `src/pages/admin/AllData.jsx:30` | `supabase.from('profiles')` | `profiles` | `select` | — | `id, full_name, email, deleted_at`, ordered `email` | None |
| `src/pages/admin/AllData.jsx:36-37` | `supabase.from(TABS[tab])` | `transactions` / `savings_goals` / `savings_entries` | `select` | Optional `.eq('user_id', userFilter)` | `*`, ordered `created_at DESC`, `.limit(500)` | `setError(errText(error, t))` |
| `src/pages/admin/AllData.jsx:41-42` | `supabase.from('savings_goals')` | `savings_goals` | `select` | Optional `.eq('user_id', userFilter)` | `id, name` | None |
| `src/pages/admin/AllData.jsx:60` | `supabase.from(TABS[tab])` | `transactions` / `savings_goals` / `savings_entries` | `delete` | `.eq('id', del.id)` | — | `setError(errText(error, t))` |
| `src/pages/admin/AuditLog.jsx:36-38` | `supabase.from('audit_logs')` | `audit_logs` | `select` | Optional `.eq('table_name', table)`, `.eq('action', action)` | `*`, ordered `id DESC`, `.range(from, from + 49)` | `setError(errText(error, t))` |

---

## 4. Business Rules and Formulas (Verbatim from Code)

- **Dashboard Totals (`src/pages/Dashboard.jsx:61-65, 104-107`):**
  - `income`: `rows.reduce((a, r) => { a[r.type] += Number(r.amount); return a }, { income: 0, expense: 0 }).income`
  - `expense`: sum of `rows` where `type === 'expense'`
  - `saved`: `entries.reduce((a, r) => a + (r.type === 'deposit' ? 1 : -1) * Number(r.amount), 0)`
  - `balance` (Stat card `Dashboard.jsx:106`): `income - expense - saved`
- **Unified Dashboard List (`Dashboard.jsx:53-59`):**
  - Merges `transactions` (`kind: 'tx'`) and `savings_entries` (`kind: 'entry'`, mapped to `type: e.type === 'deposit' ? 'saving' : 'saving_out'`).
  - Sorted by `String(b.date).localeCompare(String(a.date)) || String(b.created).localeCompare(String(a.created))`.
- **Savings Calculations (`src/pages/Savings.jsx:38-43, 81-83`):**
  - Per-goal saved: `entries.reduce((m, e) => { m[e.goal_id] = (m[e.goal_id] || 0) + (e.type === 'deposit' ? 1 : -1) * Number(e.amount); return m }, {})`
  - Overall progress: `totalTarget ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0`
  - Per-goal progress: `Math.max(0, Math.min(100, (saved / Number(g.target_amount)) * 100))`
  - Goal reached: `saved >= Number(g.target_amount)`
- **Withdraw Validation (`src/components/SavingsModals.jsx:61`):**
  - `if (!entry && f.type === 'withdraw' && amount > saved) return setError(t('sv.err.insufficient'))` (Client-side only; bypassed when editing an existing entry).
- **Currency & Date Formatting (`src/lib/format.js:1-5`, `Dashboard.jsx:13,87`):**
  - Currency: `Number(n).toLocaleString('en-US', { style: 'currency', currency: 'USD' })` (hardcoded USD).
  - Date: `new Date(String(d).length === 10 ? d + 'T00:00:00' : d).toLocaleDateString(lang === 'so' ? 'so-SO' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' })`.
- **Form Validations:**
  - `Register.jsx:17,47`: `password.length >= 6`, `full_name` required, `email` required.
  - `TransactionModal.jsx:59,79`: `amount` `min="0.01" step="0.01" required`, `description` `maxLength={200}` (`required={!isSaving}`), `date` `required`.
  - `SavingsModals.jsx:30,33,82,87`: Goal `name` `maxLength={100} required`, `target_amount` `min="0.01" step="0.01" required`; Entry `amount` `min="0.01" step="0.01" required`, `note` `maxLength={200}`.
- **Pagination & Limits:**
  - `AllData.jsx:13`: `LIMIT = 500` (hard cap, no next-page button).
  - `AuditLog.jsx:9`: `PAGE = 50` (offset `.range(from, from + 49)` with Load More).
- **Optimistic Updates:** None on insert/update (modals await `onSaved()` reload). `Dashboard.jsx:73-74` removes deleted item from local state after Supabase `delete` succeeds.

---

## 5. Backend: Auth Settings

- **Project Ref / Name:** `kkicozentquatzyxdiws` ("expense tracker")
- **Region:** `eu-west-1`
- **Postgres Version:** `17.11.0.003` (Engine 17, GA)
- **URL:** `https://kkicozentquatzyxdiws.supabase.co`
- **Providers / Settings observed via Advisors & Code:**
  - Email + Password auth is used (`signInWithPassword` in `Login.jsx:19`, `admin.auth.admin.createUser` in `register` Edge Function).
  - **Leaked Password Protection:** **DISABLED** (confirmed by `get_advisors` `type: "security"`, lint `auth_leaked_password_protection`).
  - **Email Confirmation:** Bypassed on sign-up because `register` Edge Function creates users with `email_confirm: true`.
  - **Dashboard Auth settings NOT FOUND via SQL/MCP (verify in Dashboard):** Exact Site URL, Redirect URLs, SMTP (custom vs built-in), rate limits, JWT expiry, minimum password length, and whether native `/auth/v1/signup` is open.

---

## 6. Backend: Schema (Tables, Columns, Constraints, Indexes)

### 6.1 Tables & Columns (`public` schema)

#### `public.profiles`
| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | `uuid` | NO | — | PK, FK → `auth.users(id) ON DELETE CASCADE` |
| `full_name` | `text` | YES | — | Populated from `raw_user_meta_data->>'full_name'` |
| `created_at` | `timestamptz` | NO | `now()` | |
| `email` | `text` | YES | — | |
| `role` | `text` | NO | `'user'::text` | `CHECK (role = ANY (ARRAY['user'::text, 'admin'::text]))` |
| `deleted_at` | `timestamptz` | YES | — | Soft-delete timestamp |
| `deleted_by` | `uuid` | YES | — | Admin UUID who soft-deleted |

#### `public.transactions`
| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| `user_id` | `uuid` | NO | `auth.uid()` | FK → `auth.users(id) ON DELETE CASCADE` |
| `type` | `text` | NO | — | `CHECK (type = ANY (ARRAY['income'::text, 'expense'::text]))` |
| `amount` | `numeric` | NO | — | `CHECK (amount > 0::numeric)` |
| `description` | `text` | NO | — | `CHECK (char_length(description) >= 1 AND char_length(description) <= 200)` |
| `occurred_on` | `date` | NO | `CURRENT_DATE` | |
| `created_at` | `timestamptz` | NO | `now()` | |

#### `public.savings_goals`
| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| `user_id` | `uuid` | NO | `auth.uid()` | FK → `auth.users(id) ON DELETE CASCADE` |
| `name` | `text` | NO | — | `CHECK (char_length(name) >= 1 AND char_length(name) <= 100)` |
| `target_amount` | `numeric` | NO | — | `CHECK (target_amount > 0::numeric)` |
| `target_date` | `date` | YES | — | |
| `created_at` | `timestamptz` | NO | `now()` | |

#### `public.savings_entries`
| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | `uuid` | NO | `gen_random_uuid()` | PK |
| `goal_id` | `uuid` | NO | — | FK → `savings_goals(id) ON DELETE CASCADE` |
| `user_id` | `uuid` | NO | `auth.uid()` | FK → `auth.users(id) ON DELETE CASCADE` |
| `type` | `text` | NO | — | `CHECK (type = ANY (ARRAY['deposit'::text, 'withdraw'::text]))` |
| `amount` | `numeric` | NO | — | `CHECK (amount > 0::numeric)` |
| `note` | `text` | YES | — | `CHECK (note IS NULL OR char_length(note) <= 200)` |
| `occurred_on` | `date` | NO | `CURRENT_DATE` | |
| `created_at` | `timestamptz` | NO | `now()` | |

#### `public.audit_logs`
| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `id` | `bigint` | NO | — | PK (identity/sequence) |
| `created_at` | `timestamptz` | NO | `now()` | |
| `actor_id` | `uuid` | YES | — | |
| `actor_email` | `text` | YES | — | |
| `action` | `text` | NO | — | `INSERT`, `UPDATE`, `DELETE`, `USER_CREATE`, `USER_UPDATE`, `USER_SOFT_DELETE`, `USER_RESTORE`, `USER_PURGE` |
| `table_name` | `text` | NO | — | |
| `record_id` | `text` | YES | — | |
| `target_user_id` | `uuid` | YES | — | |
| `target_email` | `text` | YES | — | |
| `old_data` | `jsonb` | YES | — | |
| `new_data` | `jsonb` | YES | — | |

#### `auth.users` dependencies
- App reads `user.id`, `user.email`, `user.user_metadata.full_name` (`Dashboard.jsx:28`).
- `handle_new_user()` reads `new.id`, `new.raw_user_meta_data->>'full_name'`, `new.email`.

### 6.2 Indexes (`pg_indexes`)
- `audit_logs`: `audit_logs_pkey (id)`, `audit_logs_actor_id_idx (actor_id)`, `audit_logs_created_at_idx (created_at DESC)`, `audit_logs_target_user_id_idx (target_user_id)`
- `profiles`: `profiles_pkey (id)`
- `savings_entries`: `savings_entries_pkey (id)`, `savings_entries_goal_id_idx (goal_id)`, `savings_entries_user_id_idx (user_id)`
- `savings_goals`: `savings_goals_pkey (id)`, `savings_goals_user_id_idx (user_id)`
- `transactions`: `transactions_pkey (id)`, `transactions_user_date_idx (user_id, occurred_on DESC, created_at DESC)`

---

## 7. Backend: RLS Policies & Security Matrix

All 5 tables in `public` have `rowsecurity = true`.

### 7.1 Verbatim RLS Policies (`pg_policies`)
| Table | Policy | Cmd | Roles | `USING` (`qual`) | `WITH CHECK` |
|---|---|---|---|---|---|
| `audit_logs` | `audit_select_admin` | `SELECT` | `authenticated` | `( SELECT is_admin() AS is_admin)` | `null` |
| `profiles` | `profiles_select` | `SELECT` | `authenticated` | `((( SELECT auth.uid() AS uid) = id) OR ( SELECT is_admin() AS is_admin))` | `null` |
| `profiles` | `profiles_update_own` | `UPDATE` | `authenticated` | `((( SELECT auth.uid() AS uid) = id) AND (deleted_at IS NULL))` | `(( SELECT auth.uid() AS uid) = id)` |
| `savings_entries` | `savings_entries_select` | `SELECT` | `authenticated` | `(((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT is_active_user() AS is_active_user)) OR ( SELECT is_admin() AS is_admin))` | `null` |
| `savings_entries` | `savings_entries_insert` | `INSERT` | `authenticated` | `null` | `(((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT is_active_user() AS is_active_user)) OR ( SELECT is_admin() AS is_admin))` |
| `savings_entries` | `savings_entries_update` | `UPDATE` | `authenticated` | `(((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT is_active_user() AS is_active_user)) OR ( SELECT is_admin() AS is_admin))` | same as `USING` |
| `savings_entries` | `savings_entries_delete` | `DELETE` | `authenticated` | `(((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT is_active_user() AS is_active_user)) OR ( SELECT is_admin() AS is_admin))` | `null` |
| `savings_goals` | `savings_goals_select` | `SELECT` | `authenticated` | `(((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT is_active_user() AS is_active_user)) OR ( SELECT is_admin() AS is_admin))` | `null` |
| `savings_goals` | `savings_goals_insert` | `INSERT` | `authenticated` | `null` | `(((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT is_active_user() AS is_active_user)) OR ( SELECT is_admin() AS is_admin))` |
| `savings_goals` | `savings_goals_update` | `UPDATE` | `authenticated` | `(((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT is_active_user() AS is_active_user)) OR ( SELECT is_admin() AS is_admin))` | same as `USING` |
| `savings_goals` | `savings_goals_delete` | `DELETE` | `authenticated` | `(((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT is_active_user() AS is_active_user)) OR ( SELECT is_admin() AS is_admin))` | `null` |
| `transactions` | `tx_select` | `SELECT` | `authenticated` | `(((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT is_active_user() AS is_active_user)) OR ( SELECT is_admin() AS is_admin))` | `null` |
| `transactions` | `tx_insert` | `INSERT` | `authenticated` | `null` | `(((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT is_active_user() AS is_active_user)) OR ( SELECT is_admin() AS is_admin))` |
| `transactions` | `tx_update` | `UPDATE` | `authenticated` | `(((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT is_active_user() AS is_active_user)) OR ( SELECT is_admin() AS is_admin))` | same as `USING` |
| `transactions` | `tx_delete` | `DELETE` | `authenticated` | `(((( SELECT auth.uid() AS uid) = user_id) AND ( SELECT is_active_user() AS is_active_user)) OR ( SELECT is_admin() AS is_admin))` | `null` |

### 7.2 Security Matrix (Actual vs Intended)
*(Cells marked **⚠️ DIFFERS** diverge from the intended security design.)*

| Resource | `anon` | User (own rows) | User (other rows) | Admin | `service_role` |
|---|---|---|---|---|---|
| `profiles` | None | `SELECT`, `UPDATE` (**⚠️ DIFFERS: can update `role` & `deleted_at`**) | None | `SELECT` all; `UPDATE` only own row via RLS | Full |
| `transactions` | None | `SELECT/INSERT/UPDATE/DELETE` (if `is_active_user()`) | None | Full (`SELECT/INSERT/UPDATE/DELETE`) | Full |
| `savings_goals` | None | `SELECT/INSERT/UPDATE/DELETE` (if `is_active_user()`) | None | Full (`SELECT/INSERT/UPDATE/DELETE`) | Full |
| `savings_entries` | None | `SELECT/INSERT/UPDATE/DELETE` (if `is_active_user()`; **⚠️ DIFFERS: can insert/update `goal_id` belonging to another user if not FK-checked by RLS**) | None | Full (`SELECT/INSERT/UPDATE/DELETE`) | Full |
| `audit_logs` | None | None | None | `SELECT` only | Full |
| `admin-users` Fn | 401 | 403 (`forbidden`) | 403 | Full (`create/update/soft_delete/restore/purge`) | N/A |
| `register` Fn | **⚠️ DIFFERS: Public `POST` creates confirmed user without rate limit/CAPTCHA** | Public | Public | Public | N/A |
| `is_admin()` / `is_active_user()` | None | **⚠️ DIFFERS: Callable directly via `/rest/v1/rpc/...`** | N/A | Callable | Full |

---

## 8. Backend: Functions, Triggers, Edge Functions

### 8.1 SQL Functions (`pg_proc` in `public`)
- `handle_new_user()` (`SECURITY DEFINER`, `search_path = ''`): Inserts `(id, full_name, email)` into `public.profiles` from `auth.users` (`new.raw_user_meta_data->>'full_name'`).
- `is_active_user()` (`SECURITY DEFINER`, `STABLE`, `search_path = ''`): Returns `exists (select 1 from public.profiles where id = (select auth.uid()) and deleted_at is null)`.
- `is_admin()` (`SECURITY DEFINER`, `STABLE`, `search_path = ''`): Returns `exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin' and deleted_at is null)`.
- `log_change()` (`SECURITY DEFINER`, `search_path = ''`): Trigger function writing `INSERT`/`UPDATE`/`DELETE` `old_data`/`new_data` to `public.audit_logs`.
- `rls_auto_enable()` (`SECURITY DEFINER`, `search_path = 'pg_catalog'`): Event trigger helper enabling RLS on new tables in `public`.

### 8.2 Triggers
- `auth.users`: `on_auth_user_created` → `EXECUTE FUNCTION handle_new_user()`.
- `public.transactions`: `audit_transactions` (`AFTER INSERT OR UPDATE OR DELETE`) → `log_change()`.
- `public.savings_goals`: `audit_savings_goals` (`AFTER INSERT OR UPDATE OR DELETE`) → `log_change()`.
- `public.savings_entries`: `audit_savings_entries` (`AFTER INSERT OR UPDATE OR DELETE`) → `log_change()`.
- **Missing triggers:** No trigger on `profiles` to protect `role`/`deleted_at` or log `profiles` updates; no trigger on `savings_entries` to enforce `withdraw <= saved`.

### 8.3 Edge Functions
1. **`register`** (`verify_jwt: false`, v2, `ACTIVE`):
   - CORS: `Access-Control-Allow-Origin: *`, `POST, OPTIONS`.
   - Validates email regex + length `<= 254`, password length `6..72`, `full_name` sliced to 100 chars.
   - Uses `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` (`<REDACTED>`) to call `admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } })`.
   - Returns `{ ok: true }` (200) or `{ error: { code } }` (400).
2. **`admin-users`** (`verify_jwt: false`, v3, `ACTIVE`):
   - CORS: `Access-Control-Allow-Origin: *`, `POST, OPTIONS`.
   - Auth check: Extracts `Bearer` token, calls `admin.auth.getUser(token)` (401 on fail), queries `profiles` for `role === 'admin' && !deleted_at` (403 `forbidden` on fail).
   - Actions:
     - `create`: `{ email, password, full_name, role }` → `createUser` (`email_confirm: true`), updates `role` if `'admin'`, logs `USER_CREATE`.
     - `update`: `{ user_id, full_name?, role?, email?, password? }` → protects against removing last active admin (`last_admin`), updates Auth + `profiles`, logs `USER_UPDATE` (masks password as `'reset'`).
     - `soft_delete`: `{ user_id }` → blocks `self_action`, `already_deleted`, `last_admin`; sets `ban_duration: '876000h'` (~100 yrs) + `profiles.deleted_at/deleted_by`, logs `USER_SOFT_DELETE`.
     - `restore`: `{ user_id }` → sets `ban_duration: 'none'`, clears `deleted_at/deleted_by`, logs `USER_RESTORE`.
     - `purge`: `{ user_id }` → blocks `self_action`, `not_in_recycle_bin`; snapshots `transactions`, `savings_goals`, `savings_entries`, calls `deleteUser(id)` (cascades), logs `USER_PURGE`.

### 8.4 Extensions & Advisors
- Extensions: `pg_stat_statements` (1.11), `pgcrypto` (1.3), `uuid-ossp` (1.1). Storage/Realtime/Cron: Not used.
- **Security Advisor (`get_advisors`):**
  1. `authenticated_security_definer_function_executable` (WARN): `public.is_active_user()` and `public.is_admin()` are executable by `authenticated` via `/rest/v1/rpc/...`.
  2. `auth_leaked_password_protection` (WARN): Leaked password protection is disabled.
- **Performance Advisor (`get_advisors`):** 7 `unused_index` (INFO) notices due to low/test row volume.

---

## 9. End-to-End Flow Maps

1. **Sign Up:** `Register.jsx:20` → `POST /functions/v1/register` → `auth.admin.createUser(email_confirm: true)` → `auth.users` trigger `on_auth_user_created` → `handle_new_user()` inserts into `public.profiles` → `Register.jsx:29` calls `signInWithPassword` → `AuthProvider` loads `profiles` → navigates to `/`.
2. **Sign In:** `Login.jsx:19` `signInWithPassword` → JWT issued → `onAuthStateChange` triggers `loadProfile(uid)` (`auth.jsx:43`) → `profiles_select` RLS allows own row → cached in `karti_profile_<uid>` → `isAdmin` unlocks `/admin/*` routes.
3. **Add/Edit/Delete Transaction:** `TransactionModal.jsx:42-43` / `Dashboard.jsx:71` → `transactions` table → `tx_insert` / `tx_update` / `tx_delete` checks `auth.uid() = user_id AND is_active_user()` (or `is_admin()`) → `audit_transactions` trigger runs `log_change()`.
4. **Savings Goal / Deposit / Withdraw:** `SavingsModals.jsx:20-21,65-66` → `savings_goals` / `savings_entries` → RLS `is_active_user()` check → `audit_savings_*` triggers log change. (Note: `withdraw > saved` is only checked client-side in `SavingsModals.jsx:61` on create).
5. **Admin User Lifecycle:** `Users.jsx` / `RecycleBin.jsx` → `adminCall` (`src/lib/admin.js:7`) → `POST /functions/v1/admin-users` → verifies JWT + `role='admin' && !deleted_at` → executes `create`/`update`/`soft_delete`/`restore`/`purge` via `service_role` → inserts `audit_logs` row (`table_name='users'`).
6. **Soft-Deleted User Blocked:** (a) Auth ban `876000h` blocks new `signInWithPassword` (`err.user_banned`); (b) Existing JWT: `loadProfile` sees `deleted_at !== null` (`auth.jsx:55`), clears cache, calls `signOut()`; (c) Direct API call: `is_active_user()` and `is_admin()` return `false`, blocking all RLS queries on `transactions`, `savings_goals`, `savings_entries`, `audit_logs`.
7. **Offline Start & Reconnect:** `auth.jsx:27` catches `isNetworkError` on `getSession()`, sets `sessionNetErr` → `NetScreen` (with 5s retry + `online` listener). If session is local and `loadProfile` fails (`auth.jsx:48-52`), `karti_profile_<uid>` cache keeps user logged in and `useReconnect(load)` refreshes data when `online` or tab becomes `visible`.

---

## 10. Data Shape and Counts (Anonymised)
*Queried read-only on `2026-11-30`:*
- `profiles`: `3` total (`1` admin, `2` users, `0` soft-deleted, `0` null emails, `0` empty names)
- `transactions`: `4` rows (`occurred_on` range: `2026-10-19` to `2026-10-24`, `0` orphans)
- `savings_goals`: `1` row (`0` orphans)
- `savings_entries`: `2` rows (`occurred_on` range: `2026-10-19` to `2026-10-24`, `0` orphans)
- `audit_logs`: `8` rows

---

## 11. Findings and Risks Table

| ID | Severity | Area | What is wrong | Evidence | Recommended fix |
|---|---|---|---|---|---|
| F-01 | **Critical** | RLS / `profiles` | `profiles_update_own` allows any user to update their own `role` to `'admin'` or clear `deleted_at`. | `pg_policies`: `profiles_update_own` has `with_check: ((SELECT auth.uid()) = id)` and no column trigger. | Add `BEFORE UPDATE` trigger blocking changes to `role`/`deleted_at`/`deleted_by` unless caller is `service_role`, or drop `profiles_update_own` if users don't edit profiles. |
| F-02 | **High** | Edge Fn / `register` | Public `register` endpoint (`verify_jwt: false`) auto-confirms emails (`email_confirm: true`) with no rate limit or CAPTCHA. | `register/index.ts:20-26`, `Register.jsx:20-24` | Add rate limiting / CAPTCHA, or switch to standard `supabase.auth.signUp()` with email confirmation enabled. |
| F-03 | **High** | Data Integrity / Savings | No DB constraint/trigger stops `withdraw` entries from exceeding total `deposit`s for a goal; client check is skipped on edit. | `SavingsModals.jsx:61` (`!entry && ...`), no trigger on `savings_entries`. | Add a Postgres `BEFORE INSERT OR UPDATE` trigger on `savings_entries` verifying `SUM(deposit) - SUM(withdraw) >= 0` per `goal_id`. |
| F-04 | **High** | Frontend Bug | `Dashboard.jsx:132` passes `r.occurred_on` to `fmtDate()`, but `items` maps `date: r.occurred_on`, rendering `Invalid Date`. | `Dashboard.jsx:54,57,132` | Fix to `r.date` in React Native port (and in web if maintained). |
| F-05 | **Medium** | RLS / `savings_entries` | `savings_entries_insert`/`update` checks `user_id = auth.uid()`, but does not verify `goal_id` belongs to `auth.uid()`. | `pg_policies`: `savings_entries_insert` | Add `EXISTS (SELECT 1 FROM savings_goals g WHERE g.id = goal_id AND g.user_id = auth.uid())` to policy or trigger. |
| F-06 | **Medium** | Security Advisor | `is_admin()` and `is_active_user()` are `SECURITY DEFINER` and executable via `/rest/v1/rpc/...` by `authenticated`. | `get_advisors` (`0029_authenticated_security_definer_function_executable`) | Move helper functions to a private schema or `REVOKE EXECUTE ON FUNCTION ... FROM authenticated, anon, public` (or ensure RLS policies still work via owner). |
| F-07 | **Medium** | Auth Security | Leaked password protection (HaveIBeenPwned) is disabled in Supabase Auth. | `get_advisors` (`auth_leaked_password_protection`) | Enable Leaked Password Protection in Supabase Auth Dashboard. |
| F-08 | **Low** | Frontend Dead Code | `TxChart.jsx` is unused and uses 8 missing i18n keys; `AppShell.jsx:60` "Upgrade" button has no `onClick`; `reg.confirm` key is unused. | `TxChart.jsx`, `AppShell.jsx:55-62`, `i18n.jsx:25` | Remove dead code or implement charts/upgrade intentionally in React Native. |

---

## 12. Handoff to the New React Native App

### Keep As Is
- Keep the 5 `public` tables (`profiles`, `transactions`, `savings_goals`, `savings_entries`, `audit_logs`), their `CHECK` constraints, `handle_new_user` trigger, `log_change` audit triggers, and `admin-users` Edge Function actions (`create`, `update`, `soft_delete`, `restore`, `purge`).
- Keep `karti` branding: Ink `#0D1117`, Lime `#B6F23A`, Space Grotesk + Inter, and all `so`/`en` i18n keys.

### Must Change Before Mobile Ships
1. **Idempotent SQL Migration (Fix F-01, F-03, F-05):**
```sql
-- 1. Protect profiles.role, deleted_at, deleted_by from self-modification
CREATE OR REPLACE FUNCTION public.protect_profile_admin_fields()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF current_setting('role', true) <> 'service_role' THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
       OR NEW.deleted_by IS DISTINCT FROM OLD.deleted_by THEN
      RAISE EXCEPTION 'Cannot modify protected profile fields';
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_protect_profile_admin_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_admin_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_admin_fields();

-- 2. Enforce savings withdrawal <= goal balance & goal ownership
CREATE OR REPLACE FUNCTION public.check_savings_entry()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  goal_owner uuid;
  bal numeric;
BEGIN
  SELECT user_id INTO goal_owner FROM public.savings_goals WHERE id = NEW.goal_id;
  IF goal_owner IS NULL OR goal_owner <> NEW.user_id THEN
    RAISE EXCEPTION 'Invalid savings goal for user';
  END IF;
  SELECT COALESCE(SUM(CASE WHEN type = 'deposit' THEN amount ELSE -amount END), 0)
    INTO bal
    FROM public.savings_entries
    WHERE goal_id = NEW.goal_id AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);
  bal := bal + CASE WHEN NEW.type = 'deposit' THEN NEW.amount ELSE -NEW.amount END;
  IF bal < 0 THEN
    RAISE EXCEPTION 'Insufficient savings balance';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_check_savings_entry ON public.savings_entries;
CREATE TRIGGER trg_check_savings_entry
  BEFORE INSERT OR UPDATE ON public.savings_entries
  FOR EACH ROW EXECUTE FUNCTION public.check_savings_entry();
```
2. **Auth Dashboard Settings:** Add `karti://**` (and Expo dev URLs) to Redirect URLs; enable Leaked Password Protection; confirm minimum password length `>= 6` matches UI (`Register.jsx:17`).
3. **Edge Function `register`:** Add rate limiting or switch mobile sign-up to `supabase.auth.signUp({ email, password, options: { data: { full_name } } })` if email confirmation is desired.

### Auth Contract for React Native Client
- **Supabase Client:** Use `AsyncStorage` (or `expo-secure-store` adapter) for `auth.storage`, `autoRefreshToken: true`, `persistSession: true`, `detectSessionInUrl: false`.
- **Session & Profile:** On `getSession()` + `onAuthStateChange`, fetch `profiles` by `id = session.user.id`. Cache profile under `karti_profile_<uid>` in `AsyncStorage`. If `!profile || profile.deleted_at`, clear cache, set `disabled = true`, and call `supabase.auth.signOut()`.
- **Error Code Mapping:** Map `err.code` to `err.<code>` in i18n (`invalid_credentials`, `user_already_exists`, `weak_password`, `email_exists`, `email_not_confirmed`, `over_email_send_rate_limit`, `email_address_invalid`, `user_banned`, `forbidden`, `last_admin`, `self_action`, `user_not_found`, `already_deleted`, `not_deleted`, `not_in_recycle_bin`, `unexpected`).

### Data Contract (TypeScript)
```typescript
export interface Profile {
  id: string; full_name: string | null; email: string | null;
  role: 'user' | 'admin'; deleted_at: string | null; deleted_by: string | null; created_at: string;
}
export interface Transaction {
  id: string; user_id: string; type: 'income' | 'expense';
  amount: number; description: string; occurred_on: string; created_at: string;
}
export interface SavingsGoal {
  id: string; user_id: string; name: string;
  target_amount: number; target_date: string | null; created_at: string;
}
export interface SavingsEntry {
  id: string; goal_id: string; user_id: string; type: 'deposit' | 'withdraw';
  amount: number; note: string | null; occurred_on: string; created_at: string;
}
export interface AuditLog {
  id: number; created_at: string; actor_id: string | null; actor_email: string | null;
  action: 'INSERT' | 'UPDATE' | 'DELETE' | 'USER_CREATE' | 'USER_UPDATE' | 'USER_SOFT_DELETE' | 'USER_RESTORE' | 'USER_PURGE';
  table_name: string; record_id: string | null; target_user_id: string | null; target_email: string | null;
  old_data: Record<string, unknown> | null; new_data: Record<string, unknown> | null;
}
```

### Parity List
- **MUST:** Auth (Login, Register, Offline cache, Disabled check), Dashboard (4 stat cards + unified tx/savings list + fix `r.date` bug), Transaction CRUD + Deposit-from-Dashboard, Savings Goals + Deposit/Withdraw CRUD, Bilingual `so`/`en` switcher, Admin Users / All Data / Audit Log / Recycle Bin.
- **SHOULD:** Animated branded Splash Screen (`#0D1117` + `#B6F23A` LogoMark), `TxChart` (using `react-native-gifted-charts` with the 8 missing i18n keys added).
- **DROP:** Dead "Go Premium" CTA card in `AppShell.jsx:55-62` (unless a real billing flow is added).

### Test Plan (Staging — `NOT RUN` on Production)
1. **User Isolation:** User A queries `transactions`, `savings_goals`, `savings_entries` → sees only User A rows; querying User B IDs returns `[]`.
2. **Role Escalation:** User A calls `supabase.from('profiles').update({ role: 'admin' }).eq('id', userA.id)` → must fail after F-01 fix.
3. **Admin Edge Function:** Non-admin calls `POST /functions/v1/admin-users` → must return `403 { error: { code: 'forbidden' } }`.
4. **Soft Delete:** Admin soft-deletes User B → User B sign-in returns `user_banned` and existing session is signed out.
5. **Offline Start:** Airplane mode with cached session + `karti_profile_<uid>` → app opens with cached profile and auto-refreshes when reconnected.

---

## 13. Open Questions for the Owner
1. What are the current Supabase Auth Dashboard settings for **Site URL**, **Redirect URLs**, **JWT expiry**, and **minimum password length**?
2. Should mobile sign-up keep instant auto-confirmation (`register` Edge Function) or require **email verification**?
3. Is there a **staging Supabase project** to run the acceptance tests against before mobile release?
4. Should the "Go Premium" card in `AppShell.jsx` be **dropped** or connected to an in-app purchase / subscription?
5. Should `TxChart.jsx` be **implemented** in React Native (with `so`/`en` translations) or **dropped**?

---

## Appendix A: i18n Keys (`so` / `en`)

| Key | Somali (`so`) | English (`en`) |
|---|---|---|
| `auth.art.title1` | Maamul lacagtaada | Manage your money |
| `auth.art.title2` | si sahlan | with ease |
| `auth.art.text` | Raadi dakhliga iyo kharashka, oo arag haraagaaga hal meel — nabdoon, cad, kalsooni leh. | Track income and expenses and see your balance in one place — clear, calm, trustworthy. |
| `auth.art.balance` | Haraaga | Balance |
| `login.title` | Soo dhawoow | Welcome back |
| `login.subtitle` | Gal akoonkaaga si aad u maamusho lacagtaada. | Sign in to manage your money. |
| `login.submit` | Gal | Sign in |
| `login.busy` | Waa la galayaa… | Signing in… |
| `login.noaccount` | Akoon ma lihid? | Don't have an account? |
| `login.register` | Isdiiwaangeli | Sign up |
| `login.disabled` | Akoonkaaga waa la xidhay. La xiriir maamulaha. | Your account has been disabled. Contact the administrator. |
| `reg.title` | Samee akoon | Create account |
| `reg.subtitle` | Bilow inaad la socoto dakhligaaga iyo kharashkaaga. | Start tracking your income and expenses. |
| `reg.name` | Magaca oo buuxa | Full name |
| `reg.name.ph` | Magacaaga | Your name |
| `reg.submit` | Samee akoon | Create account |
| `reg.busy` | Waa la abuurayaa… | Creating account… |
| `reg.have` | Akoon horay u haysataa? | Already have an account? |
| `reg.login` | Gal | Sign in |
| `reg.pw.ph` | Ugu yaraan 6 xaraf | At least 6 characters |
| `reg.confirm` | Hubi email-kaaga si aad u xaqiijiso akoonka, kadib gal. | Check your email to confirm your account, then sign in. |
| `f.email` | Email | Email |
| `f.email.ph` | magaca@email.com | name@email.com |
| `f.password` | Password | Password |
| `err.pwshort` | Password-ku waa inuu ahaadaa ugu yaraan 6 xaraf. | Password must be at least 6 characters. |
| `err.email_address_invalid` | Email-kan lama aqbali karo. Isku day email kale oo run ah. | This email address is not accepted. Try another valid email. |
| `err.invalid_credentials` | Email ama password waa khalad. | Incorrect email or password. |
| `err.user_already_exists` | Email-kan horay ayaa loo diiwaangeliyay. Gal. | This email is already registered. Please sign in. |
| `err.weak_password` | Password-ku wuu daciif yahay. Dooro mid ka xoog badan. | Password is too weak. Choose a stronger one. |
| `err.email_exists` | Email-kan horay ayaa loo diiwaangeliyay. Gal. | This email is already registered. Please sign in. |
| `err.email_not_confirmed` | Marka hore xaqiiji email-kaaga. | Please confirm your email first. |
| `err.over_email_send_rate_limit` | Isku day badan. Fadlan ku celi daqiiqado kadib. | Too many attempts. Please try again in a few minutes. |
| `err.generic` | Khalad ayaa dhacay. Fadlan isku day mar kale. | Something went wrong. Please try again. |
| `err.forbidden` | Ma haysatid fasax tallaabadan. | You do not have permission to do this. |
| `err.last_admin` | Waa inuu jiraa ugu yaraan hal maamule oo firfircoon. | There must be at least one active admin. |
| `err.self_action` | Tallaabadan adigu naftaada ma sameyn kartid. | You cannot do this to your own account. |
| `err.user_not_found` | Isticmaalaha lama helin. | User not found. |
| `err.already_deleted` | Isticmaalahan horay ayaa loo tirtiray. | This user is already deleted. |
| `err.not_deleted` | Isticmaalahan lama tirtirin. | This user is not deleted. |
| `err.not_in_recycle_bin` | Marka hore u rar qashinka. | Move the user to the recycle bin first. |
| `err.unexpected` | Khalad lama filaan ah. Isku day mar kale. | Unexpected error. Please try again. |
| `err.user_banned` | Akoonkan waa la xidhay. La xiriir maamulaha. | This account is disabled. Contact the administrator. |
| `err.offline` | Internet-ka waa go’ay. Hubi xiriirkaaga oo isku day mar kale. | You are offline. Check your connection and try again. |
| `nav.dashboard` | Dashboard | Dashboard |
| `nav.savings` | Kaydka | Savings |
| `nav.users` | Isticmaalayaasha | Users |
| `nav.recycle` | Qashinka (Recycle Bin) | Recycle Bin |
| `nav.audit` | Diiwaanka Hawlaha | Audit Log |
| `nav.data` | Xogta Dhammaan | All Data |
| `nav.admin` | Maamulka | Admin |
| `nav.logout` | Ka bax | Sign out |
| `nav.menu` | Menu | Menu |
| `premium.title` | Go Premium | Go Premium |
| `premium.text` | Warbixino sare, budget iyo hadafyo lacageed. | Advanced reports, budgets and savings goals. |
| `premium.cta` | Cusboonaysii | Upgrade |
| `dash.title` | Maamulaha Kharashka | Expense Manager |
| `dash.hello` | Salaan | Hello |
| `dash.sub` | Maamul dakhliga iyo kharashka hal meel. | Manage your income and expenses in one place. |
| `dash.chip` | Lacag Shaqsiyeed | Personal Finance |
| `stat.income` | Wadarta Dakhliga | Total Income |
| `stat.income.sub` | Lacagta la helay | Money received |
| `stat.expense` | Wadarta Kharashka | Total Expense |
| `stat.expense.sub` | Lacagta la bixiyay | Money spent |
| `stat.balance` | Haraaga Hadda | Current Balance |
| `stat.balance.sub` | Dakhli ka jar kharash iyo kayd | Income minus expenses and savings |
| `form.title` | Ku dar Macaamil | Add Transaction |
| `form.sub` | Geli faahfaahinta macaamilkaaga. | Enter the details of your transaction below. |
| `form.amount` | Qadarka ($) | Amount ($) |
| `form.date` | Taariikh | Date |
| `form.income` | Dakhli | Income |
| `form.expense` | Kharash | Expense |
| `form.income.sub` | Lacag la helay | Money received |
| `form.expense.sub` | Lacag la bixiyay | Money spent |
| `form.desc` | Faahfaahin | Description |
| `form.desc.ph` | tusaale: Mushahar, Cunto, Gaadiid | e.g. Salary, Food, Transport |
| `form.save` | Keydi Macaamilka | Save Transaction |
| `form.saving` | Waa la keydinayaa… | Saving… |
| `form.edit.title` | Wax ka beddel Macaamilka | Edit Transaction |
| `form.update` | Keydi Isbeddelka | Save Changes |
| `form.cancel` | Jooji | Cancel |
| `form.close` | Xidh | Close |
| `form.saving.type` | Kayd | Saving |
| `form.saving.sub` | Dakhliga laga jaro | Deducted from income |
| `form.goal` | Hadafka kaydka | Savings goal |
| `form.goal.pick` | Dooro hadaf… | Choose a goal… |
| `form.goal.none` | Weli hadaf kayd ma jiro. Marka hore samee hadaf. | You have no savings goal yet. Create one first. |
| `form.goal.create` | Samee hadaf | Create goal |
| `tx.title` | Macaamiladii Dhawaa | Recent Transactions |
| `tx.sub` | Arag oo maamul macaamiladaada. | View and manage your transactions. |
| `tx.all` | Dhammaan Macaamilada | All Transactions |
| `tx.loading` | Waa la soo rarayaa… | Loading… |
| `tx.empty.title` | Weli macaamil ma jiro | No transactions yet |
| `tx.empty.text` | Macaamiladaadu halkan ayay ka muuqan doonaan kadib marka aad ku darto dakhli ama kharash. | Your transactions will appear here after you add your first income or expense. |
| `tx.desc` | Faahfaahin | Description |
| `tx.type` | Nooca | Type |
| `tx.date` | Taariikh | Date |
| `tx.amount` | Qadar | Amount |
| `tx.delete` | Tirtir | Delete |
| `tx.showing` | Waxaa la muujinayaa | Showing |
| `tx.count` | macaamil | transactions |
| `tx.edit` | Wax ka beddel | Edit |
| `tx.saving` | Kayd | Saving |
| `tx.saving.out` | Ka bixid kayd | Savings withdrawal |
| `add.btn` | Ku dar Macaamil | Add Transaction |
| `del.title` | Tirtir macaamilkan? | Delete this transaction? |
| `del.text` | Tallaabadan dib looma celin karo. | This action cannot be undone. |
| `del.confirm` | Haa, tirtir | Yes, delete |
| `del.busy` | Waa la tirtirayaa… | Deleting… |
| `c.you` | Adiga | You |
| `c.search` | Raadi… | Search… |
| `c.name` | Magac | Name |
| `c.email` | Email | Email |
| `c.role` | Door | Role |
| `c.created` | La abuuray | Created |
| `c.owner` | Mulkiilaha | Owner |
| `c.refresh` | Cusboonaysii | Refresh |
| `c.loadmore` | Soo rar kuwo kale | Load more |
| `c.save` | Keydi | Save |
| `c.saving` | Waa la keydinayaa… | Saving… |
| `c.all` | Dhammaan | All |
| `c.actions` | Tallaabo | Actions |
| `c.deleted` | La tirtiray | Deleted |
| `c.loading` | Waa la soo rarayaa… | Loading… |
| `c.none` | — | — |
| `c.removed` | Isticmaale la tirtiray | Deleted user |
| `sv.title` | Kaydka | Savings |
| `sv.sub` | Samee hadafyo kayd ah oo la soco horumarkaaga. | Create savings goals and track your progress. |
| `sv.chip` | Hadafyada Kaydka | Savings Goals |
| `sv.total` | Wadarta La Keydiyay | Total Saved |
| `sv.total.sub` | Dhammaan hadafyada | Across all goals |
| `sv.target` | Wadarta Hadafka | Total Target |
| `sv.target.sub` | Lacagta aad rabto | What you are aiming for |
| `sv.progress` | Horumarka | Progress |
| `sv.progress.sub` | Hadafka la gaaray | Of your goals reached |
| `sv.add` | Hadaf Cusub | New Goal |
| `sv.goal.title` | Hadaf kayd cusub | New savings goal |
| `sv.goal.edit` | Wax ka beddel hadafka | Edit goal |
| `sv.goal.sub` | Dooro magac iyo qadarka aad rabto inaad keydiso. | Pick a name and how much you want to save. |
| `sv.goal.name` | Magaca hadafka | Goal name |
| `sv.goal.name.ph` | tusaale: Gaari, Safar, Gurigga | e.g. Car, Trip, House |
| `sv.goal.target` | Qadarka hadafka ($) | Target amount ($) |
| `sv.goal.date` | Taariikhda hadafka (ikhtiyaar) | Target date (optional) |
| `sv.deposit` | Ku dar | Deposit |
| `sv.withdraw` | Ka bixi | Withdraw |
| `sv.history` | Taariikh | History |
| `sv.saved` | La keydiyay | Saved |
| `sv.of` | ka mid ah | of |
| `sv.left` | ka harsan | left |
| `sv.reached` | Hadafka waa la gaaray 🎉 | Goal reached 🎉 |
| `sv.empty.title` | Weli hadaf kayd ma jiro | No savings goals yet |
| `sv.empty.text` | Samee hadafkaaga ugu horreeya si aad u bilowdo keydinta. | Create your first goal to start saving. |
| `sv.entry.deposit` | Ku dar lacag kayd | Add to savings |
| `sv.entry.withdraw` | Ka bixi lacagta kaydka | Withdraw from savings |
| `sv.entry.edit` | Wax ka beddel dhaqdhaqaaqa | Edit entry |
| `sv.entry.note` | Faallo (ikhtiyaar) | Note (optional) |
| `sv.entry.note.ph` | tusaale: Mushahar bisha | e.g. Monthly salary |
| `sv.err.insufficient` | Kaydka hadafkan kuma filna qadarkan. | This goal does not have enough saved. |
| `sv.noentries` | Weli dhaqdhaqaaq ma jiro. | No activity yet. |
| `sv.del.goal` | Tirtir hadafkan? | Delete this goal? |
| `sv.del.goal.text` | Hadafka iyo dhammaan dhaqdhaqaaqiisa waa la tirtiri doonaa. | The goal and all its activity will be deleted. |
| `sv.del.entry` | Tirtir dhaqdhaqaaqan? | Delete this entry? |
| `sv.date` | Taariikh | Date |
| `sv.type` | Nooca | Type |
| `sv.deposit.l` | Ku dar | Deposit |
| `sv.withdraw.l` | Ka bixid | Withdrawal |
| `us.title` | Isticmaalayaasha | Users |
| `us.sub` | Maamul akoonnada dhammaan isticmaalayaasha. | Manage the accounts of all users. |
| `us.chip` | Maamule | Admin |
| `us.add` | Isticmaale Cusub | New User |
| `us.total` | Isticmaalayaal | Users |
| `us.admins` | Maamulayaal | Admins |
| `us.search` | Raadi magac ama email… | Search name or email… |
| `us.edit.title` | Wax ka beddel isticmaalaha | Edit user |
| `us.create.title` | Ku dar isticmaale | Add user |
| `us.form.sub` | Akoonka waa la xaqiijin doonaa si toos ah. | The account is confirmed automatically. |
| `us.role.user` | Isticmaale | User |
| `us.role.admin` | Maamule | Admin |
| `us.pw.new` | Password cusub | New password |
| `us.pw.keep` | Ka tag madhan si aan loo beddelin | Leave blank to keep current |
| `us.data` | Arag xogta | View data |
| `us.del.title` | U rar qashinka? | Move to recycle bin? |
| `us.del.text` | Isticmaaluhu wuu gali waayaa. Waad dib u soo celin kartaa Qashinka. | The user will no longer be able to sign in. You can restore them from the Recycle Bin. |
| `us.del.confirm` | Haa, u rar qashinka | Yes, move to bin |
| `us.empty` | Isticmaale lama helin. | No users found. |
| `rb.title` | Qashinka | Recycle Bin |
| `rb.sub` | Isticmaalayaasha la tirtiray. Dib u soo celi ama si joogto ah u tirtir. | Deleted users. Restore them or delete permanently. |
| `rb.empty.title` | Qashinku waa madhan yahay | Recycle bin is empty |
| `rb.empty.text` | Isticmaalayaasha aad tirtirto halkan ayay ka muuqan doonaan. | Users you delete will show up here. |
| `rb.restore` | Soo celi | Restore |
| `rb.purge` | Tirtir weligaa | Delete forever |
| `rb.purge.title` | Si joogto ah u tirtir? | Delete permanently? |
| `rb.purge.text` | Akoonka iyo dhammaan xogtiisa (macaamilada, kaydka) waa la tirtiri doonaa. Tallaabadan dib looma celin karo. | The account and all its data (transactions, savings) will be erased. This cannot be undone. |
| `rb.purge.confirm` | Haa, tirtir weligaa | Yes, delete forever |
| `rb.when` | La tirtiray | Deleted |
| `ad.title` | Xogta Dhammaan | All Data |
| `ad.sub` | Arag, wax ka beddel ama tirtir xogta isticmaale kasta. | View, edit or delete any user’s data. |
| `ad.tab.tx` | Macaamilada | Transactions |
| `ad.tab.goals` | Hadafyada Kaydka | Savings Goals |
| `ad.tab.entries` | Dhaqdhaqaaqa Kaydka | Savings Activity |
| `ad.all` | Dhammaan isticmaalayaasha | All users |
| `ad.goal` | Hadaf | Goal |
| `ad.target` | Hadaf ($) | Target ($) |
| `ad.count` | xog | records |
| `au.title` | Diiwaanka Hawlaha | Audit Log |
| `au.sub` | Qof kasta wuxuu sameeyay maxay, goorma iyo xogtee. | Who did what, when, and to whose data. |
| `au.when` | Goorma | When |
| `au.who` | Yaa sameeyay | By |
| `au.action` | Tallaabo | Action |
| `au.table` | Qayb | Area |
| `au.target` | Isticmaalaha | User |
| `au.field` | Goob | Field |
| `au.before` | Hore | Before |
| `au.after` | Kadib | After |
| `au.search` | Raadi email… | Search email… |
| `au.system` | Nidaam | System |
| `au.empty` | Diiwaan lama helin. | No entries found. |
| `au.a.INSERT` | La abuuray | Created |
| `au.a.UPDATE` | La beddelay | Updated |
| `au.a.DELETE` | La tirtiray | Deleted |
| `au.a.USER_CREATE` | Isticmaale la abuuray | User created |
| `au.a.USER_UPDATE` | Isticmaale la beddelay | User updated |
| `au.a.USER_SOFT_DELETE` | U rray qashinka | Moved to bin |
| `au.a.USER_RESTORE` | La soo celiyay | Restored |
| `au.a.USER_PURGE` | Si joogto ah la tirtiray | Deleted forever |
| `au.t.transactions` | Macaamilada | Transactions |
| `au.t.savings_goals` | Hadafyada kaydka | Savings goals |
| `au.t.savings_entries` | Dhaqdhaqaaqa kaydka | Savings activity |
| `au.t.users` | Isticmaalayaasha | Users |
| `net.title` | Internet ma jiro | No internet connection |
| `net.text` | Server-ka lama gaari karo. Marka internet-ku soo noqdo, si toos ah ayaa loogu soo laaban doonaa. | Cannot reach the server. We will reconnect automatically as soon as your internet is back. |
| `net.retry` | Isku day mar kale | Try again |
| `net.retrying` | Waa la isku dayayaa… | Trying… |
| `net.banner` | Internet-ka waa go’ay — xogta waa la cusboonaysiin doonaa marka uu soo noqdo. | You are offline — data will refresh when the connection returns. |

---

## Appendix B: Dependency List (`package.json`)
- **dependencies:** `@supabase/supabase-js` `^2.45.0`, `react` `^18.3.1`, `react-dom` `^18.3.1`, `react-router-dom` `^6.26.0`
- **devDependencies:** `@vitejs/plugin-react` `^4.3.1`, `vite` `^5.4.0`

---

## Appendix C: SQL Snapshots (Functions)
```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
begin
  insert into public.profiles (id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.email);
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.is_active_user()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select exists (select 1 from public.profiles
                 where id = (select auth.uid()) and deleted_at is null);
$function$;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select exists (select 1 from public.profiles
                 where id = (select auth.uid()) and role = 'admin' and deleted_at is null);
$function$;

CREATE OR REPLACE FUNCTION public.log_change()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare r jsonb; o jsonb; uid uuid; aemail text; temail text;
begin
  o := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end;
  r := to_jsonb(coalesce(new, old));
  uid := nullif(r->>'user_id','')::uuid;
  select email into aemail from public.profiles where id = (select auth.uid());
  select email into temail from public.profiles where id = uid;
  insert into public.audit_logs(actor_id, actor_email, action, table_name, record_id, target_user_id, target_email, old_data, new_data)
  values ((select auth.uid()), aemail, tg_op, tg_table_name, r->>'id', uid, temail, o,
          case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end);
  return coalesce(new, old);
end $function$;
```

---

## Appendix D: Edge Function Sources

### `register/index.ts` (`verify_jwt: false`)
```ts
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: { code: 'method_not_allowed' } }, 405)

  let body: any
  try { body = await req.json() } catch { return json({ error: { code: 'bad_request' } }, 400) }
  const email = String(body.email ?? '').trim().toLowerCase()
  const password = String(body.password ?? '')
  const fullName = String(body.full_name ?? '').trim().slice(0, 100)

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json({ error: { code: 'email_address_invalid' } }, 400)
  if (password.length < 6 || password.length > 72) return json({ error: { code: 'weak_password' } }, 400)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name: fullName },
  })
  if (error) {
    const code = (error as any).code ?? 'unexpected'
    return json({ error: { code } }, (error as any).status ?? 400)
  }
  return json({ ok: true })
})
```

### `admin-users/index.ts` (`verify_jwt: false`)
```ts
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const fail = (code: string, status = 400) => json({ error: { code } }, status)

const BAN = '876000h'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return fail('method_not_allowed', 405)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return fail('unauthorized', 401)
  const { data: caller, error: cErr } = await admin.auth.getUser(token)
  if (cErr || !caller?.user) return fail('unauthorized', 401)
  const { data: me } = await admin.from('profiles').select('id,email,role,deleted_at').eq('id', caller.user.id).single()
  if (!me || me.role !== 'admin' || me.deleted_at) return fail('forbidden', 403)

  let body: any
  try { body = await req.json() } catch { return fail('bad_request') }
  const action = String(body.action ?? '')
  const id = String(body.user_id ?? '')

  const log = (act: string, target: any, old_data: any = null, new_data: any = null) =>
    admin.from('audit_logs').insert({
      actor_id: me.id, actor_email: me.email, action: act, table_name: 'users',
      record_id: target?.id ?? null, target_user_id: target?.id ?? null, target_email: target?.email ?? null,
      old_data, new_data,
    })
  const activeAdmins = async () =>
    (await admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'admin').is('deleted_at', null)).count ?? 0

  if (action === 'create') {
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    const full_name = String(body.full_name ?? '').trim().slice(0, 100)
    const role = body.role === 'admin' ? 'admin' : 'user'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('email_address_invalid')
    if (password.length < 6 || password.length > 72) return fail('weak_password')
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } })
    if (error) return fail((error as any).code ?? 'unexpected', (error as any).status ?? 400)
    if (role === 'admin') await admin.from('profiles').update({ role }).eq('id', data.user.id)
    await log('USER_CREATE', { id: data.user.id, email }, null, { full_name, role })
    return json({ ok: true })
  }

  const { data: target } = await admin.from('profiles').select('*').eq('id', id).maybeSingle()
  if (!target) return fail('user_not_found', 404)

  if (action === 'update') {
    const patch: Record<string, unknown> = {}
    const authPatch: Record<string, unknown> = {}
    if (body.full_name !== undefined) patch.full_name = String(body.full_name).trim().slice(0, 100)
    if (body.role !== undefined) {
      if (!['user', 'admin'].includes(body.role)) return fail('bad_request')
      if (body.role !== target.role) {
        if (target.role === 'admin' && !target.deleted_at && (id === me.id || (await activeAdmins()) <= 1)) return fail('last_admin')
        patch.role = body.role
      }
    }
    if (body.email !== undefined) {
      const email = String(body.email).trim().toLowerCase()
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('email_address_invalid')
      if (email !== target.email) { authPatch.email = email; authPatch.email_confirm = true; patch.email = email }
    }
    if (body.password) {
      const pw = String(body.password)
      if (pw.length < 6 || pw.length > 72) return fail('weak_password')
      authPatch.password = pw
    }
    if (Object.keys(authPatch).length) {
      const { error } = await admin.auth.admin.updateUserById(id, authPatch)
      if (error) return fail((error as any).code ?? 'unexpected', (error as any).status ?? 400)
    }
    if (Object.keys(patch).length) {
      const { error } = await admin.from('profiles').update(patch).eq('id', id)
      if (error) return fail('unexpected', 500)
    }
    const changed: Record<string, unknown> = { ...patch }
    if (authPatch.password) changed.password = 'reset'
    await log('USER_UPDATE', target, { full_name: target.full_name, role: target.role, email: target.email }, changed)
    return json({ ok: true })
  }

  if (action === 'soft_delete') {
    if (id === me.id) return fail('self_action')
    if (target.deleted_at) return fail('already_deleted')
    if (target.role === 'admin' && (await activeAdmins()) <= 1) return fail('last_admin')
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: BAN })
    if (error) return fail('unexpected', 500)
    await admin.from('profiles').update({ deleted_at: new Date().toISOString(), deleted_by: me.id }).eq('id', id)
    await log('USER_SOFT_DELETE', target)
    return json({ ok: true })
  }

  if (action === 'restore') {
    if (!target.deleted_at) return fail('not_deleted')
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: 'none' })
    if (error) return fail('unexpected', 500)
    await admin.from('profiles').update({ deleted_at: null, deleted_by: null }).eq('id', id)
    await log('USER_RESTORE', target)
    return json({ ok: true })
  }

  if (action === 'purge') {
    if (id === me.id) return fail('self_action')
    if (!target.deleted_at) return fail('not_in_recycle_bin')
    const [tx, goals, entries] = await Promise.all([
      admin.from('transactions').select('*').eq('user_id', id),
      admin.from('savings_goals').select('*').eq('user_id', id),
      admin.from('savings_entries').select('*').eq('user_id', id),
    ])
    const { error } = await admin.auth.admin.deleteUser(id)
    if (error) return fail('unexpected', 500)
    await log('USER_PURGE', target, { profile: target, transactions: tx.data, savings_goals: goals.data, savings_entries: entries.data })
    return json({ ok: true })
  }

  return fail('unknown_action')
})
```
