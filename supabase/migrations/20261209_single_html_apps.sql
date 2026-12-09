-- ============================================================================
-- NexusHub — Single-File HTML Hosted Apps Migration
-- Adds `app_type` ('url' | 'html') and `html_content` to `public.integrated_apps`.
-- Existing RLS policies (`apps_select_authorized`, admin CRUD) automatically
-- govern access to hosted HTML content.
-- ============================================================================

alter table public.integrated_apps
  add column if not exists app_type text not null default 'url'
    check (app_type in ('url', 'html'));

alter table public.integrated_apps
  add column if not exists html_content text;

create index if not exists idx_integrated_apps_slug_type
  on public.integrated_apps (slug, app_type);
