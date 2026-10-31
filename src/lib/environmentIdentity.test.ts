import { describe, expect, it } from "vitest";
import {
  PRODUCTION_APP_HOSTNAME,
  PRODUCTION_SUPABASE_PROJECT_REF,
  STAGING_SUPABASE_PROJECT_REF,
  assessLocalLaunchGateRisk,
  buildTrustedAppCallbackDestination,
  isProductionAppUrl,
  isProductionSupabaseTarget,
  isStagingSupabaseTarget,
  metaRedirectMatchesAppUrl,
  resolveSupabaseTarget,
  supabaseProjectRefFromUrl,
} from "@/lib/environmentIdentity";

describe("environmentIdentity", () => {
  it("resolves staging and production Supabase project refs", () => {
    expect(
      supabaseProjectRefFromUrl(
        `https://${STAGING_SUPABASE_PROJECT_REF}.supabase.co`,
      ),
    ).toBe(STAGING_SUPABASE_PROJECT_REF);
    expect(
      resolveSupabaseTarget(
        `https://${PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`,
      ),
    ).toBe("production");
    expect(
      isStagingSupabaseTarget(
        `https://${STAGING_SUPABASE_PROJECT_REF}.supabase.co`,
      ),
    ).toBe(true);
    expect(
      isProductionSupabaseTarget(
        `https://${PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`,
      ),
    ).toBe(true);
    expect(resolveSupabaseTarget("")).toBe("unset");
    expect(resolveSupabaseTarget("https://example.supabase.co")).toBe("unknown");
  });

  it("identifies production app hostname without treating localhost as prod", () => {
    expect(
      isProductionAppUrl(`https://${PRODUCTION_APP_HOSTNAME}`),
    ).toBe(true);
    expect(isProductionAppUrl("http://localhost:3000")).toBe(false);
    expect(isProductionAppUrl("https://staging.altus.highwaterctl.com")).toBe(
      false,
    );
  });

  it("builds OAuth return URLs from trusted app URL only", () => {
    const dest = buildTrustedAppCallbackDestination({
      appUrl: "https://staging.example.com/",
    });
    expect(dest.origin).toBe("https://staging.example.com");
    expect(dest.pathname).toBe("/app/marketing/connected-accounts");
    expect(dest.toString()).not.toContain("evil");
  });

  it("requires META_REDIRECT_URI origin to match NEXT_PUBLIC_APP_URL", () => {
    expect(
      metaRedirectMatchesAppUrl({
        redirectUri:
          "https://staging.example.com/api/marketing/oauth/callback",
        appUrl: "https://staging.example.com",
      }).ok,
    ).toBe(true);
    const mismatch = metaRedirectMatchesAppUrl({
      redirectUri: "https://evil.example/api/marketing/oauth/callback",
      appUrl: "https://staging.example.com",
    });
    expect(mismatch.ok).toBe(false);
    if (!mismatch.ok) expect(mismatch.code).toBe("META_REDIRECT_ORIGIN_MISMATCH");
  });

  it("flags local open launch gate against staging as medium risk", () => {
    const risk = assessLocalLaunchGateRisk({
      highwaterPublicLaunch: "open",
      supabaseUrl: `https://${STAGING_SUPABASE_PROJECT_REF}.supabase.co`,
      appUrl: "http://localhost:3000",
      dataMode: "supabase",
    });
    expect(risk.risk).toBe("medium");
    expect(risk.recommendations.length).toBeGreaterThan(0);
  });

  it("flags localhost against production as high risk", () => {
    const risk = assessLocalLaunchGateRisk({
      highwaterPublicLaunch: "closed",
      supabaseUrl: `https://${PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`,
      appUrl: "http://localhost:3000",
      dataMode: "supabase",
    });
    expect(risk.risk).toBe("high");
  });

  it("treats closed local + staging as none", () => {
    const risk = assessLocalLaunchGateRisk({
      highwaterPublicLaunch: "closed",
      supabaseUrl: `https://${STAGING_SUPABASE_PROJECT_REF}.supabase.co`,
      appUrl: "http://localhost:3000",
      dataMode: "supabase",
    });
    expect(risk.risk).toBe("none");
  });
});
