# KARTI — FULL BUILD SPECIFICATION (v2)

Personal finance manager: income, expenses, savings goals, admin console. Somali (default) + English.
Stack: **React Native (Expo, TypeScript, Expo Router)** · **Supabase (Auth + Postgres + RLS + Edge Functions)** · Web export hosted on **Vercel or Railway** · Native builds via **EAS**.

> Source of truth for visuals: `design/index.html`, `design/DESIGN.md`. Source of truth for behaviour and security: this file.
> Code blocks below are **reference implementations**. The agent must compare them with what already exists in Supabase and apply only the missing/weaker parts (additive, idempotent migrations).

---

## 1. Reality check on hosting (read this)

A React Native app is not "hosted" like a website. There are three delivery targets from one codebase:

| Target | How | Where it lives |
|---|---|---|
| Web | `npx expo export --platform web` -> static `dist/` | **Vercel** or **Railway** |
| Android / iOS | EAS Build -> `.aab` / `.ipa` | Google Play / App Store (or internal APK link) |
| Hotfix JS updates | EAS Update | Expo's update CDN |

The **backend is Supabase only**. There is no Node server to host. The only server-side code is the Supabase Edge Function `admin-users`. Vercel/Railway serve static files only.

---

## 2. Architecture

```
Expo app (iOS / Android / Web)
   |  supabase-js v2 (anon key, user JWT)
   v
Supabase Auth ---- JWT ----> Postgres (RLS on every table)
   |                              ^
   |                              | service_role (server only)
   +--> Edge Function admin-users +  verifies caller is admin, performs privileged ops, writes audit_logs
```

Rules: the client only ever holds the anon key + the user's JWT. Privileged operations (create user, change role/email/password, soft delete, restore, purge) happen **only** inside the Edge Function.

---

## 3. Roles and permissions

| Capability | user | admin |
|---|---|---|
| Own profile, transactions, savings | CRUD | CRUD |
| Other users' transactions/savings | no | CRUD via RLS (All Data) |
| List/create/edit/soft-delete/restore/purge users | no | yes, via Edge Function only |
| Read audit log | no | read-only |
| Change own role | **never** | **never** (role changes by another admin via Edge Function) |
| Delete self | no | no |

A soft-deleted user (`profiles.deleted_at is not null`) is banned in Supabase Auth and signed out by the app.

---

## 4. Database (target state)

Existing tables (keep): `profiles`, `transactions`, `savings_goals`, `savings_entries`, `audit_logs`.

```
profiles        id uuid pk -> auth.users(id) on delete cascade, email text, full_name text,
                role text check (role in ('user','admin')) default 'user', deleted_at timestamptz, created_at timestamptz default now()
transactions    id uuid pk default gen_random_uuid(), user_id uuid not null -> profiles(id) on delete cascade,
                type text check (type in ('income','expense')), amount numeric(14,2) check (amount > 0),
                description text, occurred_on date not null default current_date, created_at timestamptz default now()
savings_goals   id, user_id, name text not null, target_amount numeric(14,2) check (target_amount > 0), target_date date, created_at
savings_entries id, user_id, goal_id -> savings_goals(id) on delete cascade, type text check (type in ('deposit','withdraw')),
                amount numeric(14,2) check (amount > 0), note text, occurred_on date default current_date, created_at
audit_logs      id, actor_id uuid, action text, target_id uuid, before jsonb, after jsonb, created_at timestamptz default now()
```
Indexes: `transactions(user_id, occurred_on desc)`, `savings_entries(goal_id, occurred_on desc)`, `savings_goals(user_id)`, `audit_logs(created_at desc)`, `profiles(deleted_at)`.

### 4.1 Helper functions and triggers (reference SQL)

```sql
-- is the caller an active admin?
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and role = 'admin' and deleted_at is null);
$$;

-- create profile automatically on signup
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''), 'user')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- users can never escalate privileges or un-delete themselves
create or replace function public.protect_profile_columns() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(),'') <> 'service_role'
     and (new.role is distinct from old.role
          or new.deleted_at is distinct from old.deleted_at
          or new.email is distinct from old.email
          or new.id is distinct from old.id) then
    raise exception 'Not allowed to change protected profile columns';
  end if;
  return new;
end $$;
drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- withdrawals can never exceed what is saved in the goal
create or replace function public.check_withdraw() returns trigger
language plpgsql as $$
declare saved numeric;
begin
  if new.type = 'withdraw' then
    select coalesce(sum(case when type='deposit' then amount else -amount end),0)
      into saved from public.savings_entries where goal_id = new.goal_id
      and (tg_op = 'INSERT' or id <> new.id);
    if new.amount > saved then raise exception 'Withdraw exceeds saved amount'; end if;
  end if;
  return new;
end $$;
drop trigger if exists check_withdraw on public.savings_entries;
create trigger check_withdraw before insert or update on public.savings_entries
  for each row execute function public.check_withdraw();
```

