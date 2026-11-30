import { describe, expect, it } from "vitest";
import {
  buildRhpTrackedSocialUrl,
  listRhpTrackedSocialUrls,
} from "./rhpTrackedUrls";

describe("rhpTrackedUrls", () => {
  it("builds five platform URLs with required UTM + channel", () => {
    const urls = listRhpTrackedSocialUrls({
      origin: "https://app.highwaterctl.com",
    });
    expect(urls).toHaveLength(5);
    for (const row of urls) {
      expect(row.url).toContain("/c/rhp-insurance/fl-life-consultations?");
      expect(row.utm_medium).toBe("social");
      expect(row.utm_campaign).toBe("fl-life-consultations");
      expect(row.utm_content).toBe("organic_post");
      expect(row.channel).toBe(row.platform);
      expect(row.url).toContain(`utm_source=${row.platform}`);
      expect(row.url).toContain("utm_medium=social");
      expect(row.url).toContain("channel=");
    }
  });

  it("allows custom utm_content", () => {
    const row = buildRhpTrackedSocialUrl({
      platform: "linkedin",
      origin: "https://app.highwaterctl.com",
      utmContent: "bio_link",
    });
    expect(row.utm_content).toBe("bio_link");
    expect(row.url).toContain("utm_content=bio_link");
  });
});
