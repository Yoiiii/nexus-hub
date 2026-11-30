import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminApi } from '@/lib/auth-guard';

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  const [membersRes, permsRes] = await Promise.all([
    auth.supabase
      .from('profiles')
      .select('id, email, display_name, bio, avatar_url, role, created_at')
      .order('created_at', { ascending: true }),
    auth.supabase
      .from('app_permissions')
      .select('*')
      .order('created_at', { ascending: false }),
  ]);

  if (membersRes.error) {
    return NextResponse.json({ error: membersRes.error.message }, { status: 500 });
  }
  if (permsRes.error) {
    return NextResponse.json({ error: permsRes.error.message }, { status: 500 });
  }

  return NextResponse.json({
    members: membersRes.data ?? [],
    permissions: permsRes.data ?? [],
  });
}