### 4.2 RLS (reference SQL; enable on all five tables)

```sql
alter table public.profiles enable row level security;
alter table public.transactions enable row level security;
alter table public.savings_goals enable row level security;
alter table public.savings_entries enable row level security;
alter table public.audit_logs enable row level security;

-- profiles
create policy "profiles_select_own_or_admin" on public.profiles for select
  using (id = (select auth.uid()) or public.is_admin());
create policy "profiles_update_own" on public.profiles for update
  using (id = (select auth.uid())) with check (id = (select auth.uid()));   -- protected columns blocked by trigger
-- no insert/delete policies: inserts come from trigger, deletes from service_role

-- transactions / savings_goals / savings_entries (same pattern per table)
create policy "tx_own_all" on public.transactions for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "tx_admin_all" on public.transactions for all
  using (public.is_admin()) with check (public.is_admin());
-- repeat for savings_goals and savings_entries

-- audit logs: admin read only. No insert/update/delete policy -> only service_role writes.
create policy "audit_admin_read" on public.audit_logs for select using (public.is_admin());
```
Notes: wrap `auth.uid()` as `(select auth.uid())` for performance; savings_entries insert must also verify the goal belongs to `user_id` (add `with check (exists (select 1 from savings_goals g where g.id = goal_id and g.user_id = savings_entries.user_id))`).

---

## 5. AUTH — complete design

### 5.1 Principles
1. Supabase Auth email + password is the only identity system.
2. The **JWT is the proof of identity**. Every query carries it; RLS decides what rows are visible.
3. The app's `profile.role` is for UI only. Real authorization = RLS + Edge Function checks.
4. A banned/soft-deleted user cannot refresh tokens; the app also signs them out when `deleted_at` is set.

### 5.2 Supabase dashboard settings
- Auth > Providers: Email enabled, password min length 8 (app enforces 8 even though old spec said 6).
- Auth > URL Configuration: **Site URL** = production web URL. **Redirect URLs**: `https://<prod-domain>/**`, `https://<vercel-preview>/**` if used, `karti://**`, and `http://localhost:8081/**` for dev.
- Email confirmation: per owner's answer (recommended ON in production with custom SMTP).
- Email templates: Somali + English text; confirmation link goes to `{{ .ConfirmationURL }}`.
- Rate limits: leave defaults; configure CAPTCHA if abuse appears.

### 5.3 Client (`src/lib/supabase.ts`) — platform-aware storage

Supabase sessions exceed SecureStore's 2048-byte limit on native, so use the encrypted pattern: AES key in SecureStore, encrypted session in AsyncStorage. On web use plain AsyncStorage (localStorage underneath).

```ts
import 'react-native-url-polyfill/auto';
import { Platform, AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import * as aesjs from 'aes-js';
import 'react-native-get-random-values';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

class LargeSecureStore {
  private async _encrypt(key: string, value: string) {
    const k = crypto.getRandomValues(new Uint8Array(32));
    const cipher = new aesjs.ModeOfOperation.ctr(k, new aesjs.Counter(1));
    const enc = cipher.encrypt(aesjs.utils.utf8.toBytes(value));
    await SecureStore.setItemAsync(key, aesjs.utils.hex.fromBytes(k));
    return aesjs.utils.hex.fromBytes(enc);
  }
  private async _decrypt(key: string, value: string) {
    const kh = await SecureStore.getItemAsync(key);
    if (!kh) return null;
    const cipher = new aesjs.ModeOfOperation.ctr(aesjs.utils.hex.toBytes(kh), new aesjs.Counter(1));
    return aesjs.utils.utf8.fromBytes(cipher.decrypt(aesjs.utils.hex.toBytes(value)));
  }
  async getItem(key: string) { const v = await AsyncStorage.getItem(key); return v ? this._decrypt(key, v) : null; }
  async setItem(key: string, value: string) { await AsyncStorage.setItem(key, await this._encrypt(key, value)); }
  async removeItem(key: string) { await AsyncStorage.removeItem(key); await SecureStore.deleteItemAsync(key); }
}

export const supabase = createClient<Database>(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  { auth: {
      storage: Platform.OS === 'web' ? AsyncStorage : new LargeSecureStore(),
      autoRefreshToken: true, persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',   // web needs it for email-confirm links; native must be false
  } }
);

// refresh tokens only while the app is foregrounded
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', s =>
    s === 'active' ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh());
}
```
Do not use `expo-secure-store` on web (unsupported). Verify package/API names against current docs when installing.

