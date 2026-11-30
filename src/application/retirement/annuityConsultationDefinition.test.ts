import { describe, expect, it } from "vitest";
import {
  FLORIDA_RETIREMENT_ANNUITY_CONSULTATION_V1,
  isRetirementAnnuityTemplateKey,
} from "./annuityConsultationDefinition";

describe("florida retirement annuity consultation definition", () => {
  it("excludes variable annuities and securities from product scope", () => {
    expect(FLORIDA_RETIREMENT_ANNUITY_CONSULTATION_V1.productScope).toContain(
      "fixed_annuities",
    );
    expect(FLORIDA_RETIREMENT_ANNUITY_CONSULTATION_V1.productScope).toContain(
      "fixed_indexed_annuities",
    );
    expect(
      FLORIDA_RETIREMENT_ANNUITY_CONSULTATION_V1.excludedUntilVerified,
    ).toContain("variable_annuities");
    expect(
      FLORIDA_RETIREMENT_ANNUITY_CONSULTATION_V1.excludedUntilVerified,
    ).toContain("securities");
  });

  it("detects the retirement annuity template key", () => {
    expect(
      isRetirementAnnuityTemplateKey(FLORIDA_RETIREMENT_ANNUITY_CONSULTATION_V1.key),
    ).toBe(true);
    expect(isRetirementAnnuityTemplateKey("retirement-opportunity-v1")).toBe(
      false,
    );
    expect(
      isRetirementAnnuityTemplateKey("florida-life-insurance-consultation-v1"),
    ).toBe(false);
  });

  it("requires Florida residency question", () => {
    const stateQ = FLORIDA_RETIREMENT_ANNUITY_CONSULTATION_V1.questions.find(
      (q) => q.key === "state",
    );
    expect(stateQ?.options).toEqual(["FL", "Other"]);
  });
});
