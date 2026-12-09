import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { AccessScope, AuthMode, UserRole } from '@/types/database';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getHost(url: string): string {
  if (url.startsWith('/hosted/')) {
    return '站内单文件托管';
  }
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export const APP_LIST_COLUMNS =
  'id, owner_id, category_id, name, slug, description, url, icon, accent_color, auth_mode, access_scope, app_type, platforms, web_config, android_config, is_pinned, is_enabled, sort_order, last_accessed_at, created_at, updated_at';

export const MAX_HTML_CONTENT_BYTES = 2 * 1024 * 1024; // 2 MB

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `item-${Date.now().toString(36)}`;
}

export function getInitials(name: string, email?: string): string {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export const ICON_GRADIENTS: Record<string, string> = {
  '#4f46e5': 'linear-gradient(145deg, #6366f1 0%, #4338ca 100%)',
  '#7c3aed': 'linear-gradient(145deg, #8b5cf6 0%, #6d28d9 100%)',
  '#0284c7': 'linear-gradient(145deg, #38bdf8 0%, #0369a1 100%)',
  '#059669': 'linear-gradient(145deg, #34d399 0%, #047857 100%)',
  '#0d9488': 'linear-gradient(145deg, #2dd4bf 0%, #0f766e 100%)',
  '#ea580c': 'linear-gradient(145deg, #fb923c 0%, #c2410c 100%)',
  '#e11d48': 'linear-gradient(145deg, #fb7185 0%, #be123c 100%)',
  '#3f3f46': 'linear-gradient(145deg, #52525b 0%, #27272a 100%)',
};

export const ACCENT_COLORS = Object.keys(ICON_GRADIENTS);

export function getIconGradient(color: string): string {
  return ICON_GRADIENTS[color] || `linear-gradient(145deg, ${color} 0%, ${color}dd 100%)`;
}

export const AUTH_MODE_META: Record<
  AuthMode,
  { label: string; short: string; desc: string; color: string }
> = {
  same_domain_cookie: {
    label: '同域 Cookie 共享',
    short: '同域免登',
    desc: '自动共享主域名下的 Supabase Auth 会话，零跳转免登',
    color: '#6366f1',
  },
  webview_bridge: {
    label: '同域 Cookie + Bridge',
    short: 'Cookie + Bridge',
    desc: '同域免登并向 Android 原生 WebView 注入 window.NexusBridge 能力',
    color: '#10b981',
  },
  none: {
    label: '外部独立登录',
    short: '独立会话',
    desc: '外部第三方或内网应用，仅提供统一入口与原生 WebView 容器',
    color: '#71717a',
  },
};

export const ROLE_META: Record<
  UserRole,
  { label: string; short: string; color: string; desc: string }
> = {
  owner: {
    label: '超级管理员',
    short: 'Owner',
    color: '#7c3aed',
    desc: '拥有全部应用访问、应用管理与成员角色控制权',
  },
  admin: {
    label: '管理员',
    short: 'Admin',
    color: '#4f46e5',
    desc: '可添加/编辑应用、管理分类与分配成员应用权限',
  },
  member: {
    label: '普通成员',
    short: 'Member',
    color: '#71717a',
    desc: '仅可访问全员公开及被管理员授权的应用',
  },
};

export const ACCESS_SCOPE_META: Record<
  AccessScope,
  { label: string; short: string; desc: string; color: string }
> = {
  all: {
    label: '全员可访问',
    short: '全员可见',
    desc: '所有已登录成员均可看到并进入该应用',
    color: '#10b981',
  },
  restricted: {
    label: '仅指定用户可访问',
    short: '仅授权可见',
    desc: '除管理员外，仅被明确勾选授权的成员可见并进入',
    color: '#f59e0b',
  },
};