### 5.4 AuthProvider (`src/lib/auth.tsx`)

State: `session, user, profile, loading, disabled, netError, isAdmin`; methods: `signIn, signUp, signOut, resetPassword, retry, refreshProfile`.

Flow:
1. On mount: `supabase.auth.getSession()` (reads local storage, no network) -> set session.
2. Subscribe to `onAuthStateChange`. **Inside the callback do not await Supabase calls**; schedule with `setTimeout(() => loadProfile(session.user.id), 0)`.
3. `loadProfile(uid)`: `select * from profiles where id = uid single`.
   - Success: cache to AsyncStorage `karti_profile_<uid>`; if `deleted_at` is set -> `disabled = true`, `signOut()`, clear cache.
   - Network failure: read cache. If cache exists use it (`netError = true` banner). If none -> NetScreen + retry.
   - Row missing (trigger lag): retry up to 3 times with 500ms backoff, then show error.
4. NetInfo `isConnected && isInternetReachable` transitions to true -> reload profile. While `netError`, retry every 5s.
5. `signOut()`: `supabase.auth.signOut()`, clear profile cache, reset stores, navigate to login.
6. `isAdmin = profile?.role === 'admin' && !profile.deleted_at`.

Error mapping (Somali/English keys): `invalid_credentials`, `email_not_confirmed`, `user_banned` (-> `login.disabled`), network error, `over_request_rate_limit`, generic.

### 5.5 Route guards (Expo Router)
```
app/_layout.tsx        loads fonts + providers, shows splash until auth `loading` is false
app/(auth)/_layout.tsx  if session -> <Redirect href="/(tabs)" />
app/(tabs)/_layout.tsx  if !session -> <Redirect href="/(auth)/login" />; admin tab only when isAdmin
app/(tabs)/admin/_layout.tsx  if !isAdmin -> <Redirect href="/(tabs)" />
```
Use `Stack.Protected`/`Tabs.Protected` if the chosen Expo Router version supports it, otherwise `<Redirect>`. Guards are UX only.

### 5.6 Register, confirm, reset
- Register: full name, email, password (min 8), confirm. `signUp({ email, password, options: { data: { full_name }, emailRedirectTo: Linking.createURL('/auth/callback') } })`. Show "check your email" state if confirmation is on.
- `app.json`: `"scheme": "karti"`. Handle `karti://auth/callback` and the web callback route; exchange tokens via `supabase.auth.setSession` / `exchangeCodeForSession` as the installed supabase-js version requires.
- Reset password: `resetPasswordForEmail(email, { redirectTo })`; callback screen -> `updateUser({ password })`.

### 5.7 How users connect to the backend (end to end)
1. User signs up -> `auth.users` row created -> trigger creates `profiles` row (`role='user'`).
2. User signs in -> Supabase returns access token (JWT, `sub` = user id, `role` = `authenticated`) + refresh token -> stored by the storage adapter.
3. Every `supabase.from(...)` call sends the JWT in `Authorization`; Postgres sets `auth.uid()`; RLS filters rows.
4. Admin screens call `supabase.functions.invoke('admin-users', { body })`; the function receives the same JWT, verifies the caller, and uses the service role to act.
5. First admin: promote **once** via SQL editor or CLI (`update profiles set role='admin' where email='<owner>'` run as service role / postgres). After that admins are managed from the app.

### 5.8 Edge Function `admin-users` (contract + reference)

Request: `POST { action, ...payload }` with the caller's JWT. Actions:

| action | payload | effect | audit |
|---|---|---|---|
| `list` | `{ includeDeleted? }` | profiles list | no |
| `create` | `email, password, full_name, role` | `auth.admin.createUser({ email_confirm: true })`; trigger makes profile; set role | `user.create` |
| `update` | `id, full_name?, email?, role?, password?` | `auth.admin.updateUserById` + profiles update | `user.update` (before/after) |
| `delete` | `id` | **soft**: `deleted_at = now()`, auth `ban_duration: '876000h'` | `user.delete` |
| `restore` | `id` | `deleted_at = null`, `ban_duration: 'none'` | `user.restore` |
| `purge` | `id` | only if already soft-deleted: `auth.admin.deleteUser(id)` (cascade removes data) | `user.purge` |

