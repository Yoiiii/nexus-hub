import { DEMO_WORKSPACE_DATA } from '@/lib/demo-data';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type {
  AppCategory,
  IntegratedApp,
  Profile,
  UserDevice,
  WorkspaceBootstrapData,
} from '@/types/database';

export async function loadWorkspaceBootstrap(): Promise<WorkspaceBootstrapData> {
  const rootDomain = process.env.NEXT_PUBLIC_COOKIE_DOMAIN?.trim() || '.yourdomain.com';

  if (!isSupabaseConfigured()) {
    return {
      ...DEMO_WORKSPACE_DATA,
      rootDomain,
    };
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      ...DEMO_WORKSPACE_DATA,
      isDemoMode: false,
      rootDomain,
    };
  }

  const [profileRes, categoriesRes, appsRes, devicesRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase
      .from('app_categories')
      .select('*')
      .eq('owner_id', user.id)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('integrated_apps')
      .select('*')
      .eq('owner_id', user.id)
      .order('is_pinned', { ascending: false })
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false }),
    supabase
      .from('user_devices')
      .select('*')
      .eq('owner_id', user.id)
      .is('revoked_at', null)
      .order('last_active_at', { ascending: false }),
  ]);

  const rawProfile = profileRes.data;
  const now = new Date().toISOString();
  const profile: Profile = {
    id: user.id,
    email: user.email ?? '',
    display_name:
      rawProfile?.display_name ||
      user.user_metadata?.display_name ||
      user.email?.split('@')[0] ||
      'User',
    bio: rawProfile?.bio ?? '',
    avatar_url: rawProfile?.avatar_url ?? null,
    role: rawProfile?.role ?? 'owner',
    preferences: {
      theme: rawProfile?.preferences?.theme ?? 'system',
      locale: rawProfile?.preferences?.locale ?? 'zh-CN',
      web_open_mode: rawProfile?.preferences?.web_open_mode ?? 'new_tab',
      biometric_enabled: rawProfile?.preferences?.biometric_enabled ?? true,
    },
    created_at: rawProfile?.created_at ?? now,
    updated_at: rawProfile?.updated_at ?? now,
  };

  return {
    isDemoMode: false,
    rootDomain,
    profile,
    categories: (categoriesRes.data ?? []) as AppCategory[],
    apps: (appsRes.data ?? []) as IntegratedApp[],
    devices: (devicesRes.data ?? []) as UserDevice[],
  };
}
