import { describe, expect, it } from "vitest";
import {
  buildRhpRetirementGoogleTrackedUrl,
  listRhpRetirementGoogleTrackedUrls,
  listRhpRetirementSocialTrackedUrls,
} from "./rhpRetirementTrackedUrls";

describe("rhpRetirementTrackedUrls", () => {
  it("uses the retirement campaign path — not life", () => {
    const rows = listRhpRetirementGoogleTrackedUrls({
      origin: "https://app.highwaterctl.com",
    });
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.url).toContain(
        "/c/rhp-insurance/fl-retirement-annuity-consultations?",
      );
      expect(row.url).not.toContain("fl-life-consultations");
    }
  });

  it("builds google organic with expected channel", () => {
    const row = buildRhpRetirementGoogleTrackedUrl({
      channel: "google_organic",
      origin: "https://app.highwaterctl.com",
    });
    expect(row.channel).toBe("google_organic");
    expect(row.utm_medium).toBe("organic");
    expect(row.paid).toBe(false);
  });

  it("keeps social URLs on the retirement campaign", () => {
    const rows = listRhpRetirementSocialTrackedUrls({
      origin: "https://app.highwaterctl.com",
    });
    expect(rows).toHaveLength(5);
    expect(rows.every((r) => r.utm_campaign === "fl-retirement-annuity-consultations")).toBe(
      true,
    );
  });
});