Guards: caller must be authenticated, active admin; `id !== caller` for delete/purge/role-demote of self; never remove/demote the **last active admin**; validate payload (zod); return `{ ok: true, data }` or `{ ok: false, error }` with proper status (401/403/400/409/500); never leak stack traces.

```ts
// supabase/functions/admin-users/index.ts  (reference)
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',   // set to the exact web origin(s) in production
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const url = Deno.env.get('SUPABASE_URL')!;
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);   // auto-provided secret, server only

  const { data: { user } } = await caller.auth.getUser();
  if (!user) return json({ ok: false, error: 'unauthorized' }, 401);
  const { data: me } = await admin.from('profiles').select('role, deleted_at').eq('id', user.id).single();
  if (!me || me.role !== 'admin' || me.deleted_at) return json({ ok: false, error: 'forbidden' }, 403);

  const body = await req.json().catch(() => ({}));
  // switch (body.action) { ... validate with zod, enforce guards, perform op, insert audit_logs row ... }
  return json({ ok: false, error: 'unknown_action' }, 400);
});
```
Deploy: `supabase functions deploy admin-users` (JWT verification stays ON). The agent must diff this against the existing function and keep any extra actions that already exist.

### 5.9 AUTH ACCEPTANCE TESTS (must all pass before Phase 3)
Use two staging users `a@test` (user), `b@test` (user) and one admin `root@test`.
1. A signs in; `select * from transactions` returns only A's rows. B's rows return 0 even when queried by id.
2. A cannot insert a transaction with `user_id = B`.
3. A `update profiles set role='admin' where id = A` fails (trigger/RLS).
4. A calling `admin-users` returns 403; no token returns 401.
5. Admin can read all transactions and savings; admin `update` of another user's role works only via the function and writes an audit row.
6. Admin cannot delete self; cannot demote or delete the last admin.
7. Soft-deleted user: existing session fails on next refresh, new sign-in is rejected with the banned message, app signs out and shows `login.disabled`. After `restore` they can sign in again.
8. `audit_logs`: user select returns 0 rows, admin select returns rows, nobody can insert from the client.
9. Session survives app restart (native + web). Airplane mode: app opens with cached profile and shows the offline banner; reconnect reloads fresh data.
10. Anon key alone (no session) reads nothing from any table.
11. Supabase advisors (security) show no critical findings.

---

## 6. Data layer
- `@tanstack/react-query` for server state (cache, retries, pull-to-refresh, optimistic mutations with rollback). Zustand only for UI state (language, sheet visibility).
- Hooks: `useTransactions(period)`, `useSavingsGoals()`, `useSavingsEntries(goalId)`, `useAdminUsers()`, `useAuditLogs(page)`.
- Money: `numeric` from Postgres arrives as string; parse with a single helper; display with `money()` (USD, 2 decimals, tabular numerals).
- Dashboard formulas: `income = sum(income)`, `expense = sum(expense)`, `savings = sum(deposit) - sum(withdraw)`, `balance = income - expense - savings`. Period tabs filter by `occurred_on`. Weekly bars = expense per day for the last 7 days.
- Pagination: audit log and admin lists use `.range()` 25 per page.

## 7. Screens (map to design)

| # | Screen | Route | Design |
|---|---|---|---|
| 01 | Login | `(auth)/login` | designed |
| 02 | Register | `(auth)/register` | extend same system |
| 03 | Dashboard | `(tabs)/index` | designed |
| 04 | Transaction sheet | modal | designed |
| 05 | Savings | `(tabs)/savings` | designed |
| 06 | Goal detail (dial) | `(tabs)/savings/[id]` | designed |
| 07 | Goal + Entry sheets | modal | extend |
| 08 | Profile | `(tabs)/profile` | designed |
| 09 | Admin Users + UserModal | `(tabs)/admin/users` | designed + extend |
| 10 | Admin All Data | `(tabs)/admin/all-data` | extend |
| 11 | Admin Audit Log | `(tabs)/admin/audit` | designed |
| 12 | Admin Recycle Bin | `(tabs)/admin/recycle-bin` | extend |
| 13 | Splash | `splash` | spec section 8 |
| 14 | NetScreen / ErrorState / empty states | components | extend |

