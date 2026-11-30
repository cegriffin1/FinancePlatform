/**
 * RHP consultation booking windows — preference → linked appointment → ICS.
 * Default timezone America/New_York. Not an iCloud sync integration.
 */

import {
  localDateTimeToIso,
  PREFERRED_TIME_SLOTS,
  type PreferredTimeSlot,
} from "@/domain/appointments/preferredRequest";

export const CONSULTATION_DURATIONS = [30, 60] as const;
export type ConsultationDurationMinutes = (typeof CONSULTATION_DURATIONS)[number];

export const CONSULTATION_DEFAULT_TIME_ZONE = "America/New_York";

export type ConsultationSlot = {
  date: string;
  time: PreferredTimeSlot;
  timeZone: string;
  startsAtIso: string;
  durationMinutes: ConsultationDurationMinutes;
  label: string;
};

export function isConsultationDuration(
  value: unknown,
): value is ConsultationDurationMinutes {
  return value === 30 || value === 60;
}

function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const utc = Date.UTC(y!, m! - 1, d! + days);
  const dt = new Date(utc);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function todayInZone(timeZone: string, now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const d = parts.find((p) => p.type === "day")?.value;
  return `${y}-${m}-${d}`;
}

/**
 * Generate bookable consultation slots for the next `days` business-ish days.
 * Uses existing preferred hour buckets in the given IANA zone (default ET).
 */
export function listConsultationSlots(input?: {
  timeZone?: string;
  durationMinutes?: ConsultationDurationMinutes;
  days?: number;
  now?: Date;
  /** ISO starts already taken — blocks double booking. */
  takenStartsAtIso?: string[];
}): ConsultationSlot[] {
  const timeZone = input?.timeZone?.trim() || CONSULTATION_DEFAULT_TIME_ZONE;
  const durationMinutes = input?.durationMinutes ?? 30;
  const days = Math.min(Math.max(input?.days ?? 10, 1), 21);
  const now = input?.now ?? new Date();
  const taken = new Set(
    (input?.takenStartsAtIso ?? [])
      .map((s) => Date.parse(s))
      .filter((ms) => Number.isFinite(ms)),
  );

  const startDate = todayInZone(timeZone, now);
  const slots: ConsultationSlot[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(startDate, i);
    // Skip Sundays (0) in the target zone via noon probe
    const noonIso = localDateTimeToIso(date, "12:00", timeZone);
    if (!noonIso) continue;
    const weekday = new Intl.DateTimeFormat("en-US", {
      timeZone,
      weekday: "short",
    }).format(new Date(noonIso));
    if (weekday === "Sun") continue;

    for (const time of PREFERRED_TIME_SLOTS) {
      const startsAtIso = localDateTimeToIso(date, time, timeZone);
      if (!startsAtIso) continue;
      const startMs = Date.parse(startsAtIso);
      if (!Number.isFinite(startMs) || startMs < now.getTime() + 60 * 60_000) {
        continue; // require ≥1h notice
      }
      const endMs = startMs + durationMinutes * 60_000;
      const overlaps = [...taken].some((t) => {
        const tEnd = t + durationMinutes * 60_000;
        return startMs < tEnd && endMs > t;
      });
      if (overlaps) continue;

      slots.push({
        date,
        time,
        timeZone,
        startsAtIso,
        durationMinutes,
        label: `${date} ${time} (${timeZone}) · ${durationMinutes} min`,
      });
    }
  }
  return slots;
}

export function appointmentIntervalsOverlap(
  aStartIso: string,
  aDurationMinutes: number,
  bStartIso: string,
  bDurationMinutes: number,
): boolean {
  const a0 = Date.parse(aStartIso);
  const b0 = Date.parse(bStartIso);
  if (!Number.isFinite(a0) || !Number.isFinite(b0)) return false;
  const a1 = a0 + aDurationMinutes * 60_000;
  const b1 = b0 + bDurationMinutes * 60_000;
  return a0 < b1 && b0 < a1;
}
