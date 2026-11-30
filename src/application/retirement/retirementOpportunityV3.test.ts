import { describe, expect, it } from "vitest";
import { RetirementAssessmentEngine } from "@/application/retirement/RetirementAssessmentEngine";
import {
  RETIREMENT_OPPORTUNITY_V3,
  TOTAL_ASSET_OPTIONS_V3,
  REPOSITIONABLE_ASSET_OPTIONS_V3,
  V3_BRANCH_MATRIX,
  OPPORTUNITY_REPOSITIONABLE_TARGET_MINIMUM,
} from "@/application/retirement/retirementOpportunityV3";
import { ACTIVE_RETIREMENT_ASSESSMENT } from "@/application/retirement/assessmentDefinition";
import { AssetQualificationService } from "@/application/retirement/AssetQualificationService";
import { US_STATES } from "@/application/retirement/usStates";

describe("retirement-opportunity-v3", () => {
  it("is the active public assessment", () => {
    expect(ACTIVE_RETIREMENT_ASSESSMENT.key).toBe("retirement-opportunity-v3");
    expect(ACTIVE_RETIREMENT_ASSESSMENT.version).toBe("v3");
  });

  it("exposes age first then state with full US list", () => {
    const q1 = RETIREMENT_OPPORTUNITY_V3.questions[0];
    const q2 = RETIREMENT_OPPORTUNITY_V3.questions[1];
    expect(q1?.id).toBe("age_range");
    expect(q1?.number).toBe(1);
    expect(q2?.id).toBe("state");
    expect(q2?.options).toEqual([...US_STATES]);
    expect(q2?.option_labels?.["FL"]).toBe("Florida");
  });

  it("uses non-overlapping v3 asset bands and documents target minimum", () => {
    expect(TOTAL_ASSET_OPTIONS_V3).toContain("$1 million–under $2 million");
    expect(TOTAL_ASSET_OPTIONS_V3).toContain("$3 million or more");
    expect(REPOSITIONABLE_ASSET_OPTIONS_V3).toContain("None currently available");
    expect(REPOSITIONABLE_ASSET_OPTIONS_V3).toContain(
      "$1 million–under $3 million",
    );
    expect(OPPORTUNITY_REPOSITIONABLE_TARGET_MINIMUM).toBe("$250,000");
  });

  it("keeps Q25 scheduler out of progressive card path", () => {
    const engine = new RetirementAssessmentEngine();
    const ids = engine.getOrderedQuestions({}).map((q) => q.id);
    expect(ids).toContain("healthcare_concern");
    expect(ids).toContain("decision_timeline");
    expect(ids).not.toContain("consultation_scheduler");
    const marker = RETIREMENT_OPPORTUNITY_V3.questions.find(
      (q) => q.id === "consultation_scheduler",
    );
    expect(marker?.number).toBe(25);
  });

  it.each(
    Object.entries(V3_BRANCH_MATRIX) as Array<
      [keyof typeof V3_BRANCH_MATRIX, (typeof V3_BRANCH_MATRIX)[keyof typeof V3_BRANCH_MATRIX]]
    >,
  )("branch path for %s matches matrix", (objective, matrix) => {
    const engine = new RetirementAssessmentEngine();
    const answers: Record<string, string> = {
      age_range: "60–64",
      state: "FL",
      employment: "Working",
      retirement_timing: "Within 2 years",
      marital_status: "Married",
      total_retirement_assets: "$500,000–$749,999",
      repositionable_assets: "$250,000–$499,999",
      asset_location: "IRA",
      employer_assets: "No employer-sponsored retirement assets",
      existing_annuity: "None",
      liquidity_timeline: "5–10 years",
      primary_objective: objective,
    };
    const ids = engine.getOrderedQuestions(answers).map((q) => q.id);
    for (const id of [...matrix.accumulation, ...matrix.income]) {
      expect(ids).toContain(id);
    }
    if (objective === "GROW") {
      expect(ids).not.toContain("income_start");
    }
    if (objective === "INCOME") {
      expect(ids).not.toContain("principal_protection");
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("scores v3 repositionable band labels", () => {
    const assets = new AssetQualificationService();
    const gold = assets.qualify({
      repositionable_assets: "$500,000–$749,999",
    });
    expect(gold.commercial_tier).toBe("GOLD");
    expect(assets.opportunityPoints("$500,000–$749,999")).toBe(20);

    const below = assets.qualify({
      repositionable_assets: "None currently available",
    });
    expect(below.commercial_tier).toBe("BELOW_TARGET");
    expect(assets.opportunityPoints("None currently available")).toBe(0);

    const black = assets.qualify({
      repositionable_assets: "$3 million or more",
    });
    expect(black.commercial_tier).toBe("BLACK");
  });

  it("counts 24 progressive questions before contact for a full GROW path", () => {
    const engine = new RetirementAssessmentEngine();
    const answers: Record<string, string> = {
      age_range: "60–64",
      state: "FL",
      employment: "Working",
      retirement_timing: "Within 2 years",
      marital_status: "Married",
      total_retirement_assets: "$500,000–$749,999",
      repositionable_assets: "$500,000–$749,999",
      asset_location: "IRA",
      employer_assets: "Former employer",
      existing_annuity: "None",
      liquidity_timeline: "1–3 years",
      primary_objective: "GROW",
      principal_protection: "8",
      growth_participation: "7",
      market_drop_concern: "Somewhat concerned",
      risk_growth_preference: "B",
      inflation_concern: "7",
      liquidity_importance: "6",
      legacy_importance: "5",
      healthcare_concern: "6",
      carrier_strength_importance: "8",
      advisor_team_importance: "7",
      current_advisor: "Not currently",
      decision_timeline: "Within 30 days",
    };
    const ordered = engine.getOrderedQuestions(answers);
    expect(ordered).toHaveLength(24);
    expect(ordered.every((q) => q.number <= 24)).toBe(true);
    const progress = engine.pathProgress(answers);
    expect(progress.answered).toBe(24);
    expect(progress.total).toBe(24);
    // Card path caps below 100% until contact / Q25 scheduler.
    expect(progress.percent).toBe(86);
  });
});
