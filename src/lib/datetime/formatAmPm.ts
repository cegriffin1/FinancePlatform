/**
 * Display helpers for customer-facing and CRM clocks.
 * Internal storage remains UTC/ISO; these formatters are presentation-only.
 */

export function formatAmPmTime(
  hour24: number,
  minute = 0,
): string {
  const h = ((Math.floor(hour24) % 24) + 24) % 24;
  const m = Math.max(0, Math.min(59, Math.floor(minute)));
  const suffix = h >= 12 ? "PM" : "AM";
  const display = ((h + 11) % 12) + 1;
  return `${display}:${String(m).padStart(2, "0")} ${suffix}`;
}

/** Accepts "09:00", "9:00", "13:30". */
export function formatAmPmFromHmm(time: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return time;
  return formatAmPmTime(Number(match[1]), Number(match[2]));
}

export function formatAmPmFromDate(
  date: Date,
  timeZone = "America/New_York",
): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone,
    }).format(date);
  } catch {
    return formatAmPmTime(date.getHours(), date.getMinutes());
  }
}

export function formatAmPmFromIso(
  iso: string,
  timeZone = "America/New_York",
): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return formatAmPmFromDate(new Date(ms), timeZone);
}
