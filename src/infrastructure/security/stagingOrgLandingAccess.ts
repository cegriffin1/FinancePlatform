/**
 * Staging-only, org-scoped landing access while HIGHWATER_PUBLIC_LAUNCH is closed.
 *
 * Narrow rules:
 * - Fail closed unless Supabase target is staging (xrxikvktrngmbiavhwlp).
 * - User must be authenticated (JWT).
 * - User must be an active member of the *specific* organization slug
 *   with at least one system role in that org.
 * - Does NOT grant platform-wide roles or unlock production.
 * - Production / unknown targets never use this path.
 */

import type { User } from "@supabase/supabase-js";
import { SYSTEM_ROLES, type SystemRoleKey } from "@/domain/permissions/keys";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { hasSupabaseConfig } from "@/lib/env";
import { isStagingSupabaseTarget } from "@/lib/environmentIdentity";

const SYSTEM_ROLE_SET = new Set<string>(SYSTEM_ROLES);

function roleKeysFromMembership(row: {
  member_roles?:
    | Array<{ roles?: { key?: string } | { key?: string }[] | null }>
    | null;
}): SystemRoleKey[] {
  const keys: SystemRoleKey[] = [];
  for (const mr of row.member_roles ?? []) {
    const roles = mr.roles;
    const key = Array.isArray(roles) ? roles[0]?.key : roles?.key;
    if (key && SYSTEM_ROLE_SET.has(key)) {
      keys.push(key as SystemRoleKey);
    }
  }
  return keys;
}

export function organizationSlugFromConsumerPath(
  pathname: string,
): string | null {
  const cMatch = /^\/c\/([^/]+)/i.exec(pathname);
  if (cMatch?.[1]) return decodeURIComponent(cMatch[1]).toLowerCase();
  return null;
}

/**
 * Staging + active membership in the named org + system role.
 * Returns false outside staging or when slug is missing.
 */
export async function userIsAuthorizedStagingOrgMember(
  user: User | null | undefined,
  organizationSlug: string | null | undefined,
): Promise<boolean> {
  if (!user?.id) return false;
  if (!organizationSlug?.trim()) return false;
  if (!hasSupabaseConfig()) return false;
  if (!isStagingSupabaseTarget()) return false;

  const allowed = organizationSlug.trim().toLowerCase();

  try {
    const admin = createSupabaseServiceClient();
    const { data, error } = await admin
      .from("organization_members")
      .select(
        "id, status, organizations!inner(slug), member_roles(roles(key))",
      )
      .eq("profile_id", user.id)
      .eq("status", "active");

    if (error || !data?.length) return false;

    for (const row of data) {
      const org = row.organizations as
        | { slug?: string }
        | { slug?: string }[]
        | null;
      const slug = (Array.isArray(org) ? org[0]?.slug : org?.slug) ?? "";
      if (slug.toLowerCase() !== allowed) continue;
      if (roleKeysFromMembership(row).length > 0) return true;
    }
    return false;
  } catch {
    return false;
  }
}

/** Authenticated staging user with any active system-role membership (API coarse gate). */
export async function userHasStagingSystemRoleMembership(
  user: User | null | undefined,
): Promise<boolean> {
  if (!user?.id) return false;
  if (!hasSupabaseConfig()) return false;
  if (!isStagingSupabaseTarget()) return false;

  try {
    const admin = createSupabaseServiceClient();
    const { data, error } = await admin
      .from("organization_members")
      .select("id, status, member_roles(roles(key))")
      .eq("profile_id", user.id)
      .eq("status", "active");

    if (error || !data?.length) return false;
    return data.some((row) => roleKeysFromMembership(row).length > 0);
  } catch {
    return false;
  }
}
