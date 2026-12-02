-- Durable Highwater agent email notifications (service-role outbox).
-- Email failures must never block lead intake or appointment booking.

create table if not exists public.agent_notification_preferences (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete set null,
  recipient_email text not null,
  recipient_name text,
  campaign_id uuid references public.campaigns (id) on delete cascade,
  enabled boolean not null default true,
  notify_new_lead boolean not null default true,
  notify_appointment_confirmed boolean not null default true,
  notify_callback_requested boolean not null default true,
  notify_assignment boolean not null default true,
  notify_appointment_rescheduled boolean not null default true,
  notify_appointment_cancelled boolean not null default true,
  notify_appointment_reminder boolean not null default true,
  is_broadcast_recipient boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, recipient_email, campaign_id)
);

create index if not exists agent_notification_preferences_org_idx
  on public.agent_notification_preferences (organization_id, enabled);

create table if not exists public.agent_notification_outbox (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  campaign_id uuid references public.campaigns (id) on delete set null,
  lead_id uuid,
  appointment_id uuid,
  event_type text not null,
  dedupe_group text not null,
  idempotency_key text not null unique,
  recipient_email text not null,
  recipient_name text,
  subject text not null,
  html_body text not null,
  text_body text not null,
  meta jsonb not null default '{}'::jsonb,
  status text not null default 'queued'
    check (status in (
      'queued',
      'sending',
      'sent',
      'delivered',
      'failed',
      'bounced',
      'retrying',
      'suppressed'
    )),
  provider text,
  provider_message_id text,
  attempt_count integer not null default 0,
  max_attempts integer not null default 5,
  last_error text,
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists agent_notification_outbox_status_next_idx
  on public.agent_notification_outbox (status, next_attempt_at);

create index if not exists agent_notification_outbox_dedupe_idx
  on public.agent_notification_outbox (dedupe_group, created_at desc);

create index if not exists agent_notification_outbox_lead_idx
  on public.agent_notification_outbox (lead_id, event_type);

create table if not exists public.agent_notification_delivery_events (
  id uuid primary key default gen_random_uuid(),
  outbox_id uuid references public.agent_notification_outbox (id) on delete cascade,
  provider text not null,
  provider_event_id text,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists agent_notification_delivery_events_outbox_idx
  on public.agent_notification_delivery_events (outbox_id, created_at desc);

alter table public.agent_notification_preferences enable row level security;
alter table public.agent_notification_outbox enable row level security;
alter table public.agent_notification_delivery_events enable row level security;

revoke all on public.agent_notification_preferences from anon, authenticated;
revoke all on public.agent_notification_outbox from anon, authenticated;
revoke all on public.agent_notification_delivery_events from anon, authenticated;

grant select, insert, update, delete on public.agent_notification_preferences to service_role;
grant select, insert, update, delete on public.agent_notification_outbox to service_role;
grant select, insert, update, delete on public.agent_notification_delivery_events to service_role;

comment on table public.agent_notification_outbox is
  'Durable agent email outbox. Service-role only. No customer PII beyond internal lead UUID references.';
