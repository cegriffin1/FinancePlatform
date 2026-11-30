import { describe, expect, it } from "vitest";
import { isRetirementAssessmentPubliclyEnabled } from "@/lib/retirementIntakeConfig";

describe("isRetirementAssessmentPubliclyEnabled", () => {
  it("defaults to false", () => {
    expect(isRetirementAssessmentPubliclyEnabled(undefined)).toBe(false);
    expect(isRetirementAssessmentPubliclyEnabled("")).toBe(false);
    expect(isRetirementAssessmentPubliclyEnabled("false")).toBe(false);
  });

  it("enables only on explicit true-like values", () => {
    expect(isRetirementAssessmentPubliclyEnabled("true")).toBe(true);
    expect(isRetirementAssessmentPubliclyEnabled("open")).toBe(true);
    expect(isRetirementAssessmentPubliclyEnabled("1")).toBe(true);
  });
});
