'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  FileCode2,
  FolderKanban,
  Globe,
  Link2,
  Loader2,
  Lock,
  Monitor,
  Pencil,
  Plus,
  ShieldAlert,
  Smartphone,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useWorkspace, type AppDraftInput } from '@/components/workspace-context';
import { APP_ICON_KEYS, AppGlyph, SatinAppIcon } from '@/lib/icons';
import {
  ACCENT_COLORS,
  AUTH_MODE_META,
  MAX_HTML_CONTENT_BYTES,
  cn,
  getIconGradient,
} from '@/lib/utils';
import type { AccessScope, AppType, AuthMode, IntegratedApp, Platform } from '@/types/database';

const EMPTY_DRAFT: AppDraftInput = {
  name: '',
  url: 'https://',
  description: '',
  category_id: null,
  icon: 'globe',
  accent_color: '#4f46e5',
  auth_mode: 'same_domain_cookie',
  access_scope: 'restricted',
  app_type: 'url',
  html_content: '',
  allowed_user_ids: [],
  platforms: ['web', 'android'],
  web_config: { open_mode: 'new_tab' },
  android_config: {
    show_toolbar: true,
    pull_to_refresh: true,
    enable_js_bridge: false,
    custom_ua: null,
  },
};

export function IntegrationsView() {
  const searchParams = useSearchParams();
  const {
    isAdmin,
    categories,
    apps,
    members,
    permissions,
    notify,
    createApp,
    updateApp,
    getAppHtmlContent,
    deleteApp,
    createCategory,
    renameCategory,
    reorderCategories,
    deleteCategory,
  } = useWorkspace();

  const [editingApp, setEditingApp] = useState<IntegratedApp | 'new' | null>(null);
  const [draft, setDraft] = useState<AppDraftInput>(EMPTY_DRAFT);
  const [loadingHtml, setLoadingHtml] = useState(false);
  const [dragOverHtml, setDragOverHtml] = useState(false);
  const [catDrawerOpen, setCatDrawerOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renamingText, setRenamingText] = useState('');
  const [savingApp, setSavingApp] = useState(false);
  const [busyAppIds, setBusyAppIds] = useState<Record<string, boolean>>({});
  const [addingCat, setAddingCat] = useState(false);
  const [busyCatId, setBusyCatId] = useState<string | null>(null);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => a.sort_order - b.sort_order),
    [categories]
  );

  const regularMembers = useMemo(
    () => members.filter((m) => m.role === 'member'),
    [members]
  );

  const categoryNameMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c.name])),
    [categories]
  );

  const permissionCountMap = useMemo(() => {
    const map = new Map<string, number>();
    const memberIds = new Set(regularMembers.map((m) => m.id));
    for (const p of permissions) {
      if (memberIds.has(p.user_id)) {
        map.set(p.app_id, (map.get(p.app_id) ?? 0) + 1);
      }
    }
    return map;
  }, [permissions, regularMembers]);

  const openCreateModal = () => {
    setDraft({
      ...EMPTY_DRAFT,
      category_id: sortedCategories[0]?.id ?? null,
      allowed_user_ids: [],
    });
    setEditingApp('new');
  };

  useEffect(() => {
    if (isAdmin && searchParams.get('new') === '1') {
      openCreateModal();
    }
  }, [isAdmin, searchParams]);

  if (!isAdmin) {
    return (
      <div className="nexus-card mx-auto mt-10 max-w-md rounded-2xl p-8 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-500">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-bold">仅管理员可访问</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-muted)]">
          你当前为普通成员角色，无法添加、编辑应用或调整分类配置。如需开通应用权限请联系管理员。
        </p>
        <Link
          href="/"
          className="nexus-btn-primary mt-5 inline-flex h-9 items-center rounded-[10px] px-4 text-xs font-semibold"
        >
          返回应用工作台
        </Link>
      </div>
    );
  }

  const openEditModal = (app: IntegratedApp) => {
    const grantedUsers = permissions
      .filter((p) => p.app_id === app.id)
      .map((p) => p.user_id);

    setDraft({
      name: app.name,
      url: app.url,
      description: app.description,
      category_id: app.category_id,
      icon: app.icon,
      accent_color: app.accent_color,
      auth_mode: app.auth_mode,
      access_scope: app.access_scope ?? 'restricted',
      app_type: app.app_type ?? 'url',
      html_content: app.html_content ?? '',
      allowed_user_ids: grantedUsers,
      platforms: app.platforms,
      web_config: app.web_config,
      android_config: app.android_config,
    });
    setEditingApp(app);

    if (app.app_type === 'html') {
      setLoadingHtml(true);
      void getAppHtmlContent(app.id)
        .then((html) => {
          setDraft((prev) => ({ ...prev, html_content: html }));
        })
        .finally(() => setLoadingHtml(false));
    }
  };

  const handleHtmlFile = async (file: File | null | undefined) => {
    if (!file) return;
    if (file.size > MAX_HTML_CONTENT_BYTES) {
      notify('HTML 文件超过 2 MB 上限，请精简后再上传');
      return;
    }
    const text = await file.text();
    const baseName = file.name.replace(/\.(html?|HTML?)$/, '').trim();
    setDraft((prev) => ({
      ...prev,
      app_type: 'html',
      name: prev.name.trim() ? prev.name : baseName,
      html_content: text,
      icon: prev.icon === 'globe' ? 'code' : prev.icon,
    }));
    notify(`已读取「${file.name}」(${(file.size / 1024).toFixed(1)} KB)`);
  };

  const togglePlatform = (p: Platform) => {
    setDraft((prev) => {
      const exists = prev.platforms.includes(p);
      const next = exists ? prev.platforms.filter((x) => x !== p) : [...prev.platforms, p];
      return { ...prev, platforms: next.length ? next : ['web'] };
    });
  };

  const toggleAllowedUser = (userId: string) => {
    setDraft((prev) => {
      const current = prev.allowed_user_ids ?? [];
      const exists = current.includes(userId);
      return {
        ...prev,
        allowed_user_ids: exists
          ? current.filter((id) => id !== userId)
          : [...current, userId],
      };
    });
  };

  const handleSaveApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingApp) return;
    setSavingApp(true);
    try {
      if (editingApp === 'new') {
        await createApp(draft);
      } else if (editingApp) {
        await updateApp(editingApp.id, draft);
      }
      setEditingApp(null);
    } finally {
      setSavingApp(false);
    }
  };

  const runAppAction = async (appId: string, fn: () => Promise<void>) => {
    if (busyAppIds[appId]) return;
    setBusyAppIds((prev) => ({ ...prev, [appId]: true }));
    try {
      await fn();
    } finally {
      setBusyAppIds((prev) => ({ ...prev, [appId]: false }));
    }
  };

  const handleMoveCategory = async (index: number, delta: -1 | 1) => {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= sortedCategories.length || busyCatId) return;
    const ids = sortedCategories.map((c) => c.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(targetIndex, 0, moved);
    setBusyCatId(moved);
    try {
      await reorderCategories(ids);
    } finally {
      setBusyCatId(null);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim() || addingCat) return;
    setAddingCat(true);
    try {
      await createCategory(newCatName);
      setNewCatName('');
    } finally {
      setAddingCat(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Web 应用集成与分类管理</h1>
          <p className="mt-1 text-[13.5px] text-[var(--text-muted)]">
            配置子应用入口、访问可见范围、同域免登与 Android 原生 WebView 选项（仅管理员可见）
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setCatDrawerOpen(true)}
            className="nexus-card inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-medium hover:border-[var(--border-strong)]"
          >
            <FolderKanban className="h-4 w-4 text-[var(--text-secondary)]" />
            管理分类 ({categories.length})
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="nexus-btn-primary inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-medium"
          >
            <Plus className="h-4 w-4" />
            新建集成应用
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="nexus-card overflow-hidden rounded-[14px]">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <th className="px-4 py-3">应用名称与入口</th>
                <th className="px-4 py-3">分类</th>
                <th className="px-4 py-3">访问权限</th>
                <th className="px-4 py-3">权鉴模式</th>
                <th className="px-4 py-3">生效端</th>
                <th className="px-4 py-3">启用</th>
                <th className="px-4 py-3 text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {apps.map((app) => {
                const auth = AUTH_MODE_META[app.auth_mode];
                const catName = app.category_id
                  ? categoryNameMap.get(app.category_id) ?? '未分类'
                  : '未分类';
                const grantedCount = permissionCountMap.get(app.id) ?? 0;

                return (
                  <tr
                    key={app.id}
                    className="border-b border-[var(--border)] last:border-b-0 hover:bg-[var(--surface-hover)]"
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <SatinAppIcon icon={app.icon} color={app.accent_color} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-semibold">
                            <span>{app.name}</span>
                            {app.app_type === 'html' && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-indigo-500/25 bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                                <FileCode2 className="h-2.5 w-2.5" />
                                HTML
                              </span>
                            )}
                          </div>
                          <div className="truncate font-mono text-[11.5px] text-[var(--text-muted)]">
                            {app.url}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs text-[var(--text-secondary)]">
                        {catName}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      {app.access_scope === 'all' ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          <Globe className="h-3 w-3" />
                          全员可见
                        </span>
                      ) : (
                        <Link
                          href="/admin"
                          className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-700 hover:bg-amber-500/20 dark:text-amber-400"
                        >
                          <Lock className="h-3 w-3" />
                          仅授权 ({grantedCount} 名成员)
                        </Link>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs text-[var(--text-secondary)]">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: auth.color }}
                        />
                        {auth.short}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        {app.platforms.includes('web') && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                            <Monitor className="h-3 w-3" /> Web
                          </span>
                        )}
                        {app.platforms.includes('android') && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
                            <Smartphone className="h-3 w-3" /> Android
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        disabled={Boolean(busyAppIds[app.id])}
                        onClick={() =>
                          void runAppAction(app.id, () =>
                            updateApp(app.id, { is_enabled: !app.is_enabled })
                          )
                        }
                        className={cn(
                          'relative h-[22px] w-[38px] rounded-full transition-colors disabled:opacity-60',
                          app.is_enabled ? 'bg-[var(--accent)]' : 'bg-zinc-300 dark:bg-zinc-700'
                        )}
                      >
                        <span
                          className={cn(
                            'absolute left-[3px] top-[3px] h-4 w-4 rounded-full bg-white shadow transition-transform',
                            app.is_enabled && 'translate-x-4'
                          )}
                        />
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          disabled={Boolean(busyAppIds[app.id])}
                          onClick={() => openEditModal(app)}
                          className="nexus-card inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-medium hover:border-[var(--border-strong)] disabled:opacity-60"
                        >
                          <Pencil className="h-3 w-3" /> 编辑
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busyAppIds[app.id])}
                          onClick={() => {
                            if (window.confirm(`确认移除应用「${app.name}」吗？`)) {
                              void runAppAction(app.id, () => deleteApp(app.id));
                            }
                          }}
                          className="inline-flex h-7 items-center rounded-lg border border-red-500/20 bg-red-500/10 px-2 text-xs text-red-500 hover:bg-red-500/20 disabled:opacity-60"
                        >
                          {busyAppIds[app.id] ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit App Modal */}
      {editingApp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={() => setEditingApp(null)}
        >
          <div
            className="nexus-card max-h-[90vh] w-full max-w-[580px] overflow-y-auto rounded-[18px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <h2 className="text-[15.5px] font-semibold">
                {editingApp === 'new' ? '集成新的 Web 应用' : `编辑应用 · ${editingApp.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditingApp(null)}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveApp}>
              <div className="space-y-4 p-5">
                {editingApp !== 'new' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-2 text-[11.5px]">
                    <span className="text-[var(--text-muted)]">
                      {draft.app_type === 'html' ? (
                        <>站内托管路径</>
                      ) : (
                        <>
                          子应用鉴权标识 (<code className="font-mono">NEXUS_APP_ID</code>)
                        </>
                      )}
                    </span>
                    <code className="select-all rounded bg-[var(--surface)] px-2 py-0.5 font-mono text-[11px] text-[var(--text)]">
                      {draft.app_type === 'html' ? editingApp.url : editingApp.id}
                    </code>
                  </div>
                )}

                {/* App Type Switcher: External URL vs Hosted Single-File HTML */}
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    集成方式
                  </label>
                  <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
                    {(
                      [
                        ['url', '外部 Web 链接', '填写独立部署的 HTTPS 入口'],
                        ['html', '单文件 HTML 托管', '直接上传或粘贴单个 .html 文件'],
                      ] as const
                    ).map(([typeKey, title, desc]) => {
                      const active = draft.app_type === typeKey;
                      return (
                        <button
                          key={typeKey}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              app_type: typeKey as AppType,
                              icon:
                                typeKey === 'html' && prev.icon === 'globe'
                                  ? 'code'
                                  : prev.icon,
                            }))
                          }
                          className={cn(
                            'rounded-lg p-2 text-left transition-all',
                            active
                              ? 'nexus-card text-[var(--text)]'
                              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                          )}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold">
                            {typeKey === 'html' ? (
                              <FileCode2 className="h-3.5 w-3.5 text-indigo-500" />
                            ) : (
                              <Link2 className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                            )}
                            {title}
                          </div>
                          <div className="mt-0.5 text-[10.5px] opacity-75">{desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      应用名称 *
                    </label>
                    <input
                      required
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                      placeholder="例如：DesignKit 工具箱"
                      className="nexus-input w-full rounded-[9px] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      所属分类
                    </label>
                    <select
                      value={draft.category_id ?? ''}
                      onChange={(e) =>
                        setDraft({ ...draft, category_id: e.target.value || null })
                      }
                      className="nexus-input w-full rounded-[9px] px-3 py-2 text-sm"
                    >
                      <option value="">未分类</option>
                      {sortedCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {draft.app_type === 'html' ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-[var(--text-secondary)]">
                        单文件 HTML 内容 *（沙箱隔离运行，最大 2 MB）
                      </label>
                      {draft.html_content && (
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {(new TextEncoder().encode(draft.html_content).length / 1024).toFixed(1)}{' '}
                          KB
                        </span>
                      )}
                    </div>

                    <label
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverHtml(true);
                      }}
                      onDragLeave={() => setDragOverHtml(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverHtml(false);
                        void handleHtmlFile(e.dataTransfer.files?.[0]);
                      }}
                      className={cn(
                        'flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-4 text-center transition-colors',
                        dragOverHtml
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border-strong)] bg-[var(--bg)] hover:border-[var(--accent)]'
                      )}
                    >
                      <Upload className="h-4 w-4 text-[var(--accent)]" />
                      <div className="text-xs font-medium">
                        拖拽 <code className="font-mono">.html</code> 文件到此处，或点击选择文件
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        也支持直接在下方文本框粘贴完整 HTML 源码
                      </div>
                      <input
                        type="file"
                        accept=".html,.htm,text/html"
                        className="hidden"
                        onChange={(e) => {
                          void handleHtmlFile(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <div className="relative">
                      <textarea
                        required
                        rows={7}
                        value={draft.html_content ?? ''}
                        onChange={(e) => setDraft({ ...draft, html_content: e.target.value })}
                        placeholder="<!DOCTYPE html><html>...</html>"
                        className="nexus-input w-full rounded-[9px] p-3 font-mono text-xs leading-relaxed"
                      />
                      {loadingHtml && (
                        <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-[9px] bg-[var(--surface)]/80 text-xs text-[var(--text-muted)] backdrop-blur-[1px]">
                          <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
                          <span>加载已保存的 HTML 源码...</span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      入口 URL *（同主域自动共享 Supabase 登录 Cookie）
                    </label>
                    <input
                      required
                      type="url"
                      value={draft.url}
                      onChange={(e) => setDraft({ ...draft, url: e.target.value })}
                      placeholder="https://subapp.yourdomain.com"
                      className="nexus-input w-full rounded-[9px] px-3 py-2 font-mono text-sm"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    应用简介
                  </label>
                  <input
                    value={draft.description}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    placeholder="一句话描述该应用的用途"
                    className="nexus-input w-full rounded-[9px] px-3 py-2 text-sm"
                  />
                </div>

                {/* Access Scope & Member Authorization */}
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-3.5">
                  <label className="mb-2 block text-xs font-semibold text-[var(--text)]">
                    访问权限控制
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['restricted', '仅指定用户可访问', '除管理员外需勾选授权'],
                        ['all', '全员可访问', '所有已登录成员可见'],
                      ] as const
                    ).map(([scopeKey, title, desc]) => {
                      const active = draft.access_scope === scopeKey;
                      return (
                        <button
                          key={scopeKey}
                          type="button"
                          onClick={() =>
                            setDraft({ ...draft, access_scope: scopeKey as AccessScope })
                          }
                          className={cn(
                            'rounded-xl border p-2.5 text-left transition-all',
                            active
                              ? 'border-[var(--accent)] bg-[var(--surface)] shadow-sm'
                              : 'border-[var(--border)] bg-transparent opacity-75 hover:opacity-100'
                          )}
                        >
                          <div className="flex items-center gap-1.5 text-xs font-semibold">
                            {scopeKey === 'all' ? (
                              <Globe className="h-3.5 w-3.5 text-emerald-500" />
                            ) : (
                              <Lock className="h-3.5 w-3.5 text-amber-500" />
                            )}
                            {title}
                          </div>
                          <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                            {desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {draft.access_scope === 'restricted' && (
                    <div className="mt-3 border-t border-[var(--border)] pt-3">
                      <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                        <span>勾选授权成员（管理员默认拥有全部权限）</span>
                        <span>已选 {(draft.allowed_user_ids ?? []).length} 人</span>
                      </div>
                      {regularMembers.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-[var(--border)] px-3 py-2 text-xs text-[var(--text-muted)]">
                          当前暂无普通成员账号，新用户注册后可在「成员与权限」中随时授权。
                        </div>
                      ) : (
                        <div className="max-h-36 space-y-1.5 overflow-y-auto">
                          {regularMembers.map((member) => {
                            const checked = (draft.allowed_user_ids ?? []).includes(member.id);
                            return (
                              <label
                                key={member.id}
                                className="flex cursor-pointer items-center justify-between rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs"
                              >
                                <span className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleAllowedUser(member.id)}
                                  />
                                  <span className="font-medium">{member.display_name}</span>
                                  <span className="text-[11px] text-[var(--text-muted)]">
                                    {member.email}
                                  </span>
                                </span>
                                {checked && (
                                  <span className="text-[10.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                                    已授权
                                  </span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                    缎面图标与品牌色
                  </label>
                  <div className="mb-2.5 flex flex-wrap gap-1.5">
                    {APP_ICON_KEYS.map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setDraft({ ...draft, icon: k })}
                        className={cn(
                          'flex h-9 w-9 items-center justify-center rounded-[10px] border transition-all',
                          draft.icon === k
                            ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-secondary)]'
                        )}
                      >
                        <AppGlyph name={k} className="h-4 w-4" />
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {ACCENT_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDraft({ ...draft, accent_color: c })}
                        style={{ background: getIconGradient(c) }}
                        className={cn(
                          'h-6 w-6 rounded-full transition-transform',
                          draft.accent_color === c &&
                            'scale-110 ring-2 ring-[var(--text)] ring-offset-2 ring-offset-[var(--surface)]'
                        )}
                      />
                    ))}
                  </div>
                </div>

                {draft.app_type !== 'html' && (
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                      统一权鉴模式
                    </label>
                    <select
                      value={draft.auth_mode}
                      onChange={(e) =>
                        setDraft({ ...draft, auth_mode: e.target.value as AuthMode })
                      }
                      className="nexus-input w-full rounded-[9px] px-3 py-2 text-sm"
                    >
                      {Object.entries(AUTH_MODE_META).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[var(--text-secondary)]">
                    生效平台与 Android 原生 WebView 选项
                  </label>
                  <div className="flex flex-wrap gap-4 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2.5 text-xs">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={draft.platforms.includes('web')}
                        onChange={() => togglePlatform('web')}
                      />
                      Web 端显示
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={draft.platforms.includes('android')}
                        onChange={() => togglePlatform('android')}
                      />
                      Android 端显示
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={draft.android_config.show_toolbar}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            android_config: {
                              ...draft.android_config,
                              show_toolbar: e.target.checked,
                            },
                          })
                        }
                      />
                      显示 Android 原生顶栏
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={draft.android_config.enable_js_bridge}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            android_config: {
                              ...draft.android_config,
                              enable_js_bridge: e.target.checked,
                            },
                          })
                        }
                      />
                      启用 JS Bridge
                    </label>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[var(--border)] bg-[var(--bg-subtle)] px-5 py-3.5">
                <button
                  type="button"
                  disabled={savingApp}
                  onClick={() => setEditingApp(null)}
                  className="nexus-card h-9 rounded-[9px] px-4 text-xs font-medium disabled:opacity-60"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={savingApp || loadingHtml}
                  className="nexus-btn-primary inline-flex h-9 items-center gap-1.5 rounded-[9px] px-4 text-xs font-semibold disabled:opacity-60"
                >
                  {savingApp && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {savingApp ? '保存中...' : editingApp === 'new' ? '确认集成' : '保存更改'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Manager Slide-over Drawer */}
      {catDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-sm"
          onClick={() => setCatDrawerOpen(false)}
        >
          <div
            className="nexus-card flex h-full w-full max-w-md flex-col rounded-l-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div>
                <h2 className="text-[15.5px] font-semibold">首页分类管理</h2>
                <p className="text-xs text-[var(--text-muted)]">
                  调整顺序将实时决定 Web 与 Android 首页分类栏排序
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCatDrawerOpen(false)}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleAddCategory}
              className="flex gap-2 border-b border-[var(--border)] p-4"
            >
              <input
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="输入新分类名称（如：设计工具）"
                className="nexus-input flex-1 rounded-[9px] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={addingCat}
                className="nexus-btn-primary inline-flex items-center gap-1.5 rounded-[9px] px-3.5 text-xs font-semibold disabled:opacity-60"
              >
                {addingCat && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {addingCat ? '添加中' : '添加'}
              </button>
            </form>

            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {sortedCategories.map((cat, idx) => {
                const count = apps.filter((a) => a.category_id === cat.id).length;
                const isRenaming = renamingId === cat.id;

                return (
                  <div
                    key={cat.id}
                    className="nexus-card flex items-center gap-2 rounded-xl px-3 py-2.5"
                  >
                    <div className="flex flex-col">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveCategory(idx, -1)}
                        className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-30"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === sortedCategories.length - 1}
                        onClick={() => handleMoveCategory(idx, 1)}
                        className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-30"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="min-w-0 flex-1">
                      {isRenaming ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            await renameCategory(cat.id, renamingText);
                            setRenamingId(null);
                          }}
                          className="flex gap-1.5"
                        >
                          <input
                            autoFocus
                            value={renamingText}
                            onChange={(e) => setRenamingText(e.target.value)}
                            className="nexus-input flex-1 rounded-md px-2 py-1 text-xs"
                          />
                          <button
                            type="submit"
                            className="nexus-btn-primary rounded-md px-2 text-xs"
                          >
                            保存
                          </button>
                        </form>
                      ) : (
                        <>
                          <div className="truncate text-sm font-semibold">{cat.name}</div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            关联 {count} 个应用
                          </div>
                        </>
                      )}
                    </div>

                    {!isRenaming && (
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(cat.id);
                            setRenamingText(cat.name);
                          }}
                          className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `删除分类「${cat.name}」后，该分类下的应用将保留并归入“全部”，确认删除？`
                              )
                            ) {
                              void deleteCategory(cat.id);
                            }
                          }}
                          className="rounded-lg p-1.5 text-red-500 hover:bg-red-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
