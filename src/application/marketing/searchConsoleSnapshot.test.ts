import { describe, expect, it } from "vitest";
import { getSearchConsoleSnapshot } from "./searchConsoleSnapshot";

describe("getSearchConsoleSnapshot", () => {
  it("defaults to founder-verified Domain property with zero early traffic", () => {
    const snap = getSearchConsoleSnapshot({});
    expect(snap.verified).toBe(true);
    expect(snap.property).toBe("highwaterctl.com");
    expect(snap.homepageIndexed).toBe(true);
    expect(snap.sitemapStatus).toBe("success");
    expect(snap.discoveredPages).toBe(12);
    expect(snap.impressions).toBe(0);
    expect(snap.clicks).toBe(0);
    expect(snap.ctr).toBe(0);
    expect(snap.asOf).toBe("2026-11-30");
  });

  it("can be forced unverified for tests without touching DNS", () => {
    const snap = getSearchConsoleSnapshot({
      HIGHWATER_GSC_DOMAIN_VERIFIED: "false",
    });
    expect(snap.verified).toBe(false);
    expect(snap.sitemapStatus).toBe("unknown");
  });

  it("computes CTR from founder-reported impressions/clicks", () => {
    const snap = getSearchConsoleSnapshot({
      HIGHWATER_GSC_IMPRESSIONS: "100",
      HIGHWATER_GSC_CLICKS: "5",
    });
    expect(snap.ctr).toBe(0.05);
  });
});
