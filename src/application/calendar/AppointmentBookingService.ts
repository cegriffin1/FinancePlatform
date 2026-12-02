/**
 * Hard booking workflow (gated). Preference-only path remains in appointmentRequestService.
 *
 * Steps: validate → recheck availability → transactional ALTUS reservation →
 * optional external calendar write → CRM update → founder notify.
 *
 * Does not claim cross-provider atomic guarantees.
 */

import { randomUUID } from "crypto";
import { revalidateConsultationSlot } from "@/domain/appointments/calendarBusyBlocks";
import type { ConsultationDurationMinutes } from "@/domain/appointments/consultationBooking";
import { getOrganizationAvailability } from "@/application/calendar/AvailabilityService";
import {
  createExternalConsultationEvent,
  deleteExternalConsultationEvent,
} from "@/application/calendar/CalendarConnectionService";
import { getOrganizationCalendarSettings } from "@/application/calendar/CalendarSettingsService";
import { canHardBookAppointments } from "@/lib/appointmentBookingGate";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { getSimStore } from "@/application/growth/simulationStore";
import { dispatchFounderAlert } from "@/infrastructure/ops/founderAlerts";
import { pickNextConsultationAgent } from "@/application/calendar/ConsultationAgentService";

export type HardBookInput = {
  organizationId: string;
  leadId: string;
  startsAtIso: string;
  durationMinutes: ConsultationDurationMinutes;
  timeZone: string;
  date: string;
  time: string;
  preferredContactMethod?: string;
  agentName?: string;
  agentId?: string | null;
  campaignId?: string | null;
  notes?: string;
};

export type HardBookResult =
  | {
      ok: true;
      appointmentId: string;
      status: "confirmed" | "pending_sync";
      syncStatus: string;
      externalEventUrl?: string | null;
      confirmed: boolean;
    }
  | {
      ok: false;
      code:
        | "HARD_BOOKING_DISABLED"
        | "SLOT_UNAVAILABLE"
        | "CONFLICT"
        | "PERSISTENCE_ERROR";
      error: string;
    };

