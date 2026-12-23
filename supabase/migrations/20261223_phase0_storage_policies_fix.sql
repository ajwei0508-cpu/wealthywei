-- =====================================================================
-- Phase 0 Follow-up: Drop Legacy Public Policies on Storage Buckets
-- Run ONCE in Supabase Dashboard -> SQL Editor (Project: wltlsezxaaxdhadppyvs)
-- =====================================================================
-- Why needed:
--   Setting storage.buckets.public = false blocks /object/public/* URLs,
--   but legacy RLS policies on storage.objects still allowed anon users
--   to list/download objects in 'survey-files' via /object/list/* and
--   /object/survey-files/* using the public anon key.
--   All server-side reads/writes use SUPABASE_SERVICE_ROLE_KEY (bypasses RLS).

do $$
declare
  pol record;
begin
  for pol in
    select policyname, schemaname, tablename
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and (
        coalesce(qual, '') ilike '%survey-files%'
        or coalesce(with_check, '') ilike '%survey-files%'
        or coalesce(qual, '') ilike '%survey-materials%'
        or coalesce(with_check, '') ilike '%survey-materials%'
      )
      and (
        'anon' = any(roles)
        or 'public' = any(roles)
        or 'authenticated' = any(roles)
      )
  loop
    execute format('drop policy if exists %I on %I.%I;', pol.policyname, pol.schemaname, pol.tablename);
    raise notice 'Dropped policy % on %.%', pol.policyname, pol.schemaname, pol.tablename;
  end loop;
end $$;

-- Verification query: inspect remaining storage.objects policies
select policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
order by policyname;
