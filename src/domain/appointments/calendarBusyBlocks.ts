/**
 * Calendar busy-block model for future Apple iCloud (and multi-calendar) sync.
 *
 * Phase readiness only — does NOT authenticate to iCloud or fetch private events.
 * When sync is connected later, busy intervals feed slot filtering without exposing
 * event titles, attendees, or notes.
 */

import {
  appointmentIntervalsOverlap,
  type ConsultationDurationMinutes,
  type ConsultationSlot,
} from "@/domain/appointments/consultationBooking";

export type CalendarProvider = "icloud" | "google" | "microsoft" | "manual";

export type ConnectedAgentCalendar = {
  id: string;
  organizationId: string;
  agentUserId: string;
  provider: CalendarProvider;
  /** Display label only — never store private event payloads here. */
  label: string;
  /** When false, calendar is linked but not used for busy blocking. */
  blocksAvailability: boolean;
  /** Working-hour window in the agent zone (inclusive start, exclusive end HH:mm). */
  workingHours?: { start: string; end: string; timeZone: string };
  /** Buffer minutes before/after confirmed consultations. */
  bufferMinutes?: number;
};

/**
 * Opaque busy interval — no private event details.
 * Source may be iCloud free/busy, local confirmed appointments, or buffers.
 */
export type CalendarBusyBlock = {
  startsAtIso: string;
  endsAtIso: string;
  source:
    | "icloud_freebusy"
    | "google_freebusy"
    | "microsoft_freebusy"
    | "confirmed_appointment"
    | "buffer"
    | "working_hours_gap"
    | "vacation"
    | "holiday"
    | "manual_block";
  calendarId?: string;
};

export type AvailabilityRevalidationResult = {
  ok: boolean;
  reason?:
    | "slot_taken"
    | "overlaps_busy"
    | "outside_working_hours"
    | "stale_slot"
    | "missing_slot";
};

/** Filter bookable slots against opaque busy blocks (future iCloud free/busy). */
export function filterSlotsAgainstBusyBlocks(
  slots: ConsultationSlot[],
  busy: CalendarBusyBlock[],
): ConsultationSlot[] {
  if (!busy.length) return slots;
  return slots.filter((slot) => {
    const start = slot.startsAtIso;
    const duration = slot.durationMinutes;
    return !busy.some((b) => {
      const bStart = Date.parse(b.startsAtIso);
      const bEnd = Date.parse(b.endsAtIso);
      if (!Number.isFinite(bStart) || !Number.isFinite(bEnd)) return false;
      const bDurationMin = Math.max(1, Math.round((bEnd - bStart) / 60_000));
      return appointmentIntervalsOverlap(
        start,
        duration,
        b.startsAtIso,
        bDurationMin,
      );
    });
  });
}

/**
 * Revalidate a chosen slot immediately before confirm.
 * Callers must supply fresh busy blocks + taken appointment starts.
 */
export function revalidateConsultationSlot(input: {
  date: string;
  time: string;
  timeZone: string;
  durationMinutes: ConsultationDurationMinutes;
  startsAtIso: string;
  takenStartsAtIso: string[];
  busyBlocks?: CalendarBusyBlock[];
  now?: Date;
}): AvailabilityRevalidationResult {
  const now = input.now ?? new Date();
  const startMs = Date.parse(input.startsAtIso);
  if (!Number.isFinite(startMs)) return { ok: false, reason: "missing_slot" };
  if (startMs < now.getTime() + 55 * 60_000) {
    return { ok: false, reason: "stale_slot" };
  }
  for (const taken of input.takenStartsAtIso) {
    if (
      appointmentIntervalsOverlap(
        input.startsAtIso,
        input.durationMinutes,
        taken,
        input.durationMinutes,
      )
    ) {
      return { ok: false, reason: "slot_taken" };
    }
  }
  const busy = input.busyBlocks ?? [];
  for (const b of busy) {
    const bStart = Date.parse(b.startsAtIso);
    const bEnd = Date.parse(b.endsAtIso);
    if (!Number.isFinite(bStart) || !Number.isFinite(bEnd)) continue;
    const bDurationMin = Math.max(1, Math.round((bEnd - bStart) / 60_000));
    if (
      appointmentIntervalsOverlap(
        input.startsAtIso,
        input.durationMinutes,
        b.startsAtIso,
        bDurationMin,
      )
    ) {
      return { ok: false, reason: "overlaps_busy" };
    }
  }
  return { ok: true };
}

/**
 * Placeholder for future iCloud free/busy fetch.
 * Must never return private event titles or details.
 */
/** @deprecated Prefer CalendarConnectionService.loadCachedBusyBlocks */
export async function fetchAgentBusyBlocksStub(input: {
  organizationId: string;
  agentUserId?: string;
  fromIso: string;
  toIso: string;
}): Promise<CalendarBusyBlock[]> {
  void input;
  return [];
}
