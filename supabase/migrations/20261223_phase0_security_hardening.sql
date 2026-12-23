-- =====================================================================
-- Phase 0 Security Hardening: Supabase RLS Lock & Private Buckets
-- Run ONCE in Supabase Dashboard -> SQL Editor (Project: wltlsezxaaxdhadppyvs)
-- =====================================================================
-- NOTE: All application reads/writes now execute strictly through Next.js
-- server API routes using SUPABASE_SERVICE_ROLE_KEY (which bypasses RLS).
-- Locking anon/authenticated roles prevents ANY direct browser data leak
-- or tampering even if NEXT_PUBLIC_SUPABASE_ANON_KEY is publicly visible.

do $$
declare
  tbl text;
  target_tables text[] := array[
    'clinic_metrics',
    'patients',
    'visit_history',
    'call_logs',
    'patient_assignments',
    'patient_access_logs',
    'staff_accounts',
    'user_permissions',
    'invite_codes',
    'survey_workbook',
    'user_activities',
    'video_progress'
  ];
begin
  foreach tbl in array target_tables loop
    if exists (
      select 1
      from information_schema.tables
      where table_schema = 'public' and table_name = tbl
    ) then
      execute format('alter table public.%I enable row level security;', tbl);
      execute format('revoke all on table public.%I from anon, authenticated;', tbl);
    end if;
  end loop;
end $$;

-- Lock legacy public storage buckets containing clinic financial/workbook files
update storage.buckets
set public = false
where id in ('survey-materials', 'survey-files');

-- Ensure new private buckets exist and stay private
insert into storage.buckets (id, name, public)
values ('survey-private', 'survey-private', false)
on conflict (id) do update set public = false;

insert into storage.buckets (id, name, public)
values ('app-data-private', 'app-data-private', false)
on conflict (id) do update set public = false;

insert into storage.buckets (id, name, public)
values ('happycall-private', 'happycall-private', false)
on conflict (id) do update set public = false;

-- Verification query: confirm RLS is enabled on all clinic tables
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;
