import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { UserRole } from '@/types/database';

export function isAdminRole(role?: string | null): boolean {
  return role === 'owner' || role === 'admin';
}

export function isOwnerRole(role?: string | null): boolean {
  return role === 'owner';
}

export interface ApiAuthSuccess {
  ok: true;
  supabase: SupabaseClient;
  user: User;
  role: UserRole;
  isAdmin: boolean;
  isOwner: boolean;
}

export interface ApiAuthFailure {
  ok: false;
  response: NextResponse;
}

export type ApiAuthResult = ApiAuthSuccess | ApiAuthFailure;

export async function requireAuthenticatedApi(request?: NextRequest): Promise<ApiAuthResult> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Supabase is not configured' }, { status: 503 }),
    };
  }

  const authHeader = request?.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  const supabase: SupabaseClient = bearerToken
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
    return {
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    };
  }

  const { data: profileRow, error: profileErr } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (profileErr) {
    console.error('[NexusHub] requireAuthenticatedApi profiles query failed:', {
      userId: user.id,
      error: profileErr,
    });
  }

  const normalizedRole = typeof profileRow?.role === 'string' ? profileRow.role.trim().toLowerCase() : '';
  const role: UserRole =
    normalizedRole === 'owner' || normalizedRole === 'admin' || normalizedRole === 'member'
      ? normalizedRole
      : 'member';

  return {
    ok: true,
    supabase,
    user,
    role,
    isAdmin: isAdminRole(role),
    isOwner: isOwnerRole(role),
  };
}

export async function requireAdminApi(request?: NextRequest): Promise<ApiAuthResult> {
  const auth = await requireAuthenticatedApi(request);
  if (!auth.ok) return auth;

  if (!auth.isAdmin) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: '权限不足：仅管理员可执行此操作' },
        { status: 403 }
      ),
    };
  }

  return auth;
}
