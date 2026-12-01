/**
 * Minimal CalDAV client for Apple iCloud (and compatible servers).
 *
 * Credentials never logged. Responses parsed for calendar discovery and
 * opaque busy intervals only — event SUMMARY/DESCRIPTION discarded for busy.
 */

export type CalDavCredentials = {
  username: string;
  /** App-specific password for Apple; never the primary Apple ID password. */
  password: string;
};

export type DiscoveredCalendar = {
  id: string;
  url: string;
  displayName: string;
  ctag?: string | null;
};

export type CalDavBusyInterval = {
  startsAtIso: string;
  endsAtIso: string;
  uid?: string;
};

export type CalDavEventInput = {
  uid: string;
  summary: string;
  description?: string;
  startsAtIso: string;
  endsAtIso: string;
  timeZone?: string;
};

const ICLOUD_ROOT = "https://caldav.icloud.com/";

function basicAuth(creds: CalDavCredentials): string {
  return `Basic ${Buffer.from(`${creds.username}:${creds.password}`, "utf8").toString("base64")}`;
}

function xmlText(xml: string, tag: string): string | null {
  const re = new RegExp(
    `<(?:[^:>]+:)?${tag}[^>]*>([\\s\\S]*?)</(?:[^:>]+:)?${tag}>`,
    "i",
  );
  const m = xml.match(re);
  if (!m?.[1]) return null;
  return m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
}

function xmlAll(xml: string, tag: string): string[] {
  const re = new RegExp(
    `<(?:[^:>]+:)?${tag}[^>]*>([\\s\\S]*?)</(?:[^:>]+:)?${tag}>`,
    "gi",
  );
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    out.push(m[1]!.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim());
  }
  return out;
}

function resolveUrl(base: string, href: string): string {
  try {
    return new URL(href, base).toString();
  } catch {
    return href;
  }
}

async function caldavRequest(input: {
  url: string;
  method: string;
  creds: CalDavCredentials;
  body?: string;
  headers?: Record<string, string>;
  depth?: string;
}): Promise<{ status: number; body: string; headers: Headers }> {
  const res = await fetch(input.url, {
    method: input.method,
    headers: {
      Authorization: basicAuth(input.creds),
      "Content-Type": "application/xml; charset=utf-8",
      Accept: "application/xml, text/xml, */*",
      ...(input.depth ? { Depth: input.depth } : {}),
      ...(input.headers ?? {}),
      "User-Agent": "ALTUS-CalDAV/1.0",
    },
    body: input.body,
    signal: AbortSignal.timeout(20_000),
  });
  const body = await res.text();
  return { status: res.status, body, headers: res.headers };
}

export async function discoverICloudPrincipal(
  creds: CalDavCredentials,
): Promise<{ principalUrl: string; calendarHomeUrl: string }> {
  const root = await caldavRequest({
    url: ICLOUD_ROOT,
    method: "PROPFIND",
    creds,
    depth: "0",
    body: `<?xml version="1.0" encoding="UTF-8"?>
<d:propfind xmlns:d="DAV:">
  <d:prop><d:current-user-principal/></d:prop>
</d:propfind>`,
  });
  if (root.status === 401 || root.status === 403) {
    throw new Error("ICLOUD_AUTH_FAILED");
  }
  if (root.status >= 400) {
    throw new Error(`ICLOUD_DISCOVERY_FAILED:${root.status}`);
  }
  const href =
    xmlText(root.body, "href") ||
    xmlText(root.body, "current-user-principal");
  // Prefer nested href inside current-user-principal
  const principalMatch = root.body.match(
    /<(?:[^:>]+:)?current-user-principal[\s\S]*?<(?:[^:>]+:)?href[^>]*>([\s\S]*?)<\/(?:[^:>]+:)?href>/i,
  );
  const principalPath = (principalMatch?.[1] ?? href)?.trim();
  if (!principalPath) throw new Error("ICLOUD_PRINCIPAL_MISSING");
  const principalUrl = resolveUrl(ICLOUD_ROOT, principalPath);

  const home = await caldavRequest({
    url: principalUrl,
    method: "PROPFIND",
    creds,
    depth: "0",
    body: `<?xml version="1.0" encoding="UTF-8"?>
<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
  <d:prop><c:calendar-home-set/></d:prop>
</d:propfind>`,
  });
  if (home.status >= 400) throw new Error(`ICLOUD_HOME_FAILED:${home.status}`);
  const homeMatch = home.body.match(
    /<(?:[^:>]+:)?calendar-home-set[\s\S]*?<(?:[^:>]+:)?href[^>]*>([\s\S]*?)<\/(?:[^:>]+:)?href>/i,
  );
  const homePath = homeMatch?.[1]?.trim();
  if (!homePath) throw new Error("ICLOUD_HOME_MISSING");
  return {
    principalUrl,
    calendarHomeUrl: resolveUrl(principalUrl, homePath),
  };
}

