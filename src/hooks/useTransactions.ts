import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { inPeriod, toNum, type Period } from '../lib/format';
import type { Database } from '../types/database';

export type TransactionRow = Database['public']['Tables']['transactions']['Row'];
export type SavingsGoalRow = Database['public']['Tables']['savings_goals']['Row'];
export type SavingsEntryRow = Database['public']['Tables']['savings_entries']['Row'];

export interface UnifiedItem {
  id: string;
  kind: 'tx' | 'entry';
  type: 'income' | 'expense' | 'saving' | 'saving_out';
  title: string;
  amount: number;
  date: string;
  created_at: string;
  rawTx?: TransactionRow;
  rawEntry?: SavingsEntryRow;
}

export function useDashboardData(period: Period) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const uid = user?.id;

  const query = useQuery({
    queryKey: ['dashboard', uid],
    enabled: !!uid,
    queryFn: async () => {
      if (!uid) throw new Error('No user');
      const [txRes, goalsRes, entriesRes] = await Promise.all([
        supabase
          .from('transactions')
          .select('*')
          .eq('user_id', uid)
          .order('occurred_on', { ascending: false })
          .order('created_at', { ascending: false }),
        supabase.from('savings_goals').select('id, name').eq('user_id', uid),
        supabase
          .from('savings_entries')
          .select('*')
          .eq('user_id', uid)
          .order('occurred_on', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);
      if (txRes.error) throw txRes.error;
      if (goalsRes.error) throw goalsRes.error;
      if (entriesRes.error) throw entriesRes.error;
      return {
        transactions: txRes.data ?? [],
        goals: goalsRes.data ?? [],
        entries: entriesRes.data ?? [],
      };
    },
  });

  const computed = useMemo(() => {
    const txs = query.data?.transactions ?? [];
    const goals = query.data?.goals ?? [];
    const entries = query.data?.entries ?? [];
    const goalMap = new Map(goals.map((g) => [g.id, g.name]));

    const periodTxs = txs.filter((r) => inPeriod(r.occurred_on, period));
    const periodEntries = entries.filter((e) => inPeriod(e.occurred_on, period));

    let income = 0;
    let expense = 0;
    for (const r of periodTxs) {
      if (r.type === 'income') income += toNum(r.amount);
      else if (r.type === 'expense') expense += toNum(r.amount);
    }

    let savings = 0;
    for (const e of periodEntries) {
      savings += (e.type === 'deposit' ? 1 : -1) * toNum(e.amount);
    }

    // Balance formula: income - expense - net savings
    const balance = income - expense - savings;

    // Weekly stick bars: expense per day for last 7 days (oldest -> today)
    const now = new Date();
    const dayKeys: string[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      dayKeys.push(`${y}-${m}-${day}`);
    }
    const dayTotals = new Map<string, number>(dayKeys.map((k) => [k, 0]));
    for (const r of txs) {
      if (r.type === 'expense' && dayTotals.has(r.occurred_on)) {
        dayTotals.set(r.occurred_on, (dayTotals.get(r.occurred_on) ?? 0) + toNum(r.amount));
      }
    }
    const weeklyBars = dayKeys.map((k) => dayTotals.get(k) ?? 0);

    const allItems: UnifiedItem[] = [
      ...txs.map((r) => ({
        id: r.id,
        kind: 'tx' as const,
        type: (r.type === 'income' ? 'income' : 'expense') as 'income' | 'expense',
        title: r.description,
        amount: toNum(r.amount),
        date: r.occurred_on,
        created_at: r.created_at,
        rawTx: r,
      })),
      ...entries.map((e) => ({
        id: e.id,
        kind: 'entry' as const,
        type: (e.type === 'deposit' ? 'saving' : 'saving_out') as 'saving' | 'saving_out',
        title: goalMap.get(e.goal_id) ?? e.note ?? 'Savings',
        amount: toNum(e.amount),
        date: e.occurred_on,
        created_at: e.created_at,
        rawEntry: e,
      })),
    ].sort(
      (a, b) =>
        b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at),
    );

    const items = allItems.filter((it) => inPeriod(it.date, period));

    return { income, expense, savings, balance, weeklyBars, items, allItems, goals };
  }, [query.data, period]);

  const deleteMutation = useMutation({
    mutationFn: async (item: UnifiedItem) => {
      const table = item.kind === 'tx' ? 'transactions' : 'savings_entries';
      const { error } = await supabase.from(table).delete().eq('id', item.id);
      if (error) throw error;
    },
    onMutate: async (item) => {
      await qc.cancelQueries({ queryKey: ['dashboard', uid] });
      const prev = qc.getQueryData<{
        transactions: TransactionRow[];
        goals: { id: string; name: string }[];
        entries: SavingsEntryRow[];
      }>(['dashboard', uid]);
      if (prev) {
        qc.setQueryData(['dashboard', uid], {
          ...prev,
          transactions:
            item.kind === 'tx'
              ? prev.transactions.filter((t) => t.id !== item.id)
              : prev.transactions,
          entries:
            item.kind === 'entry'
              ? prev.entries.filter((e) => e.id !== item.id)
              : prev.entries,
        });
      }
      return { prev };
    },
    onError: (_err, _item, ctx) => {
      if (ctx?.prev) qc.setQueryData(['dashboard', uid], ctx.prev);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['dashboard', uid] });
      void qc.invalidateQueries({ queryKey: ['savings', uid] });
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (payload: {
      id?: string;
      mode: 'income' | 'expense' | 'saving';
      amount: number;
      description: string;
      occurred_on: string;
      goal_id?: string;
    }) => {
      if (!uid) throw new Error('No user');
      if (payload.mode === 'saving') {
        if (!payload.goal_id) throw new Error('Goal required');
        const { error } = await supabase.from('savings_entries').insert({
          user_id: uid,
          goal_id: payload.goal_id,
          type: 'deposit',
          amount: payload.amount,
          note: payload.description.trim() || null,
          occurred_on: payload.occurred_on,
        });
        if (error) throw error;
        return;
      }

      if (payload.id) {
        const { error } = await supabase
          .from('transactions')
          .update({
            type: payload.mode,
            amount: payload.amount,
            description: payload.description.trim(),
            occurred_on: payload.occurred_on,
          })
          .eq('id', payload.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('transactions').insert({
          user_id: uid,
          type: payload.mode,
          amount: payload.amount,
          description: payload.description.trim(),
          occurred_on: payload.occurred_on,
        });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['dashboard', uid] });
      void qc.invalidateQueries({ queryKey: ['savings', uid] });
    },
  });

  return {
    ...query,
    ...computed,
    deleteItem: deleteMutation.mutateAsync,
    deleting: deleteMutation.isPending,
    saveTransaction: saveMutation.mutateAsync,
    saving: saveMutation.isPending,
  };
}
