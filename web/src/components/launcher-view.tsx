'use client';

import Link from 'next/link';
import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Globe, Lock, Plus, ShieldCheck, Smartphone, Star } from 'lucide-react';
import { useWorkspace } from '@/components/workspace-context';
import { SatinAppIcon } from '@/lib/icons';
import { ACCESS_SCOPE_META, AUTH_MODE_META, cn, getHost } from '@/lib/utils';
import type { IntegratedApp } from '@/types/database';

export function LauncherView() {
  const { rootDomain, profile, isAdmin, categories, accessibleApps, devices, updateApp } =
    useWorkspace();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');

  const webApps = useMemo(
    () => accessibleApps.filter((a) => a.is_enabled && a.platforms.includes('web')),
    [accessibleApps]
  );

  // Only show non-empty categories on homepage in configured sort_order
  const visibleCategories = useMemo(() => {
    const usedIds = new Set(webApps.map((a) => a.category_id).filter(Boolean));
    return [...categories]
      .sort((a, b) => a.sort_order - b.sort_order)
      .filter((c) => usedIds.has(c.id));
  }, [categories, webApps]);

  const effectiveCategoryId =
    selectedCategoryId === 'all' || visibleCategories.some((c) => c.id === selectedCategoryId)
      ? selectedCategoryId
      : 'all';

  const filteredApps = useMemo(() => {
    if (effectiveCategoryId === 'all') return webApps;
    return webApps.filter((a) => a.category_id === effectiveCategoryId);
  }, [webApps, effectiveCategoryId]);

  const pinnedApps = useMemo(
    () => (effectiveCategoryId === 'all' ? filteredApps.filter((a) => a.is_pinned) : []),
    [filteredApps, effectiveCategoryId]
  );

  const regularApps = useMemo(
    () =>
      effectiveCategoryId === 'all'
        ? filteredApps.filter((a) => !a.is_pinned)
        : filteredApps,
    [filteredApps, effectiveCategoryId]
  );

  const ssoCount = useMemo(
    () => webApps.filter((a) => a.auth_mode !== 'none').length,
    [webApps]
  );

  const handleTogglePin = async (app: IntegratedApp, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAdmin) return;
    await updateApp(app.id, { is_pinned: !app.is_pinned });
  };

  const renderCard = (app: IntegratedApp) => {
    const auth = AUTH_MODE_META[app.auth_mode];
    const scope = ACCESS_SCOPE_META[app.access_scope ?? 'restricted'];
    const target =
      (app.web_config?.open_mode ?? profile.preferences.web_open_mode) === 'same_tab'
        ? '_self'
        : '_blank';

    return (
      <a
        key={app.id}
        href={app.url}
        target={target}
        rel={target === '_blank' ? 'noopener noreferrer' : undefined}
        className="nexus-card-interactive group relative flex flex-col gap-3.5 overflow-hidden rounded-[14px] p-[18px]"
      >
        {/* Subtle brand glow on hover */}
        <div
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{
            background: `radial-gradient(240px circle at 26px 26px, ${app.accent_color}1f, transparent 70%)`,
          }}
        />

        <div className="relative z-10 flex items-start gap-3">
          <SatinAppIcon
            icon={app.icon}
            color={app.accent_color}
            className="group-hover:scale-[1.04]"
          />
          <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[14.5px] font-semibold tracking-tight">
                {app.name}
              </span>
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500 ring-2 ring-emerald-500/20" />
            </div>
            <div className="mt-0.5 truncate font-mono text-[11.5px] text-[var(--text-muted)]">
              {getHost(app.url)}
            </div>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={(e) => handleTogglePin(app, e)}
              title={app.is_pinned ? '取消置顶' : '置顶到常用'}
              className={cn(
                'rounded-lg p-1.5 transition-colors hover:bg-[var(--bg-subtle)]',
                app.is_pinned
                  ? 'text-amber-500'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              )}
            >
              <Star className="h-4 w-4" fill={app.is_pinned ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>

        <p className="relative z-10 line-clamp-2 min-h-[40px] text-[13px] leading-relaxed text-[var(--text-secondary)]">
          {app.description || '已集成的统一权鉴 Web 应用'}
        </p>

        <div className="relative z-10 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-[7px] border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: app.app_type === 'html' ? '#4f46e5' : auth.color,
                }}
              />
              {app.app_type === 'html' ? '单文件托管' : auth.short}
            </span>
            {isAdmin && (
              <span className="inline-flex items-center gap-1 rounded-[7px] border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-muted)]">
                {app.access_scope === 'restricted' && <Lock className="h-2.5 w-2.5 text-amber-500" />}
                {scope.short}
              </span>
            )}
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-muted)] transition-colors group-hover:text-[var(--text)]">
            进入应用
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </span>
        </div>
      </a>
    );
  };

  return (
    <div>
      {/* Hero */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            欢迎回来，{profile.display_name}
          </h1>
          <p className="mt-1 text-[13.5px] text-[var(--text-muted)]">
            {isAdmin
              ? '管理员身份已就绪，可直达全部应用并统一管控成员访问权限'
              : '以下展示你已获授权访问的应用，点击即可通过同主域免登直达'}
          </p>
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <Link
              href="/admin"
              className="nexus-card inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-medium hover:border-[var(--border-strong)]"
            >
              <ShieldCheck className="h-4 w-4 text-[var(--accent)]" />
              成员与权限
            </Link>
            <Link
              href="/integrations?new=1"
              className="nexus-btn-primary inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-medium"
            >
              <Plus className="h-4 w-4" />
              集成新应用
            </Link>
          </div>
        )}
      </div>

      {/* Overview Stats */}
      <div className="mb-6 grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="nexus-card flex items-center justify-between rounded-[13px] px-4 py-3.5">
          <div>
            <div className="text-xs font-medium text-[var(--text-muted)]">
              {isAdmin ? '同主域 Cookie 免登' : '已授权可用应用'}
            </div>
            <div className="mt-0.5 text-[17px] font-bold tabular-nums tracking-tight">
              {ssoCount} / {webApps.length}{' '}
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {isAdmin ? '应用已接入' : '支持同域免登'}
              </span>
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--accent-soft)] text-[var(--accent)]">
            <ShieldCheck className="h-4 w-4" />
          </div>
        </div>

        <div className="nexus-card flex items-center justify-between rounded-[13px] px-4 py-3.5">
          <div>
            <div className="text-xs font-medium text-[var(--text-muted)]">共享主域名作用域</div>
            <div className="mt-0.5 font-mono text-[15px] font-bold tracking-tight">
              {rootDomain}
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
            <Globe className="h-4 w-4" />
          </div>
        </div>

        <div className="nexus-card flex items-center justify-between rounded-[13px] px-4 py-3.5">
          <div>
            <div className="text-xs font-medium text-[var(--text-muted)]">活跃双端设备</div>
            <div className="mt-0.5 text-[17px] font-bold tabular-nums tracking-tight">
              {devices.length}{' '}
              <span className="text-xs font-medium text-[var(--text-muted)]">Web + Android</span>
            </div>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
            <Smartphone className="h-4 w-4" />
          </div>
        </div>
      </div>

      {/* Dynamic Category Filter Pills */}
      {webApps.length > 0 && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('all')}
              className={cn(
                'rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
                effectiveCategoryId === 'all'
                  ? 'nexus-card font-semibold text-[var(--text)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              )}
            >
              全部
            </button>
            {visibleCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategoryId(cat.id)}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition-all',
                  effectiveCategoryId === cat.id
                    ? 'nexus-card font-semibold text-[var(--text)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                )}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <span className="text-xs tabular-nums text-[var(--text-muted)]">
            共 {filteredApps.length} 个应用
          </span>
        </div>
      )}

      {filteredApps.length === 0 ? (
        <div className="nexus-card rounded-2xl border-dashed p-12 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--bg-subtle)] text-[var(--text-muted)]">
            <Lock className="h-5 w-5" />
          </div>
          <div className="text-sm font-semibold">
            {isAdmin ? '当前分类暂无可用应用' : '暂无已授权访问的应用'}
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {isAdmin
              ? '前往集成配置页面添加你的第一个 Web 应用。'
              : '请联系工作空间管理员为你开通对应应用的访问权限。'}
          </p>
          {isAdmin && (
            <Link
              href="/integrations?new=1"
              className="nexus-btn-primary mt-4 inline-flex h-9 items-center gap-1.5 rounded-[10px] px-4 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              添加 Web 应用
            </Link>
          )}
        </div>
      ) : (
        <>
          {pinnedApps.length > 0 && (
            <section className="mb-7">
              <h2 className="mb-3 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                常用置顶 · {pinnedApps.length}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {pinnedApps.map(renderCard)}
              </div>
            </section>
          )}

          {regularApps.length > 0 && (
            <section>
              <h2 className="mb-3 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {pinnedApps.length > 0 ? '更多应用' : '应用列表'} · {regularApps.length}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {regularApps.map(renderCard)}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
