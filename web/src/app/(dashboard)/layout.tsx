import React from 'react';
import { AppShell } from '@/components/app-shell';
import { WorkspaceProvider } from '@/components/workspace-context';
import { loadWorkspaceBootstrap } from '@/lib/workspace-server';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialData = await loadWorkspaceBootstrap();

  return (
    <WorkspaceProvider initialData={initialData}>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
