# Karti

Personal finance manager (income, expenses, savings goals, admin console) in **Somali (default)** and **English**.
Built with **React Native (Expo, TypeScript, Expo Router)** and **Supabase (Auth, Postgres + RLS, Edge Functions)**.

## Quick Start

1. Copy `.env.example` to `.env.local` and fill in your public Supabase URL and anon key.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run TypeScript check and unit tests:
   ```bash
   npm run typecheck
   npm run test:unit
   ```
4. Start Expo dev server:
   ```bash
   npx expo start --web
   ```

## Web Export & Hosting

- **Export static web build (`dist/`):**
  ```bash
  npm run export:web
  ```
- **Railway:** Push to your repo connected to Railway. Uses `Dockerfile` + `Caddyfile`. Set `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_APP_URL`, and `EXPO_PUBLIC_DEFAULT_LOCALE=so` in Railway Service → Variables.
- **Vercel:** Uses `vercel.json` (`buildCommand`, `outputDirectory: "dist"`, SPA rewrites). Set the same `EXPO_PUBLIC_*` variables in Project Settings → Environment Variables.

## Native Builds (EAS)

```bash
eas build --platform android --profile preview
eas build --platform android --profile production
eas build --platform ios --profile production
```

## Documentation

- [docs/KARTI-FULL-SPEC.md](docs/KARTI-FULL-SPEC.md) — Architecture, RLS, Auth, Edge Function spec
- [docs/DECISIONS.md](docs/DECISIONS.md) — Conflict resolutions & engineering decisions
- [docs/PWA.md](docs/PWA.md) — PWA manifest, service worker, install prompt & limits
- [docs/RUNBOOK.md](docs/RUNBOOK.md) — Env vars, Supabase dashboard setup, admin ops, rollback
