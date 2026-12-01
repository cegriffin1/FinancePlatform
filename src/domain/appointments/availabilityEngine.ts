/**
 * Native ALTUS availability engine.
 *
 * Working hours − ALTUS appointments − busy blocks − manual blocks −
 * holidays − buffers − min notice − max advance.
 *
 * Never exposes private external calendar titles/descriptions — only times.
 */

import {
  appointmentIntervalsOverlap,
  type ConsultationDurationMinutes,
  type ConsultationSlot,
} from "@/domain/appointments/consultationBooking";
import type { CalendarBusyBlock } from "@/domain/appointments/calendarBusyBlocks";
import { filterSlotsAgainstBusyBlocks } from "@/domain/appointments/calendarBusyBlocks";
import {
  hhMmOnDateInZone,
  type OrganizationCalendarSettings,
  type WeekdayKey,
  weekdayKeyInZone,
} from "@/domain/appointments/schedulingSettings";
import type { PreferredTimeSlot } from "@/domain/appointments/preferredRequest";

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utc = Date.UTC(y!, m! - 1, d! + days);
  const dt = new Date(utc);
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function todayInZone(timeZone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return `${parts.find((p) => p.type === "year")?.value}-${parts.find((p) => p.type === "month")?.value}-${parts.find((p) => p.type === "day")?.value}`;
}

function expandWorkingHourStarts(
  date: string,
  day: WeekdayKey,
  settings: OrganizationCalendarSettings,
  durationMinutes: ConsultationDurationMinutes,
): PreferredTimeSlot[] {
  const windows = settings.workingHours[day] ?? [];
  const starts: string[] = [];
  for (const window of windows) {
    const [sh, sm] = window.start.split(":").map(Number);
    const [eh, em] = window.end.split(":").map(Number);
    const startMin = sh! * 60 + sm!;
    const endMin = eh! * 60 + em!;
    for (let t = startMin; t + durationMinutes <= endMin; t += 30) {
      const hh = String(Math.floor(t / 60)).padStart(2, "0");
      const mm = String(t % 60).padStart(2, "0");
      starts.push(`${hh}:${mm}`);
    }
  }
  return starts as PreferredTimeSlot[];
}

function withBuffers(
  busy: CalendarBusyBlock[],
  bufferMinutes: number,
): CalendarBusyBlock[] {
  if (bufferMinutes <= 0) return busy;
  return busy.map((b) => {
    const start = Date.parse(b.startsAtIso) - bufferMinutes * 60_000;
    const end = Date.parse(b.endsAtIso) + bufferMinutes * 60_000;
    return {
      ...b,
      startsAtIso: new Date(start).toISOString(),
      endsAtIso: new Date(end).toISOString(),
      source: b.source === "buffer" ? b.source : "buffer",
    };
  });
}

export type AvailabilityEngineInput = {
  settings: OrganizationCalendarSettings;
  durationMinutes: ConsultationDurationMinutes;
  /** Consumer display/query TZ — slots labeled in this zone; availability from org settings TZ. */
  consumerTimeZone?: string;
  takenStartsAtIso: string[];
  takenDurationMinutes?: number;
  busyBlocks: CalendarBusyBlock[];
  now?: Date;
  /** When true, busy sync is stale — caller should prefer preference fallback. */
  busyStale?: boolean;
};

export type AvailabilityEngineResult = {
  slots: ConsultationSlot[];
  timeZone: string;
  durationMinutes: ConsultationDurationMinutes;
  busyStale: boolean;
  hardBookingEnabled: boolean;
  source: "native_engine";
};

/**
 * Compute public-safe available slots. Private event details never enter this path.
 */
export function computeAvailableSlots(
  input: AvailabilityEngineInput,
): AvailabilityEngineResult {
  const now = input.now ?? new Date();
  const settings = input.settings;
  const timeZone = settings.timeZone;
  const durationMinutes = input.durationMinutes;
  const holidaySet = new Set(settings.holidayDates);
  const days = Math.min(Math.max(settings.maxAdvanceDays, 1), 90);
  const noticeMs = settings.minNoticeMinutes * 60_000;

  const takenBusy: CalendarBusyBlock[] = input.takenStartsAtIso.map((iso) => {
    const start = Date.parse(iso);
    const dur = input.takenDurationMinutes ?? durationMinutes;
    return {
      startsAtIso: iso,
      endsAtIso: new Date(start + dur * 60_000).toISOString(),
      source: "confirmed_appointment" as const,
    };
  });

  const bufferedBusy = withBuffers(
    [...input.busyBlocks, ...takenBusy],
    settings.bufferMinutes,
  );

  const startDate = todayInZone(timeZone, now);
  const candidates: ConsultationSlot[] = [];

  for (let i = 0; i < days; i++) {
    const date = addDays(startDate, i);
    if (holidaySet.has(date)) continue;
    const noonIso = hhMmOnDateInZone(date, "12:00", timeZone);
    if (!noonIso) continue;
    const day = weekdayKeyInZone(noonIso, timeZone);
    if (!day) continue;
    const starts = expandWorkingHourStarts(date, day, settings, durationMinutes);
    for (const time of starts) {
      const startsAtIso = hhMmOnDateInZone(date, time, timeZone);
      if (!startsAtIso) continue;
      const startMs = Date.parse(startsAtIso);
      if (!Number.isFinite(startMs) || startMs < now.getTime() + noticeMs) continue;
      candidates.push({
        date,
        time,
        timeZone: input.consumerTimeZone?.trim() || timeZone,
        startsAtIso,
        durationMinutes,
        label: `${date} ${time} (${timeZone}) · ${durationMinutes} min`,
      });
    }
  }

  const slots = filterSlotsAgainstBusyBlocks(candidates, bufferedBusy);

  return {
    slots: slots.slice(0, 80),
    timeZone,
    durationMinutes,
    busyStale: Boolean(input.busyStale),
    hardBookingEnabled: settings.hardBookingEnabled,
    source: "native_engine",
  };
}

export function slotOverlapsTakenOrBusy(input: {
  startsAtIso: string;
  durationMinutes: number;
  takenStartsAtIso: string[];
  busyBlocks: CalendarBusyBlock[];
  bufferMinutes?: number;
}): boolean {
  const buffer = input.bufferMinutes ?? 0;
  for (const taken of input.takenStartsAtIso) {
    if (
      appointmentIntervalsOverlap(
        input.startsAtIso,
        input.durationMinutes + buffer,
        taken,
        input.durationMinutes + buffer,
      )
    ) {
      return true;
    }
  }
  const buffered = withBuffers(input.busyBlocks, buffer);
  for (const b of buffered) {
    const bStart = Date.parse(b.startsAtIso);
    const bEnd = Date.parse(b.endsAtIso);
    if (!Number.isFinite(bStart) || !Number.isFinite(bEnd)) continue;
    const bDur = Math.max(1, Math.round((bEnd - bStart) / 60_000));
    if (
      appointmentIntervalsOverlap(
        input.startsAtIso,
        input.durationMinutes,
        b.startsAtIso,
        bDur,
      )
    ) {
      return true;
    }
  }
  return false;
}
