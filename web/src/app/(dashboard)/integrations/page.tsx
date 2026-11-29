import React, { Suspense } from 'react';
import { IntegrationsView } from '@/components/integrations-view';

export default function IntegrationsPage() {
  return (
    <Suspense fallback={<div className="text-sm text-[var(--text-muted)]">加载配置中...</div>}>
      <IntegrationsView />
    </Suspense>
  );
}
