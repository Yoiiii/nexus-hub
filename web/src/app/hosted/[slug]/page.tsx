import type { Metadata } from 'next';
import Link from 'next/link';
import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { HostedHtmlViewer } from '@/components/hosted-html-viewer';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

function safeDecodeSlug(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

async function loadHostedApp(rawSlug: string) {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const decodedSlug = safeDecodeSlug(rawSlug);
  const candidates = decodedSlug === rawSlug ? [rawSlug] : [decodedSlug, rawSlug];

  // RLS (`apps_select_authorized`) automatically restricts access to admins
  // or users authorized for this app.
  const { data, error } = await supabase
    .from('integrated_apps')
    .select('id, name, slug, app_type, html_content')
    .in('slug', candidates)
    .eq('app_type', 'html')
    .limit(1)
    .maybeSingle();

  if (error) {
    console.error('[NexusHub] loadHostedApp query failed:', {
      rawSlug,
      decodedSlug,
      userId: user.id,
      error,
    });
    return null;
  }

  return data;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const app = await loadHostedApp(slug);
  return {
    title: app?.name ?? '应用不可访问',
  };
}

export default async function HostedHtmlPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ embed?: string }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const app = await loadHostedApp(slug);

  if (!app || !app.html_content) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="nexus-card w-full max-w-md rounded-2xl p-8 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-500">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-bold">无法访问该单文件应用</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
            该应用不存在、已停用，或你当前账号未被管理员授权访问。
          </p>
          <Link
            href="/"
            className="nexus-btn-primary mt-5 inline-flex h-9 items-center rounded-[10px] px-4 text-xs font-semibold"
          >
            返回 NexusHub 工作台
          </Link>
        </div>
      </div>
    );
  }

  return (
    <HostedHtmlViewer
      appId={app.id}
      appName={app.name}
      htmlContent={app.html_content}
      embed={query.embed === '1'}
    />
  );
}