export async function hardBookConsultation(
  input: HardBookInput,
): Promise<HardBookResult> {
  const settings = await getOrganizationCalendarSettings(input.organizationId);
  if (!canHardBookAppointments(settings.hardBookingEnabled)) {
    return {
      ok: false,
      code: "HARD_BOOKING_DISABLED",
      error: "Hard booking is not authorized. Use appointment preference request.",
    };
  }

  const availability = await getOrganizationAvailability({
    organizationId: input.organizationId,
    durationMinutes: input.durationMinutes,
    consumerTimeZone: input.timeZone,
  });

  if (availability.preference_fallback_recommended) {
    return {
      ok: false,
      code: "SLOT_UNAVAILABLE",
      error: "Calendar availability is stale. Please request a callback instead.",
    };
  }

  const match = availability.slots.find(
    (s) =>
      s.startsAtIso === input.startsAtIso ||
      (s.date === input.date &&
        s.time === input.time &&
        (s.timeZone === input.timeZone || !s.timeZone)),
  );
  if (!match) {
    return {
      ok: false,
      code: "SLOT_UNAVAILABLE",
      error: "Selected time is no longer available.",
    };
  }
  // Prefer engine-canonical start so mid-minute ISO residue cannot desync CRM.
  const canonicalStartsAtIso = match.startsAtIso || input.startsAtIso;

  const reval = revalidateConsultationSlot({
    date: input.date,
    time: input.time,
    timeZone: input.timeZone,
    durationMinutes: input.durationMinutes,
    startsAtIso: canonicalStartsAtIso,
    takenStartsAtIso: [], // engine already filtered; DB unique index is the final guard
    busyBlocks: [],
  });
  if (!reval.ok) {
    return {
      ok: false,
      code: "SLOT_UNAVAILABLE",
      error: "Selected time failed revalidation.",
    };
  }

  const endsAt = new Date(
    Date.parse(canonicalStartsAtIso) + input.durationMinutes * 60_000,
  ).toISOString();
  const appointmentId = randomUUID();
  const externalUid = `altus-${appointmentId}@highwaterctl.com`;

  const picked =
    input.agentId && input.agentName
      ? null
      : await pickNextConsultationAgent({
          organizationId: input.organizationId,
          campaignId: input.campaignId,
          startsAtIso: canonicalStartsAtIso,
        });
  const assigned = picked
    ? {
        profileId: picked.profileId,
        memberId: picked.memberId,
        displayName: picked.displayName,
      }
    : input.agentId && input.agentName
      ? {
          profileId: input.agentId,
          memberId: null as string | null,
          displayName: input.agentName,
        }
      : null;
  const agentId =
    assigned?.profileId ?? "00000000-0000-4000-8000-000000000000";
  const agentMemberId = assigned?.memberId ?? null;
  const agentName =
    assigned?.displayName ?? input.agentName ?? "Pending assignment";
  const realAgentAssigned =
    Boolean(assigned?.profileId) &&
    assigned!.profileId !== "00000000-0000-4000-8000-000000000000";

  // 1) ALTUS reservation first
  if (!isSupabaseDataMode()) {
    const store = getSimStore();
    const simLead = store.leads.find((l) => l.id === input.leadId);
    if (!simLead || simLead.organization_id !== input.organizationId) {
      return {
        ok: false,
        code: "PERSISTENCE_ERROR",
        error: "Lead not found for confirmed booking.",
      };
    }
    const conflict = store.appointments.some(
      (a) =>
        a.organization_id === input.organizationId &&
        a.status === "confirmed" &&
        a.scheduled_at === canonicalStartsAtIso,
    );
    if (conflict) {
      return { ok: false, code: "CONFLICT", error: "Slot already reserved." };
    }
    store.appointments.push({
      id: appointmentId,
      organization_id: input.organizationId,
      lead_id: input.leadId,
      agent_id: agentId,
      agent_name: agentName,
      scheduled_at: canonicalStartsAtIso,
      preferred_contact_method: input.preferredContactMethod ?? "phone",
      notes: input.notes ?? "HARD_BOOKED",
      status: "confirmed",
      created_by: null,
      created_at: new Date().toISOString(),
    });
    simLead.status = "working";
    simLead.pipeline_stage = "APPOINTMENT_SET";
    simLead.assigned_agent_label = agentName;
    if (realAgentAssigned && agentMemberId) {
      (simLead as { assigned_to?: string | null }).assigned_to = agentMemberId;
    }
    const existing = simLead.appointments ?? [];
    simLead.appointments = [
      ...existing,
      {
        id: appointmentId,
        organization_id: input.organizationId,
        lead_id: input.leadId,
        agent_id: agentId,
        agent_name: agentName,
        scheduled_at: canonicalStartsAtIso,
        preferred_contact_method: input.preferredContactMethod ?? "phone",
        notes: input.notes ?? "HARD_BOOKED",
        status: "confirmed",
        created_by: null,
        created_at: new Date().toISOString(),
      },
    ];
  } else {
    const supabase = createSupabaseServiceClient();

    // Never confirm an appointment without a durable CRM lead row.
    const { data: leadRow, error: leadLookupError } = await supabase
      .from("leads")
      .select("id, organization_id, campaign_id")
      .eq("id", input.leadId)
      .eq("organization_id", input.organizationId)
      .maybeSingle();
    if (leadLookupError || !leadRow) {
      return {
        ok: false,
        code: "PERSISTENCE_ERROR",
        error: "Lead not found for confirmed booking.",
      };
    }

    const { error } = await supabase.from("lead_appointments").insert({
      id: appointmentId,
      organization_id: input.organizationId,
      lead_id: input.leadId,
      agent_id: agentId,
      agent_name: agentName,
      scheduled_at: canonicalStartsAtIso,
      ends_at: endsAt,
      duration_minutes: input.durationMinutes,
      preferred_time_zone: input.timeZone,
      preferred_contact_method: input.preferredContactMethod ?? "phone",
      notes: input.notes ?? "HARD_BOOKED",
      status: "confirmed",
      is_preference_only: false,
      sync_status: "pending",
      external_event_uid: externalUid,
    });
    if (error) {
      if (/unique|duplicate/i.test(error.message)) {
        return { ok: false, code: "CONFLICT", error: "Slot already reserved." };
      }
      return {
        ok: false,
        code: "PERSISTENCE_ERROR",
        error: "Unable to reserve appointment.",
      };
    }

    // CRM: bind appointment to lead inventory / pipeline / agent assignment.
    // `assigned_to` / `owner_member_id` reference organization_members.id (not profiles).
    let memberIdForLead = agentMemberId;
    if (realAgentAssigned && !memberIdForLead) {
      const { data: agentRow } = await supabase
        .from("consultation_agents")
        .select("member_id")
        .eq("organization_id", input.organizationId)
        .eq("profile_id", agentId)
        .maybeSingle();
      memberIdForLead = agentRow?.member_id
        ? String(agentRow.member_id)
        : null;
    }
    const leadPatch: Record<string, unknown> = {
      // leads.status check constraint: new|qualified|working|converted|disqualified
      status: "working",
      crm_pipeline_stage: "APPOINTMENT_SET",
      updated_at: new Date().toISOString(),
    };
    if (realAgentAssigned && memberIdForLead) {
      leadPatch.assigned_to = memberIdForLead;
      leadPatch.owner_member_id = memberIdForLead;
      leadPatch.assignment_method = "consultation_booking";
      leadPatch.assignment_reason = `Hard-booked consultation with ${agentName}`;
      leadPatch.ownership_source = "consultation_booking";
      leadPatch.ownership_started_at = new Date().toISOString();
    }
    const { data: updatedLead, error: leadUpdateError } = await supabase
      .from("leads")
      .update(leadPatch)
      .eq("id", input.leadId)
      .eq("organization_id", input.organizationId)
      .select("id, crm_pipeline_stage, assigned_to, status")
      .maybeSingle();

    const { data: verifiedAppt, error: apptVerifyError } = await supabase
      .from("lead_appointments")
      .select("id, lead_id, status")
      .eq("id", appointmentId)
      .eq("organization_id", input.organizationId)
      .eq("lead_id", input.leadId)
      .eq("status", "confirmed")
      .maybeSingle();

    if (
      leadUpdateError ||
      !updatedLead ||
      apptVerifyError ||
      !verifiedAppt ||
      String(updatedLead.crm_pipeline_stage) !== "APPOINTMENT_SET"
    ) {
      // Roll back the reservation so the consumer never sees a false confirmation.
      await supabase
        .from("lead_appointments")
        .update({
          status: "cancelled",
          notes: "AUTO_CANCELLED_CRM_SYNC_FAILURE",
          updated_at: new Date().toISOString(),
        })
        .eq("id", appointmentId)
        .eq("organization_id", input.organizationId);
      return {
        ok: false,
        code: "PERSISTENCE_ERROR",
        error:
          "Unable to sync confirmed appointment to CRM. Please retry or request a callback.",
      };
    }

    try {
      await supabase.from("crm_notes").insert({
        organization_id: input.organizationId,
        lead_id: input.leadId,
        body: `Confirmed consultation reserved for ${canonicalStartsAtIso} (${input.durationMinutes} min) with ${agentName}.`,
        created_by: realAgentAssigned ? agentId : null,
      });
    } catch {
      // best-effort CRM note
    }

    try {
      await supabase.from("activities").insert({
        organization_id: input.organizationId,
        lead_id: input.leadId,
        type: "system",
        body: `Consultation appointment confirmed for ${canonicalStartsAtIso} with ${agentName} (appointment ${appointmentId}).`,
        created_by: realAgentAssigned ? agentId : null,
      });
    } catch {
      // best-effort activity
    }
  }

  // 2) External calendar (best-effort; pending_sync on failure)
  const external = await createExternalConsultationEvent({
    organizationId: input.organizationId,
    uid: externalUid,
    summary: "Highwater Capital Consultation",
    startsAtIso: canonicalStartsAtIso,
    endsAtIso: endsAt,
  });

  let syncStatus = "not_applicable";
  let status: "confirmed" | "pending_sync" = "confirmed";
  let externalEventUrl: string | null = null;

  if (external.ok) {
    syncStatus = "synced";
    externalEventUrl = external.eventUrl;
  } else if (external.reason !== "no_connection" && external.reason !== "no_write_calendar") {
    syncStatus = "failed";
    status = "pending_sync";
  }

  if (isSupabaseDataMode()) {
    const supabase = createSupabaseServiceClient();
    await supabase
      .from("lead_appointments")
      .update({
        sync_status: syncStatus,
        external_provider: external.ok ? external.provider : null,
        external_event_url: externalEventUrl,
        sync_error: external.ok ? null : external.reason,
        last_synced_at: external.ok ? new Date().toISOString() : null,
        status: status === "pending_sync" ? "confirmed" : "confirmed",
        updated_at: new Date().toISOString(),
      })
      .eq("id", appointmentId)
      .eq("organization_id", input.organizationId);
  }

  void dispatchFounderAlert({
    type: "appointment_confirmed",
    severity: "info",
    message: "Consultation appointment confirmed",
    meta: {
      appointmentId,
      organizationId: input.organizationId,
      leadId: input.leadId,
      scheduledAt: canonicalStartsAtIso,
      durationMinutes: input.durationMinutes,
      syncStatus,
      agentId,
      agentName,
    },
  });

  try {
    const { notifyAgentsBestEffort } = await import(
      "@/application/notifications/agentEmailNotifications"
    );
    notifyAgentsBestEffort({
      eventType: "appointment_confirmed",
      organizationId: input.organizationId,
      campaignId: input.campaignId ?? null,
      leadId: input.leadId,
      appointmentId,
      appointmentStatus: "confirmed",
      appointmentAtIso: canonicalStartsAtIso,
      timeZone: input.timeZone ?? "America/New_York",
      assignedAgentName: agentName,
      dedupeGroup: `${input.organizationId}:${input.leadId}`,
    });
  } catch {
    /* agent email best-effort */
  }

  return {
    ok: true,
    appointmentId,
    status,
    syncStatus,
    externalEventUrl,
    confirmed: true,
  };
}

