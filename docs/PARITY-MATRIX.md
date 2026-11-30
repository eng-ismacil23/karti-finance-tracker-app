# Karti — Feature Parity Matrix

| Old Feature / Screen | New Screen / File | Status | Notes |
|---|---|---|---|
| Login (`/login`) | `app/(auth)/login.tsx` | todo | Matches `design/index.html` 01-Login + SO/EN toggle + InstallPrompt |
| Register (`/register`) | `app/(auth)/register.tsx` | todo | Uses `supabase.auth.signUp()` with email confirmation + `auth/callback` |
| Password Reset | `app/(auth)/forgot-password.tsx`, `app/auth/callback.tsx` | todo | Deep link `karti://auth/callback` & web `/auth/callback` |
| Dashboard (`/`) | `app/(tabs)/index.tsx` | todo | Hero balance card, 4 bento tiles (incl. 7-day stick bars), period tabs, unified list, TransactionSheet |
| Transaction Modal | `src/components/TransactionSheet.tsx` | todo | Income, Expense, and Saving Deposit; edit & delete |
| Savings (`/savings`) | `app/(tabs)/savings/index.tsx` | todo | Overall summary card + goal cards + GoalSheet + EntrySheet |
| Goal Detail | `app/(tabs)/savings/[id].tsx` | todo | 49-tick 240° TickDial, Kaydka/Taariikh toggle, deposit/withdraw/edit/delete |
| Profile | `app/(tabs)/profile.tsx` | todo | Avatar, user info, SO/EN segmented toggle, About, Sign out |
| Admin Users (`/admin/users`) | `app/(tabs)/admin/users.tsx` | todo | Search, summary tiles, UserModal (create/edit), soft delete |
| Admin All Data (`/admin/data`) | `app/(tabs)/admin/all-data.tsx` | todo | User filter, Transactions/Goals/Entries tabs, CRUD |
| Admin Audit Log (`/admin/audit`) | `app/(tabs)/admin/audit.tsx` | todo | 25/page, action/table filters, Before/After cards |
| Admin Recycle Bin (`/admin/recycle`) | `app/(tabs)/admin/recycle-bin.tsx` | todo | Restore & Purge with confirmation |
| Offline / NetScreen | `src/components/NetScreen.tsx`, `OfflineBanner.tsx` | todo | Cached profile, 5s auto-retry, NetInfo reconnect |
| Animated Splash | `src/components/AnimatedSplash.tsx` | todo | Ink `#0D1117` + Lime `#B6F23A` spring animation |
| `AppShell.jsx` "Go Premium" CTA | — | dropped | Dead UI with no billing flow; excluded from approved `design/` |
| `TxChart.jsx` | 7-day stick bars on Dashboard | replaced | Replaced by `BarSticks` in `design/index.html` |
