# Karti — Architecture & Engineering Decisions

Date: 2026-11-30
Project: `karti-app` (Supabase ref `kkicozentquatzyxdiws`)

## 1. Document Precedence & Conflicts Resolved

| Topic | Spec (`KARTI-FULL-SPEC.md`) | Audit / Live DB (`KARTI-AUDIT-REPORT.md`) | Decision & Rationale |
|---|---|---|---|
| Missing files | Expected `docs/KARTI-AUDIT-REPORT.md` and `.env.example` | `KARTI-AUDIT-REPORT.md` is at root; `.env` is at root | Read root `KARTI-AUDIT-REPORT.md`; generate `.env.example` (committed) and `.env.local` (git-ignored). |
| Password min length | 8 characters (Section 5.2) | 6 characters in old `Register.jsx` & `register` fn | **8 characters** in new app & `admin-users` (security + auth spec wins). |
| Sign-up & Email Confirmation | `supabase.auth.signUp()` with email confirmation + deep link callback | `register` Edge Function with `email_confirm: true` | **Option 2 chosen by owner**: use `supabase.auth.signUp()` with email confirmation ON and `karti://auth/callback` + web `/auth/callback`. |
| `admin-users` Edge Function contract | Actions `list`, `create`, `update`, `delete`, `restore`, `purge` with `id` | Live fn uses `create`, `update`, `soft_delete`, `restore`, `purge` with `user_id` | **Preserve live contract** (`soft_delete`, `user_id`) and also accept `delete` / `id` aliases for compatibility. Keep `verify_jwt: false` with manual `auth.getUser(token)` + `profiles` admin check so CORS `OPTIONS` preflight works cleanly, and restrict `Access-Control-Allow-Origin` via `ALLOWED_ORIGIN`. |
| `audit_logs` schema | `(actor_id, action, target_id, before, after)` | Live table has `(id, created_at, actor_id, actor_email, action, table_name, record_id, target_user_id, target_email, old_data, new_data)` | **Live DB wins.** Keep existing `audit_logs` schema and `log_change()` trigger; never drop or alter existing columns. |
| `profiles` columns | `(id, email, full_name, role, deleted_at, created_at)` | Live table also has `deleted_by uuid` | **Live DB wins.** Keep `deleted_by` in `profiles` and TypeScript types. |
| Pagination | 25 per page (Spec 6) | 50 per page in old `AuditLog.jsx` | Use **25 per page** for Audit Log and Admin lists per spec. |
| Dead UI ("Go Premium", `TxChart.jsx`) | `design/index.html` has 7-day stick bar chart (`Toddobaadkan`), no "Go Premium" | Old `AppShell.jsx` had dead "Go Premium" CTA; `TxChart.jsx` unused | **Visuals win:** implement 7-day stick bar chart from `design/index.html`; drop dead "Go Premium" CTA. |

## 2. Owner-Delegated Decisions ("Expert Fullstack Engineer")

1. **Bundle ID / Android Package:** `com.karti.app`
2. **App Display Name & Scheme:** `Karti`, URL scheme `karti`
3. **Web Hosting Configs:** Generate both `vercel.json` and Railway `Dockerfile` + `Caddyfile`. Owner will deploy to Railway.
4. **Preserve Existing Users:** All migrations are strictly additive and idempotent (`CREATE OR REPLACE`, `IF NOT EXISTS`, `BEFORE UPDATE/INSERT` triggers). Zero destructive SQL; all 3 existing `profiles` and their data remain intact.
5. **Default Locale & Currency:** Somali (`so`) default (respecting persisted `karti_lang` or device `so*` locale, falling back to `so` per `EXPO_PUBLIC_DEFAULT_LOCALE=so`), USD (`$`) formatted via a single `money()` helper with tabular numerals.
