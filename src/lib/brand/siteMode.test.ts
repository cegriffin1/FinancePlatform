import { afterEach, describe, expect, it } from "vitest";
import {
  allowSiteModePreviewOverrides,
  appCampaignUrl,
  resolveSiteMode,
  hostnameFromHeaders,
} from "./siteMode";

describe("siteMode", () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });

  it("treats www and apex as public Highwater site", () => {
    expect(
      resolveSiteMode({ host: "www.highwaterctl.com" }),
    ).toBe("public");
    expect(resolveSiteMode({ host: "highwaterctl.com" })).toBe("public");
  });

  it("treats app host as ALTUS application", () => {
    expect(resolveSiteMode({ host: "app.highwaterctl.com" })).toBe("app");
    expect(resolveSiteMode({ host: "localhost:3000" })).toBe("app");
  });

  it("allows force/header override only outside Vercel production", () => {
    process.env.VERCEL_ENV = "development";
    // Vitest runs with NODE_ENV=test (not production); do not assign NODE_ENV —
    // it is typed read-only on ProcessEnv.
    expect(allowSiteModePreviewOverrides()).toBe(true);
    expect(resolveSiteMode({ host: "localhost", forcePublic: true })).toBe(
      "public",
    );
  });

  it("ignores preview overrides on Vercel production", () => {
    process.env.VERCEL_ENV = "production";
    process.env.ALTUS_FORCE_PUBLIC_SITE = "true";
    expect(allowSiteModePreviewOverrides()).toBe(false);
    expect(
      resolveSiteMode({
        host: "app.highwaterctl.com",
        forcePublic: true,
        siteModeHeader: "public",
      }),
    ).toBe("app");
    expect(resolveSiteMode({ host: "www.highwaterctl.com" })).toBe("public");
  });

  it("builds intake URLs on the app origin", () => {
    expect(
      appCampaignUrl("rhp-insurance", "fl-life-consultations", {
        utm_source: "google",
        utm_medium: "organic",
        channel: "google_organic",
      }),
    ).toContain("/c/rhp-insurance/fl-life-consultations?");
  });

  it("strips ports from hostnames", () => {
    expect(hostnameFromHeaders({ host: "localhost:3000" })).toBe("localhost");
  });
});