Navigation: user tabs = Dashboard, Kaydka, Profile; admin adds Admin (shield). Active tab = ink pill with label; others icon-only. Admin sections use underline text tabs: Isticmaalayaasha / Xogta / Diiwaanka / Qashinka.

## 8. Splash
Native splash (ink #0D1117 + logo mark) -> animated JS splash (logo springs up translateY 40->0, wordmark slides in after 200ms, lime glow pulse) -> hold ~600ms -> fade/scale out 200ms -> `router.replace('/')`. Do not delay beyond auth `loading` resolution; use `SplashScreen.preventAutoHideAsync()` and hide when fonts + auth are ready. Respect "reduce motion".

## 9. Hosting and deployment

### 9.1 Environment variables
```
EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon/publishable key>
```
These are baked at **build time**; changing them requires a rebuild/redeploy. Never add `service_role` anywhere in the repo. Commit `.env.example` only.

### 9.2 Web export
`app.json`: `"web": { "bundler": "metro", "output": "single" }` (SPA). Build: `npx expo export --platform web` -> `dist/`.

### 9.3 Vercel (reference)
`vercel.json`:
```json
{
  "buildCommand": "npx expo export --platform web",
  "outputDirectory": "dist",
  "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
}
```
Steps: import repo, set the two env vars for Production and Preview, deploy. Add the Vercel URL to Supabase Redirect URLs.

### 9.4 Railway (reference)
Static serving via Docker:
```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG EXPO_PUBLIC_SUPABASE_URL
ARG EXPO_PUBLIC_SUPABASE_ANON_KEY
ENV EXPO_PUBLIC_SUPABASE_URL=$EXPO_PUBLIC_SUPABASE_URL EXPO_PUBLIC_SUPABASE_ANON_KEY=$EXPO_PUBLIC_SUPABASE_ANON_KEY
RUN npx expo export --platform web

FROM caddy:2-alpine
COPY --from=build /app/dist /srv
COPY Caddyfile /etc/caddy/Caddyfile
```
`Caddyfile`:
```
:{$PORT} {
  root * /srv
  encode gzip
  try_files {path} /index.html
  file_server
}
```
Set the two variables in Railway service settings (available as build args). Add the Railway domain to Supabase Redirect URLs and `ALLOWED_ORIGIN` of the Edge Function.

### 9.5 Native (EAS)
`eas.json` profiles: `development` (dev client), `preview` (internal APK/TestFlight), `production`. Set `ios.bundleIdentifier` and `android.package` from the owner's answer. Commands: `eas build --platform android --profile production`, `eas build --platform ios --profile production`, `eas submit`. OTA: `eas update --channel production`. Store EAS secrets for the two public vars.

### 9.6 Web-specific cautions
- `expo-haptics`, secure-store, gesture-heavy swipe: guard with `Platform.OS` and give web fallbacks (delete button instead of swipe).
- Bottom sheet library may need a web-safe alternative (modal) — test on web.
- Date picker: use a web-compatible fallback (`<input type="date">` through a platform file).

## 10. Quality bar
- TypeScript strict; ESLint; no `any` in data/auth.
- Tests: unit (money/date/period math), integration (RLS tests in section 5.9 as a script `scripts/rls-test.ts` runnable against staging), E2E smoke (Maestro or Playwright for web): login, add transaction, add goal, deposit, admin create user.
- Accessibility: labels on all controls, 44px targets, text >= 11px, contrast per DESIGN.md.
- Performance: list virtualization (`FlatList`/`FlashList`), memoized rows, indexes in section 4.
- Observability: Sentry (or similar) for crashes, Supabase logs for auth + function errors.

## 11. RELEASE READINESS CHECKLIST (agent must tick with evidence)
- [ ] AUDIT-REPORT.md written, owner questions answered, DECISIONS.md present
- [ ] Migrations applied (staging first), advisors clean
- [ ] Auth tests 1-11 pass (attach output)
- [ ] All 14 screens match design on iOS, Android, and web
- [ ] Somali + English complete, no missing keys
- [ ] Offline behaviour verified
- [ ] Web deployed (Vercel or Railway), SPA deep links work, email-confirm link works, CORS ok
- [ ] EAS preview build installed on a real device and tested
- [ ] No secrets in repo/history (`gitleaks` or equivalent)
- [ ] README + RUNBOOK complete (add admin, rotate keys, restore user, rollback)
- [ ] First admin promoted and verified
