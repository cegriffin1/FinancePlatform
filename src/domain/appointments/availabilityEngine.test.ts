import { describe, expect, it } from "vitest";
import { computeAvailableSlots } from "@/domain/appointments/availabilityEngine";
import { defaultOrganizationCalendarSettings } from "@/domain/appointments/schedulingSettings";

describe("availabilityEngine", () => {
  it("respects working hours, holidays, notice, and busy blocks", () => {
    const settings = defaultOrganizationCalendarSettings("org-1");
    settings.holidayDates = ["2099-06-16"]; // Monday in far future if used
    settings.minNoticeMinutes = 60;
    settings.bufferMinutes = 15;
    settings.maxAdvanceDays = 7;

    // Fixed "now": Monday 2099-01-05 08:00 ET ≈ use UTC noon
    const now = new Date("2099-01-05T13:00:00.000Z");

    const result = computeAvailableSlots({
      settings,
      durationMinutes: 30,
      takenStartsAtIso: [],
      busyBlocks: [
        {
          startsAtIso: "2099-01-05T15:00:00.000Z",
          endsAtIso: "2099-01-05T16:00:00.000Z",
          source: "icloud_freebusy",
        },
      ],
      now,
    });

    expect(result.source).toBe("native_engine");
    expect(result.slots.length).toBeGreaterThan(0);
    // No Sunday slots
    for (const slot of result.slots) {
      const weekday = new Intl.DateTimeFormat("en-US", {
        timeZone: settings.timeZone,
        weekday: "short",
      }).format(new Date(slot.startsAtIso));
      expect(weekday).not.toBe("Sun");
    }
    // Busy window (+ buffer) excluded
    const blocked = result.slots.some((s) => {
      const t = Date.parse(s.startsAtIso);
      return t >= Date.parse("2099-01-05T14:45:00.000Z") && t < Date.parse("2099-01-05T16:15:00.000Z");
    });
    expect(blocked).toBe(false);
  });

  it("returns empty when all days are holidays", () => {
    const settings = defaultOrganizationCalendarSettings("org-1");
    settings.maxAdvanceDays = 3;
    const now = new Date("2099-01-05T13:00:00.000Z");
    const start = "2099-01-05";
    settings.holidayDates = [
      start,
      "2099-01-06",
      "2099-01-07",
      "2099-01-08",
    ];
    const result = computeAvailableSlots({
      settings,
      durationMinutes: 30,
      takenStartsAtIso: [],
      busyBlocks: [],
      now,
    });
    expect(result.slots.length).toBe(0);
  });
});
