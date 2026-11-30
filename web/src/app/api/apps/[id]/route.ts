import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminApi } from '@/lib/auth-guard';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await request.json();
  const updates: Record<string, unknown> = {};
  const allowedFields = [
    'name',
    'description',
    'url',
    'category_id',
    'icon',
    'accent_color',
    'auth_mode',
    'access_scope',
    'platforms',
    'web_config',
    'android_config',
    'is_pinned',
    'is_enabled',
    'sort_order',
    'last_accessed_at',
  ];

  for (const field of allowedFields) {
    if (field in body) {
      if (field === 'access_scope' && body[field] !== 'all' && body[field] !== 'restricted') {
        return NextResponse.json({ error: '无效的访问范围配置' }, { status: 400 });
      }
      updates[field] = body[field];
    }
  }

  const { data, error } = await auth.supabase
    .from('integrated_apps')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let syncedPermissions = null;
  if (Array.isArray(body.allowed_user_ids)) {
    const uniqueIds = Array.from(
      new Set(
        body.allowed_user_ids.filter((uid: unknown): uid is string => typeof uid === 'string' && uid.length > 0)
      )
    );

    const { error: delError } = await auth.supabase
      .from('app_permissions')
      .delete()
      .eq('app_id', id);
    if (delError) return NextResponse.json({ error: delError.message }, { status: 500 });

    if (uniqueIds.length > 0) {
      const { error: insError } = await auth.supabase.from('app_permissions').insert(
        uniqueIds.map((userId) => ({
          app_id: id,
          user_id: userId,
          granted_by: auth.user.id,
        }))
      );
      if (insError) return NextResponse.json({ error: insError.message }, { status: 500 });
    }

    const { data: allPerms } = await auth.supabase
      .from('app_permissions')
      .select('*')
      .order('created_at', { ascending: false });
    syncedPermissions = allPerms ?? [];
  }

  return NextResponse.json({
    app: data,
    ...(syncedPermissions !== null ? { permissions: syncedPermissions } : {}),
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { error } = await auth.supabase.from('integrated_apps').delete().eq('id', id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
