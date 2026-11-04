import { describe, expect, it } from "vitest";
import {
  getTwoUserBetaCapabilities,
  isFounderLiveAdApprovalGranted,
} from "./twoUserBetaReadiness";

describe("two-user beta readiness", () => {
  it("keeps live Facebook/Instagram and publish blocked by default", () => {
    const caps = getTwoUserBetaCapabilities();
    expect(caps.find((c) => c.id === "facebook")?.status).toBe("blocked");
    expect(caps.find((c) => c.id === "instagram")?.status).toBe("blocked");
    expect(caps.find((c) => c.id === "ad_accounts")?.status).toBe("missing");
    expect(caps.find((c) => c.id === "live_publish")?.status).toBe("blocked");
    expect(caps.find((c) => c.id === "live_publish")?.disableLiveAction).toBe(
      true,
    );
    expect(caps.find((c) => c.id === "campaign_draft")?.status).toBe("ready");
    expect(caps.find((c) => c.id === "pipeline")?.status).toBe("ready");
  });

  it("still blocks live publish without founder approval even if other gates open", () => {
    const caps = getTwoUserBetaCapabilities({
      liveSocialOauthEnabled: true,
      allowLiveAdPublish: true,
      founderLiveAdApproval: false,
      providerMode: "LIVE",
    });
    expect(caps.find((c) => c.id === "live_publish")?.status).toBe("blocked");
  });

  it("requires explicit FOUNDER_LIVE_AD_APPROVAL=true", () => {
    expect(isFounderLiveAdApprovalGranted(undefined)).toBe(false);
    expect(isFounderLiveAdApprovalGranted("false")).toBe(false);
    expect(isFounderLiveAdApprovalGranted("true")).toBe(true);
  });

  it("marks lead capture as simulation, not live verified", () => {
    const lead = getTwoUserBetaCapabilities().find((c) => c.id === "lead_capture");
    expect(lead?.status).toBe("simulation");
    expect(lead?.disableLiveAction).toBe(true);
  });
});
