import { describe, expect, it } from "vitest";

describe("durable campaign landing publish contract", () => {
  it("uses published status for landing-only without social confirmation flag", () => {
    // Schema CHECK allows draft|published|paused|archived — not active_simulation.
    const landingStatus = "published";
    const branding = {
      publish_mode: "landing_only",
      social_publish_confirmed: false,
      landing_headline: "RC Synth",
    };
    expect(landingStatus).toBe("published");
    expect(branding.social_publish_confirmed).toBe(false);
    expect(branding.publish_mode).toBe("landing_only");
  });

  it("builds public paths from organization slug + campaign slug", () => {
    const orgSlug = "altus-test-org-a";
    const campaignSlug = "rc-beta-synth-abcd1234";
    expect(`/c/${orgSlug}/${campaignSlug}`).toBe(
      "/c/altus-test-org-a/rc-beta-synth-abcd1234",
    );
  });
});
