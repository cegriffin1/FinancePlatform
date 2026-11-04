import { describe, expect, it } from "vitest";
import {
  getFourPlatformCapabilityMatrix,
  resolveStudioLifecycle,
} from "./fourPlatformCapabilityMatrix";

describe("four-platform capability matrix", () => {
  it("does not claim live Facebook/Instagram when OAuth hard-gate is off", () => {
    const rows = getFourPlatformCapabilityMatrix({ liveSocialOauthEnabled: false });
    expect(rows.find((r) => r.platform === "facebook")?.connection).toBe("BLOCKED");
    expect(rows.find((r) => r.platform === "instagram")?.connection).toBe("BLOCKED");
    expect(rows.find((r) => r.platform === "linkedin")?.connection).toBe("SIMULATED");
    expect(rows.find((r) => r.platform === "tiktok")?.connection).toBe("SIMULATED");
    for (const row of rows) {
      expect(row.campaignPublish).not.toBe("LIVE_VERIFIED");
      expect(row.adAccounts).toBe("MISSING");
    }
  });

  it("marks simulation connections distinctly from live publishing", () => {
    expect(
      resolveStudioLifecycle({
        hasConnection: true,
        connectionMode: "SIMULATION",
        advertisingCapability: "requires_provider_approval",
        liveOauthEnabled: false,
        founderPublishApproved: false,
      }),
    ).toBe("simulation_connected");

    expect(
      resolveStudioLifecycle({
        hasConnection: false,
        connectionMode: "SIMULATION",
        advertisingCapability: "requires_provider_approval",
        liveOauthEnabled: false,
        founderPublishApproved: false,
      }),
    ).toBe("connection_required");
  });
});