/**
 * Manual / agent-created native ALTUS appointment.
 * Works without iCloud. Optional external write when a connection is configured.
 */
export async function createNativeAppointment(input: {
  organizationId: string;
  leadId: string;
  startsAtIso: string;
  durationMinutes: 30 | 60;
  timeZone?: string;
  agentName?: string;
  preferredContactMethod?: string;
  notes?: string;
  /** When true, mark confirmed; otherwise preference/request. */
  confirm?: boolean;
}): Promise<
  | {
      ok: true;
      appointmentId: string;
      status: string;
      syncStatus: string;
      confirmed: boolean;
    }
  | { ok: false; code: string; error: string }
> {
  const startsMs = Date.parse(input.startsAtIso);
  if (!Number.isFinite(startsMs)) {
    return { ok: false, code: "INVALID_TIME", error: "Invalid start time." };
  }
  const endsAt = new Date(
    startsMs + input.durationMinutes * 60_000,
  ).toISOString();
  const appointmentId = randomUUID();
  const confirm = Boolean(input.confirm);
  const status = confirm ? "confirmed" : "requested";
  const externalUid = `altus-${appointmentId}@highwaterctl.com`;

  // Conflict check against existing open/confirmed rows
  const availability = await getOrganizationAvailability({
    organizationId: input.organizationId,
    durationMinutes: input.durationMinutes,
  });
  const overlaps = availability.slots.every(
    (s) => s.startsAtIso !== input.startsAtIso,
  );
  // If the exact start is not in available slots, still allow agent override
  // only when not confirming against a hard conflict of confirmed rows.
  if (confirm) {
    if (!isSupabaseDataMode()) {
      const conflict = getSimStore().appointments.some(
        (a) =>
          a.organization_id === input.organizationId &&
          a.status === "confirmed" &&
          a.scheduled_at === input.startsAtIso,
      );
      if (conflict) {
        return { ok: false, code: "CONFLICT", error: "Slot already reserved." };
      }
    }
  }
  void overlaps;

  if (!isSupabaseDataMode()) {
    getSimStore().appointments.push({
      id: appointmentId,
      organization_id: input.organizationId,
      lead_id: input.leadId,
      agent_id: "00000000-0000-4000-8000-000000000000",
      agent_name: input.agentName ?? "ALTUS team",
      scheduled_at: input.startsAtIso,
      preferred_contact_method: input.preferredContactMethod ?? "phone",
      notes: input.notes ?? (confirm ? "NATIVE_CONFIRMED" : "NATIVE_REQUEST"),
      status,
      created_by: null,
      created_at: new Date().toISOString(),
    });
  } else {
    const supabase = createSupabaseServiceClient();
    const { error } = await supabase.from("lead_appointments").insert({
      id: appointmentId,
      organization_id: input.organizationId,
      lead_id: input.leadId,
      agent_name: input.agentName ?? "ALTUS team",
      scheduled_at: input.startsAtIso,
      ends_at: endsAt,
      duration_minutes: input.durationMinutes,
      preferred_time_zone: input.timeZone ?? "America/New_York",
      preferred_contact_method: input.preferredContactMethod ?? "phone",
      notes: input.notes ?? (confirm ? "NATIVE_CONFIRMED" : "NATIVE_REQUEST"),
      status,
      is_preference_only: !confirm,
      sync_status: confirm ? "pending" : "not_applicable",
      external_event_uid: confirm ? externalUid : null,
    });
    if (error) {
      if (/unique|duplicate/i.test(error.message)) {
        return { ok: false, code: "CONFLICT", error: "Slot already reserved." };
      }
      return {
        ok: false,
        code: "PERSISTENCE_ERROR",
        error: "Unable to create appointment.",
      };
    }
  }

  let syncStatus = "not_applicable";
  if (confirm) {
    const external = await createExternalConsultationEvent({
      organizationId: input.organizationId,
      uid: externalUid,
      summary: "Highwater Capital Consultation",
      startsAtIso: input.startsAtIso,
      endsAtIso: endsAt,
    });
    if (external.ok) {
      syncStatus = "synced";
      if (isSupabaseDataMode()) {
        const supabase = createSupabaseServiceClient();
        await supabase
          .from("lead_appointments")
          .update({
            sync_status: "synced",
            external_provider: external.provider,
            external_event_url: external.eventUrl,
            last_synced_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", appointmentId);
      }
    } else if (
      external.reason !== "no_connection" &&
      external.reason !== "no_write_calendar"
    ) {
      syncStatus = "failed";
    } else {
      syncStatus = "not_applicable";
    }

    void dispatchFounderAlert({
      type: "appointment_confirmed",
      severity: "info",
      message: "Native consultation appointment created",
      meta: {
        appointmentId,
        organizationId: input.organizationId,
        leadId: input.leadId,
        scheduledAt: input.startsAtIso,
        syncStatus,
        nativeOnly: syncStatus === "not_applicable",
      },
    });
    try {
      const { notifyAgentsBestEffort } = await import(
        "@/application/notifications/agentEmailNotifications"
      );
      notifyAgentsBestEffort({
        eventType: "appointment_confirmed",
        organizationId: input.organizationId,
        leadId: input.leadId,
        appointmentId,
        appointmentStatus: "confirmed",
        appointmentAtIso: input.startsAtIso,
        timeZone: input.timeZone ?? "America/New_York",
        assignedAgentName: input.agentName ?? null,
        dedupeGroup: `${input.organizationId}:${input.leadId}`,
      });
    } catch {
      /* best-effort */
    }
  } else {
    void dispatchFounderAlert({
      type: "appointment_request",
      severity: "info",
      message: "Native appointment request created",
      meta: {
        appointmentId,
        organizationId: input.organizationId,
        leadId: input.leadId,
        scheduledAt: input.startsAtIso,
      },
    });
  }

  return {
    ok: true,
    appointmentId,
    status,
    syncStatus,
    confirmed: confirm,
  };
}

export async function rescheduleAppointment(input: {
  organizationId: string;
  appointmentId: string;
  leadId: string;
  startsAtIso: string;
  durationMinutes?: 30 | 60;
  timeZone?: string;
}): Promise<{ ok: boolean; error?: string; appointmentId?: string }> {
  const startsMs = Date.parse(input.startsAtIso);
  if (!Number.isFinite(startsMs)) {
    return { ok: false, error: "Invalid start time." };
  }

  if (!isSupabaseDataMode()) {
    const store = getSimStore();
    const appt = store.appointments.find(
      (a) =>
        a.id === input.appointmentId &&
        a.organization_id === input.organizationId,
    );
    if (!appt) return { ok: false, error: "Not found" };
    appt.status = "cancelled";
    const duration = input.durationMinutes ?? 30;
    const created = await createNativeAppointment({
      organizationId: input.organizationId,
      leadId: input.leadId,
      startsAtIso: input.startsAtIso,
      durationMinutes: duration,
      timeZone: input.timeZone,
      agentName: appt.agent_name,
      preferredContactMethod: appt.preferred_contact_method,
      notes: `RESCHEDULED_FROM:${input.appointmentId}`,
      confirm: true,
    });
    if (!created.ok) return { ok: false, error: created.error };
    void dispatchFounderAlert({
      type: "appointment_rescheduled",
      severity: "info",
      message: "Appointment rescheduled",
      meta: {
        fromAppointmentId: input.appointmentId,
        appointmentId: created.appointmentId,
        organizationId: input.organizationId,
        leadId: input.leadId,
        scheduledAt: input.startsAtIso,
      },
    });
    try {
      const { notifyAgentsBestEffort } = await import(
        "@/application/notifications/agentEmailNotifications"
      );
      notifyAgentsBestEffort({
        eventType: "appointment_rescheduled",
        organizationId: input.organizationId,
        leadId: input.leadId,
        appointmentId: created.appointmentId,
        appointmentStatus: "confirmed",
        appointmentAtIso: input.startsAtIso,
        timeZone: input.timeZone ?? "America/New_York",
        assignedAgentName: appt.agent_name,
        dedupeGroup: `reschedule:${created.appointmentId}`,
      });
    } catch {
      /* best-effort */
    }
    return { ok: true, appointmentId: created.appointmentId };
  }

  const supabase = createSupabaseServiceClient();
  const { data } = await supabase
    .from("lead_appointments")
    .select("*")
    .eq("id", input.appointmentId)
    .eq("organization_id", input.organizationId)
    .maybeSingle();
  if (!data) return { ok: false, error: "Not found" };

  if (data.external_event_url) {
    await deleteExternalConsultationEvent({
      organizationId: input.organizationId,
      eventUrl: String(data.external_event_url),
    });
  }

  await supabase
    .from("lead_appointments")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      notes: `${data.notes ?? ""} | SUPERSEDED_BY_RESCHEDULE`,
    })
    .eq("id", input.appointmentId);

  const duration =
    input.durationMinutes ??
    (data.duration_minutes === 60 ? 60 : 30);
  const created = await createNativeAppointment({
    organizationId: input.organizationId,
    leadId: input.leadId,
    startsAtIso: input.startsAtIso,
    durationMinutes: duration,
    timeZone: input.timeZone ?? (data.preferred_time_zone as string | undefined),
    agentName: String(data.agent_name ?? "ALTUS team"),
    preferredContactMethod: String(data.preferred_contact_method ?? "phone"),
    notes: `RESCHEDULED_FROM:${input.appointmentId}`,
    confirm: data.is_preference_only === false || data.status === "confirmed",
  });
  if (!created.ok) return { ok: false, error: created.error };

  if (isSupabaseDataMode()) {
    await supabase
      .from("lead_appointments")
      .update({ rescheduled_from_id: input.appointmentId })
      .eq("id", created.appointmentId);
  }

  void dispatchFounderAlert({
    type: "appointment_rescheduled",
    severity: "info",
    message: "Appointment rescheduled",
    meta: {
      fromAppointmentId: input.appointmentId,
      appointmentId: created.appointmentId,
      organizationId: input.organizationId,
      leadId: input.leadId,
      scheduledAt: input.startsAtIso,
    },
  });
  try {
    const { notifyAgentsBestEffort } = await import(
      "@/application/notifications/agentEmailNotifications"
    );
    notifyAgentsBestEffort({
      eventType: "appointment_rescheduled",
      organizationId: input.organizationId,
      leadId: input.leadId,
      appointmentId: created.appointmentId,
      appointmentStatus: "confirmed",
      appointmentAtIso: input.startsAtIso,
      timeZone: input.timeZone ?? (data.preferred_time_zone as string) ?? "America/New_York",
      assignedAgentName: String(data.agent_name ?? "ALTUS team"),
      dedupeGroup: `reschedule:${created.appointmentId}`,
    });
  } catch {
    /* best-effort */
  }
  return { ok: true, appointmentId: created.appointmentId };
}

