import type { PropsWithChildren } from "react";
import { AppShell } from "@/components/shell/AppShell";
import type { WorkspaceOption } from "@/components/shell/WorkspaceSwitcher";
import { getOrgAuthContext } from "@/application/auth/getOrgAuthContext";
import { workspaceDisplayName } from "@/application/auth/activeOrganization";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { isSupabaseDataMode } from "@/lib/dataMode";

async function resolveWorkspaces(userId: string | null, activeOrganizationId: string | null) {
  if (!userId || !isSupabaseDataMode()) {
    return {
      orgName: "Your organization",
      organizations: [] as WorkspaceOption[],
    };
  }
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase
      .from("organization_members")
      .select("id, organization_id, status, organizations(id, slug, name)")
      .eq("profile_id", userId)
      .eq("status", "active")
      .order("updated_at", { ascending: false })
      .limit(20);
    const organizations: WorkspaceOption[] = (data ?? []).map((row) => {
      const org = row.organizations as
        | { id?: string; slug?: string; name?: string }
        | { id?: string; slug?: string; name?: string }[]
        | null;
      const orgRow = Array.isArray(org) ? org[0] : org;
      const id = String(row.organization_id);
      const slug = String(orgRow?.slug ?? "");
      const name = String(orgRow?.name ?? "Organization");
      return {
        id,
        slug,
        name,
        displayName: workspaceDisplayName({ slug, name }),
        active: id === activeOrganizationId,
      };
    });
    const active =
      organizations.find((o) => o.id === activeOrganizationId) ??
      organizations[0];
    return {
      orgName: active?.displayName ?? "Your organization",
      organizations,
    };
  } catch {
    return {
      orgName: "Your organization",
      organizations: [] as WorkspaceOption[],
    };
  }
}

export default async function AppLayout({ children }: PropsWithChildren) {
  const auth = await getOrgAuthContext();
  const userLabel = auth.userId
    ? `Authenticated · ${auth.userId.slice(0, 8)}…`
    : auth.configured
      ? "Not signed in"
      : "Local shell · Supabase not configured";
  const { orgName, organizations } = await resolveWorkspaces(
    auth.userId,
    auth.organizationId,
  );

  return (
    <AppShell
      orgName={orgName}
      userLabel={userLabel}
      organizations={organizations}
      activeOrganizationId={auth.organizationId}
    >
      {children}
    </AppShell>
  );
}
