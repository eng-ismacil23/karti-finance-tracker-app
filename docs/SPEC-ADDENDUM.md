# Karti — Spec Addendum (Live Backend & Old App vs `KARTI-FULL-SPEC.md`)

| Area | `KARTI-FULL-SPEC.md` | Live Backend / Old App | Resolution |
|---|---|---|---|
| `profiles` table | `id, email, full_name, role, deleted_at, created_at` | Also includes `deleted_by uuid` | Keep `deleted_by` in schema & TS types. |
| `audit_logs` table | `id, actor_id, action, target_id, before, after, created_at` | `id (bigint), created_at, actor_id, actor_email, action, table_name, record_id, target_user_id, target_email, old_data, new_data` | Keep live `audit_logs` schema and `log_change()` trigger; UI reads `actor_email`, `target_email`, `table_name`, `old_data`, `new_data`. |
| `admin-users` Edge Function | Actions: `list, create, update, delete, restore, purge`; payload `id` | Actions: `create, update, soft_delete, restore, purge`; payload `user_id` | Support both `soft_delete`/`delete` and `user_id`/`id`, plus `list` action, and `ALLOWED_ORIGIN` CORS. |
| `register` Edge Function vs `signUp` | `supabase.auth.signUp()` with email confirmation | `register` Edge Function with `email_confirm: true` | Switch client to `supabase.auth.signUp()` with email confirmation ON + deep link callback per owner decision. |
| Password length | Min 8 characters | Min 6 characters in old `Register.jsx` | Enforce min 8 characters in client & `admin-users` (security spec wins). |
| `is_admin()` / `is_active_user()` | `public.is_admin()` | Security Advisor warns they are executable via `/rest/v1/rpc/` | Keep in `public` with `EXECUTE` for `authenticated` because Postgres RLS policies require `EXECUTE` privilege for the querying role; functions only return a boolean for `auth.uid()`. |
