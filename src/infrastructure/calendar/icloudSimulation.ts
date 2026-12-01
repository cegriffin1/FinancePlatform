/**
 * Simulated Apple iCloud CalDAV responses for development/testing.
 * Never stores or requires real Apple Account credentials.
 * Busy intervals are opaque — no private titles exposed to public APIs.
 */

import type { DiscoveredCalendar } from "@/infrastructure/calendar/caldavClient";
import type { CalendarBusyBlock } from "@/domain/appointments/calendarBusyBlocks";

export const SIM_ICLOUD_CALENDARS: DiscoveredCalendar[] = [
  {
    id: "sim-hw-consultations",
    url: "sim://icloud/calendars/highwater-capital-consultations/",
    displayName: "Highwater Capital Consultations",
    ctag: "sim-ctag-1",
  },
  {
    id: "sim-personal",
    url: "sim://icloud/calendars/personal/",
    displayName: "Personal",
    ctag: "sim-ctag-2",
  },
  {
    id: "sim-work",
    url: "sim://icloud/calendars/work/",
    displayName: "Work",
    ctag: "sim-ctag-3",
  },
];

type SimExternalEvent = {
  uid: string;
  eventUrl: string;
  startsAtIso: string;
  endsAtIso: string;
  calendarUrl: string;
};

const globalKey = "__altus_icloud_sim_events__";

function eventStore(): SimExternalEvent[] {
  const g = globalThis as typeof globalThis & {
    [globalKey]?: SimExternalEvent[];
  };
  if (!g[globalKey]) g[globalKey] = [];
  return g[globalKey]!;
}

export function resetICloudSimulationEvents() {
  const g = globalThis as typeof globalThis & {
    [globalKey]?: SimExternalEvent[];
  };
  g[globalKey] = [];
}

/** Synthetic busy windows for conflict calendars (opaque; no titles). */
export function buildSimulatedBusyBlocks(input: {
  fromIso: string;
  toIso: string;
  calendarIds: string[];
}): CalendarBusyBlock[] {
  const from = Date.parse(input.fromIso);
  const to = Date.parse(input.toIso);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return [];

  const blocks: CalendarBusyBlock[] = [];
  // Seed a few weekday mid-day busy windows inside the range (deterministic).
  for (let t = from; t < to; t += 86_400_000) {
    const day = new Date(t);
    const weekday = day.getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    const y = day.getUTCFullYear();
    const m = String(day.getUTCMonth() + 1).padStart(2, "0");
    const d = String(day.getUTCDate()).padStart(2, "0");
    // 11:00–11:30 UTC opaque busy on personal/work sims
    if (input.calendarIds.includes("sim-personal") || input.calendarIds.includes("sim-work")) {
      blocks.push({
        startsAtIso: `${y}-${m}-${d}T11:00:00.000Z`,
        endsAtIso: `${y}-${m}-${d}T11:30:00.000Z`,
        source: "icloud_freebusy",
        calendarId: input.calendarIds.includes("sim-personal")
          ? "sim-personal"
          : "sim-work",
      });
    }
  }

  // Include simulated external events as busy
  for (const ev of eventStore()) {
    if (ev.endsAtIso <= input.fromIso || ev.startsAtIso >= input.toIso) continue;
    blocks.push({
      startsAtIso: ev.startsAtIso,
      endsAtIso: ev.endsAtIso,
      source: "icloud_freebusy",
      calendarId: "sim-hw-consultations",
    });
  }

  return blocks;
}

export function simulatePutExternalEvent(input: {
  uid: string;
  calendarUrl: string;
  startsAtIso: string;
  endsAtIso: string;
}): { eventUrl: string } {
  const eventUrl = `${input.calendarUrl}${encodeURIComponent(input.uid)}.ics`;
  const store = eventStore();
  const idx = store.findIndex((e) => e.uid === input.uid);
  const row: SimExternalEvent = {
    uid: input.uid,
    eventUrl,
    startsAtIso: input.startsAtIso,
    endsAtIso: input.endsAtIso,
    calendarUrl: input.calendarUrl,
  };
  if (idx >= 0) store[idx] = row;
  else store.push(row);
  return { eventUrl };
}

export function simulateDeleteExternalEvent(eventUrl: string): void {
  const store = eventStore();
  const next = store.filter((e) => e.eventUrl !== eventUrl);
  store.length = 0;
  store.push(...next);
}

export function simulateTestICloudConnection(): {
  ok: true;
  principalUrl: string;
  calendarHomeUrl: string;
  calendars: DiscoveredCalendar[];
} {
  return {
    ok: true,
    principalUrl: "sim://icloud/principal/",
    calendarHomeUrl: "sim://icloud/calendars/",
    calendars: SIM_ICLOUD_CALENDARS,
  };
}
