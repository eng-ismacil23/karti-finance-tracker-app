-- Karti Additive Security & Integrity Hardening Migration
-- Safe & idempotent: preserves all existing users, profiles, transactions, savings, and audit_logs.

-- 1. Protect profiles.role, deleted_at, deleted_by, email, id from non-service_role updates (Fixes F-01)
CREATE OR REPLACE FUNCTION public.protect_profile_admin_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role')
     AND coalesce(current_setting('role', true), '') <> 'service_role' THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at
       OR NEW.deleted_by IS DISTINCT FROM OLD.deleted_by
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Cannot modify protected profile fields';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_admin_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_admin_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_admin_fields();

-- 2. Enforce savings goal ownership & withdrawal <= saved balance (Fixes F-03, F-05)
CREATE OR REPLACE FUNCTION public.check_savings_entry()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  goal_owner uuid;
  bal numeric;
BEGIN
  SELECT user_id INTO goal_owner
  FROM public.savings_goals
  WHERE id = NEW.goal_id;

  IF goal_owner IS NULL OR goal_owner <> NEW.user_id THEN
    RAISE EXCEPTION 'Invalid savings goal for user';
  END IF;

  SELECT COALESCE(SUM(CASE WHEN type = 'deposit' THEN amount ELSE -amount END), 0)
  INTO bal
  FROM public.savings_entries
  WHERE goal_id = NEW.goal_id
    AND id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid);

  bal := bal + CASE WHEN NEW.type = 'deposit' THEN NEW.amount ELSE -NEW.amount END;

  IF bal < 0 THEN
    RAISE EXCEPTION 'Insufficient savings balance';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_check_savings_entry ON public.savings_entries;
CREATE TRIGGER trg_check_savings_entry
  BEFORE INSERT OR UPDATE ON public.savings_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.check_savings_entry();

-- 3. Add missing index on profiles(deleted_at) per Spec Section 4
CREATE INDEX IF NOT EXISTS profiles_deleted_at_idx ON public.profiles (deleted_at);
