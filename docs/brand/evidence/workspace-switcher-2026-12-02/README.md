# Workspace switcher evidence — 2026-12-02

## Root cause
Founder `c.edwardvii@gmail.com` has active memberships in both ALTUS and RHP Insurance.
`getOrgAuthContext` previously used `memberships[0]` ordered by `updated_at`, so the newer RHP membership became the CRM tenant and hid Highwater retirement leads.

## Fix
- Active org cookie `altus_active_organization_id`
- Default multi-org resolution prefers Highwater Capital — ALTUS
- Sidebar workspace selector under the ALTUS logo
- Optional All Organizations page for multi-org founders

## Verification
- Founder API: active org ALTUS `8a052a6e-…`, both workspaces listed
- Charles Griffin lead `676c4e61-…` visible in Lead Command Center on ALTUS (screenshots 01, 05, 07)
- Switch to RHP Insurance updates shell + org-scoped home (screenshot 04)
- Canonical `app.highwaterctl.com` and Vercel alias both return both orgs with ALTUS default
- Norge ALTUS membership remains `restricted_sales_agent` with `member_campaign_access` → retirement-opportunity only
- No leads moved between organizations
