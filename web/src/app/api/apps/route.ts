import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminApi, requireAuthenticatedApi } from '@/lib/auth-guard';
import { APP_LIST_COLUMNS, MAX_HTML_CONTENT_BYTES, slugify } from '@/lib/utils';

export async function GET(request: NextRequest) {
  const auth = await requireAuthenticatedApi(request);
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase
    .from('integrated_apps')
    .select(APP_LIST_COLUMNS)
    .order('is_pinned', { ascending: false })
    .order('sort_order', { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ apps: data ?? [] });
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  const body = await request.json();
  const name = String(body.name ?? '').trim();
  const appType = body.app_type === 'html' ? 'html' : 'url';

  if (!name) {
    return NextResponse.json({ error: '应用名称为必填项' }, { status: 400 });
  }

  const asciiBase = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const slugBase = appType === 'html' ? asciiBase || 'html' : slugify(name);
  const slug = `${slugBase}-${Date.now().toString(36).slice(-4)}`;
  let url = String(body.url ?? '').trim();
  let htmlContent: string | null = null;

  if (appType === 'html') {
    const rawHtml = typeof body.html_content === 'string' ? body.html_content : '';
    if (!rawHtml.trim()) {
      return NextResponse.json({ error: '请上传或粘贴单文件 HTML 内容' }, { status: 400 });
    }
    const byteSize = new TextEncoder().encode(rawHtml).length;
    if (byteSize > MAX_HTML_CONTENT_BYTES) {
      return NextResponse.json({ error: 'HTML 文件体积不能超过 2 MB' }, { status: 400 });
    }
    htmlContent = rawHtml;
    url = `/hosted/${slug}`;
  } else {
    if (!url) {
      return NextResponse.json({ error: '入口 URL 为必填项' }, { status: 400 });
    }
    if (!/^https?:\/\//i.test(url)) {
      return NextResponse.json({ error: 'URL 必须以 http:// 或 https:// 开头' }, { status: 400 });
    }
  }

  const platforms =
    Array.isArray(body.platforms) && body.platforms.length > 0
      ? body.platforms
      : ['web', 'android'];
  const accessScope = body.access_scope === 'all' ? 'all' : 'restricted';

  const { data, error } = await auth.supabase
    .from('integrated_apps')
    .insert({
      owner_id: auth.user.id,
      category_id: body.category_id || null,
      name,
      slug,
      description: String(body.description ?? '').trim(),
      url,
      app_type: appType,
      html_content: htmlContent,
      icon: body.icon || (appType === 'html' ? 'code' : 'globe'),
      accent_color: body.accent_color || '#4f46e5',
      auth_mode: appType === 'html' ? 'same_domain_cookie' : body.auth_mode || 'same_domain_cookie',
      access_scope: accessScope,
      platforms,
      web_config: body.web_config ?? { open_mode: 'new_tab' },
      android_config: body.android_config ?? {
        show_toolbar: true,
        pull_to_refresh: true,
        enable_js_bridge: body.auth_mode === 'webview_bridge',
        custom_ua: null,
      },
      is_pinned: Boolean(body.is_pinned),
      is_enabled: body.is_enabled !== false,
      sort_order: typeof body.sort_order === 'number' ? body.sort_order : 100,
    })
    .select(APP_LIST_COLUMNS)
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  let createdPermissions = [];
  if (accessScope === 'restricted' && Array.isArray(body.allowed_user_ids)) {
    const uniqueIds = Array.from(
      new Set(
        body.allowed_user_ids.filter(
          (id: unknown): id is string => typeof id === 'string' && id.length > 0
        )
      )
    );
    if (uniqueIds.length > 0) {
      const { data: permRows } = await auth.supabase
        .from('app_permissions')
        .insert(
          uniqueIds.map((userId) => ({
            app_id: data.id,
            user_id: userId,
            granted_by: auth.user.id,
          }))
        )
        .select('*');
      createdPermissions = permRows ?? [];
    }
  }

  return NextResponse.json({ app: data, permissions: createdPermissions }, { status: 201 });
}
