import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { getSimStore } from "@/application/growth/simulationStore";

export type CalendarAppointmentRow = {
  id: string;
  organizationId: string;
  leadId: string;
  leadName?: string | null;
  scheduledAt: string;
  endsAt?: string | null;
  durationMinutes?: number | null;
  timeZone?: string | null;
  status: string;
  agentName: string;
  isPreferenceOnly: boolean;
  syncStatus?: string | null;
  notes?: string | null;
};

export async function listOrganizationAppointments(input: {
  organizationId: string;
  fromIso?: string;
  toIso?: string;
  status?: string | null;
  limit?: number;
}): Promise<CalendarAppointmentRow[]> {
  const limit = Math.min(input.limit ?? 200, 500);

  if (!isSupabaseDataMode()) {
    return getSimStore()
      .appointments.filter((a) => {
        if (a.organization_id !== input.organizationId) return false;
        if (input.status && a.status !== input.status) return false;
        if (input.fromIso && a.scheduled_at < input.fromIso) return false;
        if (input.toIso && a.scheduled_at > input.toIso) return false;
        return true;
      })
      .slice(0, limit)
      .map((a) => {
        const lead = getSimStore().leads.find((l) => l.id === a.lead_id);
        return {
          id: a.id,
          organizationId: a.organization_id,
          leadId: a.lead_id,
          leadName: lead
            ? `${lead.first_name} ${lead.last_name}`.trim()
            : null,
          scheduledAt: a.scheduled_at,
          status: a.status,
          agentName: a.agent_name,
          isPreferenceOnly: a.status === "requested",
          notes: a.notes,
        };
      });
  }

  const supabase = createSupabaseServiceClient();
  let q = supabase
    .from("lead_appointments")
    .select(
      "id,organization_id,lead_id,scheduled_at,ends_at,duration_minutes,preferred_time_zone,status,agent_name,is_preference_only,sync_status,notes",
    )
    .eq("organization_id", input.organizationId)
    .order("scheduled_at", { ascending: true })
    .limit(limit);
  if (input.fromIso) q = q.gte("scheduled_at", input.fromIso);
  if (input.toIso) q = q.lte("scheduled_at", input.toIso);
  if (input.status) q = q.eq("status", input.status);

  const { data } = await q;
  const rows = data ?? [];
  const leadIds = [...new Set(rows.map((r) => String(r.lead_id)))];
  const names = new Map<string, string>();
  if (leadIds.length) {
    const { data: leads } = await supabase
      .from("leads")
      .select("id,first_name,last_name")
      .in("id", leadIds)
      .eq("organization_id", input.organizationId);
    for (const l of leads ?? []) {
      names.set(
        String(l.id),
        `${l.first_name ?? ""} ${l.last_name ?? ""}`.trim(),
      );
    }
  }

  return rows.map((r) => ({
    id: String(r.id),
    organizationId: String(r.organization_id),
    leadId: String(r.lead_id),
    leadName: names.get(String(r.lead_id)) ?? null,
    scheduledAt: String(r.scheduled_at),
    endsAt: (r.ends_at as string | null) ?? null,
    durationMinutes: (r.duration_minutes as number | null) ?? null,
    timeZone: (r.preferred_time_zone as string | null) ?? null,
    status: String(r.status),
    agentName: String(r.agent_name ?? ""),
    isPreferenceOnly: Boolean(r.is_preference_only),
    syncStatus: (r.sync_status as string | null) ?? null,
    notes: (r.notes as string | null) ?? null,
  }));
}

export async function listLeadAppointments(input: {
  organizationId: string;
  leadId: string;
}): Promise<CalendarAppointmentRow[]> {
  const all = await listOrganizationAppointments({
    organizationId: input.organizationId,
    limit: 100,
  });
  return all.filter((a) => a.leadId === input.leadId);
}