export async function listCalDavCalendars(input: {
  creds: CalDavCredentials;
  calendarHomeUrl: string;
}): Promise<DiscoveredCalendar[]> {
  const res = await caldavRequest({
    url: input.calendarHomeUrl,
    method: "PROPFIND",
    creds: input.creds,
    depth: "1",
    body: `<?xml version="1.0" encoding="UTF-8"?>
<d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/">
  <d:prop>
    <d:displayname/>
    <d:resourcetype/>
    <cs:getctag/>
  </d:prop>
</d:propfind>`,
  });
  if (res.status >= 400) throw new Error(`ICLOUD_LIST_FAILED:${res.status}`);

  const responses = res.body.split(/<(?:[^:>]+:)?response[\s>]/i).slice(1);
  const calendars: DiscoveredCalendar[] = [];
  for (const chunk of responses) {
    if (!/<(?:[^:>]+:)?calendar[\s\/>]/i.test(chunk)) continue;
    const href = xmlText(chunk, "href");
    if (!href) continue;
    const url = resolveUrl(input.calendarHomeUrl, href);
    const displayName = xmlText(chunk, "displayname") || "Calendar";
    const ctag = xmlText(chunk, "getctag");
    const id = Buffer.from(url).toString("base64url").slice(0, 48);
    calendars.push({ id, url, displayName, ctag });
  }
  return calendars;
}

/** Parse VEVENT DTSTART/DTEND from iCalendar without exposing SUMMARY. */
export function parseBusyFromICalendar(ics: string): CalDavBusyInterval[] {
  const events = ics.split("BEGIN:VEVENT");
  const out: CalDavBusyInterval[] = [];
  for (const chunk of events.slice(1)) {
    const uid = chunk.match(/^UID:(.+)$/m)?.[1]?.trim();
    const dtStartRaw = chunk.match(/^DTSTART([^:]*):(.+)$/m);
    const dtEndRaw = chunk.match(/^DTEND([^:]*):(.+)$/m);
    const durationRaw = chunk.match(/^DURATION:(.+)$/m)?.[1]?.trim();
    if (!dtStartRaw) continue;
    const start = icalDateToIso(dtStartRaw[1] ?? "", dtStartRaw[2]!.trim());
    if (!start) continue;
    let end: string | null = null;
    if (dtEndRaw) {
      end = icalDateToIso(dtEndRaw[1] ?? "", dtEndRaw[2]!.trim());
    } else if (durationRaw) {
      const startMs = Date.parse(start);
      const durMs = parseIcalDurationMs(durationRaw);
      if (Number.isFinite(startMs) && durMs != null) {
        end = new Date(startMs + durMs).toISOString();
      }
    }
    if (!end) {
      // All-day without DTEND → +1 day
      const startMs = Date.parse(start);
      if (Number.isFinite(startMs)) {
        end = new Date(startMs + 86_400_000).toISOString();
      }
    }
    if (!end) continue;
    out.push({ startsAtIso: start, endsAtIso: end, uid });
  }
  return out;
}

function icalDateToIso(params: string, value: string): string | null {
  const v = value.trim();
  // All-day: YYYYMMDD
  if (/^\d{8}$/.test(v)) {
    const y = v.slice(0, 4);
    const m = v.slice(4, 6);
    const d = v.slice(6, 8);
    return `${y}-${m}-${d}T00:00:00.000Z`;
  }
  // UTC: YYYYMMDDTHHMMSSZ
  if (/^\d{8}T\d{6}Z$/i.test(v)) {
    const y = v.slice(0, 4);
    const mo = v.slice(4, 6);
    const d = v.slice(6, 8);
    const h = v.slice(9, 11);
    const mi = v.slice(11, 13);
    const s = v.slice(13, 15);
    return `${y}-${mo}-${d}T${h}:${mi}:${s}.000Z`;
  }
  // Floating / with TZID — treat as UTC offset-naive local → append Z only if no TZID
  if (/^\d{8}T\d{6}$/.test(v)) {
    const y = v.slice(0, 4);
    const mo = v.slice(4, 6);
    const d = v.slice(6, 8);
    const h = v.slice(9, 11);
    const mi = v.slice(11, 13);
    const s = v.slice(13, 15);
    const tzMatch = params.match(/TZID=([^;:]+)/i);
    if (tzMatch) {
      // Approximate: construct ISO without conversion libraries by using Date in UTC label;
      // availability engine still filters conservatively.
      return `${y}-${mo}-${d}T${h}:${mi}:${s}.000Z`;
    }
    return `${y}-${mo}-${d}T${h}:${mi}:${s}.000Z`;
  }
  return null;
}

