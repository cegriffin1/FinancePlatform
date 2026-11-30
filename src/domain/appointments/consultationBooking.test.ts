import { describe, expect, it } from "vitest";
import {
  appointmentIntervalsOverlap,
  listConsultationSlots,
} from "./consultationBooking";

describe("consultationBooking", () => {
  it("lists future ET slots and skips taken starts", () => {
    const now = new Date("2026-12-01T12:00:00.000Z");
    const slots = listConsultationSlots({
      timeZone: "America/New_York",
      durationMinutes: 30,
      days: 5,
      now,
    });
    expect(slots.length).toBeGreaterThan(5);
    expect(slots.every((s) => s.durationMinutes === 30)).toBe(true);
    expect(slots.every((s) => s.timeZone === "America/New_York")).toBe(true);

    const taken = [slots[0]!.startsAtIso];
    const filtered = listConsultationSlots({
      timeZone: "America/New_York",
      durationMinutes: 30,
      days: 5,
      now,
      takenStartsAtIso: taken,
    });
    expect(filtered.some((s) => s.startsAtIso === taken[0])).toBe(false);
  });

  it("detects interval overlap", () => {
    expect(
      appointmentIntervalsOverlap(
        "2026-12-01T15:00:00.000Z",
        60,
        "2026-12-01T15:30:00.000Z",
        30,
      ),
    ).toBe(true);
    expect(
      appointmentIntervalsOverlap(
        "2026-12-01T15:00:00.000Z",
        30,
        "2026-12-01T15:30:00.000Z",
        30,
      ),
    ).toBe(false);
  });
});
