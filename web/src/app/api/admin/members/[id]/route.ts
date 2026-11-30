import { NextResponse, type NextRequest } from 'next/server';
import { requireAdminApi } from '@/lib/auth-guard';
import type { UserRole } from '@/types/database';

const VALID_ROLES: UserRole[] = ['owner', 'admin', 'member'];

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdminApi(request);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await request.json();
  const nextRole = body.role as UserRole;

  if (!VALID_ROLES.includes(nextRole)) {
    return NextResponse.json({ error: '无效的角色类型' }, { status: 400 });
  }

  const { data: target, error: fetchErr } = await auth.supabase
    .from('profiles')
    .select('id, role')
    .eq('id', id)
    .maybeSingle();

  if (fetchErr || !target) {
    return NextResponse.json({ error: '目标用户不存在' }, { status: 404 });
  }

  if ((target.role === 'owner' || nextRole === 'owner') && !auth.isOwner) {
    return NextResponse.json(
      { error: '仅超级管理员 (Owner) 可分配或修改 Owner 角色' },
      { status: 403 }
    );
  }

  if (id === auth.user.id && target.role !== nextRole) {
    return NextResponse.json(
      { error: '不允许在此直接修改自己的角色，请联系其他超级管理员操作' },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from('profiles')
    .update({ role: nextRole })
    .eq('id', id)
    .select('id, email, display_name, bio, avatar_url, role, created_at')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ member: data });
}
