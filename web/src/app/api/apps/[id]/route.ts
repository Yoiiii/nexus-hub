import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminApi } from '@/lib/auth-guard';
import { APP_LIST_COLUMNS, MAX_HTML_CONTENT_BYTES } from '@/lib/utils';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const { data, error } = await auth.supabase
    .from('integrated_apps')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: '应用不存在' }, { status: 404 });
  return NextResponse.json({ app: data });
}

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
    'app_type',
    'html_content',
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
      if (field === 'app_type' && body[field] !== 'url' && body[field] !== 'html') {
        return NextResponse.json({ error: '无效的应用类型' }, { status: 400 });
      }
      updates[field] = body[field];
    }
  }

  if (updates.app_type === 'html') {
    const { data: existing } = await auth.supabase
      .from('integrated_apps')
      .select('slug, html_content')
      .eq('id', id)
      .maybeSingle();

    if (!existing) {
      return NextResponse.json({ error: '应用不存在' }, { status: 404 });
    }

    const nextHtml =
      typeof updates.html_content === 'string'
        ? updates.html_content
        : existing.html_content ?? '';
    if (!nextHtml.trim()) {
      return NextResponse.json({ error: '请上传或粘贴单文件 HTML 内容' }, { status: 400 });
    }
    const byteSize = new TextEncoder().encode(nextHtml).length;
    if (byteSize > MAX_HTML_CONTENT_BYTES) {
      return NextResponse.json({ error: 'HTML 文件体积不能超过 2 MB' }, { status: 400 });
    }
    updates.html_content = nextHtml;
    updates.url = `/hosted/${existing.slug}`;
    updates.auth_mode = 'same_domain_cookie';
  } else if (updates.app_type === 'url') {
    const nextUrl = String(updates.url ?? '').trim();
    if (nextUrl && !/^https?:\/\//i.test(nextUrl)) {
      return NextResponse.json({ error: 'URL 必须以 http:// 或 https:// 开头' }, { status: 400 });
    }
    updates.html_content = null;
  } else if (typeof updates.html_content === 'string') {
    const byteSize = new TextEncoder().encode(updates.html_content).length;
    if (byteSize > MAX_HTML_CONTENT_BYTES) {
      return NextResponse.json({ error: 'HTML 文件体积不能超过 2 MB' }, { status: 400 });
    }
  }

  const { data, error } = await auth.supabase
    .from('integrated_apps')
    .update(updates)
    .eq('id', id)
    .select(APP_LIST_COLUMNS)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let syncedPermissions = null;
  if (Array.isArray(body.allowed_user_ids)) {
    const uniqueIds = Array.from(
      new Set(
        body.allowed_user_ids.filter(
          (uid: unknown): uid is string => typeof uid === 'string' && uid.length > 0
        )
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
