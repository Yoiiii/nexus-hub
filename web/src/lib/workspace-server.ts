import { DEMO_WORKSPACE_DATA } from '@/lib/demo-data';
import { isAdminRole } from '@/lib/auth-guard';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { APP_LIST_COLUMNS } from '@/lib/utils';
import type {
  AppCategory,
  AppPermission,
  IntegratedApp,
  MemberSummary,
  Profile,
  UserDevice,
  UserRole,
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
      members: [],
      permissions: [],
    };
  }

  const [profileRes, categoriesRes, appsRes, devicesRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase
      .from('app_categories')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('integrated_apps')
      .select(APP_LIST_COLUMNS)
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

  if (profileRes.error) {
    console.error('[NexusHub] loadWorkspaceBootstrap profiles query failed:', {
      userId: user.id,
      email: user.email,
      error: profileRes.error,
    });
  } else if (!profileRes.data) {
    console.warn('[NexusHub] No public.profiles row found for authenticated user:', {
      userId: user.id,
      email: user.email,
    });
  }

  const rawProfile = profileRes.data;
  const now = new Date().toISOString();
  const normalizedRole = typeof rawProfile?.role === 'string' ? rawProfile.role.trim().toLowerCase() : '';
  const role: UserRole =
    normalizedRole === 'owner' || normalizedRole === 'admin' || normalizedRole === 'member'
      ? normalizedRole
      : 'member';

  const profile: Profile = {
    id: user.id,
    email: user.email ?? rawProfile?.email ?? '',
    display_name:
      rawProfile?.display_name ||
      user.user_metadata?.display_name ||
      user.email?.split('@')[0] ||
      'User',
    bio: rawProfile?.bio ?? '',
    avatar_url: rawProfile?.avatar_url ?? null,
    role,
    preferences: {
      theme: rawProfile?.preferences?.theme ?? 'system',
      locale: rawProfile?.preferences?.locale ?? 'zh-CN',
      web_open_mode: rawProfile?.preferences?.web_open_mode ?? 'new_tab',
      biometric_enabled: rawProfile?.preferences?.biometric_enabled ?? true,
    },
    created_at: rawProfile?.created_at ?? now,
    updated_at: rawProfile?.updated_at ?? now,
  };

  let members: MemberSummary[] = [];
  let permissions: AppPermission[] = [];

  if (isAdminRole(role)) {
    const [membersRes, permsRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, email, display_name, bio, avatar_url, role, created_at')
        .order('created_at', { ascending: true }),
      supabase
        .from('app_permissions')
        .select('*')
        .order('created_at', { ascending: false }),
    ]);
    members = (membersRes.data ?? []) as MemberSummary[];
    permissions = (permsRes.data ?? []) as AppPermission[];
  }

  return {
    isDemoMode: false,
    rootDomain,
    profile,
    categories: (categoriesRes.data ?? []) as AppCategory[],
    apps: ((appsRes.data ?? []) as IntegratedApp[]).map((app) => ({
      ...app,
      access_scope: app.access_scope ?? 'restricted',
      app_type: app.app_type ?? 'url',
    })),
    devices: (devicesRes.data ?? []) as UserDevice[],
    members,
    permissions,
  };
}
