-- ============================================================================
-- NexusHub — RBAC Admin & App-Level Permissions Migration
-- Roles: owner / admin (full app & permission management) | member (authorized apps only)
-- Access Scopes: 'all' (all signed-in users) | 'restricted' (admins + granted users)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extend profiles with email for admin user directory
-- ----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists email text not null default '';

-- Backfill existing profile emails from auth.users
update public.profiles p
set email = coalesce(u.email, '')
from auth.users u
where p.id = u.id
  and (p.email = '' or p.email is distinct from coalesce(u.email, ''));

-- Default new profiles to 'member' at table level (trigger promotes first user to 'owner')
alter table public.profiles
  alter column role set default 'member';

-- ----------------------------------------------------------------------------
-- 2. Extend integrated_apps with access_scope ('all' | 'restricted')
-- ----------------------------------------------------------------------------
alter table public.integrated_apps
  add column if not exists access_scope text not null default 'restricted'
    check (access_scope in ('all', 'restricted'));

create index if not exists idx_integrated_apps_access_scope
  on public.integrated_apps (is_enabled, access_scope, is_pinned desc, sort_order asc);

-- ----------------------------------------------------------------------------
-- 3. App Permissions Table (Explicit user grants for restricted apps)
-- ----------------------------------------------------------------------------
create table if not exists public.app_permissions (
  id uuid primary key default gen_random_uuid(),
  app_id uuid not null references public.integrated_apps(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  granted_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (app_id, user_id)
);

create index if not exists idx_app_permissions_user
  on public.app_permissions (user_id, app_id);

create index if not exists idx_app_permissions_app
  on public.app_permissions (app_id, user_id);

-- ----------------------------------------------------------------------------
-- 4. Security-Definer Role & Access Helpers (avoid RLS recursion)
-- ----------------------------------------------------------------------------
create or replace function public.is_admin(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = uid
      and role in ('owner', 'admin')
  );
$$;

create or replace function public.is_owner(uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = uid
      and role = 'owner'
  );
$$;

create or replace function public.can_access_app(target_app_id uuid, uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_admin(uid)
    or exists (
      select 1
      from public.integrated_apps a
      where a.id = target_app_id
        and a.is_enabled = true
        and (
          a.access_scope = 'all'
          or exists (
            select 1
            from public.app_permissions p
            where p.app_id = a.id
              and p.user_id = uid
          )
        )
    );
$$;

-- ----------------------------------------------------------------------------
-- 5. Guard against unauthorized role escalation on profiles
-- ----------------------------------------------------------------------------
create or replace function public.guard_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_other_owners int;
begin
  -- Allow superuser / SQL editor / service_role operations without auth.uid()
  if v_caller is null then
    return new;
  end if;

  if new.role is distinct from old.role then
    if not public.is_admin(v_caller) then
      raise exception 'Only administrators can change user roles';
    end if;

    if (old.role = 'owner' or new.role = 'owner') and not public.is_owner(v_caller) then
      raise exception 'Only an owner can assign or modify the owner role';
    end if;

    if old.role = 'owner' and new.role <> 'owner' then
      select count(*) into v_other_owners
      from public.profiles
      where role = 'owner'
        and id <> old.id;

      if v_other_owners < 1 then
        raise exception 'Workspace must retain at least one owner';
      end if;
    end if;
  end if;

  -- Prevent admins from overwriting another user's private profile fields unintentionally
  if v_caller <> old.id and not public.is_admin(v_caller) then
    raise exception 'Cannot modify another user profile';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_guard_role on public.profiles;
create trigger trg_profiles_guard_role
  before update on public.profiles
  for each row execute function public.guard_profile_role_change();

-- ----------------------------------------------------------------------------
-- 6. Update New User Trigger: First user = owner, subsequent users = member
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
  v_role text;
  v_has_users boolean;
  v_has_categories boolean;
begin
  v_name := coalesce(
    new.raw_user_meta_data ->> 'display_name',
    new.raw_user_meta_data ->> 'full_name',
    split_part(coalesce(new.email, 'user'), '@', 1)
  );

  select exists (select 1 from public.profiles) into v_has_users;
  v_role := case when v_has_users then 'member' else 'owner' end;

  insert into public.profiles (id, email, display_name, avatar_url, role)
  values (
    new.id,
    coalesce(new.email, ''),
    v_name,
    new.raw_user_meta_data ->> 'avatar_url',
    v_role
  )
  on conflict (id) do update
    set email = excluded.email;

  -- Seed workspace-wide starter categories only once
  select exists (select 1 from public.app_categories) into v_has_categories;
  if not v_has_categories then
    insert into public.app_categories (owner_id, name, slug, sort_order)
    values
      (new.id, '效率工具', 'productivity', 10),
      (new.id, 'AI 工具', 'ai', 20),
      (new.id, '数据看板', 'analytics', 30),
      (new.id, '运维监控', 'ops', 40),
      (new.id, '个人工具', 'personal', 50)
    on conflict (owner_id, slug) do nothing;
  end if;

  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 7. Row Level Security (RLS) Policies — Workspace RBAC Enforcement
-- ----------------------------------------------------------------------------
alter table public.app_permissions enable row level security;

-- Profiles: own profile or admin directory read; update own or admin role management
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id and role = 'member');

drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_update_own_or_admin" on public.profiles;
create policy "profiles_update_own_or_admin" on public.profiles
  for update using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- Integrated Apps: admins see & manage all; members only see enabled apps they can access
drop policy if exists "apps_all_own" on public.integrated_apps;
drop policy if exists "apps_select_authorized" on public.integrated_apps;
drop policy if exists "apps_insert_admin" on public.integrated_apps;
drop policy if exists "apps_update_admin" on public.integrated_apps;
drop policy if exists "apps_delete_admin" on public.integrated_apps;

create policy "apps_select_authorized" on public.integrated_apps
  for select using (
    public.is_admin()
    or (
      is_enabled = true
      and (
        access_scope = 'all'
        or exists (
          select 1
          from public.app_permissions p
          where p.app_id = integrated_apps.id
            and p.user_id = auth.uid()
        )
      )
    )
  );

create policy "apps_insert_admin" on public.integrated_apps
  for insert with check (public.is_admin());

create policy "apps_update_admin" on public.integrated_apps
  for update using (public.is_admin()) with check (public.is_admin());

create policy "apps_delete_admin" on public.integrated_apps
  for delete using (public.is_admin());

-- App Categories: admins see & manage all; members only see categories containing accessible apps
drop policy if exists "categories_all_own" on public.app_categories;
drop policy if exists "categories_select_authorized" on public.app_categories;
drop policy if exists "categories_insert_admin" on public.app_categories;
drop policy if exists "categories_update_admin" on public.app_categories;
drop policy if exists "categories_delete_admin" on public.app_categories;

create policy "categories_select_authorized" on public.app_categories
  for select using (
    public.is_admin()
    or exists (
      select 1
      from public.integrated_apps a
      where a.category_id = app_categories.id
        and a.is_enabled = true
        and (
          a.access_scope = 'all'
          or exists (
            select 1
            from public.app_permissions p
            where p.app_id = a.id
              and p.user_id = auth.uid()
          )
        )
    )
  );

create policy "categories_insert_admin" on public.app_categories
  for insert with check (public.is_admin());

create policy "categories_update_admin" on public.app_categories
  for update using (public.is_admin()) with check (public.is_admin());

create policy "categories_delete_admin" on public.app_categories
  for delete using (public.is_admin());

-- App Permissions: admins manage all grants; members can read their own grants
drop policy if exists "app_permissions_select_own_or_admin" on public.app_permissions;
drop policy if exists "app_permissions_insert_admin" on public.app_permissions;
drop policy if exists "app_permissions_delete_admin" on public.app_permissions;

create policy "app_permissions_select_own_or_admin" on public.app_permissions
  for select using (public.is_admin() or auth.uid() = user_id);

create policy "app_permissions_insert_admin" on public.app_permissions
  for insert with check (public.is_admin());

create policy "app_permissions_delete_admin" on public.app_permissions
  for delete using (public.is_admin());

-- Ensure authenticated role has table privileges (row access & admin checks enforced by RLS + triggers)
grant usage on schema public to authenticated, anon;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.app_categories to authenticated;
grant select, insert, update, delete on public.integrated_apps to authenticated;
grant select, insert, delete on public.app_permissions to authenticated;
grant select, insert, update, delete on public.user_devices to authenticated;

-- Ensure authenticated role can execute helper functions used in RLS policies
grant execute on function public.is_admin(uuid) to authenticated, anon;
grant execute on function public.is_owner(uuid) to authenticated, anon;
grant execute on function public.can_access_app(uuid, uuid) to authenticated, anon;
