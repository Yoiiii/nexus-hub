import { createClient } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { DEMO_WORKSPACE_DATA } from '@/lib/demo-data';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

/**
 * Android Native Shell Bootstrap API
 * Accepts either:
 *   1. Authorization: Bearer <supabase_access_token> (from Android supabase-kt SDK)
 *   2. Standard Supabase SSR cookies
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

  const authHeader = request.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  const supabase = bearerToken
    ? createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          global: {
            headers: { Authorization: `Bearer ${bearerToken}` },
          },
        }
      )
    : await createServerSupabaseClient();

  const {
    data: { user },
    error: authError,
  } = bearerToken ? await supabase.auth.getUser(bearerToken) : await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [profileRes, categoriesRes, appsRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase
      .from('app_categories')
      .select('*')
      .eq('owner_id', user.id)
      .order('sort_order', { ascending: true }),
    supabase
      .from('integrated_apps')
      .select('*')
      .eq('owner_id', user.id)
      .eq('is_enabled', true)
      .contains('platforms', ['android'])
      .order('is_pinned', { ascending: false })
      .order('sort_order', { ascending: true }),
  ]);

  return NextResponse.json({
    is_demo_mode: false,
    cookie_domain: rootDomain,
    profile: {
      ...profileRes.data,
      id: user.id,
      email: user.email,
    },
    categories: categoriesRes.data ?? [],
    apps: appsRes.data ?? [],
  });
}
