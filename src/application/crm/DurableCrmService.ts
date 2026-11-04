/**
 * Durable (Supabase) CRM mutations for Phase 1 calling + pipeline.
 * Simulation-store paths stay in RetirementCrmService / /api/crm sim branch.
 *
 * Schema note: crm_contact_attempts has no confirmation column — attempt vs
 * confirmed is encoded in `result` and classified via phase1Calling helpers.
 */

import { randomUUID } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { SimLead } from "@/application/growth/simulationStore";
import { mapDurableLead } from "@/application/growth/durableWorkspace";
import {
  classifyCallActivity,
  isAttemptOnlyCallResult,
  isMeaningfulPhase1CallOutcome,
  PHASE1_CALL_ATTEMPTED,
} from "@/domain/crm/phase1Calling";
import type { PipelineStage } from "@/domain/types/lead-intelligence";
import type {
  CrmContactAttempt,
  CrmFollowUp,
  CrmFollowUpType,
  CrmNote,
} from "@/domain/types/retirement-crm";
import { DataModeError } from "@/lib/dataMode";

const ATTEMPT_DEDUP_MS = 120_000;

type DurableLeadRow = Record<string, unknown> & {
  id: string;
  organization_id: string;
};

export type HydratedDurableLead = SimLead & {
  dataMode: "supabase";
};

function asUuidOrNull(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim();
  if (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      v,
    )
  ) {
    return v;
  }
  return null;
}

function mapAttemptRow(row: {
  id: string;
  lead_id: string;
  channel: string;
  result: string | null;
  created_by: string | null;
  created_at: string;
}): CrmContactAttempt {
  const classified = classifyCallActivity(row.result);
  return {
    id: row.id,
    lead_id: row.lead_id,
    channel: row.channel as CrmContactAttempt["channel"],
    result: row.result,
    confirmation: classified.confirmation,
    created_by: row.created_by,
    created_at: row.created_at,
  };
}

function mapNoteRow(row: {
  id: string;
  lead_id: string;
  body: string;
  created_by: string | null;
  created_at: string;
}): CrmNote {
  return {
    id: row.id,
    lead_id: row.lead_id,
    body: row.body,
    created_by: row.created_by,
    created_at: row.created_at,
  };
}

function mapFollowUpRow(row: {
  id: string;
  organization_id: string | null;
  lead_id: string;
  type: string;
  title: string;
  body: string | null;
  due_at: string | null;
  status: string;
  created_by: string | null;
  created_at: string;
  completed_at: string | null;
}): CrmFollowUp {
  return {
    id: row.id,
    lead_id: row.lead_id,
    organization_id: row.organization_id,
    type: row.type as CrmFollowUpType,
    title: row.title,
    body: row.body,
    due_at: row.due_at,
    status: row.status === "done" ? "done" : "open",
    created_by: row.created_by,
    created_at: row.created_at,
    completed_at: row.completed_at,
  };
}

export class DurableCrmService {
  constructor(private readonly supabase: SupabaseClient) {}

  /** Tenant-scoped lead load. Missing/other-tenant → null (caller maps to 404/403). */
  async getLeadForOrganization(
    leadId: string,
    organizationId: string,
  ): Promise<HydratedDurableLead | null> {
    const { data: lead, error } = await this.supabase
      .from("leads")
      .select("*")
      .eq("id", leadId)
      .eq("organization_id", organizationId)
      .maybeSingle();
    if (error) {
      throw new DataModeError(error.message);
    }
    if (!lead) return null;
    return this.hydrate(lead as DurableLeadRow, organizationId);
  }

