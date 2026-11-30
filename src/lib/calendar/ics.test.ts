import { describe, expect, it } from "vitest";
import { buildIcsCalendar, toIcsUtcStamp } from "./ics";

describe("ics", () => {
  it("builds Apple-compatible VCALENDAR with DTSTART/DTEND", () => {
    const ics = buildIcsCalendar({
      uid: "appt-test-1@altus",
      title: "RHP Insurance consultation",
      description: "30-minute consultation request",
      startsAtIso: "2026-12-01T15:00:00.000Z",
      durationMinutes: 30,
      timeZone: "America/New_York",
      status: "TENTATIVE",
    });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART:20261201T150000Z");
    expect(ics).toContain("DTEND:20261201T153000Z");
    expect(ics).toContain("STATUS:TENTATIVE");
    expect(ics).toContain("SUMMARY:RHP Insurance consultation");
    expect(ics.endsWith("\r\n")).toBe(true);
  });

  it("formats UTC stamps", () => {
    expect(toIcsUtcStamp("2026-12-01T15:00:00.000Z")).toBe("20261201T150000Z");
  });
});
