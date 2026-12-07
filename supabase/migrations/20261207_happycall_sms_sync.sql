-- Barun HappyCall Stage 1: SMS Billing Config, Send Logs, Barun Desk Sync Tokens & Reservations
-- Note: Runtime works out-of-the-box via Supabase Private Storage ('happycall-private') without manual SQL setup.
-- Run this optional migration in Supabase SQL Editor when scaling to high-volume multi-clinic analytics.

create table if not exists public.clinic_sms_configs (
  clinic_email text primary key,
  provider text not null default 'solapi',
  api_key text,
  api_secret_enc text,
  sender_phone text,
  kakao_pf_id text,
  dry_run_default boolean not null default true,
  avg_visit_fee integer not null default 35000,
  night_guard_enabled boolean not null default true,
  reservation_url text,
  updated_at timestamptz not null default now()
);

create table if not exists public.sms_send_logs (
  id uuid primary key default gen_random_uuid(),
  clinic_email text not null,
  patient_id uuid,
  chart_no text,
  patient_name text not null,
  phone_masked text not null,
  stage text,
  msg_type text not null,
  bytes integer not null default 0,
  text_preview text,
  provider text not null default 'solapi',
  mode text not null default 'dry-run',
  status text not null,
  error_msg text,
  cost_krw integer not null default 0,
  group_id text,
  sent_by text,
  sent_at timestamptz not null default now()
);

create index if not exists idx_sms_send_logs_clinic_sent_at
  on public.sms_send_logs (clinic_email, sent_at desc);

create table if not exists public.clinic_sync_tokens (
  clinic_email text primary key,
  token_hash text not null unique,
  token_prefix text not null,
  last_sync_at timestamptz,
  last_file_name text,
  last_record_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.clinic_reservations (
  id uuid primary key default gen_random_uuid(),
  clinic_email text not null,
  chart_no text,
  patient_name text,
  phone text,
  reserved_date date not null,
  synced_at timestamptz not null default now()
);

create index if not exists idx_clinic_reservations_clinic_date
  on public.clinic_reservations (clinic_email, reserved_date);
