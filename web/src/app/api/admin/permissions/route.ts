import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminApi } from '@/lib/auth-guard';

/**
 * Sync app permissions in either app-centric or user-centric mode:
 *   Mode 1: { app_id: string, user_ids: string[], access_scope?: 'all' | 'restricted' }
 *   Mode 2: { user_id: string, app_ids: string[] }
 */
export async function PUT(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  const body = await request.json();

  if (typeof body.app_id === 'string' && Array.isArray(body.user_ids)) {
    const appId = body.app_id;
    const uniqueUserIds = Array.from(
      new Set(
        body.user_ids.filter((id: unknown): id is string => typeof id === 'string' && id.length > 0)
      )
    );

    if (body.access_scope === 'all' || body.access_scope === 'restricted') {
      const { error: scopeErr } = await auth.supabase
        .from('integrated_apps')
        .update({ access_scope: body.access_scope })
        .eq('id', appId);
      if (scopeErr) return NextResponse.json({ error: scopeErr.message }, { status: 500 });
    }

    const { error: delErr } = await auth.supabase
      .from('app_permissions')
      .delete()
      .eq('app_id', appId);
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });

    if (uniqueUserIds.length > 0) {
      const { error: insErr } = await auth.supabase.from('app_permissions').insert(
        uniqueUserIds.map((userId) => ({
          app_id: appId,
          user_id: userId,
          granted_by: auth.user.id,
        }))
      );
      if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
    }
  } else if (typeof body.user_id === 'string' && Array.isArray(body.app_ids)) {
    const userId = body.user_id;
    const uniqueAppIds = Array.from(
      new Set(
        body.app_ids.filter((id: unknown): id is string => typeof id === 'string' && id.length > 0)
      )
    );

    const { error: delErr } = await auth.supabase
      .from('app_permissions')
      .delete()
      .eq('user_id', userId);
    if (delErr) return NextResponse.json({ error: delErr.message }, { status: 500 });

    if (uniqueAppIds.length > 0) {
      const { error: insErr } = await auth.supabase.from('app_permissions').insert(
        uniqueAppIds.map((appId) => ({
          app_id: appId,
          user_id: userId,
          granted_by: auth.user.id,
        }))
      );
      if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });
    }
  } else {
    return NextResponse.json(
      { error: '请提供 (app_id + user_ids) 或 (user_id + app_ids)' },
      { status: 400 }
    );
  }

  const { data: permissions, error } = await auth.supabase
    .from('app_permissions')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ permissions: permissions ?? [] });
}
