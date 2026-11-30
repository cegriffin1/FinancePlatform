import { describe, expect, it, vi, afterEach } from "vitest";
import {
  isRetirementAssessmentEducationalDemo,
  isRetirementAssessmentLiveIntakeEnabled,
  isRetirementAssessmentPubliclyEnabled,
  isRetirementAssessmentVisible,
} from "@/lib/retirementIntakeConfig";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("retirement intake / visibility gates", () => {
  it("keeps live intake closed by default", () => {
    expect(isRetirementAssessmentPubliclyEnabled(undefined)).toBe(false);
    expect(isRetirementAssessmentPubliclyEnabled("")).toBe(false);
    expect(isRetirementAssessmentPubliclyEnabled("false")).toBe(false);
    expect(isRetirementAssessmentLiveIntakeEnabled(undefined)).toBe(false);
  });

  it("opens live intake only on explicit true-like values", () => {
    expect(isRetirementAssessmentPubliclyEnabled("true")).toBe(true);
    expect(isRetirementAssessmentPubliclyEnabled("open")).toBe(true);
    expect(isRetirementAssessmentPubliclyEnabled("1")).toBe(true);
  });

  it("defaults assessment UI to visible for educational demo", () => {
    vi.stubEnv("NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED", "");
    vi.stubEnv("NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_VISIBLE", "");
    expect(isRetirementAssessmentVisible()).toBe(true);
    expect(isRetirementAssessmentEducationalDemo()).toBe(true);
  });

  it("can hard-hide the assessment UI", () => {
    vi.stubEnv("NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_VISIBLE", "false");
    expect(isRetirementAssessmentVisible()).toBe(false);
    expect(isRetirementAssessmentEducationalDemo()).toBe(false);
  });

  it("is not educational demo when live intake is enabled", () => {
    vi.stubEnv("NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED", "true");
    expect(isRetirementAssessmentEducationalDemo()).toBe(false);
  });
});
