/**
 * Apple Calendar–compatible iCalendar (.ics) builder.
 * Does NOT sync to iCloud — produces a downloadable invite file only.
 */

export type IcsEventInput = {
  uid: string;
  title: string;
  description?: string;
  location?: string;
  /** ISO-8601 start */
  startsAtIso: string;
  /** Duration in minutes */
  durationMinutes: 30 | 60;
  timeZone: string;
  organizerEmail?: string;
  organizerName?: string;
  status?: "TENTATIVE" | "CONFIRMED" | "CANCELLED";
  method?: "REQUEST" | "CANCEL" | "PUBLISH";
  url?: string;
};

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Format a Date as UTC iCalendar timestamp: YYYYMMDDTHHMMSSZ */
export function toIcsUtcStamp(iso: string): string | null {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms);
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

function foldLine(line: string): string {
  if (line.length <= 75) return line;
  const parts: string[] = [];
  let rest = line;
  parts.push(rest.slice(0, 75));
  rest = rest.slice(75);
  while (rest.length > 0) {
    parts.push(` ${rest.slice(0, 74)}`);
    rest = rest.slice(74);
  }
  return parts.join("\r\n");
}

export function buildIcsCalendar(event: IcsEventInput): string {
  const start = toIcsUtcStamp(event.startsAtIso);
  if (!start) throw new Error("Invalid startsAtIso for ICS");
  const endMs = Date.parse(event.startsAtIso) + event.durationMinutes * 60_000;
  const end = toIcsUtcStamp(new Date(endMs).toISOString());
  if (!end) throw new Error("Invalid end for ICS");
  const now = toIcsUtcStamp(new Date().toISOString())!;
  const status = event.status ?? "TENTATIVE";
  const method = event.method ?? "PUBLISH";

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ALTUS//Consultation Booking//EN",
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
    "BEGIN:VEVENT",
    `UID:${escapeIcsText(event.uid)}`,
    `DTSTAMP:${now}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `STATUS:${status}`,
    `TRANSP:${status === "CANCELLED" ? "TRANSPARENT" : "OPAQUE"}`,
  ];
  if (event.description) {
    lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`);
  }
  if (event.location) {
    lines.push(`LOCATION:${escapeIcsText(event.location)}`);
  }
  if (event.url) {
    lines.push(`URL:${escapeIcsText(event.url)}`);
  }
  if (event.organizerEmail) {
    const cn = event.organizerName
      ? `;CN=${escapeIcsText(event.organizerName)}`
      : "";
    lines.push(`ORGANIZER${cn}:mailto:${escapeIcsText(event.organizerEmail)}`);
  }
  lines.push(`X-ALTUS-TIMEZONE:${escapeIcsText(event.timeZone)}`);
  lines.push("END:VEVENT", "END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
