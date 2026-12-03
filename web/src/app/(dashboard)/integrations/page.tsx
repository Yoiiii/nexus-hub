import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import React, { Suspense } from 'react';
import { IntegrationsView } from '@/components/integrations-view';
import { isAdminRole } from '@/lib/auth-guard';
import { loadWorkspaceBootstrap } from '@/lib/workspace-server';

export const metadata: Metadata = {
  title: '集成与分类',
};

export default async function IntegrationsPage() {
  const data = await loadWorkspaceBootstrap();
  if (!data.isDemoMode && !isAdminRole(data.profile.role)) {
    redirect('/');
  }

  return (
    <Suspense fallback={<div className="text-sm text-[var(--text-muted)]">加载配置中...</div>}>
      <IntegrationsView />
    </Suspense>
  );
}
