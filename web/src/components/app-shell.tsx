'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Layers,
  LayoutGrid,
  Loader2,
  LogOut,
  Moon,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sun,
} from 'lucide-react';
import { useTheme } from '@/components/theme-provider';
import { useWorkspace } from '@/components/workspace-context';
import { SatinAppIcon } from '@/lib/icons';
import { createClient } from '@/lib/supabase/client';
import { AUTH_MODE_META, ROLE_META, cn, getHost, getInitials } from '@/lib/utils';

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const {
    isDemoMode,
    rootDomain,
    profile,
    isAdmin,
    accessibleApps,
    members,
    isSyncing,
    switchDemoPersona,
    notify,
  } = useWorkspace();
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [navPendingHref, setNavPendingHref] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setNavPendingHref(null);
  }, [pathname]);

  const navItems = useMemo(() => {
    const items = [{ href: '/', label: '应用工作台', icon: LayoutGrid }];
    if (isAdmin) {
      items.push(
        { href: '/integrations', label: '集成与分类', icon: Layers },
        { href: '/admin', label: '成员与权限', icon: ShieldCheck }
      );
    }
    items.push({ href: '/settings', label: '账户与安全', icon: Settings });
    return items;
  }, [isAdmin]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
        setCmdQuery('');
      }
      if (e.key === 'Escape') {
        setCmdOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const enabledAppsCount = useMemo(
    () => accessibleApps.filter((a) => a.platforms.includes('web')).length,
    [accessibleApps]
  );

  const matchedApps = useMemo(() => {
    const q = cmdQuery.trim().toLowerCase();
    return accessibleApps.filter(
      (a) =>
        a.platforms.includes('web') &&
        (!q ||
          a.name.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          a.url.toLowerCase().includes(q))
    );
  }, [accessibleApps, cmdQuery]);

  const pageTitle =
    navItems.find((item) =>
      item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
    )?.label ?? '应用工作台';

  const roleMeta = ROLE_META[profile.role];

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    if (isDemoMode) {
      router.push('/login');
      return;
    }
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      notify('已退出登录并清理主域会话');
      window.location.assign('/login');
    } catch {
      setSigningOut(false);
      notify('退出失败，请重试');
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Global top progress bar during route transitions or API mutations */}
      {(isSyncing || Boolean(navPendingHref) || signingOut) && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] overflow-hidden bg-indigo-500/15">
          <div className="nexus-top-progress-bar h-full w-1/2 rounded-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400" />
        </div>
      )}
      {/* Frosted Glass Sidebar */}
      <aside className="nexus-glass sticky top-0 hidden h-screen w-[244px] shrink-0 flex-col border-r border-[var(--border)] px-3.5 py-4 lg:flex">
        <div className="flex items-center gap-2.5 px-2 pb-5 pt-1">
          <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-md">
            <LayoutGrid className="h-4 w-4" />
          </div>
          <span className="text-[15px] font-bold tracking-tight">NexusHub</span>
          <span
            className="rounded-full border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-semibold"
            style={{ color: roleMeta.color }}
          >
            {roleMeta.short}
          </span>
        </div>

        <div className="px-2.5 pb-1.5 pt-2 text-[11px] font-semibold tracking-wider text-[var(--text-muted)]">
          工作空间
        </div>
        <nav className="flex flex-col gap-1">
          {navItems.map((item) => {
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => {
                  if (!active) setNavPendingHref(item.href);
                }}
                className={cn(
                  'flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-[13.5px] font-medium transition-all active:scale-[0.98]',
                  active
                    ? 'nexus-card font-semibold text-[var(--text)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]'
                )}
              >
                {navPendingHref === item.href ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                ) : (
                  <Icon className="h-4 w-4" />
                )}
                <span>{item.label}</span>
                {item.href === '/' && (
                  <span className="ml-auto rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] tabular-nums text-[var(--text-muted)]">
                    {enabledAppsCount}
                  </span>
                )}
                {item.href === '/admin' && (
                  <span className="ml-auto rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] tabular-nums text-[var(--text-muted)]">
                    {members.length}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Same-domain SSO Card */}
        <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3">
          <div className="mb-1 flex items-center gap-2 text-[11.5px] font-semibold">
            <span className="pulse-dot h-2 w-2 rounded-full bg-emerald-500" />
            <span>同域免登已激活</span>
          </div>
          <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
            {isAdmin
              ? '管理员可配置全站应用与成员访问白名单，RLS 自动隔离未授权应用。'
              : '仅展示你拥有访问权限的应用，同主域子应用自动免登。'}
          </p>
          <span className="mt-2 inline-block rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--accent)]">
            {rootDomain}
          </span>
        </div>

        {/* Sidebar Footer */}
        <div className="mt-auto flex flex-col gap-2 border-t border-[var(--border)] pt-3.5">
          <Link
            href="/settings"
            className="flex items-center gap-2.5 rounded-xl p-2 transition-colors hover:bg-[var(--bg-subtle)]"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white shadow">
              {getInitials(profile.display_name, profile.email)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[13px] font-semibold">
                  {profile.display_name}
                </span>
              </div>
              <div className="truncate text-[11.5px] text-[var(--text-muted)]">
                {roleMeta.label} · {profile.email}
              </div>
            </div>
          </Link>

          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="nexus-card flex h-8 flex-1 items-center justify-center gap-1.5 rounded-[9px] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text)]"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{theme === 'dark' ? '浅色模式' : '深色模式'}</span>
            </button>
            <button
              type="button"
              disabled={signingOut}
              onClick={handleSignOut}
              title="退出登录"
              className="nexus-card flex h-8 w-8 items-center justify-center rounded-[9px] text-[var(--text-secondary)] hover:text-red-500 disabled:opacity-60"
            >
              {signingOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-red-500" />
              ) : (
                <LogOut className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="nexus-glass sticky top-0 z-10 flex h-[62px] items-center justify-between gap-4 border-b border-[var(--border)] px-5 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="text-[15px] font-semibold tracking-tight">{pageTitle}</span>
            <span className="nexus-card hidden items-center gap-2 rounded-full px-2.5 py-1 text-[11.5px] font-medium text-[var(--text-secondary)] sm:inline-flex">
              <span className="pulse-dot h-2 w-2 rounded-full bg-emerald-500" />
              {isDemoMode ? '演示模式 · 待接入 .env.local' : `身份：${roleMeta.label}`}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setCmdOpen(true);
                setCmdQuery('');
              }}
              className="nexus-card flex h-9 w-44 items-center gap-2 rounded-[10px] px-3 text-[13px] text-[var(--text-muted)] transition-colors hover:border-[var(--border-strong)] sm:w-64"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">搜索有权限的应用...</span>
              <kbd className="ml-auto hidden rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[10px] font-semibold sm:inline">
                ⌘K
              </kbd>
            </button>

            {isAdmin && (
              <Link
                href="/integrations?new=1"
                onClick={() => {
                  if (pathname !== '/integrations') setNavPendingHref('/integrations');
                }}
                className="nexus-btn-primary inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-medium"
              >
                {navPendingHref === '/integrations' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">添加应用</span>
              </Link>
            )}
          </div>
        </header>

        {/* Mobile Nav Bar */}
        <div className="flex gap-1 overflow-x-auto border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2 lg:hidden">
          {navItems.map((item) => {
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium',
                  active
                    ? 'bg-[var(--bg-subtle)] font-semibold text-[var(--text)]'
                    : 'text-[var(--text-muted)]'
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        <main className="mx-auto w-full max-w-[1140px] flex-1 px-5 py-7 lg:px-8">
          {isDemoMode && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-500/20 bg-indigo-500/10 px-4 py-2.5 text-xs text-indigo-700 dark:text-indigo-300">
              <span>
                当前运行在<strong>本地演示模式</strong>：可切换不同演示身份体验管理员与普通成员的权限隔离效果。
              </span>
              {members.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <span className="opacity-80">演示身份：</span>
                  {members.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => switchDemoPersona(m.id)}
                      className={cn(
                        'rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all',
                        profile.id === m.id
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'bg-white/60 text-indigo-900 hover:bg-white dark:bg-black/30 dark:text-indigo-200'
                      )}
                    >
                      {m.display_name} ({ROLE_META[m.role].short})
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Frosted ⌘K Command Palette */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-[14vh] backdrop-blur-sm"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="nexus-card w-full max-w-lg overflow-hidden rounded-[18px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-4 py-3.5">
              <Search className="h-4 w-4 text-[var(--text-muted)]" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="搜索已授权的应用或执行快捷命令..."
                className="flex-1 bg-transparent text-sm outline-none"
              />
              <kbd className="rounded border border-[var(--border)] bg-[var(--bg)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                ESC
              </kbd>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              <div className="px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                可访问应用 ({matchedApps.length})
              </div>
              {matchedApps.map((app) => (
                <a
                  key={app.id}
                  href={app.url}
                  target={app.web_config?.open_mode === 'same_tab' ? '_self' : '_blank'}
                  rel="noopener noreferrer"
                  onClick={() => setCmdOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors hover:bg-[var(--bg-subtle)]"
                >
                  <SatinAppIcon icon={app.icon} color={app.accent_color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-semibold">{app.name}</div>
                    <div className="truncate font-mono text-[11px] text-[var(--text-muted)]">
                      {getHost(app.url)}
                    </div>
                  </div>
                  <span className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                    {AUTH_MODE_META[app.auth_mode].short}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                </a>
              ))}

              <div className="mt-2 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                快捷操作
              </div>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setCmdOpen(false);
                    router.push('/integrations?new=1');
                  }}
                  className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium hover:bg-[var(--bg-subtle)]"
                >
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-subtle)]">
                    <Plus className="h-4 w-4" />
                  </div>
                  <span>新建 Web 应用集成</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  toggleTheme();
                  setCmdOpen(false);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium hover:bg-[var(--bg-subtle)]"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-subtle)]">
                  {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                </div>
                <span>切换为{theme === 'dark' ? '浅色' : '深色'}主题</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
