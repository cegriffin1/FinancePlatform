import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { getOrgAuthContext } from "@/application/auth/getOrgAuthContext";
import {
  ACTIVE_ORGANIZATION_COOKIE,
  workspaceDisplayName,
} from "@/application/auth/activeOrganization";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { isSupabaseDataMode } from "@/lib/dataMode";

export type WorkspaceOrganizationDto = {
  id: string;
  slug: string;
  name: string;
  displayName: string;
  memberId: string;
  active: boolean;
};

async function listMembershipsForUser(userId: string) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("organization_members")
    .select(
      "id, organization_id, status, organizations(id, slug, name)",
    )
    .eq("profile_id", userId)
    .eq("status", "active")
    .order("updated_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return data ?? [];
}

export async function GET() {
  const auth = await getOrgAuthContext();
  if (!auth.userId) {
    return NextResponse.json(
      { error: "Authentication required", code: "AUTH_REQUIRED" },
      { status: 401 },
    );
  }
  if (!isSupabaseDataMode()) {
    return NextResponse.json({
      organizations: [],
      activeOrganizationId: auth.organizationId,
    });
  }

  try {
    const rows = await listMembershipsForUser(auth.userId);
    const organizations: WorkspaceOrganizationDto[] = rows.map((row) => {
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
        memberId: String(row.id),
        active: id === auth.organizationId,
      };
    });

    // Persist the resolved default (ALTUS for multi-org founders) across sessions.
    if (auth.organizationId) {
      const cookieStore = await cookies();
      const existing = cookieStore.get(ACTIVE_ORGANIZATION_COOKIE)?.value;
      if (existing !== auth.organizationId) {
        cookieStore.set(ACTIVE_ORGANIZATION_COOKIE, auth.organizationId, {
          httpOnly: true,
          secure: true,
          sameSite: "lax",
          path: "/",
          maxAge: 60 * 60 * 24 * 400,
        });
      }
    }

    return NextResponse.json({
      organizations,
      activeOrganizationId: auth.organizationId,
      canViewAllOrganizations: organizations.length > 1,
    });
  } catch (e) {
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : "Unable to load workspaces",
        code: "DATABASE_ERROR",
      },
      { status: 503 },
    );
  }
}

export async function POST(request: Request) {
  const auth = await getOrgAuthContext();
  if (!auth.userId) {
    return NextResponse.json(
      { error: "Authentication required", code: "AUTH_REQUIRED" },
      { status: 401 },
    );
  }

  const body = z
    .object({
      organizationId: z.string().uuid(),
    })
    .safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  if (!isSupabaseDataMode()) {
    return NextResponse.json({ ok: true, organizationId: body.data.organizationId });
  }

  try {
    const rows = await listMembershipsForUser(auth.userId);
    const membership = rows.find(
      (row) => String(row.organization_id) === body.data.organizationId,
    );
    if (!membership) {
      return NextResponse.json(
        { error: "Not a member of that organization", code: "FORBIDDEN" },
        { status: 403 },
      );
    }

    // Persist preference for subsequent requests / logins.
    const cookieStore = await cookies();
    cookieStore.set(ACTIVE_ORGANIZATION_COOKIE, body.data.organizationId, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 400,
    });

    // Keep membership recency aligned for tools that still read updated_at.
    const admin = createSupabaseServiceClient();
    await admin
      .from("organization_members")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", membership.id)
      .eq("profile_id", auth.userId);

    const org = membership.organizations as
      | { slug?: string; name?: string }
      | { slug?: string; name?: string }[]
      | null;
    const orgRow = Array.isArray(org) ? org[0] : org;

    return NextResponse.json({
      ok: true,
      organizationId: body.data.organizationId,
      displayName: workspaceDisplayName({
        slug: orgRow?.slug,
        name: orgRow?.name,
      }),
    });
  } catch (e) {
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : "Unable to switch workspace",
        code: "DATABASE_ERROR",
      },
      { status: 503 },
    );
  }
}
