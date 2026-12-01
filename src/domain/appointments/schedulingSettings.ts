/**
 * Organization scheduling / availability configuration.
 */

import { localDateTimeToIso } from "@/domain/appointments/preferredRequest";

export type WeekdayKey =
  | "monday"
  | "tuesday"
  | "wednesday"
  | "thursday"
  | "friday"
  | "saturday"
  | "sunday";

export type WorkingHourWindow = { start: string; end: string };

export type WorkingHoursByDay = Record<WeekdayKey, WorkingHourWindow[]>;

export type OrganizationCalendarSettings = {
  organizationId: string;
  timeZone: string;
  workingHours: WorkingHoursByDay;
  defaultDurationMinutes: 30 | 60;
  bufferMinutes: number;
  minNoticeMinutes: number;
  maxAdvanceDays: number;
  holidayDates: string[];
  hardBookingEnabled: boolean;
  /**
   * When false, defaults/config are editable for founder setup but must not be
   * presented to the public as verified genuine availability.
   */
  availabilityPublished: boolean;
};

/** Founder-configurable defaults: Mon–Fri 09:00–17:00 America/New_York. */
export const DEFAULT_WORKING_HOURS: WorkingHoursByDay = {
  monday: [{ start: "09:00", end: "17:00" }],
  tuesday: [{ start: "09:00", end: "17:00" }],
  wednesday: [{ start: "09:00", end: "17:00" }],
  thursday: [{ start: "09:00", end: "17:00" }],
  friday: [{ start: "09:00", end: "17:00" }],
  saturday: [],
  sunday: [],
};

export function defaultOrganizationCalendarSettings(
  organizationId: string,
): OrganizationCalendarSettings {
  return {
    organizationId,
    timeZone: "America/New_York",
    workingHours: DEFAULT_WORKING_HOURS,
    defaultDurationMinutes: 30,
    bufferMinutes: 15,
    /** 2-hour minimum booking notice (founder Highwater scheduling default). */
    minNoticeMinutes: 2 * 60,
    maxAdvanceDays: 30,
    holidayDates: [],
    hardBookingEnabled: false,
    availabilityPublished: false,
  };
}

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidHhMm(value: string): boolean {
  return TIME_RE.test(value);
}

export function parseWorkingHours(raw: unknown): WorkingHoursByDay {
  const base = structuredClone(DEFAULT_WORKING_HOURS);
  if (!raw || typeof raw !== "object") return base;
  const obj = raw as Record<string, unknown>;
  for (const day of Object.keys(base) as WeekdayKey[]) {
    const windows = obj[day];
    if (!Array.isArray(windows)) continue;
    base[day] = windows
      .map((w) => {
        if (!w || typeof w !== "object") return null;
        const start = String((w as { start?: unknown }).start ?? "");
        const end = String((w as { end?: unknown }).end ?? "");
        if (!isValidHhMm(start) || !isValidHhMm(end) || start >= end) return null;
        return { start, end };
      })
      .filter((w): w is WorkingHourWindow => Boolean(w));
  }
  return base;
}

export function parseHolidayDates(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((d) => String(d ?? "").trim())
    .filter((d) => DATE_RE.test(d))
    .slice(0, 366);
}

export function weekdayKeyInZone(
  isoInstant: string,
  timeZone: string,
): WeekdayKey | null {
  const ms = Date.parse(isoInstant);
  if (!Number.isFinite(ms)) return null;
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
  }).format(new Date(ms));
  const map: Record<string, WeekdayKey> = {
    Monday: "monday",
    Tuesday: "tuesday",
    Wednesday: "wednesday",
    Thursday: "thursday",
    Friday: "friday",
    Saturday: "saturday",
    Sunday: "sunday",
  };
  return map[weekday] ?? null;
}

export function hhMmOnDateInZone(
  dateYmd: string,
  hhmm: string,
  timeZone: string,
): string | null {
  return localDateTimeToIso(dateYmd, hhmm, timeZone);
}
