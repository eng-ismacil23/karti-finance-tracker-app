import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { toNum } from '../lib/format';
import { isNetworkError } from '../lib/net';
import {
  cacheSavingsData,
  getCachedSavingsData,
  getPendingQueue,
  isDeviceOnline,
} from '../lib/offline-queue';
import type { Database } from '../types/database';

export type SavingsGoal = Database['public']['Tables']['savings_goals']['Row'];
export type SavingsEntry = Database['public']['Tables']['savings_entries']['Row'];

export interface GoalWithStats extends SavingsGoal {
  saved: number;
  target: number;
  percent: number;
  remaining: number;
  reached: boolean;
  entries: SavingsEntry[];
}

export function useSavings() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const uid = user?.id;

  const query = useQuery<{ goals: SavingsGoal[]; entries: SavingsEntry[] }>({
    queryKey: ['savings', uid],
    enabled: !!uid,
    queryFn: async () => {
      if (!uid) throw new Error('No user');
      const online = await isDeviceOnline();
      if (!online) {
        const cached = await getCachedSavingsData<{ goals: SavingsGoal[]; entries: SavingsEntry[] }>(uid);
        if (cached) return cached;
      }
      try {
        const [goalsRes, entriesRes] = await Promise.all([
          supabase
            .from('savings_goals')
            .select('*')
            .eq('user_id', uid)
            .order('created_at', { ascending: false }),
          supabase
            .from('savings_entries')
            .select('*')
            .eq('user_id', uid)
            .order('occurred_on', { ascending: false })
            .order('created_at', { ascending: false }),
        ]);
        if (goalsRes.error) throw goalsRes.error;
        if (entriesRes.error) throw entriesRes.error;
        const fresh = {
          goals: goalsRes.data ?? [],
          entries: entriesRes.data ?? [],
        };
        await cacheSavingsData(uid, fresh);
        return fresh;
      } catch (err) {
        if (isNetworkError(err)) {
          const cached = await getCachedSavingsData<{ goals: SavingsGoal[]; entries: SavingsEntry[] }>(uid);
          if (cached) return cached;
        }
        throw err;
      }
    },
  });

  const queueQuery = useQuery({
    queryKey: ['offline-queue', uid],
    enabled: !!uid,
    queryFn: async () => (uid ? getPendingQueue(uid) : []),
    staleTime: 0,
  });

  const computed = useMemo(() => {
    const rawGoals = query.data?.goals ?? [];
    const serverEntries = query.data?.entries ?? [];
    const pendingEntries: SavingsEntry[] = (queueQuery.data ?? [])
      .filter((q) => q.payload.mode === 'saving' && q.payload.goal_id)
      .map((q) => ({
        id: `offline_${q.id}`,
        user_id: q.uid,
        goal_id: q.payload.goal_id!,
        type: 'deposit',
        amount: q.payload.amount,
        note: q.payload.description.trim() || null,
        occurred_on: q.payload.occurred_on,
        created_at: q.createdAt,
      }));
    const rawEntries = [...pendingEntries, ...serverEntries];

    const byGoal = new Map<string, SavingsEntry[]>();
    for (const e of rawEntries) {
      const list = byGoal.get(e.goal_id) ?? [];
      list.push(e);
      byGoal.set(e.goal_id, list);
    }

    let totalSaved = 0;
    let totalTarget = 0;

    const goals: GoalWithStats[] = rawGoals.map((g) => {
      const entries = byGoal.get(g.id) ?? [];
      const saved = entries.reduce(
        (acc, e) => acc + (e.type === 'deposit' ? 1 : -1) * toNum(e.amount),
        0,
      );
      const target = toNum(g.target_amount);
      totalSaved += saved;
      totalTarget += target;
      const percent = target > 0 ? Math.max(0, Math.min(100, Math.round((saved / target) * 100))) : 0;
      const remaining = Math.max(0, target - saved);
      return {
        ...g,
        saved,
        target,
        percent,
        remaining,
        reached: saved >= target && target > 0,
        entries,
      };
    });

    const overallPercent =
      totalTarget > 0 ? Math.max(0, Math.min(100, Math.round((totalSaved / totalTarget) * 100))) : 0;

    return { goals, totalSaved, totalTarget, overallPercent };
  }, [query.data, queueQuery.data]);

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['savings', uid] });
    void qc.invalidateQueries({ queryKey: ['dashboard', uid] });
  };

  const saveGoal = useMutation({
    mutationFn: async (p: {
      id?: string;
      name: string;
      target_amount: number;
      target_date?: string | null;
    }) => {
      if (!uid) throw new Error('No user');
      if (p.id) {
        const { error } = await supabase
          .from('savings_goals')
          .update({
            name: p.name.trim(),
            target_amount: p.target_amount,
            target_date: p.target_date || null,
          })
          .eq('id', p.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('savings_goals').insert({
          user_id: uid,
          name: p.name.trim(),
          target_amount: p.target_amount,
          target_date: p.target_date || null,
        });
        if (error) throw error;
      }
    },
    onSuccess: invalidate,
  });

  const deleteGoal = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('savings_goals').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const saveEntry = useMutation({
    mutationFn: async (p: {
      id?: string;
      goal_id: string;
      type: 'deposit' | 'withdraw';
      amount: number;
      note?: string | null;
      occurred_on: string;
    }) => {
      if (!uid) throw new Error('No user');
      if (p.id) {
        const { error } = await supabase
          .from('savings_entries')
          .update({
            type: p.type,
            amount: p.amount,
            note: p.note?.trim() || null,
            occurred_on: p.occurred_on,
          })
          .eq('id', p.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('savings_entries').insert({
          user_id: uid,
          goal_id: p.goal_id,
          type: p.type,
          amount: p.amount,
          note: p.note?.trim() || null,
          occurred_on: p.occurred_on,
        });
        if (error) throw error;
      }
    },
    onSuccess: invalidate,
  });

  const deleteEntry = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('savings_entries').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  return {
    ...query,
    ...computed,
    saveGoal: saveGoal.mutateAsync,
    savingGoal: saveGoal.isPending,
    deleteGoal: deleteGoal.mutateAsync,
    deletingGoal: deleteGoal.isPending,
    saveEntry: saveEntry.mutateAsync,
    savingEntry: saveEntry.isPending,
    deleteEntry: deleteEntry.mutateAsync,
    deletingEntry: deleteEntry.isPending,
  };
}
