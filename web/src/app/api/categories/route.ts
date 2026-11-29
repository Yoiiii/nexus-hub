import { NextResponse, type NextRequest } from 'next/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { slugify } from '@/lib/utils';

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase is not configured' }, { status: 503 });
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { data, error } = await supabase
    .from('app_categories')
    .select('*')
    .eq('owner_id', user.id)
    .order('sort_order', { ascending: true });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ categories: data ?? [] });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase is not configured' }, { status: 503 });
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const name = String(body.name ?? '').trim();
  if (!name) {
    return NextResponse.json({ error: '分类名称不能为空' }, { status: 400 });
  }

  const { data: existing } = await supabase
    .from('app_categories')
    .select('sort_order')
    .eq('owner_id', user.id)
    .order('sort_order', { ascending: false })
    .limit(1);

  const nextOrder = (existing?.[0]?.sort_order ?? 0) + 10;
  const slug = `${slugify(name)}-${Date.now().toString(36).slice(-4)}`;

  const { data, error } = await supabase
    .from('app_categories')
    .insert({
      owner_id: user.id,
      name,
      slug,
      sort_order: nextOrder,
    })
    .select('*')
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ category: data }, { status: 201 });
}

/**
 * Batch reorder categories: body = { orderedIds: string[] }
 */
export async function PATCH(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: 'Supabase is not configured' }, { status: 503 });
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const orderedIds: string[] = Array.isArray(body.orderedIds) ? body.orderedIds : [];

  await Promise.all(
    orderedIds.map((id, idx) =>
      supabase
        .from('app_categories')
        .update({ sort_order: (idx + 1) * 10 })
        .eq('id', id)
        .eq('owner_id', user.id)
    )
  );

  return NextResponse.json({ ok: true });
}
