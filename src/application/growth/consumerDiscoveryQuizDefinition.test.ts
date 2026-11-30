import { describe, expect, it } from "vitest";
import {
  CONSUMER_DISCOVERY_LIVE_CAMPAIGN,
  getApplicableDiscoveryQuestions,
  isRetirementAnnuityInterest,
  resolveDiscoveryIntakeCampaign,
} from "./consumerDiscoveryQuizDefinition";

describe("consumer discovery quiz", () => {
  it("branches savings question for retirement interest", () => {
    const qs = getApplicableDiscoveryQuestions({
      customer_interest: "retirement",
    });
    expect(qs.some((q) => q.id === "existing_savings_type")).toBe(true);
    expect(qs.some((q) => q.id === "retirement_timeline")).toBe(true);
  });

  it("hides retirement-only questions for life interest", () => {
    const qs = getApplicableDiscoveryQuestions({
      customer_interest: "life_insurance",
    });
    expect(qs.some((q) => q.id === "existing_savings_type")).toBe(false);
    expect(qs.some((q) => q.id === "retirement_timeline")).toBe(false);
  });

  it("allows CRM intake only for authorized life consultation path", () => {
    expect(
      resolveDiscoveryIntakeCampaign({
        customer_interest: "life_insurance",
        preferred_next_step: "schedule_consultation",
        state_of_residence: "FL",
      }),
    ).toEqual({
      organizationSlug: "rhp-insurance",
      campaignSlug: CONSUMER_DISCOVERY_LIVE_CAMPAIGN,
    });

    expect(
      resolveDiscoveryIntakeCampaign({
        customer_interest: "retirement",
        preferred_next_step: "schedule_consultation",
        state_of_residence: "FL",
      }),
    ).toBeNull();

    expect(
      resolveDiscoveryIntakeCampaign({
        customer_interest: "life_insurance",
        preferred_next_step: "educational_resources",
      }),
    ).toBeNull();
  });

  it("flags retirement/annuity interest for gating", () => {
    expect(isRetirementAnnuityInterest({ customer_interest: "annuities" })).toBe(
      true,
    );
    expect(
      isRetirementAnnuityInterest({ customer_interest: "life_insurance" }),
    ).toBe(false);
  });
});
