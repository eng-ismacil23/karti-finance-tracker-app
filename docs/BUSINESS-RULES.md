# Karti — Business Rules & Formulas

Derived from `KARTI-AUDIT-REPORT.md` (Section 4) and `docs/KARTI-FULL-SPEC.md` (Section 6).

## 1. Dashboard Totals & Period Filtering
- **Period tabs:** `Bishan` (This Month), `Todobaadka` (This Week / last 7 days), `Sanadka` (This Year), filtered by `occurred_on` (`YYYY-MM-DD`).
- **Formulas:**
  - `income = sum(tx.amount for tx where tx.type === 'income')`
  - `expense = sum(tx.amount for tx where tx.type === 'expense')`
  - `savings = sum(entry.type === 'deposit' ? entry.amount : -entry.amount)`
  - `balance = income - expense - savings`
- **Weekly Stick Bars (`Toddobaadkan`):** Sum of `expense` per day for the last 7 days (oldest to newest; today highlighted in ink `#0D1117`, others in track `#D5D9DF`).
- **Unified Recent List:** Merges `transactions` (`kind: 'tx'`) and `savings_entries` (`kind: 'entry'`, mapped to `'saving'` / `'saving_out'`), sorted by `occurred_on DESC, created_at DESC`. (Fixes old `Dashboard.jsx:132` `r.occurred_on` bug by using a single typed `date` field).

## 2. Savings Goals & Entries
- **Per-goal saved:** `sum(deposit) - sum(withdraw)` for `goal_id`.
- **Per-goal progress:** `Math.max(0, Math.min(100, Math.round((saved / target_amount) * 100)))` (or exact float for bar width, rounded integer for display).
- **Overall progress:** `totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0`.
- **Goal reached:** `saved >= target_amount`.
- **Withdraw validation:** `amount <= saved` enforced in UI **and** by Postgres `BEFORE INSERT OR UPDATE` trigger `trg_check_savings_entry`.

## 3. Formatting & Validation
- **Money (`money(n)`):** Parse Postgres `numeric` strings safely (`Number(n) || 0`), format USD with 2 decimals (`Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })`), rendered with tabular numerals.
- **Dates (`fmtDate(d, lang)`):** Single helper handling `YYYY-MM-DD` without timezone shift (`d.length === 10 ? d + 'T00:00:00' : d`), formatted for `so-SO` / `en-US` (`MMM D, YYYY`).
- **Validation:**
  - Password: `>= 8` and `<= 72` chars.
  - Transaction: `amount > 0`, `description` 1–200 chars (optional for saving deposit from dashboard), `occurred_on` required.
  - Savings Goal: `name` 1–100 chars, `target_amount > 0`, `target_date` optional.
  - Savings Entry: `amount > 0`, `note` max 200 chars.
