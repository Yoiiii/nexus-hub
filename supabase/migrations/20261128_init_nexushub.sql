-- ============================================================================
-- NexusHub — Supabase PostgreSQL Initial Schema & RLS Migration
-- Architecture: Next.js (App Router) + Supabase (Same-Domain Cookie Auth)
--               + Android Native Shell (Kotlin + Jetpack Compose + WebView)
-- ============================================================================

-- Enable pgcrypto for gen_random_uuid()
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- Utility: Auto-update updated_at column
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. Profiles (1:1 with auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  bio text not null default '',
  avatar_url text,
  role text not null default 'owner' check (role in ('owner', 'admin', 'member')),
  preferences jsonb not null default '{
    "theme": "system",
    "locale": "zh-CN",
    "web_open_mode": "new_tab",
    "biometric_enabled": true
  }'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 2. App Categories (controls homepage category pills & ordering)
-- ----------------------------------------------------------------------------
create table if not exists public.app_categories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, slug)
);

create index if not exists idx_app_categories_owner_sort
  on public.app_categories (owner_id, sort_order, created_at);

drop trigger if exists trg_app_categories_updated_at on public.app_categories;
create trigger trg_app_categories_updated_at
  before update on public.app_categories
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Integrated Web Apps Registry
-- ----------------------------------------------------------------------------
create table if not exists public.integrated_apps (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.app_categories(id) on delete set null,
  name text not null,
  slug text not null,
  description text not null default '',
  url text not null,
  icon text not null default 'globe',
  accent_color text not null default '#4f46e5',

  -- Unified Auth Handoff Mode (Same-Domain Cookie as primary default)
  auth_mode text not null default 'same_domain_cookie'
    check (auth_mode in ('same_domain_cookie', 'webview_bridge', 'none')),

  -- Dual-Platform Visibility & Behavior Config
  platforms text[] not null default '{web,android}',
  web_config jsonb not null default '{"open_mode": "new_tab"}'::jsonb,
  android_config jsonb not null default '{
    "show_toolbar": true,
    "pull_to_refresh": true,
    "enable_js_bridge": false,
    "custom_ua": null
  }'::jsonb,

  -- Status & Ordering
  is_pinned boolean not null default false,
  is_enabled boolean not null default true,
  sort_order int not null default 0,
  last_accessed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, slug)
);

create index if not exists idx_integrated_apps_owner_enabled
  on public.integrated_apps (owner_id, is_enabled, is_pinned desc, sort_order asc);

create index if not exists idx_integrated_apps_category
  on public.integrated_apps (category_id);

drop trigger if exists trg_integrated_apps_updated_at on public.integrated_apps;
create trigger trg_integrated_apps_updated_at
  before update on public.integrated_apps
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 4. User Devices / Active Sessions Metadata (Web + Android Shell)
-- ----------------------------------------------------------------------------
create table if not exists public.user_devices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('web', 'android')),
  device_name text not null,
  os_version text,
  ip_address text,
  location text,
  last_active_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_devices_owner_active
  on public.user_devices (owner_id, revoked_at, last_active_at desc);

-- ----------------------------------------------------------------------------
-- 5. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.app_categories enable row level security;
alter table public.integrated_apps enable row level security;
alter table public.user_devices enable row level security;

-- Profiles policies
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Categories policies
drop policy if exists "categories_all_own" on public.app_categories;
create policy "categories_all_own" on public.app_categories
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Integrated apps policies
drop policy if exists "apps_all_own" on public.integrated_apps;
create policy "apps_all_own" on public.integrated_apps
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- User devices policies
drop policy if exists "devices_all_own" on public.user_devices;
create policy "devices_all_own" on public.user_devices
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- ----------------------------------------------------------------------------
-- 6. New User Signup Trigger: Auto-create profile & starter categories
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    new.raw_user_meta_data ->> 'display_name',
    new.raw_user_meta_data ->> 'full_name',
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    v_name,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  -- Seed starter categories for immediate usability
  insert into public.app_categories (owner_id, name, slug, sort_order)
  values
    (new.id, '效率工具', 'productivity', 10),
    (new.id, 'AI 工具', 'ai', 20),
    (new.id, '数据看板', 'analytics', 30),
    (new.id, '运维监控', 'ops', 40),
    (new.id, '个人工具', 'personal', 50)
  on conflict (owner_id, slug) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
