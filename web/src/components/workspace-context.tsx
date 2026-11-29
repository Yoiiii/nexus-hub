'use client';

import React, { createContext, useContext, useState } from 'react';
import { slugify } from '@/lib/utils';
import type {
  AppCategory,
  IntegratedApp,
  Profile,
  UserDevice,
  UserPreferences,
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
  platforms: IntegratedApp['platforms'];
  android_config: IntegratedApp['android_config'];
  web_config: IntegratedApp['web_config'];
}

interface WorkspaceContextValue {
  isDemoMode: boolean;
  rootDomain: string;
  profile: Profile;
  categories: AppCategory[];
  apps: IntegratedApp[];
  devices: UserDevice[];
  toastMessage: string | null;
  notify: (msg: string) => void;
  createApp: (draft: AppDraftInput) => Promise<void>;
  updateApp: (id: string, patch: Partial<IntegratedApp>) => Promise<void>;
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
  const [categories, setCategories] = useState<AppCategory[]>(initialData.categories);
  const [apps, setApps] = useState<IntegratedApp[]>(initialData.apps);
  const [devices, setDevices] = useState<UserDevice[]>(initialData.devices);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const createApp = async (draft: AppDraftInput) => {
    if (initialData.isDemoMode) {
      const now = new Date().toISOString();
      const newApp: IntegratedApp = {
        id: `app-${Date.now()}`,
        owner_id: profile.id,
        slug: slugify(draft.name),
        ...draft,
        is_pinned: false,
        is_enabled: true,
        sort_order: 0,
        last_accessed_at: null,
        created_at: now,
        updated_at: now,
      };
      setApps((prev) => [newApp, ...prev]);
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
    notify(`已成功集成「${draft.name}」`);
  };

  const updateApp = async (id: string, patch: Partial<IntegratedApp>) => {
    setApps((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));

    if (initialData.isDemoMode) {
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
    notify('应用配置已同步至 Supabase');
  };

  const deleteApp = async (id: string) => {
    const target = apps.find((a) => a.id === id);
    setApps((prev) => prev.filter((a) => a.id !== id));

    if (initialData.isDemoMode) {
      notify(`已移除「${target?.name ?? '应用'}」（演示模式）`);
      return;
    }

    const res = await fetch(`/api/apps/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      notify('移除失败');
      return;
    }
    notify(`已移除「${target?.name ?? '应用'}」`);
  };

  const createCategory = async (name: string): Promise<AppCategory | null> => {
    const trimmed = name.trim();
    if (!trimmed) return null;

    if (initialData.isDemoMode) {
      const now = new Date().toISOString();
      const maxOrder = categories.reduce((m, c) => Math.max(m, c.sort_order), 0);
      const created: AppCategory = {
        id: `cat-${Date.now()}`,
        owner_id: profile.id,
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
  };

  const renameCategory = async (id: string, name: string) => {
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
  };

  const reorderCategories = async (orderedIds: string[]) => {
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
  };

  const deleteCategory = async (id: string) => {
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
  };

  const updateProfile = async (patch: {
    display_name?: string;
    bio?: string;
    preferences?: UserPreferences;
  }) => {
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
  };

  const revokeDevice = (id: string) => {
    setDevices((prev) => prev.filter((d) => d.id !== id));
    notify('已下线该设备会话');
  };

  return (
    <WorkspaceContext.Provider
      value={{
        isDemoMode: initialData.isDemoMode,
        rootDomain: initialData.rootDomain,
        profile,
        categories,
        apps,
        devices,
        toastMessage,
        notify,
        createApp,
        updateApp,
        deleteApp,
        createCategory,
        renameCategory,
        reorderCategories,
        deleteCategory,
        updateProfile,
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