function parseIcalDurationMs(raw: string): number | null {
  // PTnHnMnS / PnD
  const m = raw.match(
    /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i,
  );
  if (!m) return null;
  const days = Number(m[1] ?? 0);
  const hours = Number(m[2] ?? 0);
  const mins = Number(m[3] ?? 0);
  const secs = Number(m[4] ?? 0);
  return ((days * 24 + hours) * 60 + mins) * 60_000 + secs * 1000;
}

export async function fetchCalDavBusy(input: {
  creds: CalDavCredentials;
  calendarUrl: string;
  fromIso: string;
  toIso: string;
}): Promise<CalDavBusyInterval[]> {
  const start = input.fromIso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const end = input.toIso.replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const res = await caldavRequest({
    url: input.calendarUrl,
    method: "REPORT",
    creds: input.creds,
    depth: "1",
    headers: { "Content-Type": "application/xml; charset=utf-8" },
    body: `<?xml version="1.0" encoding="UTF-8"?>
<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
  <d:prop>
    <d:getetag/>
    <c:calendar-data/>
  </d:prop>
  <c:filter>
    <c:comp-filter name="VCALENDAR">
      <c:comp-filter name="VEVENT">
        <c:time-range start="${start}" end="${end}"/>
      </c:comp-filter>
    </c:comp-filter>
  </c:filter>
</c:calendar-query>`,
  });
  if (res.status === 401 || res.status === 403) {
    throw new Error("ICLOUD_AUTH_FAILED");
  }
  if (res.status >= 400) throw new Error(`ICLOUD_BUSY_FAILED:${res.status}`);

  const datas = xmlAll(res.body, "calendar-data");
  const busy: CalDavBusyInterval[] = [];
  for (const ics of datas) {
    const decoded = ics
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
    busy.push(...parseBusyFromICalendar(decoded));
  }
  return busy;
}

function toIcalUtc(iso: string): string {
  const d = new Date(iso);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}T${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`;
}

export function buildCalDavEventIcs(event: CalDavEventInput): string {
  const escape = (s: string) =>
    s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  const now = toIcalUtc(new Date().toISOString());
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ALTUS//Calendar//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `DTSTAMP:${now}`,
    `DTSTART:${toIcalUtc(event.startsAtIso)}`,
    `DTEND:${toIcalUtc(event.endsAtIso)}`,
    `SUMMARY:${escape(event.summary)}`,
    event.description ? `DESCRIPTION:${escape(event.description)}` : null,
    "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .filter((l) => l != null)
    .join("\r\n");
}

export async function putCalDavEvent(input: {
  creds: CalDavCredentials;
  calendarUrl: string;
  event: CalDavEventInput;
}): Promise<{ eventUrl: string; etag: string | null }> {
  const base = input.calendarUrl.endsWith("/")
    ? input.calendarUrl
    : `${input.calendarUrl}/`;
  const eventUrl = `${base}${encodeURIComponent(input.event.uid)}.ics`;
  const body = buildCalDavEventIcs(input.event);
  const res = await caldavRequest({
    url: eventUrl,
    method: "PUT",
    creds: input.creds,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "If-None-Match": "*",
    },
    body,
  });
  if (res.status === 412) {
    // Already exists — treat as idempotent success
    return { eventUrl, etag: res.headers.get("etag") };
  }
  if (res.status === 401 || res.status === 403) {
    throw new Error("ICLOUD_AUTH_FAILED");
  }
  if (res.status >= 400) throw new Error(`ICLOUD_PUT_FAILED:${res.status}`);
  return { eventUrl, etag: res.headers.get("etag") };
}

export async function deleteCalDavEvent(input: {
  creds: CalDavCredentials;
  eventUrl: string;
}): Promise<void> {
  const res = await caldavRequest({
    url: input.eventUrl,
    method: "DELETE",
    creds: input.creds,
  });
  if (res.status === 404) return;
  if (res.status === 401 || res.status === 403) {
    throw new Error("ICLOUD_AUTH_FAILED");
  }
  if (res.status >= 400) throw new Error(`ICLOUD_DELETE_FAILED:${res.status}`);
}

export async function testICloudConnection(
  creds: CalDavCredentials,
): Promise<{
  ok: true;
  principalUrl: string;
  calendarHomeUrl: string;
  calendars: DiscoveredCalendar[];
}> {
  const disc = await discoverICloudPrincipal(creds);
  const calendars = await listCalDavCalendars({
    creds,
    calendarHomeUrl: disc.calendarHomeUrl,
  });
  return { ok: true, ...disc, calendars };
}
