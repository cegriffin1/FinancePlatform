-- Native ALTUS calendar management, availability settings, and provider connections.
-- Additive. Does not open public intake or hard booking.

-- ---------------------------------------------------------------------------
-- Organization scheduling / availability settings
-- ---------------------------------------------------------------------------
create table if not exists public.organization_calendar_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  time_zone text not null default 'America/New_York',
  working_hours jsonb not null default '{
    "monday":[{"start":"09:00","end":"12:00"},{"start":"13:00","end":"17:00"}],
    "tuesday":[{"start":"09:00","end":"12:00"},{"start":"13:00","end":"17:00"}],
    "wednesday":[{"start":"09:00","end":"12:00"},{"start":"13:00","end":"17:00"}],
    "thursday":[{"start":"09:00","end":"12:00"},{"start":"13:00","end":"17:00"}],
    "friday":[{"start":"09:00","end":"12:00"},{"start":"13:00","end":"17:00"}],
    "saturday":[],
    "sunday":[]
  }'::jsonb,
  default_duration_minutes integer not null default 30
    check (default_duration_minutes in (30, 60)),
  buffer_minutes integer not null default 0
    check (buffer_minutes >= 0 and buffer_minutes <= 120),
  min_notice_minutes integer not null default 60
    check (min_notice_minutes >= 0 and min_notice_minutes <= 10080),
  max_advance_days integer not null default 21
    check (max_advance_days >= 1 and max_advance_days <= 90),
  holiday_dates jsonb not null default '[]'::jsonb,
  hard_booking_enabled boolean not null default false,
  updated_at timestamptz not null default timezone('utc', now()),
  updated_by uuid
);

alter table public.organization_calendar_settings enable row level security;

create policy organization_calendar_settings_all on public.organization_calendar_settings
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

-- ---------------------------------------------------------------------------
-- Calendar provider connections (credentials sealed server-side)
-- ---------------------------------------------------------------------------
create table if not exists public.organization_calendar_connections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  provider text not null
    check (provider in ('native', 'icloud', 'google', 'microsoft')),
  label text not null default 'Calendar',
  status text not null default 'disconnected'
    check (status in ('disconnected', 'connecting', 'connected', 'error', 'stale')),
  account_email text,
  -- Sealed credential ref only — never plaintext. Format: aesgcm:... or sim:...
  credential_ref text,
  -- Opaque CalDAV home / principal URLs discovered after auth
  caldav_home_url text,
  principal_url text,
  -- Calendar chosen for writing consultation events
  write_calendar_id text,
  write_calendar_url text,
  write_calendar_display_name text,
  -- Calendars used only for busy/conflict detection (json array of {id,url,displayName})
  conflict_calendars jsonb not null default '[]'::jsonb,
  discovered_calendars jsonb not null default '[]'::jsonb,
  last_sync_at timestamptz,
  last_sync_status text,
  last_sync_error text,
  last_health_check_at timestamptz,
  health_ok boolean,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, provider)
);

create index if not exists organization_calendar_connections_org_idx
  on public.organization_calendar_connections (organization_id);

alter table public.organization_calendar_connections enable row level security;

create policy organization_calendar_connections_all on public.organization_calendar_connections
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

-- ---------------------------------------------------------------------------
-- Cached opaque busy blocks (no private titles/descriptions)
-- ---------------------------------------------------------------------------
create table if not exists public.organization_calendar_busy_blocks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  connection_id uuid references public.organization_calendar_connections(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  source text not null
    check (source in (
      'icloud_freebusy',
      'google_freebusy',
      'microsoft_freebusy',
      'confirmed_appointment',
      'buffer',
      'manual_block',
      'vacation',
      'holiday'
    )),
  external_uid text,
  synced_at timestamptz not null default timezone('utc', now()),
  check (ends_at > starts_at)
);

create index if not exists organization_calendar_busy_blocks_org_range_idx
  on public.organization_calendar_busy_blocks (organization_id, starts_at, ends_at);

alter table public.organization_calendar_busy_blocks enable row level security;

create policy organization_calendar_busy_blocks_all on public.organization_calendar_busy_blocks
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

-- ---------------------------------------------------------------------------
-- Manual availability blocks / vacation
-- ---------------------------------------------------------------------------
create table if not exists public.organization_availability_blocks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  kind text not null default 'manual'
    check (kind in ('manual', 'vacation', 'holiday')),
  label text,
  created_by uuid,
  created_at timestamptz not null default timezone('utc', now()),
  check (ends_at > starts_at)
);

create index if not exists organization_availability_blocks_org_range_idx
  on public.organization_availability_blocks (organization_id, starts_at, ends_at);

alter table public.organization_availability_blocks enable row level security;

create policy organization_availability_blocks_all on public.organization_availability_blocks
  for all using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

-- ---------------------------------------------------------------------------
-- Extend lead_appointments for hard booking + external sync
-- ---------------------------------------------------------------------------
alter table public.lead_appointments
  add column if not exists duration_minutes integer,
  add column if not exists preferred_time_zone text,
  add column if not exists is_preference_only boolean not null default true,
  add column if not exists ends_at timestamptz,
  add column if not exists external_provider text,
  add column if not exists external_event_uid text,
  add column if not exists external_event_url text,
  add column if not exists sync_status text
    check (sync_status is null or sync_status in (
      'not_applicable',
      'pending',
      'synced',
      'failed',
      'stale'
    )),
  add column if not exists sync_error text,
  add column if not exists sync_attempts integer not null default 0,
  add column if not exists last_synced_at timestamptz,
  add column if not exists cancelled_at timestamptz,
  add column if not exists rescheduled_from_id uuid,
  add column if not exists updated_at timestamptz not null default timezone('utc', now());

create index if not exists lead_appointments_org_status_time_idx
  on public.lead_appointments (organization_id, status, scheduled_at);

-- Soft-lock uniqueness for hard-booked confirmed slots (preference rows remain status=requested)
create unique index if not exists lead_appointments_org_confirmed_slot_uidx
  on public.lead_appointments (organization_id, scheduled_at)
  where status = 'confirmed' and is_preference_only = false;

-- Permissions
insert into public.permissions (key, description)
select * from (values
  ('calendar.view', 'View organization calendar and appointments'),
  ('calendar.manage', 'Manage availability, blocks, and appointments'),
  ('calendar.integrations.manage', 'Connect and manage calendar providers')
) as v(key, description)
where exists (
  select 1 from information_schema.tables
  where table_schema = 'public' and table_name = 'permissions'
)
on conflict (key) do nothing;
