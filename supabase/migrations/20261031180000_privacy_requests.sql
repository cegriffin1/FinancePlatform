-- Highwater privacy / DSAR request ledger (additive).
-- PREPARE ONLY — do not apply to staging or production without separate approval.
-- Public intake is Next.js → service_role only. No anon/authenticated table access.
-- Completing a deletion request does NOT erase customer records.

-- ---------------------------------------------------------------------------
-- privacy_requests
-- ---------------------------------------------------------------------------
create table if not exists public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  request_type text not null
    check (
      request_type in (
        'inquiry',
        'access',
        'deletion',
        'consent_withdrawal',
        'correction'
      )
    ),
  status text not null default 'received'
    check (
      status in (
        'received',
        'in_review',
        'needs_verification',
        'completed',
        'declined',
        'cancelled'
      )
    ),
  requester_name text not null,
  requester_email text not null,
  requester_phone text,
  details text not null,
  -- Opaque public confirmation reference (not a capability token / not enumerable UUID).
  public_reference text not null,
  status_note text,
  assigned_profile_id uuid,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint privacy_requests_public_reference_unique unique (public_reference)
);

create index if not exists privacy_requests_org_status_created_idx
  on public.privacy_requests (organization_id, status, created_at desc);

create index if not exists privacy_requests_email_lower_idx
  on public.privacy_requests (lower(requester_email));

create index if not exists privacy_requests_created_idx
  on public.privacy_requests (created_at desc);

drop trigger if exists set_updated_at on public.privacy_requests;
create trigger set_updated_at
  before update on public.privacy_requests
  for each row
  execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- privacy_request_events (append-only status / audit trail)
-- ---------------------------------------------------------------------------
create table if not exists public.privacy_request_events (
  id uuid primary key default gen_random_uuid(),
  privacy_request_id uuid not null
    references public.privacy_requests(id) on delete cascade,
  organization_id uuid references public.organizations(id) on delete set null,
  actor text not null,
  actor_profile_id uuid,
  from_status text,
  to_status text not null,
  note text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists privacy_request_events_request_created_idx
  on public.privacy_request_events (privacy_request_id, created_at);

create index if not exists privacy_request_events_org_created_idx
  on public.privacy_request_events (organization_id, created_at desc);

-- ---------------------------------------------------------------------------
-- RLS: enabled, zero client policies (service_role bypasses RLS)
-- ---------------------------------------------------------------------------
alter table public.privacy_requests enable row level security;
alter table public.privacy_request_events enable row level security;

-- Explicit least-privilege grants (do not weaken existing role model).
revoke all on table public.privacy_requests from anon, authenticated;
revoke all on table public.privacy_request_events from anon, authenticated;

grant select, insert, update, delete on table public.privacy_requests to service_role;
grant select, insert, update, delete on table public.privacy_request_events to service_role;

revoke truncate, references, trigger on table public.privacy_requests from service_role;
revoke truncate, references, trigger on table public.privacy_request_events from service_role;

comment on table public.privacy_requests is
  'Highwater privacy requests. Public create via API+service_role only. No anon SELECT.';

comment on table public.privacy_request_events is
  'Append-only privacy request status history. Never used for automatic data deletion.';

comment on column public.privacy_requests.public_reference is
  'Customer confirmation code (HW-PR-…). Not a secret capability URL token.';

-- ---------------------------------------------------------------------------
-- Permission keys for operator queue (owner/admin/manager)
-- ---------------------------------------------------------------------------
insert into public.permissions (key, description) values
  ('privacy.requests.view', 'View Highwater privacy request queue'),
  ('privacy.requests.manage', 'Update Highwater privacy request status')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.key in ('owner', 'admin', 'manager')
  and p.key in ('privacy.requests.view', 'privacy.requests.manage')
on conflict (role_id, permission_id) do nothing;
