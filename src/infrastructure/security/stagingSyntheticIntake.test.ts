import { describe, expect, it, beforeEach, afterEach } from "vitest";
import {
  isSyntheticTestEmail,
  isSyntheticCampaignAllowlisted,
  mintSyntheticIntakeToken,
  resolveSyntheticIntakeAuth,
  SYNTHETIC_INTAKE_HEADER,
} from "@/infrastructure/security/stagingSyntheticIntake";

const SECRET = "test-synthetic-secret-value-32chars";

describe("staging synthetic intake", () => {
  const prev = { ...process.env };

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL =
      "https://xrxikvktrngmbiavhwlp.supabase.co";
    process.env.ALTUS_STAGING_SYNTHETIC_INTAKE_ENABLED = "true";
    process.env.ALTUS_STAGING_SYNTHETIC_INTAKE_SECRET = SECRET;
    process.env.ALTUS_STAGING_SYNTHETIC_CAMPAIGN_ALLOWLIST =
      "altus-test-org-a/rhp-fl-life-consultations-1794593237353-16a847e9";
  });

  afterEach(() => {
    process.env = { ...prev };
  });

  it("accepts only synthetic emails", () => {
    expect(isSyntheticTestEmail("syn.lead.1@example.invalid")).toBe(true);
    expect(isSyntheticTestEmail("person@gmail.com")).toBe(false);
    expect(isSyntheticTestEmail("norge@rhpinsurance.com")).toBe(false);
  });

  it("allowlists only the approved campaign", () => {
    expect(
      isSyntheticCampaignAllowlisted({
        organizationSlug: "altus-test-org-a",
        campaignSlug: "rhp-fl-life-consultations-1794593237353-16a847e9",
      }),
    ).toBe(true);
    expect(
      isSyntheticCampaignAllowlisted({
        organizationSlug: "altus-test-org-b",
        campaignSlug: "other",
      }),
    ).toBe(false);
  });

  it("defaults include Highwater direct retirement for staging synthetic tests", () => {
    delete process.env.ALTUS_STAGING_SYNTHETIC_CAMPAIGN_ALLOWLIST;
    expect(
      isSyntheticCampaignAllowlisted({
        organizationSlug: "altus",
        campaignSlug: "retirement-opportunity",
      }),
    ).toBe(true);
  });

  it("mints and verifies a campaign-scoped token", async () => {
    const token = await mintSyntheticIntakeToken({
      organizationSlug: "altus-test-org-a",
      campaignSlug: "rhp-fl-life-consultations-1794593237353-16a847e9",
    });
    expect(token).toBeTruthy();
    const headers = new Headers({ [SYNTHETIC_INTAKE_HEADER]: token! });
    const auth = await resolveSyntheticIntakeAuth(
      { headers },
      {
        organizationSlug: "altus-test-org-a",
        campaignSlug: "rhp-fl-life-consultations-1794593237353-16a847e9",
      },
    );
    expect(auth.ok).toBe(true);
  });

  it("rejects mismatched campaign even with valid token", async () => {
    const token = await mintSyntheticIntakeToken({
      organizationSlug: "altus-test-org-a",
      campaignSlug: "rhp-fl-life-consultations-1794593237353-16a847e9",
    });
    const headers = new Headers({ [SYNTHETIC_INTAKE_HEADER]: token! });
    const auth = await resolveSyntheticIntakeAuth(
      { headers },
      {
        organizationSlug: "altus-test-org-a",
        campaignSlug: "some-other-campaign",
      },
    );
    expect(auth.ok).toBe(false);
  });
});
