'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { slugify } from '@/lib/utils';
import type {
  AccessScope,
  AppCategory,
  AppPermission,
  AppType,
  IntegratedApp,
  MemberSummary,
  Profile,
  UserDevice,
  UserPreferences,
  UserRole,
  WorkspaceBootstrapData,
} from '@/types/database';

export interface AppDraftInput {
  name: string;
  url: string;
  description: string;
  category_id: string | null;
  icon: string;
  accent_color: string;
  auth_mode: IntegratedApp['auth_mode'];
  access_scope: AccessScope;
  app_type: AppType;
  html_content?: string | null;
  allowed_user_ids?: string[];
  platforms: IntegratedApp['platforms'];
  android_config: IntegratedApp['android_config'];
  web_config: IntegratedApp['web_config'];
}

export type AppUpdatePatch = Partial<IntegratedApp> & {
  allowed_user_ids?: string[];
};

interface WorkspaceContextValue {
  isDemoMode: boolean;
  rootDomain: string;
  profile: Profile;
  isAdmin: boolean;
  isOwner: boolean;
  categories: AppCategory[];
  apps: IntegratedApp[];
  accessibleApps: IntegratedApp[];
  devices: UserDevice[];
  members: MemberSummary[];
  permissions: AppPermission[];
  isSyncing: boolean;
  toastMessage: string | null;
  notify: (msg: string) => void;
  switchDemoPersona: (memberId: string) => void;
  createApp: (draft: AppDraftInput) => Promise<void>;
  updateApp: (id: string, patch: AppUpdatePatch) => Promise<void>;
  getAppHtmlContent: (id: string) => Promise<string>;
  deleteApp: (id: string) => Promise<void>;
  createCategory: (name: string) => Promise<AppCategory | null>;
  renameCategory: (id: string, name: string) => Promise<void>;
  reorderCategories: (orderedIds: string[]) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  updateProfile: (patch: {
    display_name?: string;
    bio?: string;
    preferences?: UserPreferences;
  }) => Promise<void>;
  updateMemberRole: (memberId: string, role: UserRole) => Promise<void>;
  setAppPermissions: (
    appId: string,
    userIds: string[],
    accessScope?: AccessScope
  ) => Promise<void>;
  setUserPermissions: (userId: string, appIds: string[]) => Promise<void>;
  revokeDevice: (id: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  initialData,
  children,
}: {
  initialData: WorkspaceBootstrapData;
  children: React.ReactNode;
}) {
  const [profile, setProfile] = useState<Profile>(initialData.profile);
  const [demoPersonaId, setDemoPersonaId] = useState<string>(initialData.profile.id);
  const [categories, setCategories] = useState<AppCategory[]>(initialData.categories);
  const [apps, setApps] = useState<IntegratedApp[]>(initialData.apps);
  const [devices, setDevices] = useState<UserDevice[]>(initialData.devices);
  const [members, setMembers] = useState<MemberSummary[]>(initialData.members ?? []);
  const [permissions, setPermissions] = useState<AppPermission[]>(initialData.permissions ?? []);
  const [pendingCount, setPendingCount] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const isSyncing = pendingCount > 0;
  const runSync = async <T,>(fn: () => Promise<T>): Promise<T> => {
    setPendingCount((c) => c + 1);
    try {
      return await fn();
    } finally {
      setPendingCount((c) => Math.max(0, c - 1));
    }
  };

  useEffect(() => {
    setProfile(initialData.profile);
    setDemoPersonaId(initialData.profile.id);
    setCategories(initialData.categories);
    setApps(initialData.apps);
    setDevices(initialData.devices);
    setMembers(initialData.members ?? []);
    setPermissions(initialData.permissions ?? []);
  }, [initialData]);

  const notify = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  // In Demo Mode, allow switching between owner & member personas to preview RBAC live
  const activeProfile = useMemo<Profile>(() => {
    if (!initialData.isDemoMode || demoPersonaId === profile.id) {
      return profile;
    }
    const target = members.find((m) => m.id === demoPersonaId);
    if (!target) return profile;
    return {
      ...profile,
      id: target.id,
      email: target.email,
      display_name: target.display_name,
      bio: target.bio,
      avatar_url: target.avatar_url,
      role: target.role,
    };
  }, [initialData.isDemoMode, demoPersonaId, profile, members]);

  const isAdmin = activeProfile.role === 'owner' || activeProfile.role === 'admin';
  const isOwner = activeProfile.role === 'owner';

  const accessibleApps = useMemo(() => {
    if (isAdmin) {
      return apps.filter((a) => a.is_enabled);
    }
    // In production mode, PostgreSQL RLS has already filtered apps to authorized rows.
    // In demo mode, filter client-side using access_scope + permissions.
    if (!initialData.isDemoMode) {
      return apps.filter((a) => a.is_enabled);
    }
    const grantedAppIds = new Set(
      permissions.filter((p) => p.user_id === activeProfile.id).map((p) => p.app_id)
    );
    return apps.filter(
      (a) => a.is_enabled && (a.access_scope === 'all' || grantedAppIds.has(a.id))
    );
  }, [apps, isAdmin, initialData.isDemoMode, permissions, activeProfile.id]);

  const switchDemoPersona = (memberId: string) => {
    if (!initialData.isDemoMode) return;
    setDemoPersonaId(memberId);
    const target = members.find((m) => m.id === memberId);
    if (target) {
      notify(
        `已切换演示视角：${target.display_name}（${
          target.role === 'member' ? '普通成员' : target.role === 'admin' ? '管理员' : '超级管理员'
        }）`
      );
    }
  };

  const createApp = (draft: AppDraftInput) =>
    runSync(async () => {
      if (!isAdmin) {
        notify('权限不足：仅管理员可添加应用');
        return;
      }

      if (initialData.isDemoMode) {
        const now = new Date().toISOString();
        const { allowed_user_ids = [], ...appFields } = draft;
        const newAppId = `app-${Date.now()}`;
        const slug = slugify(draft.name);
        const newApp: IntegratedApp = {
          id: newAppId,
          owner_id: activeProfile.id,
          slug,
          ...appFields,
          url: draft.app_type === 'html' ? `/hosted/${slug}` : draft.url,
          is_pinned: false,
          is_enabled: true,
          sort_order: 0,
          last_accessed_at: null,
          created_at: now,
          updated_at: now,
        };
        setApps((prev) => [newApp, ...prev]);
        if (draft.access_scope === 'restricted' && allowed_user_ids.length > 0) {
          setPermissions((prev) => [
            ...allowed_user_ids.map((uid) => ({
              id: `perm-${Date.now()}-${uid}`,
              app_id: newAppId,
              user_id: uid,
              granted_by: activeProfile.id,
              created_at: now,
            })),
            ...prev,
          ]);
        }
        notify(`已集成「${draft.name}」（演示模式）`);
        return;
      }

      const res = await fetch('/api/apps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || '创建应用失败');
        return;
      }
      setApps((prev) => [json.app, ...prev]);
      if (Array.isArray(json.permissions) && json.permissions.length > 0) {
        setPermissions((prev) => [...json.permissions, ...prev]);
      }
      notify(`已成功集成「${draft.name}」`);
    });

  const updateApp = (id: string, patch: AppUpdatePatch) =>
    runSync(async () => {
      if (!isAdmin) {
        notify('权限不足：仅管理员可修改应用配置');
        return;
      }

      const { allowed_user_ids, ...appPatch } = patch;
      setApps((prev) => prev.map((a) => (a.id === id ? { ...a, ...appPatch } : a)));

      if (initialData.isDemoMode) {
        if (Array.isArray(allowed_user_ids)) {
          const now = new Date().toISOString();
          setPermissions((prev) => [
            ...prev.filter((p) => p.app_id !== id),
            ...allowed_user_ids.map((uid) => ({
              id: `perm-${Date.now()}-${uid}`,
              app_id: id,
              user_id: uid,
              granted_by: activeProfile.id,
              created_at: now,
            })),
          ]);
        }
        notify('应用配置已更新（演示模式）');
        return;
      }

      const res = await fetch(`/api/apps/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || '更新失败');
        return;
      }
      setApps((prev) => prev.map((a) => (a.id === id ? json.app : a)));
      if (Array.isArray(json.permissions)) {
        setPermissions(json.permissions);
      }
      notify('应用配置已同步至 Supabase');
    });

  const getAppHtmlContent = (id: string): Promise<string> =>
    runSync(async () => {
      if (initialData.isDemoMode) {
        return apps.find((a) => a.id === id)?.html_content ?? '';
      }
      const res = await fetch(`/api/apps/${id}`);
      if (!res.ok) return '';
      const json = await res.json();
      return typeof json.app?.html_content === 'string' ? json.app.html_content : '';
    });

  const deleteApp = (id: string) =>
    runSync(async () => {
      if (!isAdmin) {
        notify('权限不足：仅管理员可删除应用');
        return;
      }

      const target = apps.find((a) => a.id === id);
      setApps((prev) => prev.filter((a) => a.id !== id));
      setPermissions((prev) => prev.filter((p) => p.app_id !== id));

      if (initialData.isDemoMode) {
        notify(`已移除「${target?.name ?? '应用'}」（演示模式）`);
        return;
      }

      const res = await fetch(`/api/apps/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        notify(json.error || '移除失败');
        return;
      }
      notify(`已移除「${target?.name ?? '应用'}」`);
    });

  const createCategory = (name: string): Promise<AppCategory | null> =>
    runSync(async () => {
      if (!isAdmin) {
        notify('权限不足：仅管理员可管理分类');
        return null;
      }

      const trimmed = name.trim();
      if (!trimmed) return null;

      if (initialData.isDemoMode) {
        const now = new Date().toISOString();
        const maxOrder = categories.reduce((m, c) => Math.max(m, c.sort_order), 0);
        const created: AppCategory = {
          id: `cat-${Date.now()}`,
          owner_id: activeProfile.id,
          name: trimmed,
          slug: slugify(trimmed),
          sort_order: maxOrder + 10,
          created_at: now,
          updated_at: now,
        };
        setCategories((prev) => [...prev, created]);
        notify(`已新建分类「${trimmed}」`);
        return created;
      }

      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || '创建分类失败');
        return null;
      }
      setCategories((prev) => [...prev, json.category]);
      notify(`已新建分类「${trimmed}」`);
      return json.category;
    });

  const renameCategory = (id: string, name: string) =>
    runSync(async () => {
      if (!isAdmin) return;
      const trimmed = name.trim();
      if (!trimmed) return;
      setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, name: trimmed } : c)));

      if (initialData.isDemoMode) {
        notify(`分类已重命名为「${trimmed}」`);
        return;
      }

      const res = await fetch(`/api/categories/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      });
      if (res.ok) notify(`分类已重命名为「${trimmed}」`);
    });

  const reorderCategories = (orderedIds: string[]) =>
    runSync(async () => {
      if (!isAdmin) return;
      setCategories((prev) => {
        const map = new Map(prev.map((c) => [c.id, c]));
        return orderedIds
          .map((id, idx) => {
            const item = map.get(id);
            return item ? { ...item, sort_order: (idx + 1) * 10 } : null;
          })
          .filter((x): x is AppCategory => Boolean(x));
      });

      if (initialData.isDemoMode) {
        notify('首页分类顺序已更新');
        return;
      }

      await fetch('/api/categories', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds }),
      });
      notify('首页分类顺序已同步');
    });

  const deleteCategory = (id: string) =>
    runSync(async () => {
      if (!isAdmin) return;
      const target = categories.find((c) => c.id === id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
      setApps((prev) =>
        prev.map((a) => (a.category_id === id ? { ...a, category_id: null } : a))
      );

      if (initialData.isDemoMode) {
        notify(`已删除分类「${target?.name ?? ''}」，关联应用已保留`);
        return;
      }

      const res = await fetch(`/api/categories/${id}`, { method: 'DELETE' });
      if (res.ok) notify(`已删除分类「${target?.name ?? ''}」`);
    });

  const updateProfile = (patch: {
    display_name?: string;
    bio?: string;
    preferences?: UserPreferences;
  }) =>
    runSync(async () => {
      setProfile((prev) => ({
        ...prev,
        ...patch,
        preferences: patch.preferences ?? prev.preferences,
      }));

      if (initialData.isDemoMode) {
        notify('账户设置已保存（演示模式）');
        return;
      }

      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (res.ok) notify('账户设置已同步至 Supabase');
    });

  const updateMemberRole = (memberId: string, role: UserRole) =>
    runSync(async () => {
      if (!isAdmin) {
        notify('权限不足：仅管理员可修改成员角色');
        return;
      }

      if (initialData.isDemoMode) {
        setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, role } : m)));
        notify('成员角色已更新（演示模式）');
        return;
      }

      const res = await fetch(`/api/admin/members/${memberId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || '更新成员角色失败');
        return;
      }
      setMembers((prev) => prev.map((m) => (m.id === memberId ? json.member : m)));
      notify('成员角色已同步至 Supabase');
    });

  const setAppPermissions = (
    appId: string,
    userIds: string[],
    accessScope?: AccessScope
  ) =>
    runSync(async () => {
      if (!isAdmin) {
        notify('权限不足：仅管理员可控制应用访问权限');
        return;
      }

      if (accessScope) {
        setApps((prev) =>
          prev.map((a) => (a.id === appId ? { ...a, access_scope: accessScope } : a))
        );
      }

      if (initialData.isDemoMode) {
        const now = new Date().toISOString();
        setPermissions((prev) => [
          ...prev.filter((p) => p.app_id !== appId),
          ...userIds.map((uid) => ({
            id: `perm-${Date.now()}-${uid}`,
            app_id: appId,
            user_id: uid,
            granted_by: activeProfile.id,
            created_at: now,
          })),
        ]);
        notify('应用访问权限已更新（演示模式）');
        return;
      }

      const res = await fetch('/api/admin/permissions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app_id: appId,
          user_ids: userIds,
          ...(accessScope ? { access_scope: accessScope } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || '更新应用权限失败');
        return;
      }
      if (Array.isArray(json.permissions)) {
        setPermissions(json.permissions);
      }
      notify('应用访问权限已同步');
    });

  const setUserPermissions = (userId: string, appIds: string[]) =>
    runSync(async () => {
      if (!isAdmin) {
        notify('权限不足：仅管理员可分配用户权限');
        return;
      }

      if (initialData.isDemoMode) {
        const now = new Date().toISOString();
        setPermissions((prev) => [
          ...prev.filter((p) => p.user_id !== userId),
          ...appIds.map((aid) => ({
            id: `perm-${Date.now()}-${aid}`,
            app_id: aid,
            user_id: userId,
            granted_by: activeProfile.id,
            created_at: now,
          })),
        ]);
        notify('成员应用授权已更新（演示模式）');
        return;
      }

      const res = await fetch('/api/admin/permissions', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          app_ids: appIds,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notify(json.error || '更新成员授权失败');
        return;
      }
      if (Array.isArray(json.permissions)) {
        setPermissions(json.permissions);
      }
      notify('成员应用授权已同步');
    });

  const revokeDevice = (id: string) => {
    setDevices((prev) => prev.filter((d) => d.id !== id));
    notify('已下线该设备会话');
  };

  return (
    <WorkspaceContext.Provider
      value={{
        isDemoMode: initialData.isDemoMode,
        rootDomain: initialData.rootDomain,
        profile: activeProfile,
        isAdmin,
        isOwner,
        categories,
        apps,
        accessibleApps,
        devices,
        members,
        permissions,
        isSyncing,
        toastMessage,
        notify,
        switchDemoPersona,
        createApp,
        updateApp,
        getAppHtmlContent,
        deleteApp,
        createCategory,
        renameCategory,
        reorderCategories,
        deleteCategory,
        updateProfile,
        updateMemberRole,
        setAppPermissions,
        setUserPermissions,
        revokeDevice,
      }}
    >
      {children}
      {toastMessage && (
        <div className="nexus-btn-primary fixed bottom-6 right-6 z-50 rounded-xl px-4 py-2.5 text-[13px] font-medium shadow-2xl">
          {toastMessage}
        </div>
      )}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
