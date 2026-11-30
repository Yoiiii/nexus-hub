import { redirect } from 'next/navigation';
import React from 'react';
import { AdminPermissionsView } from '@/components/admin-permissions-view';
import { isAdminRole } from '@/lib/auth-guard';
import { loadWorkspaceBootstrap } from '@/lib/workspace-server';

export default async function AdminPage() {
  const data = await loadWorkspaceBootstrap();
  if (!data.isDemoMode && !isAdminRole(data.profile.role)) {
    redirect('/');
  }

  return <AdminPermissionsView />;
}
