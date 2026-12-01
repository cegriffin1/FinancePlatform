import { describe, expect, it } from "vitest";
import {
  buildCalDavEventIcs,
  parseBusyFromICalendar,
} from "@/infrastructure/calendar/caldavClient";

describe("caldavClient parsers", () => {
  it("parses timed and all-day VEVENTs without requiring SUMMARY", () => {
    const ics = `BEGIN:VCALENDAR
BEGIN:VEVENT
UID:a@test
DTSTART:20990105T150000Z
DTEND:20990105T160000Z
SUMMARY:Secret Title
END:VEVENT
BEGIN:VEVENT
UID:b@test
DTSTART;VALUE=DATE:20990106
DTEND;VALUE=DATE:20990107
END:VEVENT
END:VCALENDAR`;
    const busy = parseBusyFromICalendar(ics);
    expect(busy).toHaveLength(2);
    expect(busy[0]?.startsAtIso).toBe("2099-01-05T15:00:00.000Z");
    expect(busy[0]?.endsAtIso).toBe("2099-01-05T16:00:00.000Z");
    expect(busy[1]?.startsAtIso).toBe("2099-01-06T00:00:00.000Z");
    // SUMMARY never returned on busy object
    expect(JSON.stringify(busy)).not.toMatch(/Secret Title/);
  });

  it("builds a PUT-ready ICS payload", () => {
    const ics = buildCalDavEventIcs({
      uid: "altus-test@highwaterctl.com",
      summary: "Highwater Capital Consultation",
      startsAtIso: "2099-01-05T15:00:00.000Z",
      endsAtIso: "2099-01-05T15:30:00.000Z",
    });
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("UID:altus-test@highwaterctl.com");
    expect(ics).toContain("SUMMARY:Highwater Capital Consultation");
  });
});
