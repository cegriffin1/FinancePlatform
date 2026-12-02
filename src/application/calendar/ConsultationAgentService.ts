/**
 * Authorized consultation agents for Highwater native scheduling.
 * Assignment: next available among accepting + availability-confirmed agents.
 */

import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { getSimStore } from "@/application/growth/simulationStore";

export type ConsultationAgent = {
  id: string;
  organizationId: string;
  memberId: string;
  profileId: string;
  campaignId: string | null;
  displayName: string;
  acceptingAppointments: boolean;
  availabilityConfirmedAt: string | null;
};

type SimAgentStore = {
  agents: ConsultationAgent[];
};

function simAgents(): SimAgentStore {
  const store = getSimStore() as ReturnType<typeof getSimStore> & {
    __consultationAgents?: SimAgentStore;
  };
  if (!store.__consultationAgents) {
    store.__consultationAgents = { agents: [] };
  }
  return store.__consultationAgents;
}

function mapRow(row: Record<string, unknown>): ConsultationAgent {
  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    memberId: String(row.member_id),
    profileId: String(row.profile_id),
    campaignId: row.campaign_id ? String(row.campaign_id) : null,
    displayName: String(row.display_name ?? "Consultation agent"),
    acceptingAppointments: Boolean(row.accepting_appointments),
    availabilityConfirmedAt: row.availability_confirmed_at
      ? String(row.availability_confirmed_at)
      : null,
  };
}

export async function listConsultationAgents(
  organizationId: string,
  campaignId?: string | null,
): Promise<ConsultationAgent[]> {
  if (!isSupabaseDataMode()) {
    return simAgents().agents.filter(
      (a) =>
        a.organizationId === organizationId &&
        (!campaignId || !a.campaignId || a.campaignId === campaignId),
    );
  }
  const supabase = createSupabaseServiceClient();
  const q = supabase
    .from("consultation_agents")
    .select("*")
    .eq("organization_id", organizationId);
  const { data, error } = await q;
  if (error) return [];
  return (data ?? [])
    .map((r) => mapRow(r as Record<string, unknown>))
    .filter(
      (a) => !campaignId || !a.campaignId || a.campaignId === campaignId,
    );
}

export async function upsertConsultationAgent(input: {
  organizationId: string;
  memberId: string;
  profileId: string;
  displayName: string;
  campaignId?: string | null;
  acceptingAppointments?: boolean;
  confirmAvailability?: boolean;
}): Promise<ConsultationAgent> {
  const payload = {
    organization_id: input.organizationId,
    member_id: input.memberId,
    profile_id: input.profileId,
    display_name: input.displayName,
    campaign_id: input.campaignId ?? null,
    accepting_appointments: input.acceptingAppointments ?? true,
    availability_confirmed_at: input.confirmAvailability
      ? new Date().toISOString()
      : undefined,
    updated_at: new Date().toISOString(),
  };

  if (!isSupabaseDataMode()) {
    const existing = simAgents().agents.find(
      (a) =>
        a.organizationId === input.organizationId &&
        a.memberId === input.memberId,
    );
    if (existing) {
      existing.displayName = input.displayName;
      existing.acceptingAppointments = input.acceptingAppointments ?? true;
      existing.campaignId = input.campaignId ?? null;
      if (input.confirmAvailability) {
        existing.availabilityConfirmedAt = new Date().toISOString();
      }
      return existing;
    }
    const created: ConsultationAgent = {
      id: crypto.randomUUID(),
      organizationId: input.organizationId,
      memberId: input.memberId,
      profileId: input.profileId,
      campaignId: input.campaignId ?? null,
      displayName: input.displayName,
      acceptingAppointments: input.acceptingAppointments ?? true,
      availabilityConfirmedAt: input.confirmAvailability
        ? new Date().toISOString()
        : null,
    };
    simAgents().agents.push(created);
    return created;
  }

  const supabase = createSupabaseServiceClient();
  const row: Record<string, unknown> = { ...payload };
  if (!input.confirmAvailability) {
    delete row.availability_confirmed_at;
  }
  const { data, error } = await supabase
    .from("consultation_agents")
    .upsert(row, { onConflict: "organization_id,member_id" })
    .select("*")
    .single();
  if (error || !data) {
    throw new Error(error?.message ?? "CONSULTATION_AGENT_UPSERT_FAILED");
  }
  return mapRow(data as Record<string, unknown>);
}

export async function confirmAgentAvailability(input: {
  organizationId: string;
  memberId: string;
}): Promise<ConsultationAgent | null> {
  if (!isSupabaseDataMode()) {
    const agent = simAgents().agents.find(
      (a) =>
        a.organizationId === input.organizationId &&
        a.memberId === input.memberId,
    );
    if (!agent) return null;
    agent.availabilityConfirmedAt = new Date().toISOString();
    agent.acceptingAppointments = true;
    return agent;
  }
  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase
    .from("consultation_agents")
    .update({
      availability_confirmed_at: new Date().toISOString(),
      accepting_appointments: true,
      updated_at: new Date().toISOString(),
    })
    .eq("organization_id", input.organizationId)
    .eq("member_id", input.memberId)
    .select("*")
    .maybeSingle();
  if (error || !data) return null;
  return mapRow(data as Record<string, unknown>);
}

export async function countConfirmedAgents(
  organizationId: string,
): Promise<number> {
  const agents = await listConsultationAgents(organizationId);
  return agents.filter(
    (a) => a.acceptingAppointments && a.availabilityConfirmedAt,
  ).length;
}

/**
 * Next available: fewest upcoming confirmed appointments, then stable by name.
 */
export async function pickNextConsultationAgent(input: {
  organizationId: string;
  campaignId?: string | null;
  startsAtIso: string;
}): Promise<ConsultationAgent | null> {
  const agents = (await listConsultationAgents(
    input.organizationId,
    input.campaignId,
  )).filter((a) => a.acceptingAppointments && a.availabilityConfirmedAt);

  if (agents.length === 0) return null;
  if (agents.length === 1) return agents[0]!;

  const load = new Map<string, number>();
  for (const a of agents) load.set(a.profileId, 0);

  if (!isSupabaseDataMode()) {
    for (const appt of getSimStore().appointments) {
      if (
        appt.organization_id === input.organizationId &&
        (appt.status === "confirmed" || appt.status === "scheduled") &&
        appt.scheduled_at >= input.startsAtIso
      ) {
        const key = appt.agent_id;
        if (load.has(key)) load.set(key, (load.get(key) ?? 0) + 1);
      }
    }
  } else {
    const supabase = createSupabaseServiceClient();
    const { data } = await supabase
      .from("lead_appointments")
      .select("agent_id,status,scheduled_at")
      .eq("organization_id", input.organizationId)
      .in("status", ["confirmed", "scheduled"])
      .gte("scheduled_at", input.startsAtIso)
      .limit(500);
    for (const row of data ?? []) {
      const id = row.agent_id ? String(row.agent_id) : "";
      if (id && load.has(id)) load.set(id, (load.get(id) ?? 0) + 1);
    }
  }

  const ranked = [...agents].sort((a, b) => {
    const la = load.get(a.profileId) ?? 0;
    const lb = load.get(b.profileId) ?? 0;
    if (la !== lb) return la - lb;
    return a.displayName.localeCompare(b.displayName);
  });
  return ranked[0] ?? null;
}
