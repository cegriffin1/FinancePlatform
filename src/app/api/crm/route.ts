import { NextResponse } from "next/server";
import { z } from "zod";
import { getSimStore } from "@/application/growth/simulationStore";
import { RetirementCrmService } from "@/application/crm/RetirementCrmService";
import { DurableCrmService } from "@/application/crm/DurableCrmService";
import { PIPELINE_STAGES } from "@/domain/types/lead-intelligence";
import {
  AGENT_CRM_OUTCOMES,
  CRM_FOLLOW_UP_TYPES,
} from "@/domain/types/retirement-crm";
import {
  requireOrgAuth,
  assertSameOrganization,
} from "@/infrastructure/security/requireOrgAuth";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { logAltusError } from "@/lib/observability";
import { mapDurableLead } from "@/application/growth/durableWorkspace";
import type { SimLead } from "@/application/growth/simulationStore";
import {
  assertCampaignAccess,
  isLeadVisibleToAgent,
} from "@/application/auth/campaignLeadAccess";

export async function GET() {
  const auth = await requireOrgAuth({ permission: "leads.view_own" });
  if (!auth.ok) return auth.response;

  const orgId = auth.ctx.organizationId;
  const crm = new RetirementCrmService();
  const campaignScope = {
    organizationId: orgId,
    allowedCampaignIds: auth.ctx.allowedCampaignIds,
  };

  if (isSupabaseDataMode() && orgId) {
    try {
      const supabase = createSupabaseServiceClient();
      let query = supabase
        .from("leads")
        .select("*")
        .eq("organization_id", orgId)
        .order("created_at", { ascending: false })
        .limit(500);
      if (auth.ctx.allowedCampaignIds !== null) {
        if (auth.ctx.allowedCampaignIds.length === 0) {
          query = query.eq("id", "00000000-0000-0000-0000-000000000000");
        } else {
          query = query.in("campaign_id", auth.ctx.allowedCampaignIds);
        }
      }
      const { data: rows, error } = await query;
      if (error) throw error;

      const leadIds = (rows ?? []).map((r) => String(r.id));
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

      const leads = (rows ?? [])
        .map(
          (row) =>
            mapDurableLead({
              ...row,
              appointments: appointmentsByLead.get(String(row.id)) ?? [],
            }) as unknown as SimLead,
        )
        .filter((lead) => isLeadVisibleToAgent(lead, campaignScope));
      const [
        { count: callAttemptCount },
        { count: followUpOpenCount },
        { count: noteCount },
      ] = await Promise.all([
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
      const home = crm.buildAgentHome(leads, "Advisor");
      const followUps = crm.groupFollowUps(leads);
      return NextResponse.json({
        home,
        followUps,
        leads,
        activity: {
          leads: leads.length,
          call_attempts: callAttemptCount ?? 0,
          open_follow_ups: followUpOpenCount ?? 0,
          notes: noteCount ?? 0,
        },
        ownership_config: getSimStore().ownership_config,
        pipeline_stages: PIPELINE_STAGES,
        dataMode: "supabase",
      });
    } catch (e) {
      logAltusError("DATABASE_ERROR", "Failed to load durable CRM home", {
        reason: e instanceof Error ? e.message : "unknown",
      });
      return NextResponse.json(
        { error: "Unable to load CRM workspace", code: "DATABASE_ERROR" },
        { status: 503 },
      );
    }
  }

  const store = getSimStore();
  const leads = (orgId
    ? store.leads.filter(
        (l) =>
          l.organization_id === orgId ||
          l.assigned_organization_id === orgId ||
          !l.organization_id,
      )
    : store.leads
  ).filter((l) => isLeadVisibleToAgent(l, campaignScope));
  const home = crm.buildAgentHome(leads, "Advisor");
  const followUps = crm.groupFollowUps(leads);
  return NextResponse.json({
    home,
    followUps,
    leads,
    ownership_config: store.ownership_config,
    pipeline_stages: PIPELINE_STAGES,
    dataMode: "simulation",
  });
}

export async function POST(request: Request) {
  const auth = await requireOrgAuth({ permission: "leads.update" });
  if (!auth.ok) return auth.response;

  const store = getSimStore();
  const body = await request.json();
  const action = body.action as string;
  const crm = new RetirementCrmService();
  const orgId = auth.ctx.organizationId;

  if (action === "update_ownership_config") {
    const parsed = z
      .object({ ownership_period_days: z.number().int().positive() })
      .parse(body);
    store.ownership_config = {
      ownership_period_days: parsed.ownership_period_days,
    };
    return NextResponse.json({
      ok: true,
      ownership_config: store.ownership_config,
    });
  }

  const leadId = z.string().uuid().parse(body.lead_id);

  // Durable path — never fall back to simulation for supabase-mode misses.
  if (isSupabaseDataMode()) {
    if (!orgId) {
      return NextResponse.json(
        { error: "Organization required", code: "AUTHORIZATION_ERROR" },
        { status: 403 },
      );
    }

    try {
      const durable = new DurableCrmService(createSupabaseServiceClient());
      const lead = await durable.getLeadForOrganization(leadId, orgId);
      if (!lead) {
        // Distinguish missing vs cross-tenant: probe without leaking existence across orgs.
        return NextResponse.json({ error: "Lead not found" }, { status: 404 });
      }
      if (
        !assertSameOrganization(
          auth.ctx,
          lead.organization_id ?? lead.assigned_organization_id,
        )
      ) {
        return NextResponse.json(
          { error: "Forbidden", code: "AUTHORIZATION_ERROR" },
          { status: 403 },
        );
      }
      if (
        !isLeadVisibleToAgent(lead, {
          organizationId: orgId,
          allowedCampaignIds: auth.ctx.allowedCampaignIds,
        }) ||
        !assertCampaignAccess(
          {
            organizationId: orgId,
            allowedCampaignIds: auth.ctx.allowedCampaignIds,
          },
          lead.campaign_id,
        )
      ) {
        return NextResponse.json({ error: "Lead not found" }, { status: 404 });
      }

      const actor = auth.ctx.userId ?? auth.ctx.profileId ?? null;

      if (action === "set_stage") {
        const parsed = z
          .object({ stage: z.enum(PIPELINE_STAGES) })
          .parse(body);
        const updated = await durable.setStage(lead, parsed.stage);
        return NextResponse.json({
          ok: true,
          lead: updated,
          dataMode: "supabase",
        });
      }

      if (action === "add_note") {
        const parsed = z.object({ body: z.string().min(1) }).parse(body);
        const updated = await durable.addNote(lead, parsed.body, actor);
        return NextResponse.json({
          ok: true,
          lead: updated,
          dataMode: "supabase",
        });
      }

      if (action === "create_follow_up") {
        const parsed = z
          .object({
            type: z.enum(CRM_FOLLOW_UP_TYPES),
            title: z.string().min(1),
            body: z.string().nullable().optional(),
            due_at: z.string().nullable().optional(),
          })
          .parse(body);
        const updated = await durable.createFollowUp(lead, {
          type: parsed.type,
          title: parsed.title,
          body: parsed.body,
          dueAt: parsed.due_at,
          createdBy: actor,
        });
        return NextResponse.json({
          ok: true,
          lead: updated,
          dataMode: "supabase",
        });
      }

      if (action === "complete_follow_up") {
        const parsed = z.object({ follow_up_id: z.string().uuid() }).parse(body);
        const updated = await durable.completeFollowUp(
          lead,
          parsed.follow_up_id,
        );
        return NextResponse.json({
          ok: true,
          lead: updated,
          dataMode: "supabase",
        });
      }

      if (action === "contact_attempt") {
        const parsed = z
          .object({
            channel: z.enum(["call", "email", "sms"]),
            result: z.string().nullable().optional(),
            confirmation: z.enum(["attempted", "confirmed"]).optional(),
          })
          .parse(body);
        const updated = await durable.recordContactAttempt(lead, {
          channel: parsed.channel,
          result: parsed.result,
          confirmation: parsed.confirmation,
          createdBy: actor,
        });
        return NextResponse.json({
          ok: true,
          lead: updated,
          dataMode: "supabase",
        });
      }

      if (action === "manual_assign" || action === "outcome" || action === "sync_crm") {
        return NextResponse.json(
          {
            error:
              "Action not available for durable leads in this beta slice",
            code: "NOT_IMPLEMENTED",
          },
          { status: 501 },
        );
      }

      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
    } catch (e) {
      logAltusError("DATABASE_ERROR", "Durable CRM mutation failed", {
        reason: e instanceof Error ? e.message : "unknown",
        action,
      });
      return NextResponse.json(
        {
          error: e instanceof Error ? e.message : "Failed",
          code: "DATABASE_ERROR",
        },
        { status: 400 },
      );
    }
  }

  // Simulation-only path
  const lead = store.leads.find((l) => l.id === leadId);
  if (!lead) {
    return NextResponse.json({ error: "Lead not found" }, { status: 404 });
  }
  if (
    auth.ctx.organizationId &&
    !assertSameOrganization(
      auth.ctx,
      lead.organization_id ?? lead.assigned_organization_id,
    ) &&
    lead.organization_id
  ) {
    return NextResponse.json(
      { error: "Forbidden", code: "AUTHORIZATION_ERROR" },
      { status: 403 },
    );
  }

  try {
    if (action === "manual_assign") {
      const parsed = z
        .object({
          owner_label: z.string().min(1),
          organization_id: z.string().optional(),
          reason: z.string().optional(),
        })
        .parse(body);
      const assignOrgId =
        parsed.organization_id ??
        lead.assigned_organization_id ??
        lead.organization_id ??
        store.organizations[0]!.id;
      const { LeadOwnershipService } = await import(
        "@/application/crm/RetirementCrmService"
      );
      new LeadOwnershipService().assign(lead, {
        organizationId: assignOrgId,
        ownerLabel: parsed.owner_label,
        source: "manual_assign",
      });
      lead.assignment_reason =
        parsed.reason ?? "Manual assignment by admin";
      lead.routing_attention = null;
      lead.distribution_status = "assigned";
      lead.status = "qualified";
      lead.assigned_agent_label = parsed.owner_label;
      const { SpeedToLeadService } = await import(
        "@/application/crm/SpeedToLeadService"
      );
      new SpeedToLeadService().markAssigned(lead);
      try {
        const { notifyAgentsBestEffort } = await import(
          "@/application/notifications/agentEmailNotifications"
        );
        const label = parsed.owner_label.toLowerCase();
        const agentEmail = label.includes("norge")
          ? "norge@rhpinsurance.com"
          : label.includes("alex")
            ? "amars.financial@gmail.com"
            : null;
        if (agentEmail && assignOrgId) {
          notifyAgentsBestEffort({
            eventType: "lead_assigned",
            organizationId: assignOrgId,
            campaignId: lead.campaign_id ?? null,
            leadId: lead.id,
            appointmentStatus: "assigned",
            assignedAgentName: parsed.owner_label,
            assignedAgentEmail: agentEmail,
            dedupeGroup: `assign:${lead.id}:${agentEmail}`,
          });
        }
      } catch {
        /* best-effort */
      }
      return NextResponse.json({ ok: true, lead, dataMode: "simulation" });
    }

    if (action === "set_stage") {
      const parsed = z
        .object({ stage: z.enum(PIPELINE_STAGES) })
        .parse(body);
      crm.setStage(lead, parsed.stage);
      return NextResponse.json({ ok: true, lead, dataMode: "simulation" });
    }

    if (action === "add_note") {
      const parsed = z.object({ body: z.string().min(1) }).parse(body);
      const note = crm.addNote(lead, parsed.body, body.created_by ?? "agent");
      return NextResponse.json({
        ok: true,
        lead,
        note,
        dataMode: "simulation",
      });
    }

    if (action === "create_follow_up") {
      const parsed = z
        .object({
          type: z.enum(CRM_FOLLOW_UP_TYPES),
          title: z.string().min(1),
          body: z.string().nullable().optional(),
          due_at: z.string().nullable().optional(),
        })
        .parse(body);
      const item = crm.createFollowUp(lead, {
        type: parsed.type,
        title: parsed.title,
        body: parsed.body,
        dueAt: parsed.due_at,
        createdBy: body.created_by ?? "agent",
      });
      return NextResponse.json({
        ok: true,
        lead,
        follow_up: item,
        dataMode: "simulation",
      });
    }

    if (action === "complete_follow_up") {
      const parsed = z.object({ follow_up_id: z.string() }).parse(body);
      crm.completeFollowUp(lead, parsed.follow_up_id);
      return NextResponse.json({ ok: true, lead, dataMode: "simulation" });
    }

    if (action === "contact_attempt") {
      const parsed = z
        .object({
          channel: z.enum(["call", "email", "sms"]),
          result: z.string().nullable().optional(),
          confirmation: z.enum(["attempted", "confirmed"]).optional(),
        })
        .parse(body);
      crm.recordContactAttempt(
        lead,
        parsed.channel,
        parsed.result,
        body.created_by ?? "agent",
        parsed.confirmation,
      );
      return NextResponse.json({ ok: true, lead, dataMode: "simulation" });
    }

    if (action === "outcome") {
      const parsed = z
        .object({
          outcome: z.enum(AGENT_CRM_OUTCOMES),
          reason: z.string().nullable().optional(),
        })
        .parse(body);
      crm.recordOutcome(lead, parsed.outcome, parsed.reason);
      return NextResponse.json({ ok: true, lead, dataMode: "simulation" });
    }

    if (action === "sync_crm") {
      const { AltusCRMProvider } = await import(
        "@/infrastructure/providers/AltusCRMProvider"
      );
      await new AltusCRMProvider().syncSimLead(lead);
      return NextResponse.json({ ok: true, dataMode: "simulation" });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Failed" },
      { status: 400 },
    );
  }
}
