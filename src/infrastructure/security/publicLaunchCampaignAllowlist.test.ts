import { beforeEach, describe, expect, it, vi } from "vitest";

describe("publicLaunchCampaignAllowlist", () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.HIGHWATER_PUBLIC_LAUNCH;
    delete process.env.ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST;
  });

  it("does not block while launch is closed", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "closed";
    const { publicLaunchCampaignBlock } = await import(
      "./publicLaunchCampaignAllowlist"
    );
    expect(
      publicLaunchCampaignBlock({
        organizationSlug: "other",
        campaignSlug: "x",
      }),
    ).toBeNull();
  });

  it("fails closed when launch open and allowlist empty", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    const { publicLaunchCampaignBlock } = await import(
      "./publicLaunchCampaignAllowlist"
    );
    const block = publicLaunchCampaignBlock({
      organizationSlug: "rhp-insurance",
      campaignSlug: "fl-life-consultations",
    });
    expect(block?.code).toBe("CAMPAIGN_NOT_ACTIVATED");
  });

  it("allows only RHP allowlisted campaign", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    process.env.ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST =
      "rhp-insurance/fl-life-consultations";
    const { publicLaunchCampaignBlock } = await import(
      "./publicLaunchCampaignAllowlist"
    );
    expect(
      publicLaunchCampaignBlock({
        organizationSlug: "rhp-insurance",
        campaignSlug: "fl-life-consultations",
      }),
    ).toBeNull();
    expect(
      publicLaunchCampaignBlock({
        organizationSlug: "altus-test-org-a",
        campaignSlug: "rhp-fl-life-consultations-1794593237353-16a847e9",
      })?.code,
    ).toBe("CAMPAIGN_NOT_ACTIVATED");
  });
});
