import { NextResponse } from "next/server";
import { getSimStore } from "@/application/growth/simulationStore";
import { requireOrgAuth } from "@/infrastructure/security/requireOrgAuth";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { logAltusError } from "@/lib/observability";
import {
  enrichCampaignsWithLeadCounts,
  mapDurableLead,
} from "@/application/growth/durableWorkspace";

export async function GET() {
  const auth = await requireOrgAuth({ permission: "leads.view_own" });
  if (!auth.ok) return auth.response;

  // Durable org-scoped leads when in supabase mode
  if (isSupabaseDataMode() && auth.ctx.organizationId) {
    try {
      const supabase = createSupabaseServiceClient();
      const orgId = auth.ctx.organizationId;
      const [
        { data: leadRows, error },
        { data: campaignRows },
        { data: org },
        { count: callAttemptCount },
        { count: followUpOpenCount },
        { count: noteCount },
      ] = await Promise.all([
        supabase
          .from("leads")
          .select("*")
          .eq("organization_id", orgId)
          .order("created_at", { ascending: false })
          .limit(500),
        supabase
          .from("campaigns")
          .select("*")
          .eq("organization_id", orgId)
          .limit(200),
        supabase
          .from("organizations")
          .select("id, slug, name")
          .eq("id", orgId)
          .maybeSingle(),
        supabase
          .from("crm_contact_attempts")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", orgId)
          .eq("channel", "call"),
        supabase
          .from("crm_follow_ups")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", orgId)
          .eq("status", "open"),
        supabase
          .from("crm_notes")
          .select("id", { count: "exact", head: true })
          .eq("organization_id", orgId),
      ]);
      if (error) throw error;

      const orgSlug = org?.slug ? String(org.slug) : "org";
      const leads = (leadRows ?? []).map((l) => mapDurableLead(l));
      const campaigns = enrichCampaignsWithLeadCounts(
        (campaignRows ?? []).map((c) => ({
          ...c,
          organization_slug: orgSlug,
        })),
        leads,
      );

      return NextResponse.json({
        campaigns,
        leads,
        events: [],
        notifications: [],
        organizations: [
          {
            id: orgId,
            slug: orgSlug,
            name: org?.name ?? "Organization",
            tier: "growth",
          },
        ],
        activity: {
          leads: leads.length,
          call_attempts: callAttemptCount ?? 0,
          open_follow_ups: followUpOpenCount ?? 0,
          notes: noteCount ?? 0,
        },
        dataMode: "supabase",
      });
    } catch (e) {
      logAltusError("DATABASE_ERROR", "Failed to load org workspace state", {
        reason: e instanceof Error ? e.message : "unknown",
      });
      return NextResponse.json(
        { error: "Unable to load workspace data", code: "DATABASE_ERROR" },
        { status: 503 },
      );
    }
  }

  const store = getSimStore();
  const orgId = auth.ctx.organizationId;
  const leads = orgId
    ? store.leads.filter(
        (l) =>
          l.organization_id === orgId ||
          l.assigned_organization_id === orgId ||
          !l.organization_id,
      )
    : store.leads;
  const campaigns = orgId
    ? store.campaigns.filter(
        (c) => c.organization_id === orgId || !c.organization_id,
      )
    : store.campaigns;

  return NextResponse.json({
    campaigns: enrichCampaignsWithLeadCounts(campaigns, leads),
    leads,
    events: store.events.filter(
      (e) => !orgId || e.organization_id === orgId || !e.organization_id,
    ),
    notifications: store.notifications.filter(
      (n) => !orgId || n.organization_id === orgId,
    ),
    organizations: store.organizations.map((o) => ({
      id: o.id,
      slug: o.slug,
      name: o.name,
      tier: o.tier,
    })),
    dataMode: "simulation",
  });
}
