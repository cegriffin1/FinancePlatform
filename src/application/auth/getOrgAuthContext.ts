import type { Session } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { hasSupabaseConfig } from "@/lib/env";
import {
  DEFAULT_ROLE_PERMISSIONS,
  type PermissionKey,
  type SystemRoleKey,
} from "@/domain/permissions/keys";
import { logAltusError } from "@/lib/observability";
import {
  ACTIVE_ORGANIZATION_COOKIE,
  resolveActiveMembership,
  type MembershipCandidate,
} from "@/application/auth/activeOrganization";

export type OrgAuthContext = {
  configured: boolean;
  session: Session | null;
  userId: string | null;
  profileId: string | null;
  organizationId: string | null;
  memberId: string | null;
  roleKeys: SystemRoleKey[];
  permissions: PermissionKey[];
  /**
   * null = unrestricted within the org (no member_campaign_access rows).
   * string[] = only these campaign UUIDs (empty = none).
   */
  allowedCampaignIds: string[] | null;
};

const EMPTY: OrgAuthContext = {
  configured: false,
  session: null,
  userId: null,
  profileId: null,
  organizationId: null,
  memberId: null,
  roleKeys: [],
  permissions: [],
  allowedCampaignIds: null,
};

/**
 * Trusted server-side auth + organization membership resolution.
 * Never trust client-supplied organization_id or role headers.
 * Active org comes from an httpOnly preference cookie when authorized,
 * otherwise defaults to Highwater Capital (ALTUS) for multi-org founders.
 */
export async function getOrgAuthContext(): Promise<OrgAuthContext> {
  if (!hasSupabaseConfig()) {
    return EMPTY;
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) {
      return { ...EMPTY, configured: true };
    }

    const userId = userData.user.id;
    const { data: sessionData } = await supabase.auth.getSession();

    const { data: memberships, error: memErr } = await supabase
      .from("organization_members")
      .select(
        "id, organization_id, profile_id, status, updated_at, organizations(id, slug, name)",
      )
      .eq("profile_id", userId)
      .eq("status", "active")
      .order("updated_at", { ascending: false })
      .limit(20);

    if (memErr) {
      logAltusError("AUTH_ERROR", "Membership lookup failed", {
        message: memErr.message,
      });
      return {
        configured: true,
        session: sessionData.session,
        userId,
        profileId: userId,
        organizationId: null,
        memberId: null,
        roleKeys: [],
        permissions: [],
        allowedCampaignIds: null,
      };
    }

    const candidates: MembershipCandidate[] = (memberships ?? []).map((row) => {
      const org = row.organizations as
        | { id?: string; slug?: string; name?: string }
        | { id?: string; slug?: string; name?: string }[]
        | null;
      const orgRow = Array.isArray(org) ? org[0] : org;
      return {
        id: String(row.id),
        organization_id: String(row.organization_id),
        updated_at: row.updated_at ? String(row.updated_at) : null,
        org_slug: orgRow?.slug ? String(orgRow.slug) : null,
        org_name: orgRow?.name ? String(orgRow.name) : null,
      };
    });

    const cookieStore = await cookies();
    const preferredOrganizationId =
      cookieStore.get(ACTIVE_ORGANIZATION_COOKIE)?.value ?? null;
    const resolved = resolveActiveMembership(
      candidates,
      preferredOrganizationId,
    );
    const membership =
      (memberships ?? []).find((row) => row.id === resolved?.id) ?? null;
    if (!membership) {
      return {
        configured: true,
        session: sessionData.session,
        userId,
        profileId: userId,
        organizationId: null,
        memberId: null,
        roleKeys: [],
        permissions: [],
        allowedCampaignIds: null,
      };
    }

    const { data: memberRoles } = await supabase
      .from("member_roles")
      .select("role_id, roles(key)")
      .eq("member_id", membership.id);

    const roleKeys = (memberRoles ?? [])
      .map((row) => {
        const roles = row.roles as { key?: string } | { key?: string }[] | null;
        if (Array.isArray(roles)) return roles[0]?.key;
        return roles?.key;
      })
      .filter((k): k is SystemRoleKey => Boolean(k)) as SystemRoleKey[];

    const permissions = new Set<PermissionKey>();
    for (const role of roleKeys) {
      const granted = DEFAULT_ROLE_PERMISSIONS[role] ?? [];
      granted.forEach((p) => permissions.add(p));
    }
    // Owners/admins get admin pack if role key maps oddly
    if (roleKeys.includes("admin") || roleKeys.includes("owner")) {
      DEFAULT_ROLE_PERMISSIONS.admin.forEach((p) => permissions.add(p));
    }

    const { data: campaignAccess } = await supabase
      .from("member_campaign_access")
      .select("campaign_id")
      .eq("member_id", membership.id);

    const allowedCampaignIds =
      campaignAccess && campaignAccess.length > 0
        ? campaignAccess
            .map((row) => row.campaign_id as string)
            .filter(Boolean)
        : null;

    return {
      configured: true,
      session: sessionData.session,
      userId,
      profileId: membership.profile_id,
      organizationId: membership.organization_id,
      memberId: membership.id,
      roleKeys,
      permissions: [...permissions],
      allowedCampaignIds,
    };
  } catch (e) {
    logAltusError("AUTH_ERROR", "getOrgAuthContext failed", {
      reason: e instanceof Error ? e.message : "unknown",
    });
    return { ...EMPTY, configured: true };
  }
}

export function hasPermission(
  ctx: OrgAuthContext,
  permission: PermissionKey,
): boolean {
  return ctx.permissions.includes(permission);
}
