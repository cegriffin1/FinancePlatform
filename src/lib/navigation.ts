/**
 * Navigation destinations for the authenticated shell.
 * Routes are placeholders until feature depth lands.
 */
export const APP_NAV = [
  { href: "/app", label: "Home", permission: null },
  { href: "/app/marketing", label: "Marketing", permission: "integrations.view" },
  {
    href: "/app/marketing/social-launch",
    label: "Social Launch",
    permission: "integrations.view",
  },
  {
    href: "/app/marketing/connected-accounts",
    label: "Connected Accounts",
    permission: "integrations.view",
  },
  { href: "/app/campaigns", label: "Campaigns", permission: "campaigns.view" },
  { href: "/app/media", label: "Media Library", permission: "campaigns.view" },
  { href: "/app/leads", label: "Leads", permission: "leads.view_own" },
  { href: "/setter", label: "Setter", permission: "setter.leads.view" },
  { href: "/app/pipeline", label: "Pipeline", permission: "pipeline.view" },
  { href: "/app/tasks", label: "Tasks", permission: null },
  { href: "/app/calendar", label: "Calendar", permission: "calendar.view" },
  {
    href: "/app/settings/integrations/calendar",
    label: "Calendar Integrations",
    permission: "calendar.integrations.manage",
  },
  { href: "/app/team", label: "Team", permission: "teams.view" },
  { href: "/app/reports", label: "Reports", permission: "reports.view_own" },
  { href: "/marketplace", label: "Marketplace", permission: "leads.view_team" },
  {
    href: "/admin/lead-lifecycle",
    label: "Lead Lifecycle",
    permission: null,
  },
  {
    href: "/admin/lead-inventory",
    label: "Lead Inventory",
    permission: null,
  },
  {
    href: "/admin/mvp",
    label: "MVP Ops",
    permission: null,
  },
  {
    href: "/app/analytics/executive",
    label: "Executive",
    permission: "reports.view_own",
  },
  {
    href: "/app/admin/lead-distribution",
    label: "Distribution",
    permission: null,
  },
  {
    href: "/app/analytics/lead-quality",
    label: "Lead Quality",
    permission: "reports.view_own",
  },
  {
    href: "/app/admin/lead-quality",
    label: "QC Admin",
    permission: null,
  },
  {
    href: "/app/privacy-requests",
    label: "Privacy Requests",
    permission: "privacy.requests.view",
  },
  { href: "/app/settings", label: "Settings", permission: "organization.view" },
  {
    href: "/app/settings/integrations",
    label: "Integrations",
    permission: "integrations.view",
  },
] as const;

export type AppNavItem = (typeof APP_NAV)[number];
