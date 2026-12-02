import { describe, expect, it } from "vitest";
import {
  formatAmPmFromHmm,
  formatAmPmTime,
} from "@/lib/datetime/formatAmPm";

describe("formatAmPm", () => {
  it("formats common Highwater business hours", () => {
    expect(formatAmPmFromHmm("09:00")).toBe("9:00 AM");
    expect(formatAmPmFromHmm("12:00")).toBe("12:00 PM");
    expect(formatAmPmFromHmm("13:30")).toBe("1:30 PM");
    expect(formatAmPmFromHmm("16:30")).toBe("4:30 PM");
    expect(formatAmPmFromHmm("17:00")).toBe("5:00 PM");
  });

  it("formats hour/minute pairs", () => {
    expect(formatAmPmTime(0, 0)).toBe("12:00 AM");
    expect(formatAmPmTime(11, 5)).toBe("11:05 AM");
    expect(formatAmPmTime(23, 59)).toBe("11:59 PM");
  });
});
