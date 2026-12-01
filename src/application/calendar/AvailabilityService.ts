import { computeAvailableSlots } from "@/domain/appointments/availabilityEngine";
import type { ConsultationDurationMinutes } from "@/domain/appointments/consultationBooking";
import type { CalendarBusyBlock } from "@/domain/appointments/calendarBusyBlocks";
import { APPOINTMENT_REQUEST_STATUS } from "@/domain/appointments/preferredRequest";
import {
  getOrganizationCalendarSettings,
  listAvailabilityBlocks,
} from "@/application/calendar/CalendarSettingsService";
import { loadCachedBusyBlocks } from "@/application/calendar/CalendarConnectionService";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { getSimStore } from "@/application/growth/simulationStore";
import { canHardBookAppointments } from "@/lib/appointmentBookingGate";

async function loadTakenStarts(organizationId: string): Promise<string[]> {
  if (!isSupabaseDataMode()) {
    return getSimStore()
      .appointments.filter(
        (a) =>
          a.organization_id === organizationId &&
          (a.status === APPOINTMENT_REQUEST_STATUS ||
            a.status === "confirmed" ||
            a.status === "scheduled"),
      )
      .map((a) => a.scheduled_at);
  }
  const supabase = createSupabaseServiceClient();
  const { data } = await supabase
    .from("lead_appointments")
    .select("scheduled_at,status")
    .eq("organization_id", organizationId)
    .in("status", [APPOINTMENT_REQUEST_STATUS, "confirmed", "scheduled"])
    .limit(1000);
  return (data ?? [])
    .map((r) => (r.scheduled_at ? String(r.scheduled_at) : ""))
    .filter(Boolean);
}

export async function getOrganizationAvailability(input: {
  organizationId: string;
  durationMinutes?: ConsultationDurationMinutes;
  consumerTimeZone?: string;
  /**
   * Founder/authenticated preview: return computed slots even when
   * availability_published is false. Never enables public hard booking.
   */
  includeUnpublishedPreview?: boolean;
}) {
  const settings = await getOrganizationCalendarSettings(input.organizationId);
  const durationMinutes =
    input.durationMinutes ?? settings.defaultDurationMinutes;
  const fromIso = new Date().toISOString();
  const toIso = new Date(
    Date.now() + settings.maxAdvanceDays * 86_400_000,
  ).toISOString();

  const [taken, cached, manual] = await Promise.all([
    loadTakenStarts(input.organizationId),
    loadCachedBusyBlocks({
      organizationId: input.organizationId,
      fromIso,
      toIso,
    }),
    listAvailabilityBlocks({
      organizationId: input.organizationId,
      fromIso,
      toIso,
    }),
  ]);

  const manualBusy: CalendarBusyBlock[] = manual.map((b) => ({
    startsAtIso: b.startsAt,
    endsAtIso: b.endsAt,
    source:
      b.kind === "vacation"
        ? "vacation"
        : b.kind === "holiday"
          ? "holiday"
          : "manual_block",
  }));

  const holidayBusy: CalendarBusyBlock[] = settings.holidayDates.map((d) => ({
    startsAtIso: `${d}T00:00:00.000Z`,
    endsAtIso: `${d}T23:59:59.000Z`,
    source: "holiday" as const,
  }));

  const result = computeAvailableSlots({
    settings,
    durationMinutes,
    consumerTimeZone: input.consumerTimeZone,
    takenStartsAtIso: taken,
    busyBlocks: [...cached.blocks, ...manualBusy, ...holidayBusy],
    busyStale: cached.stale,
  });

  const published = Boolean(settings.availabilityPublished);
  const preview = Boolean(input.includeUnpublishedPreview);
  const exposeSlots = published || preview;
  // Native-only orgs: stale iCloud sync must not block published native slots.
  const icloudConnected = cached.blocks.some(
    (b) => b.source === "icloud_freebusy",
  );
  const externalStale = Boolean(icloudConnected && cached.stale);

  return {
    ...result,
    slots: exposeSlots ? result.slots : [],
    hardBookingAuthorized:
      published &&
      canHardBookAppointments(settings.hardBookingEnabled) &&
      !externalStale,
    organizationId: input.organizationId,
    icloud_sync:
      published &&
      !cached.stale &&
      cached.blocks.some((b) => b.source === "icloud_freebusy"),
    preference_fallback_recommended: !published || externalStale,
    availability_published: published,
    internal_preview: preview && !published,
  };
}
