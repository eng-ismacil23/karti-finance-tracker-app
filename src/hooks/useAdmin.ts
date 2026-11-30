import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { Database } from '../types/database';

export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type AuditLogRow = Database['public']['Tables']['audit_logs']['Row'];

async function invokeAdmin(body: Record<string, unknown>) {
  const { data, error } = await supabase.functions.invoke('admin-users', { body });
  if (error) {
    // Try to extract structured error code from Edge Function response
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      const parsed = (await ctx.json().catch(() => null)) as { error?: { code?: string } } | null;
      if (parsed?.error?.code) {
        const err = new Error(parsed.error.code) as Error & { code?: string };
        err.code = parsed.error.code;
        throw err;
      }
    }
    throw error;
  }
  if (data && typeof data === 'object' && 'error' in data && data.error) {
    const code = (data.error as { code?: string }).code ?? 'unexpected';
    const err = new Error(code) as Error & { code?: string };
    err.code = code;
    throw err;
  }
  return data;
}

export function useAdminUsers(includeDeleted = false) {
  const qc = useQueryClient();

  const query = useQuery({
    queryKey: ['admin', 'users', includeDeleted],
    queryFn: async () => {
      let q = supabase.from('profiles').select('*');
      if (includeDeleted) {
        q = q.not('deleted_at', 'is', null).order('deleted_at', { ascending: false });
      } else {
        q = q.is('deleted_at', null).order('created_at', { ascending: true });
      }
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'users'] });
    void qc.invalidateQueries({ queryKey: ['admin', 'audit'] });
  };

  const createUser = useMutation({
    mutationFn: (p: { email: string; password: string; full_name: string; role: 'user' | 'admin' }) =>
      invokeAdmin({ action: 'create', ...p }),
    onSuccess: invalidate,
  });

  const updateUser = useMutation({
    mutationFn: (p: {
      user_id: string;
      full_name?: string;
      email?: string;
      role?: 'user' | 'admin';
      password?: string;
    }) => invokeAdmin({ action: 'update', ...p }),
    onSuccess: invalidate,
  });

  const softDeleteUser = useMutation({
    mutationFn: (user_id: string) => invokeAdmin({ action: 'soft_delete', user_id }),
    onSuccess: invalidate,
  });

  const restoreUser = useMutation({
    mutationFn: (user_id: string) => invokeAdmin({ action: 'restore', user_id }),
    onSuccess: invalidate,
  });

  const purgeUser = useMutation({
    mutationFn: (user_id: string) => invokeAdmin({ action: 'purge', user_id }),
    onSuccess: invalidate,
  });

  return {
    ...query,
    users: query.data ?? [],
    createUser: createUser.mutateAsync,
    updateUser: updateUser.mutateAsync,
    softDeleteUser: softDeleteUser.mutateAsync,
    restoreUser: restoreUser.mutateAsync,
    purgeUser: purgeUser.mutateAsync,
  };
}

export function useAuditLogs(page: number, actionFilter: string) {
  const PAGE_SIZE = 25;
  return useQuery({
    queryKey: ['admin', 'audit', page, actionFilter],
    queryFn: async () => {
      const from = 0;
      const to = (page + 1) * PAGE_SIZE - 1;
      let q = supabase
        .from('audit_logs')
        .select('*')
        .order('id', { ascending: false })
        .range(from, to);

      if (actionFilter === 'update') {
        q = q.in('action', ['UPDATE', 'USER_UPDATE']);
      } else if (actionFilter === 'delete') {
        q = q.in('action', ['DELETE', 'USER_SOFT_DELETE', 'USER_PURGE']);
      }

      const { data, error } = await q;
      if (error) throw error;
      return {
        rows: data ?? [],
        hasMore: (data?.length ?? 0) === (page + 1) * PAGE_SIZE,
      };
    },
  });
}

export type AllDataTab = 'transactions' | 'savings_goals' | 'savings_entries';

export function useAdminAllData(tab: AllDataTab, userFilter: string) {
  const qc = useQueryClient();

  const profilesQuery = useQuery({
    queryKey: ['admin', 'all-profiles'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, deleted_at')
        .order('email', { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  const dataQuery = useQuery({
    queryKey: ['admin', 'all-data', tab, userFilter],
    queryFn: async () => {
      let q = supabase
        .from(tab)
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);
      if (userFilter) {
        q = q.eq('user_id', userFilter);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data ?? [];
    },
  });

  const deleteRow = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from(tab).delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'all-data', tab] });
    },
  });

  return {
    profiles: profilesQuery.data ?? [],
    rows: dataQuery.data ?? [],
    isLoading: dataQuery.isLoading || profilesQuery.isLoading,
    error: dataQuery.error || profilesQuery.error,
    refetch: dataQuery.refetch,
    deleteRow: deleteRow.mutateAsync,
  };
}