  private async hydrate(
    lead: DurableLeadRow,
    organizationId: string,
  ): Promise<HydratedDurableLead> {
    const leadId = lead.id;
    const [{ data: attempts }, { data: notes }, { data: followUps }] =
      await Promise.all([
        this.supabase
          .from("crm_contact_attempts")
          .select("*")
          .eq("lead_id", leadId)
          .eq("organization_id", organizationId)
          .order("created_at", { ascending: true }),
        this.supabase
          .from("crm_notes")
          .select("*")
          .eq("lead_id", leadId)
          .eq("organization_id", organizationId)
          .order("created_at", { ascending: true }),
        this.supabase
          .from("crm_follow_ups")
          .select("*")
          .eq("lead_id", leadId)
          .eq("organization_id", organizationId)
          .order("created_at", { ascending: true }),
      ]);

    const mapped = mapDurableLead({
      ...lead,
      state:
        (lead.state as string | null | undefined) ??
        (lead.territory as string | null | undefined) ??
        "",
      pipeline_stage:
        (lead.crm_pipeline_stage as string | null | undefined) ??
        (lead.pipeline_stage as string | null | undefined) ??
        "NEW",
    });

    const hydrated = {
      ...mapped,
      pipeline_stage: mapped.pipeline_stage ?? "NEW",
      state: String(mapped.state ?? mapped.territory ?? ""),
      contact_attempts: (attempts ?? []).map((r) =>
        mapAttemptRow(r as never),
      ),
      crm_notes: (notes ?? []).map((r) => mapNoteRow(r as never)),
      follow_ups: (followUps ?? []).map((r) => mapFollowUpRow(r as never)),
      assessment_answers:
        mapped.assessment_answers &&
        typeof mapped.assessment_answers === "object"
          ? (mapped.assessment_answers as Record<string, string>)
          : {},
      dataMode: "supabase" as const,
    };

    return hydrated as HydratedDurableLead;
  }

  async recordContactAttempt(
    lead: HydratedDurableLead,
    input: {
      channel: "call" | "email" | "sms";
      result?: string | null;
      confirmation?: "attempted" | "confirmed";
      createdBy?: string | null;
    },
  ): Promise<HydratedDurableLead> {
    const orgId = lead.organization_id;
    if (!orgId) throw new DataModeError("Lead missing organization_id");

    const result =
      input.result ??
      (input.channel === "call" ? PHASE1_CALL_ATTEMPTED : input.channel);
    const confirmation =
      input.confirmation ?? classifyCallActivity(result).confirmation;

    // Idempotent dial attempts: reuse recent identical attempted call.
    if (
      input.channel === "call" &&
      confirmation === "attempted" &&
      isAttemptOnlyCallResult(result)
    ) {
      const recent = (lead.contact_attempts ?? [])
        .filter((a) => a.channel === "call")
        .filter((a) => (a.confirmation ?? "attempted") === "attempted")
        .at(-1);
      if (
        recent &&
        Date.now() - new Date(recent.created_at).getTime() < ATTEMPT_DEDUP_MS
      ) {
        return lead;
      }
    }

    const createdBy = asUuidOrNull(input.createdBy);
    const { error } = await this.supabase.from("crm_contact_attempts").insert({
      id: randomUUID(),
      organization_id: orgId,
      lead_id: lead.id,
      channel: input.channel,
      result,
      created_by: createdBy,
    });
    if (error) throw new DataModeError(error.message);

    await this.appendEvent(orgId, lead.id, "contact_attempted", {
      channel: input.channel,
      result,
      confirmation,
      completed_call: confirmation === "confirmed",
    });

    // Attempted dials still move NEW → CONTACTED without claiming completion.
    const stage = String(lead.pipeline_stage ?? "NEW");
    if (
      !stage ||
      stage === "NEW" ||
      stage === "APPOINTMENT_SET" ||
      stage === "VERIFIED"
    ) {
      await this.setStage(lead, "CONTACTED", `Contact via ${input.channel}`);
      return (await this.getLeadForOrganization(lead.id, orgId))!;
    }

    if (
      confirmation === "confirmed" &&
      isMeaningfulPhase1CallOutcome(result)
    ) {
      // Meaningful confirmed outcomes leave pipeline as-is unless UI sets stage.
    }

    return (await this.getLeadForOrganization(lead.id, orgId))!;
  }

