import { describe, expect, it } from "vitest";
import {
  channelToAdProvider,
  listProviderAdapterReadiness,
} from "./providerAdapters";

describe("provider adapters", () => {
  it("keeps Meta, LinkedIn, and TikTok readiness distinct", () => {
    const rows = listProviderAdapterReadiness({ liveSocialOauthEnabled: false });
    expect(rows.find((r) => r.provider === "meta")?.oauthImplemented).toBe(true);
    expect(rows.find((r) => r.provider === "meta")?.marketingApiAdapter).toBe("mock");
    expect(rows.find((r) => r.provider === "linkedin")?.oauthImplemented).toBe(false);
    expect(rows.find((r) => r.provider === "tiktok")?.marketingApiAdapter).toBe(
      "missing",
    );
    expect(rows.find((r) => r.provider === "tiktok")?.leadWebhook).toBe("missing");
  });

  it("maps Instagram/Facebook placements to Meta adapter", () => {
    expect(channelToAdProvider("instagram")).toBe("meta");
    expect(channelToAdProvider("facebook")).toBe("meta");
    expect(channelToAdProvider("tiktok")).toBe("tiktok");
  });
});
