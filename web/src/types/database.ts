export type AuthMode = 'same_domain_cookie' | 'webview_bridge' | 'none';
export type AppType = 'url' | 'html';
export type AccessScope = 'all' | 'restricted';
export type UserRole = 'owner' | 'admin' | 'member';
export type Platform = 'web' | 'android';
export type ThemeMode = 'light' | 'dark' | 'system';
export type WebOpenMode = 'new_tab' | 'same_tab';

export interface UserPreferences {
  theme: ThemeMode;
  locale: string;
  web_open_mode: WebOpenMode;
  biometric_enabled: boolean;
}

export interface Profile {
  id: string;
  email: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  role: UserRole;
  preferences: UserPreferences;
  created_at: string;
  updated_at: string;
}

export interface MemberSummary {
  id: string;
  email: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  role: UserRole;
  created_at: string;
}

export interface AppPermission {
  id: string;
  app_id: string;
  user_id: string;
  granted_by: string | null;
  created_at: string;
}

export interface AppCategory {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface WebAppConfig {
  open_mode: WebOpenMode;
}

export interface AndroidAppConfig {
  show_toolbar: boolean;
  pull_to_refresh: boolean;
  enable_js_bridge: boolean;
  custom_ua: string | null;
}

export interface IntegratedApp {
  id: string;
  owner_id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string;
  url: string;
  icon: string;
  accent_color: string;
  auth_mode: AuthMode;
  access_scope: AccessScope;
  app_type: AppType;
  html_content?: string | null;
  platforms: Platform[];
  web_config: WebAppConfig;
  android_config: AndroidAppConfig;
  is_pinned: boolean;
  is_enabled: boolean;
  sort_order: number;
  last_accessed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserDevice {
  id: string;
  owner_id: string;
  platform: Platform;
  device_name: string;
  os_version: string | null;
  ip_address: string | null;
  location: string | null;
  last_active_at: string;
  revoked_at: string | null;
  created_at: string;
}

export interface WorkspaceBootstrapData {
  isDemoMode: boolean;
  rootDomain: string;
  profile: Profile;
  categories: AppCategory[];
  apps: IntegratedApp[];
  devices: UserDevice[];
  members: MemberSummary[];
  permissions: AppPermission[];
}