  async addNote(
    lead: HydratedDurableLead,
    body: string,
    createdBy?: string | null,
  ): Promise<HydratedDurableLead> {
    const orgId = lead.organization_id;
    if (!orgId) throw new DataModeError("Lead missing organization_id");
    const { error } = await this.supabase.from("crm_notes").insert({
      id: randomUUID(),
      organization_id: orgId,
      lead_id: lead.id,
      body,
      created_by: asUuidOrNull(createdBy),
    });
    if (error) throw new DataModeError(error.message);
    await this.appendEvent(orgId, lead.id, "note_added", { preview: body.slice(0, 120) });
    return (await this.getLeadForOrganization(lead.id, orgId))!;
  }

  async createFollowUp(
    lead: HydratedDurableLead,
    input: {
      type: CrmFollowUpType;
      title: string;
      body?: string | null;
      dueAt?: string | null;
      createdBy?: string | null;
    },
  ): Promise<HydratedDurableLead> {
    const orgId = lead.organization_id;
    if (!orgId) throw new DataModeError("Lead missing organization_id");
    const id = randomUUID();
    const { error } = await this.supabase.from("crm_follow_ups").insert({
      id,
      organization_id: orgId,
      lead_id: lead.id,
      type: input.type,
      title: input.title,
      body: input.body ?? null,
      due_at: input.dueAt ?? null,
      status: "open",
      created_by: asUuidOrNull(input.createdBy),
    });
    if (error) throw new DataModeError(error.message);
    await this.appendEvent(orgId, lead.id, "follow_up_created", {
      follow_up_id: id,
      type: input.type,
      due_at: input.dueAt ?? null,
    });
    return (await this.getLeadForOrganization(lead.id, orgId))!;
  }

  async completeFollowUp(
    lead: HydratedDurableLead,
    followUpId: string,
  ): Promise<HydratedDurableLead> {
    const orgId = lead.organization_id;
    if (!orgId) throw new DataModeError("Lead missing organization_id");
    const { data, error } = await this.supabase
      .from("crm_follow_ups")
      .update({
        status: "done",
        completed_at: new Date().toISOString(),
      })
      .eq("id", followUpId)
      .eq("lead_id", lead.id)
      .eq("organization_id", orgId)
      .select("id")
      .maybeSingle();
    if (error) throw new DataModeError(error.message);
    if (!data) throw new Error("Follow-up not found");
    await this.appendEvent(orgId, lead.id, "follow_up_completed", {
      follow_up_id: followUpId,
    });
    return (await this.getLeadForOrganization(lead.id, orgId))!;
  }

  async setStage(
    lead: HydratedDurableLead,
    stage: PipelineStage,
    reason?: string,
  ): Promise<HydratedDurableLead> {
    const orgId = lead.organization_id;
    if (!orgId) throw new DataModeError("Lead missing organization_id");
    const { error } = await this.supabase
      .from("leads")
      .update({
        crm_pipeline_stage: stage,
        updated_at: new Date().toISOString(),
      })
      .eq("id", lead.id)
      .eq("organization_id", orgId);
    if (error) throw new DataModeError(error.message);
    await this.appendEvent(orgId, lead.id, "pipeline_stage_changed", {
      stage,
      reason: reason ?? null,
    });
    return (await this.getLeadForOrganization(lead.id, orgId))!;
  }

  private async appendEvent(
    organizationId: string,
    leadId: string,
    eventType: string,
    payload: Record<string, unknown>,
  ) {
    const { error } = await this.supabase.from("lead_events").insert({
      id: randomUUID(),
      organization_id: organizationId,
      lead_id: leadId,
      event_type: eventType,
      occurred_at: new Date().toISOString(),
      actor_profile_id: null,
      payload,
    });
    // Events are best-effort — do not fail the CRM mutation if telemetry insert fails.
    if (error) {
      // swallow; caller already mutated primary tables
    }
  }
}
