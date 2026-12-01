-- Additive: founder availability publication gate + default schedule alignment.
-- Non-destructive. Does not open public intake or hard booking.

alter table public.organization_calendar_settings
  add column if not exists availability_published boolean not null default false;

-- Align column defaults for new orgs (does not rewrite existing rows).
alter table public.organization_calendar_settings
  alter column buffer_minutes set default 15;

alter table public.organization_calendar_settings
  alter column min_notice_minutes set default 1440;

alter table public.organization_calendar_settings
  alter column max_advance_days set default 30;

alter table public.organization_calendar_settings
  alter column working_hours set default '{
    "monday":[{"start":"09:00","end":"17:00"}],
    "tuesday":[{"start":"09:00","end":"17:00"}],
    "wednesday":[{"start":"09:00","end":"17:00"}],
    "thursday":[{"start":"09:00","end":"17:00"}],
    "friday":[{"start":"09:00","end":"17:00"}],
    "saturday":[],
    "sunday":[]
  }'::jsonb;
