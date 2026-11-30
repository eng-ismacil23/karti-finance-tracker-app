import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

const fail = (code: string, status = 400) => json({ ok: false, error: { code } }, status);

const BAN = '876000h';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail('method_not_allowed', 405);

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );

  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) return fail('unauthorized', 401);

  const { data: caller, error: cErr } = await admin.auth.getUser(token);
  if (cErr || !caller?.user) return fail('unauthorized', 401);

  const { data: me } = await admin
    .from('profiles')
    .select('id,email,role,deleted_at')
    .eq('id', caller.user.id)
    .single();
  if (!me || me.role !== 'admin' || me.deleted_at) return fail('forbidden', 403);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail('bad_request');
  }

  const action = String(body.action ?? '');
  const id = String(body.user_id ?? body.id ?? '');

  const log = (
    act: string,
    target: { id?: string | null; email?: string | null } | null,
    old_data: unknown = null,
    new_data: unknown = null,
  ) =>
    admin.from('audit_logs').insert({
      actor_id: me.id,
      actor_email: me.email,
      action: act,
      table_name: 'users',
      record_id: target?.id ?? null,
      target_user_id: target?.id ?? null,
      target_email: target?.email ?? null,
      old_data,
      new_data,
    });

  const activeAdmins = async () =>
    (
      await admin
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('role', 'admin')
        .is('deleted_at', null)
    ).count ?? 0;

  if (action === 'list') {
    let q = admin.from('profiles').select('*').order('created_at', { ascending: true });
    if (!body.includeDeleted) q = q.is('deleted_at', null);
    const { data, error } = await q;
    if (error) return fail('unexpected', 500);
    return json({ ok: true, data });
  }

  if (action === 'create') {
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const full_name = String(body.full_name ?? '').trim().slice(0, 100);
    const role = body.role === 'admin' ? 'admin' : 'user';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return fail('email_address_invalid');
    }
    if (password.length < 8 || password.length > 72) return fail('weak_password');

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name },
    });
    if (error) {
      const e = error as { code?: string; status?: number };
      return fail(e.code ?? 'unexpected', e.status ?? 400);
    }
    if (role === 'admin') {
      await admin.from('profiles').update({ role }).eq('id', data.user.id);
    }
    await log('USER_CREATE', { id: data.user.id, email }, null, { full_name, role });
    return json({ ok: true, data: { id: data.user.id, email, full_name, role } });
  }

  if (!id) return fail('user_not_found', 404);
  const { data: target } = await admin.from('profiles').select('*').eq('id', id).maybeSingle();
  if (!target) return fail('user_not_found', 404);

  if (action === 'update') {
    const patch: Record<string, unknown> = {};
    const authPatch: Record<string, unknown> = {};
    if (body.full_name !== undefined) {
      patch.full_name = String(body.full_name).trim().slice(0, 100);
    }
    if (body.role !== undefined) {
      if (body.role !== 'user' && body.role !== 'admin') return fail('bad_request');
      if (body.role !== target.role) {
        if (
          target.role === 'admin' &&
          !target.deleted_at &&
          (id === me.id || (await activeAdmins()) <= 1)
        ) {
          return fail('last_admin');
        }
        patch.role = body.role;
      }
    }
    if (body.email !== undefined) {
      const email = String(body.email).trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        return fail('email_address_invalid');
      }
      if (email !== target.email) {
        authPatch.email = email;
        authPatch.email_confirm = true;
        patch.email = email;
      }
    }
    if (body.password) {
      const pw = String(body.password);
      if (pw.length < 8 || pw.length > 72) return fail('weak_password');
      authPatch.password = pw;
    }
    if (Object.keys(authPatch).length) {
      const { error } = await admin.auth.admin.updateUserById(id, authPatch);
      if (error) {
        const e = error as { code?: string; status?: number };
        return fail(e.code ?? 'unexpected', e.status ?? 400);
      }
    }
    if (Object.keys(patch).length) {
      const { error } = await admin.from('profiles').update(patch).eq('id', id);
      if (error) return fail('unexpected', 500);
    }
    const changed: Record<string, unknown> = { ...patch };
    if (authPatch.password) changed.password = 'reset';
    await log(
      'USER_UPDATE',
      target,
      { full_name: target.full_name, role: target.role, email: target.email },
      changed,
    );
    return json({ ok: true });
  }

  if (action === 'soft_delete' || action === 'delete') {
    if (id === me.id) return fail('self_action');
    if (target.deleted_at) return fail('already_deleted');
    if (target.role === 'admin' && (await activeAdmins()) <= 1) return fail('last_admin');
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: BAN });
    if (error) return fail('unexpected', 500);
    await admin
      .from('profiles')
      .update({ deleted_at: new Date().toISOString(), deleted_by: me.id })
      .eq('id', id);
    await log('USER_SOFT_DELETE', target);
    return json({ ok: true });
  }

  if (action === 'restore') {
    if (!target.deleted_at) return fail('not_deleted');
    const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: 'none' });
    if (error) return fail('unexpected', 500);
    await admin.from('profiles').update({ deleted_at: null, deleted_by: null }).eq('id', id);
    await log('USER_RESTORE', target);
    return json({ ok: true });
  }

  if (action === 'purge') {
    if (id === me.id) return fail('self_action');
    if (!target.deleted_at) return fail('not_in_recycle_bin');
    const [tx, goals, entries] = await Promise.all([
      admin.from('transactions').select('*').eq('user_id', id),
      admin.from('savings_goals').select('*').eq('user_id', id),
      admin.from('savings_entries').select('*').eq('user_id', id),
    ]);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) return fail('unexpected', 500);
    await log('USER_PURGE', target, {
      profile: target,
      transactions: tx.data,
      savings_goals: goals.data,
      savings_entries: entries.data,
    });
    return json({ ok: true });
  }

  return fail('unknown_action');
});
