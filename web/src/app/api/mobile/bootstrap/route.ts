import { NextResponse, type NextRequest } from 'next/server';
import { requireAuthenticatedApi } from '@/lib/auth-guard';
import { DEMO_WORKSPACE_DATA } from '@/lib/demo-data';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { APP_LIST_COLUMNS } from '@/lib/utils';

/**
 * Android Native Shell Bootstrap API
 * Accepts either:
 *   1. Authorization: Bearer <supabase_access_token> (from Android native client)
 *   2. Standard Supabase SSR cookies
 *
 * RLS automatically restricts returned apps & categories to those authorized
 * for the authenticated user (admins receive all Android apps, members receive
 * only enabled apps where access_scope = 'all' or explicitly granted).
 */
export async function GET(request: NextRequest) {
  const rootDomain = process.env.NEXT_PUBLIC_COOKIE_DOMAIN?.trim() || '.yourdomain.com';

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      is_demo_mode: true,
      cookie_domain: rootDomain,
      profile: DEMO_WORKSPACE_DATA.profile,
      categories: DEMO_WORKSPACE_DATA.categories,
      apps: DEMO_WORKSPACE_DATA.apps.filter(
        (a) => a.is_enabled && a.platforms.includes('android')
      ),
    });
  }

  const auth = await requireAuthenticatedApi(request);
  if (!auth.ok) return auth.response;

  const appsQuery = auth.supabase
    .from('integrated_apps')
    .select(APP_LIST_COLUMNS)
    .contains('platforms', ['android'])
    .order('is_pinned', { ascending: false })
    .order('sort_order', { ascending: true });

  // Regular members only ever need enabled authorized apps; admins also get disabled apps to manage
  if (!auth.isAdmin) {
    appsQuery.eq('is_enabled', true);
  }

  const [profileRes, categoriesRes, appsRes] = await Promise.all([
    auth.supabase.from('profiles').select('*').eq('id', auth.user.id).maybeSingle(),
    auth.supabase
      .from('app_categories')
      .select('*')
      .order('sort_order', { ascending: true }),
    appsQuery,
  ]);

  const siteOrigin = (
    process.env.NEXT_PUBLIC_SITE_URL?.trim() || request.nextUrl.origin
  ).replace(/\/+$/, '');

  const normalizedApps = (appsRes.data ?? []).map((app) => {
    const isHostedHtml = app.app_type === 'html' || String(app.url ?? '').startsWith('/');
    if (!isHostedHtml) return app;
    const relativePath = String(app.url || `/hosted/${app.slug}`);
    const sep = relativePath.includes('?') ? '&' : '?';
    return {
      ...app,
      url: `${siteOrigin}${relativePath}${sep}embed=1`,
    };
  });

  return NextResponse.json({
    is_demo_mode: false,
    cookie_domain: rootDomain,
    profile: {
      ...profileRes.data,
      id: auth.user.id,
      email: auth.user.email ?? profileRes.data?.email ?? '',
      role: auth.role,
    },
    categories: categoriesRes.data ?? [],
    apps: normalizedApps,
  });
}
