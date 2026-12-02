/**
 * Active organization resolution for multi-tenant founder workspaces.
 * Preference cookie wins when the user is an active member of that org.
 * Otherwise prefer Highwater Capital (ALTUS), then most recently updated membership.
 */

export const ACTIVE_ORGANIZATION_COOKIE = "altus_active_organization_id";

export const DEFAULT_FOUNDER_ORG_SLUG = "altus";

export type MembershipCandidate = {
  id: string;
  organization_id: string;
  updated_at?: string | null;
  org_slug?: string | null;
  org_name?: string | null;
};

export function workspaceDisplayName(input: {
  slug?: string | null;
  name?: string | null;
}): string {
  const slug = (input.slug ?? "").trim().toLowerCase();
  const name = (input.name ?? "").trim();
  if (slug === "altus" || /^altus$/i.test(name)) {
    return "Highwater Capital — ALTUS";
  }
  if (slug === "rhp-insurance" || /rhp/i.test(name)) {
    return "RHP Insurance";
  }
  return name || "Your organization";
}

export function resolveActiveMembership(
  memberships: MembershipCandidate[],
  preferredOrganizationId?: string | null,
): MembershipCandidate | null {
  if (!memberships.length) return null;

  const preferred = preferredOrganizationId?.trim();
  if (preferred) {
    const match = memberships.find((m) => m.organization_id === preferred);
    if (match) return match;
  }

  const altus = memberships.find(
    (m) =>
      (m.org_slug ?? "").toLowerCase() === DEFAULT_FOUNDER_ORG_SLUG ||
      /^altus$/i.test(m.org_name ?? ""),
  );
  if (altus) return altus;

  return [...memberships].sort((a, b) =>
    String(b.updated_at ?? "").localeCompare(String(a.updated_at ?? "")),
  )[0]!;
}
