import { describe, expect, it } from "vitest";
import { pruneStaleBranchAnswers } from "@/application/retirement/pruneStaleBranchAnswers";

describe("pruneStaleBranchAnswers", () => {
  it("removes income-branch answers when objective switches to GROW", () => {
    const pruned = pruneStaleBranchAnswers({
      state: "FL",
      age_range: "55–59",
      primary_objective: "GROW",
      income_start: "Immediately",
      desired_monthly_income: "$3,000–$4,999",
      principal_protection: "Very important",
      quiz_version: "v2",
      assessment_definition_id: "retirement-opportunity-v2",
    });
    expect(pruned.income_start).toBeUndefined();
    expect(pruned.desired_monthly_income).toBeUndefined();
    expect(pruned.principal_protection).toBe("Very important");
    expect(pruned.quiz_version).toBe("v2");
    expect(pruned.primary_objective).toBe("GROW");
  });

  it("keeps income-branch answers for INCOME objective", () => {
    const pruned = pruneStaleBranchAnswers({
      primary_objective: "INCOME",
      income_start: "Within 2 years",
      lifetime_income_importance: "Critical",
    });
    expect(pruned.income_start).toBe("Within 2 years");
    expect(pruned.lifetime_income_importance).toBe("Critical");
  });
});
