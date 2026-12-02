import { describe, expect, it } from "vitest";
import {
  assertCampaignAccess,
  isLeadVisibleToAgent,
  isSyntheticOrTestLead,
} from "@/application/auth/campaignLeadAccess";

const ORG = "org-1";
const CAMP = "camp-retirement";

describe("campaignLeadAccess", () => {
  it("hides synthetic and test leads from agents", () => {
    expect(
      isSyntheticOrTestLead({
        email: "syn.postlaunch@example.invalid",
        last_name: "OpsTEST",
      }),
    ).toBe(true);
    expect(
      isSyntheticOrTestLead({
        email: "person@example.com",
        assessment_answers: { test_inquiry: "true" },
      }),
    ).toBe(true);
    expect(
      isSyntheticOrTestLead({
        email: "person@example.com",
        last_name: "Smith",
      }),
    ).toBe(false);
  });

  it("allows unrestricted org members all authorized leads including synthetic", () => {
    expect(
      isLeadVisibleToAgent(
        {
          organization_id: ORG,
          campaign_id: CAMP,
          email: "a@b.com",
          last_name: "Lee",
        },
        { organizationId: ORG, allowedCampaignIds: null },
      ),
    ).toBe(true);
    expect(
      isLeadVisibleToAgent(
        {
          organization_id: ORG,
          campaign_id: CAMP,
          email: "incognito@example.com",
          last_name: "Test",
        },
        { organizationId: ORG, allowedCampaignIds: null },
      ),
    ).toBe(true);
  });

  it("scopes restricted agents to allowlisted campaigns only", () => {
    const auth = { organizationId: ORG, allowedCampaignIds: [CAMP] };
    expect(
      isLeadVisibleToAgent(
        {
          organization_id: ORG,
          campaign_id: CAMP,
          email: "a@b.com",
          last_name: "Lee",
        },
        auth,
      ),
    ).toBe(true);
    expect(
      isLeadVisibleToAgent(
        {
          organization_id: ORG,
          campaign_id: "other-camp",
          email: "a@b.com",
          last_name: "Lee",
        },
        auth,
      ),
    ).toBe(false);
    expect(
      isLeadVisibleToAgent(
        {
          organization_id: ORG,
          campaign_id: CAMP,
          email: "incognito@example.com",
          last_name: "Test",
        },
        auth,
      ),
    ).toBe(false);
    expect(assertCampaignAccess(auth, "other-camp")).toBe(false);
  });

  it("denies cross-org leads", () => {
    expect(
      isLeadVisibleToAgent(
        {
          organization_id: "other-org",
          campaign_id: CAMP,
          email: "a@b.com",
          last_name: "Lee",
        },
        { organizationId: ORG, allowedCampaignIds: null },
      ),
    ).toBe(false);
  });
});
