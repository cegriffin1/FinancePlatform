/**
 * Host-aware site mode: Highwater Capital public site vs ALTUS application.
 * DNS cutover is founder-authorized separately — detection is ready without
 * forcing production traffic changes.
 */

export type SiteMode = "public" | "app";

export const PUBLIC_MARKETING_HOSTS = new Set([
  "www.highwaterctl.com",
  "highwaterctl.com",
]);

export const APP_HOSTS = new Set([
  "app.highwaterctl.com",
  "altus-peach.vercel.app",
  "altus-staging.vercel.app",
  "localhost",
  "127.0.0.1",
]);

export function hostnameFromHeaders(input: {
  host?: string | null;
  forwardedHost?: string | null;
}): string {
  const raw = (input.forwardedHost || input.host || "").split(",")[0]?.trim();
  if (!raw) return "";
  return raw.replace(/:\d+$/, "").toLowerCase();
}

/** Preview overrides are blocked on Vercel production deployments. */
export function allowSiteModePreviewOverrides(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (env.VERCEL_ENV === "production") return false;
  if (env.ALTUS_ALLOW_PUBLIC_SITE_PREVIEW === "true") return true;
  return env.NODE_ENV !== "production" || env.VERCEL_ENV === "preview";
}

/**
 * Resolve public vs app surface.
 * Production trusts host only — query/cookie/env preview overrides are disabled
 * on Vercel production so branding mode cannot bypass security boundaries.
 */
export function resolveSiteMode(input: {
  host?: string | null;
  forwardedHost?: string | null;
  forcePublic?: boolean;
  siteModeHeader?: string | null;
}): SiteMode {
  const host = hostnameFromHeaders(input);
  if (PUBLIC_MARKETING_HOSTS.has(host)) return "public";

  if (allowSiteModePreviewOverrides()) {
    if (input.forcePublic || process.env.ALTUS_FORCE_PUBLIC_SITE === "true") {
      return "public";
    }
    const header = (input.siteModeHeader ?? "").trim().toLowerCase();
    if (header === "public") return "public";
    if (header === "app") return "app";
  }

  return "app";
}

export function getPublicMarketingOrigin(
  env?: { NEXT_PUBLIC_MARKETING_URL?: string | null },
): string {
  const raw = String(
    (env ?? process.env).NEXT_PUBLIC_MARKETING_URL ?? "",
  )
    .trim()
    .replace(/\/$/, "");
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
  return "https://www.highwaterctl.com";
}

export function getAppOrigin(
  env?: { NEXT_PUBLIC_APP_URL?: string | null },
): string {
  const raw = String((env ?? process.env).NEXT_PUBLIC_APP_URL ?? "")
    .trim()
    .replace(/\/$/, "");
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
  return "https://app.highwaterctl.com";
}

/** Intake / campaign URLs remain on the ALTUS app host until cutover. */
export function appCampaignUrl(
  organizationSlug: string,
  campaignSlug: string,
  query?: Record<string, string>,
): string {
  const origin = getAppOrigin();
  const params = new URLSearchParams(query);
  const qs = params.toString();
  return `${origin}/c/${organizationSlug}/${campaignSlug}${qs ? `?${qs}` : ""}`;
}

export const CLIENT_LOGIN_URL = () => `${getAppOrigin()}/login`;
