-- Campaign-scoped agent access + restricted_sales_agent system role.
-- Members WITH rows in member_campaign_access are limited to those campaigns.
-- Members WITHOUT rows retain org-wide access (founders/admins).

create table if not exists public.member_campaign_access (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  member_id uuid not null references public.organization_members(id) on delete cascade,
  campaign_id uuid not null references public.campaigns(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  created_by uuid,
  unique (member_id, campaign_id)
);

create index if not exists idx_member_campaign_access_member
  on public.member_campaign_access(member_id);
create index if not exists idx_member_campaign_access_org_campaign
  on public.member_campaign_access(organization_id, campaign_id);

alter table public.member_campaign_access enable row level security;

create policy member_campaign_access_select on public.member_campaign_access
  for select using (public.is_org_member(organization_id));

create policy member_campaign_access_modify on public.member_campaign_access
  for all using (public.has_org_permission(organization_id, 'users.update'))
  with check (public.has_org_permission(organization_id, 'users.update'));

-- True when the caller may see leads for the campaign inside the org.
-- Unrestricted members (no access rows) → all campaigns in their org.
create or replace function public.member_can_access_campaign(
  target_org uuid,
  target_campaign uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_org_member(target_org)
    and (
      not exists (
        select 1
        from public.organization_members m
        join public.member_campaign_access a on a.member_id = m.id
        where m.organization_id = target_org
          and m.profile_id = auth.uid()
          and m.status = 'active'
      )
      or exists (
        select 1
        from public.organization_members m
        join public.member_campaign_access a on a.member_id = m.id
        where m.organization_id = target_org
          and m.profile_id = auth.uid()
          and m.status = 'active'
          and a.campaign_id = target_campaign
      )
    );
$$;

revoke all on function public.member_can_access_campaign(uuid, uuid) from public;
grant execute on function public.member_can_access_campaign(uuid, uuid) to authenticated, service_role;

-- Tighten leads select: org membership + campaign ACL when restricted.
drop policy if exists leads_all on public.leads;
create policy leads_select on public.leads
  for select using (
    public.is_org_member(organization_id)
    and (
      campaign_id is null
      or public.member_can_access_campaign(organization_id, campaign_id)
    )
  );
create policy leads_modify on public.leads
  for all using (
    public.is_org_member(organization_id)
    and (
      campaign_id is null
      or public.member_can_access_campaign(organization_id, campaign_id)
    )
  )
  with check (
    public.is_org_member(organization_id)
    and (
      campaign_id is null
      or public.member_can_access_campaign(organization_id, campaign_id)
    )
  );

-- System role: restricted_sales_agent (no budget / invite / admin).
insert into public.roles (organization_id, key, name, is_system)
select null, 'restricted_sales_agent', 'Restricted Sales Agent', true
where not exists (
  select 1 from public.roles r
  where r.key = 'restricted_sales_agent' and r.organization_id is null
);

-- Ensure permission rows exist for keys we attach.
insert into public.permissions (key, description)
select x.key, x.description
from (values
  ('organization.view', 'View organization'),
  ('campaigns.view', 'View campaigns'),
  ('leads.view_own', 'View own leads'),
  ('leads.view_team', 'View team leads'),
  ('leads.update', 'Update leads'),
  ('calendar.view', 'View calendar'),
  ('pipeline.view', 'View pipeline'),
  ('pipeline.manage', 'Manage pipeline'),
  ('reports.view_team', 'View team reports'),
  ('setter.appointments.manage', 'Manage appointments')
) as x(key, description)
where not exists (select 1 from public.permissions p where p.key = x.key);

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.key = 'restricted_sales_agent'
  and r.organization_id is null
  and p.key in (
    'organization.view',
    'campaigns.view',
    'leads.view_own',
    'leads.view_team',
    'leads.update',
    'calendar.view',
    'pipeline.view',
    'pipeline.manage',
    'reports.view_team',
    'setter.appointments.manage'
  )
on conflict do nothing;
