# Karti — Operations & Deployment Runbook

## 1. Where to Find Every Environment Variable

| Variable | Where to Find / Set It |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | **Supabase Dashboard** → Project Settings → API → Project URL (`https://kkicozentquatzyxdiws.supabase.co`) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | **Supabase Dashboard** → Project Settings → API → `anon` / `publishable` key (never `service_role`!) |
| `EXPO_PUBLIC_APP_URL` | Your production Railway or Vercel URL (e.g. `https://karti.up.railway.app`) |
| `EXPO_PUBLIC_DEFAULT_LOCALE` | `so` (Somali default) |
| `ALLOWED_ORIGIN` | **Supabase Dashboard** → Edge Functions → Secrets (`ALLOWED_ORIGIN=https://<your-production-domain>`). Note: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` are injected automatically. |
| `EXPO_TOKEN` | **Expo** → Account Settings → Access Tokens (used for EAS CI/CD builds only, never committed) |

### Host Configuration
- **Railway:** Service → Variables → add all `EXPO_PUBLIC_*` variables (the `Dockerfile` passes them as `ARG`/`ENV` at build time).
- **Vercel:** Project → Settings → Environment Variables → add all `EXPO_PUBLIC_*` variables for Production + Preview.

## 2. Required Supabase Dashboard Settings (One-Time)
1. **Apply SQL Migration (`supabase/migrations/20261130000001_karti_hardening.sql`):**
   Open Supabase Dashboard → SQL Editor → paste the contents of `supabase/migrations/20261130000001_karti_hardening.sql` and run. This adds `trg_protect_profile_admin_fields`, `trg_check_savings_entry`, and `profiles_deleted_at_idx` without touching existing users.
2. **Deploy Updated `admin-users` Edge Function:**
   Deploy `supabase/functions/admin-users/index.ts` (keeps `verify_jwt: false` for CORS `OPTIONS`, verifies JWT + active admin inside the function) and set secret `ALLOWED_ORIGIN=https://<your-production-domain>`.
3. **Auth → URL Configuration:**
   - **Site URL:** `https://<your-production-domain>`
   - **Redirect URLs:** add `https://<your-production-domain>/**`, `karti://**`, `http://localhost:8081/**`
4. **Auth → Providers → Email:**
   - Confirm Email: **ON** (per owner choice)
   - Minimum password length: **8**
   - Enable **Leaked Password Protection** (Security Advisor F-07)

## 3. Common Admin Operations
- **Promote First Admin:**
  ```sql
  UPDATE public.profiles SET role = 'admin' WHERE email = 'owner@example.com';
  ```
- **Restore Soft-Deleted User:**
  Open the **Admin → Qashinka (Recycle Bin)** tab in the app and tap **Soo celi (Restore)**.
- **Read Logs:**
  - App audit trail: **Admin → Diiwaanka (Audit Log)** tab
  - Auth & Edge Function logs: **Supabase Dashboard → Logs**
- **Rotate Keys:**
  If `anon` or `EXPO_TOKEN` is rotated, update the variable in Railway/Vercel/EAS and trigger a rebuild (since `EXPO_PUBLIC_*` vars are baked at build time).
- **Rollback Web Deploy:**
  In Railway (or Vercel), redeploy the previous successful deployment snapshot from the Deployments tab.
