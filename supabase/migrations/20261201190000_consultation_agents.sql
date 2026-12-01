-- Consultation agents for native Highwater appointment assignment.
-- Does not require iCloud. Hard booking remains gated by env + org settings.

create table if not exists public.consultation_agents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  member_id uuid not null references public.organization_members(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  campaign_id uuid references public.campaigns(id) on delete set null,
  display_name text not null,
  accepting_appointments boolean not null default true,
  availability_confirmed_at timestamptz,
  working_hours jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (organization_id, member_id)
);

create index if not exists consultation_agents_org_accepting_idx
  on public.consultation_agents (organization_id, accepting_appointments)
  where accepting_appointments = true;

alter table public.consultation_agents enable row level security;

create policy consultation_agents_select on public.consultation_agents
  for select using (public.is_org_member(organization_id));

create policy consultation_agents_modify on public.consultation_agents
  for all using (
    public.has_org_permission(organization_id, 'calendar.manage')
    or public.has_org_permission(organization_id, 'setter.appointments.manage')
  )
  with check (
    public.has_org_permission(organization_id, 'calendar.manage')
    or public.has_org_permission(organization_id, 'setter.appointments.manage')
  );

-- Optional member scope on manual blocks (null = org-wide).
alter table public.organization_availability_blocks
  add column if not exists member_id uuid references public.organization_members(id) on delete cascade;

-- Ensure native provider connection is allowed (already in check constraint).
-- Default min notice alignment for new settings rows handled in app defaults.
