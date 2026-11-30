import { describe, expect, it } from "vitest";
import {
  buildGoogleTrackedUrl,
  listGoogleTrackedUrls,
} from "./googleTrackedUrls";
import { listRhpGoogleTrackedUrls } from "@/lib/social/rhpGoogleTrackedUrls";

describe("googleTrackedUrls", () => {
  it("builds Google ecosystem URLs with correct UTM + channel", () => {
    const rows = listGoogleTrackedUrls({
      organizationSlug: "rhp-insurance",
      campaignSlug: "fl-life-consultations",
      utmCampaign: "fl-life-consultations",
      origin: "https://app.highwaterctl.com",
    });
    expect(rows).toHaveLength(6);
    const ads = rows.find((r) => r.platform === "google_ads");
    expect(ads?.utm_medium).toBe("cpc");
    expect(ads?.channel).toBe("google_ads");
    expect(ads?.paid).toBe(true);
    expect(ads?.url).toContain("utm_source=google");
    expect(ads?.url).toContain("channel=google_ads");

    const organic = rows.find((r) => r.platform === "google_organic");
    expect(organic?.utm_medium).toBe("organic");
    expect(organic?.paid).toBe(false);
  });

  it("allows utm_term for search campaigns", () => {
    const row = buildGoogleTrackedUrl({
      organizationSlug: "rhp-insurance",
      campaignSlug: "fl-life-consultations",
      utmCampaign: "fl-life-consultations",
      channel: "google_ads",
      origin: "https://app.highwaterctl.com",
      utmTerm: "florida life insurance",
    });
    expect(row.url).toContain("utm_term=florida");
  });

  it("lists RHP Google URLs for the live campaign path", () => {
    const rows = listRhpGoogleTrackedUrls({
      origin: "https://app.highwaterctl.com",
    });
    expect(rows.every((r) => r.url.includes("/c/rhp-insurance/fl-life-consultations?"))).toBe(
      true,
    );
  });
});
