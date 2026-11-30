import { describe, expect, it } from "vitest";
import {
  FLORIDA_LIFE_INSURANCE_CONSULTATION_V1,
  isLifeInsuranceTemplateKey,
  resolveQualificationTemplateKey,
} from "@/application/life-insurance/assessmentDefinition";
import {
  applyScoringRules,
  LIFE_INSURANCE_SCORING_RULES,
} from "@/application/growth/scoringRules";

describe("florida life insurance consultation template", () => {
  it("resolves life insurance strategy to the FL consultation template", () => {
    expect(resolveQualificationTemplateKey("Life Insurance")).toBe(
      FLORIDA_LIFE_INSURANCE_CONSULTATION_V1.key,
    );
    expect(
      resolveQualificationTemplateKey("Retirement", undefined),
    ).toBe("retirement-opportunity-v3");
    expect(
      resolveQualificationTemplateKey("Business", "custom-key"),
    ).toBe("custom-key");
  });

  it("detects life insurance template keys", () => {
    expect(
      isLifeInsuranceTemplateKey(FLORIDA_LIFE_INSURANCE_CONSULTATION_V1.key),
    ).toBe(true);
    expect(isLifeInsuranceTemplateKey("retirement-opportunity-v1")).toBe(false);
  });

  it("includes FL-first consultation questions", () => {
    const keys = FLORIDA_LIFE_INSURANCE_CONSULTATION_V1.questions.map((q) => q.key);
    expect(keys).toContain("coverage_goal");
    expect(keys).toContain("state");
    expect(keys).toContain("timeline");
  });

  it("scores Florida life insurance answers with dedicated rules", () => {
    const scored = applyScoringRules(
      {
        coverage_goal: "Protect my family if something happens to me",
        existing_coverage: "None",
        coverage_amount_band: "$250K–$500K",
        state: "FL",
        timeline: "Immediately",
      },
      {
        assessmentCompleted: true,
        contactSubmitted: true,
        appointmentRequested: true,
      },
      LIFE_INSURANCE_SCORING_RULES,
    );
    expect(scored.scoringVersion).toBe("florida-life-insurance-v1");
    expect(scored.total).toBeGreaterThan(50);
    expect(scored.temperature).not.toBe("COLD");
  });
});
