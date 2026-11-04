import { describe, expect, it } from "vitest";
import {
  campaignToCallBetaVerdict,
  getCampaignToCallCapabilities,
  getShortestSafeBetaPath,
} from "@/lib/beta/campaignToCallReadiness";

describe("campaignToCallReadiness", () => {
  it("never marks paid social or ACS as LIVE_VERIFIED by default", () => {
    const caps = getCampaignToCallCapabilities({ publicLaunchOpen: true });
    expect(caps.every((c) => c.status !== "LIVE_VERIFIED")).toBe(true);
    expect(caps.find((c) => c.id === "live_ad_publish")?.status).toBe("BLOCKED");
    expect(caps.find((c) => c.id === "outbound_calling")?.status).toBe("MISSING");
    expect(caps.find((c) => c.id === "click_to_call")?.status).toBe(
      "IMPLEMENTED_UNVERIFIED",
    );
    expect(caps.find((c) => c.id === "landing_pages")?.betaPath).toBe("primary");
  });

  it("blocks anonymous landing/lead capture when public launch is closed", () => {
    const caps = getCampaignToCallCapabilities({ publicLaunchOpen: false });
    expect(caps.find((c) => c.id === "landing_pages")?.status).toBe("BLOCKED");
    expect(caps.find((c) => c.id === "lead_capture")?.status).toBe("BLOCKED");
    expect(campaignToCallBetaVerdict(caps).verdict).toBe("NO_GO");
  });

  it("returns CONDITIONAL_GO when primary path is code-complete and launch open", () => {
    const verdict = campaignToCallBetaVerdict(
      getCampaignToCallCapabilities({ publicLaunchOpen: true }),
    );
    expect(verdict.primaryReady).toBe(true);
    expect(verdict.verdict).toBe("CONDITIONAL_GO");
  });

  it("documents the shortest safe beta path without paid ads", () => {
    const path = getShortestSafeBetaPath();
    expect(path.some((s) => /HIGHWATER_PUBLIC_LAUNCH/i.test(s))).toBe(true);
    expect(path.some((s) => /Sign in/i.test(s))).toBe(true);
    expect(path.some((s) => /landing/i.test(s))).toBe(true);
    expect(path.some((s) => /click-to-call/i.test(s))).toBe(true);
    expect(path.some((s) => /peer tenant/i.test(s))).toBe(true);
  });
});
