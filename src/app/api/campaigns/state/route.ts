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
import { isLeadVisibleToAgent } from "@/application/auth/campaignLeadAccess";

export async function GET() {
  const auth = await requireOrgAuth({ permission: "leads.view_own" });
  if (!auth.ok) return auth.response;

  // Durable org-scoped leads when in supabase mode
  if (isSupabaseDataMode() && auth.ctx.organizationId) {
    try {
      const supabase = createSupabaseServiceClient();
      const orgId = auth.ctx.organizationId;
      const allowed = auth.ctx.allowedCampaignIds;
      let leadsQuery = supabase
        .from("leads")
        .select("*")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false })
        .limit(500);
      if (allowed !== null) {
        leadsQuery =
          allowed.length === 0
            ? leadsQuery.eq("id", "00000000-0000-0000-0000-000000000000")
            : leadsQuery.in("campaign_id", allowed);
      }
      let campaignsQuery = supabase
        .from("campaigns")
        .select("*")
        .eq("organization_id", orgId)
        .limit(200);
      if (allowed !== null) {
        campaignsQuery =
          allowed.length === 0
            ? campaignsQuery.eq("id", "00000000-0000-0000-0000-000000000000")
            : campaignsQuery.in("id", allowed);
      }
      const [
        { data: leadRows, error },
        { data: campaignRows },
        { data: org },
        { count: callAttemptCount },
        { count: followUpOpenCount },
        { count: noteCount },
      ] = await Promise.all([
        leadsQuery,
        campaignsQuery,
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
      const scope = {
        organizationId: orgId,
        allowedCampaignIds: allowed,
      };
      const leadIds = (leadRows ?? []).map((l) => String(l.id));
      const { data: appointmentRows } = leadIds.length
        ? await supabase
            .from("lead_appointments")
            .select(
              "id,lead_id,organization_id,agent_id,agent_name,scheduled_at,preferred_contact_method,notes,status,created_by,created_at",
            )
            .eq("organization_id", orgId)
            .in("lead_id", leadIds)
            .order("scheduled_at", { ascending: true })
            .limit(1000)
        : { data: [] as Array<Record<string, unknown>> };
      const appointmentsByLead = new Map<string, Array<Record<string, unknown>>>();
      for (const row of appointmentRows ?? []) {
        const leadId = String(row.lead_id);
        const list = appointmentsByLead.get(leadId) ?? [];
        list.push(row);
        appointmentsByLead.set(leadId, list);
      }
      const leads = (leadRows ?? [])
        .map((l) =>
          mapDurableLead({
            ...l,
            appointments: appointmentsByLead.get(String(l.id)) ?? [],
          }),
        )
        .filter((l) => isLeadVisibleToAgent(l, scope));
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