export async function cancelHardBookedAppointment(input: {
  organizationId: string;
  appointmentId: string;
  leadId: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseDataMode()) {
    const store = getSimStore();
    const appt = store.appointments.find(
      (a) =>
        a.id === input.appointmentId &&
        a.organization_id === input.organizationId,
    );
    if (!appt) return { ok: false, error: "Not found" };
    appt.status = "cancelled";
    void dispatchFounderAlert({
      type: "appointment_cancelled",
      severity: "info",
      message: "Appointment cancelled",
      meta: {
        appointmentId: input.appointmentId,
        organizationId: input.organizationId,
        leadId: input.leadId,
      },
    });
    try {
      const { notifyAgentsBestEffort } = await import(
        "@/application/notifications/agentEmailNotifications"
      );
      notifyAgentsBestEffort({
        eventType: "appointment_cancelled",
        organizationId: input.organizationId,
        leadId: input.leadId,
        appointmentId: input.appointmentId,
        appointmentStatus: "cancelled",
        assignedAgentName: appt.agent_name,
        dedupeGroup: `cancel:${input.appointmentId}`,
      });
    } catch {
      /* best-effort */
    }
    return { ok: true };
  }

  const supabase = createSupabaseServiceClient();
  const { data } = await supabase
    .from("lead_appointments")
    .select("*")
    .eq("id", input.appointmentId)
    .eq("organization_id", input.organizationId)
    .maybeSingle();
  if (!data) return { ok: false, error: "Not found" };

  if (data.external_event_url) {
    await deleteExternalConsultationEvent({
      organizationId: input.organizationId,
      eventUrl: String(data.external_event_url),
    });
  }

  await supabase
    .from("lead_appointments")
    .update({
      status: "cancelled",
      cancelled_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.appointmentId);

  void dispatchFounderAlert({
    type: "appointment_cancelled",
    severity: "info",
    message: "Appointment cancelled",
    meta: {
      appointmentId: input.appointmentId,
      organizationId: input.organizationId,
      leadId: input.leadId,
    },
  });
  try {
    const { notifyAgentsBestEffort } = await import(
      "@/application/notifications/agentEmailNotifications"
    );
    notifyAgentsBestEffort({
      eventType: "appointment_cancelled",
      organizationId: input.organizationId,
      leadId: input.leadId,
      appointmentId: input.appointmentId,
      appointmentStatus: "cancelled",
      assignedAgentName: data.agent_name ? String(data.agent_name) : null,
      dedupeGroup: `cancel:${input.appointmentId}`,
    });
  } catch {
    /* best-effort */
  }
  return { ok: true };
}
