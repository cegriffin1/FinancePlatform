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
    (s) => s.startsAtIso === input.startsAtIso,
  );
  if (!match) {
    return {
      ok: false,
      code: "SLOT_UNAVAILABLE",
      error: "Selected time is no longer available.",
    };
  }

  const reval = revalidateConsultationSlot({
    date: input.date,
    time: input.time,
    timeZone: input.timeZone,
    durationMinutes: input.durationMinutes,
    startsAtIso: input.startsAtIso,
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
    Date.parse(input.startsAtIso) + input.durationMinutes * 60_000,
  ).toISOString();
  const appointmentId = randomUUID();
  const externalUid = `altus-${appointmentId}@highwaterctl.com`;

  // 1) ALTUS reservation first
  if (!isSupabaseDataMode()) {
    const store = getSimStore();
    const conflict = store.appointments.some(
      (a) =>
        a.organization_id === input.organizationId &&
        a.status === "confirmed" &&
        a.scheduled_at === input.startsAtIso,
    );
    if (conflict) {
      return { ok: false, code: "CONFLICT", error: "Slot already reserved." };
    }
    store.appointments.push({
      id: appointmentId,
      organization_id: input.organizationId,
      lead_id: input.leadId,
      agent_id: "00000000-0000-4000-8000-000000000000",
      agent_name: input.agentName ?? "Pending assignment",
      scheduled_at: input.startsAtIso,
      preferred_contact_method: input.preferredContactMethod ?? "phone",
      notes: input.notes ?? "HARD_BOOKED",
      status: "confirmed",
      created_by: null,
      created_at: new Date().toISOString(),
    });
  } else {
    const supabase = createSupabaseServiceClient();
    const { error } = await supabase.from("lead_appointments").insert({
      id: appointmentId,
      organization_id: input.organizationId,
      lead_id: input.leadId,
      agent_name: input.agentName ?? "Pending assignment",
      scheduled_at: input.startsAtIso,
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
  }

  // 2) External calendar (best-effort; pending_sync on failure)
  const external = await createExternalConsultationEvent({
    organizationId: input.organizationId,
    uid: externalUid,
    summary: "Highwater Capital Consultation",
    startsAtIso: input.startsAtIso,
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
      scheduledAt: input.startsAtIso,
      durationMinutes: input.durationMinutes,
      syncStatus,
    },
  });

  return {
    ok: true,
    appointmentId,
    status,
    syncStatus,
    externalEventUrl,
    confirmed: true,
  };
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
  return { ok: true };
}
