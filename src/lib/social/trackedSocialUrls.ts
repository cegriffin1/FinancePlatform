/**
 * Reusable multi-tenant tracked social URL builder.
 * Copy-paste links only — no OAuth / passwords / native API claims.
 */

export const TRACKED_SOCIAL_PLATFORMS = [
  { key: "facebook", label: "Facebook" },
  { key: "instagram", label: "Instagram" },
  { key: "tiktok", label: "TikTok" },
  { key: "linkedin", label: "LinkedIn" },
  { key: "youtube", label: "YouTube" },
] as const;

export type TrackedSocialPlatformKey =
  (typeof TRACKED_SOCIAL_PLATFORMS)[number]["key"];

export type TrackedSocialUrl = {
  platform: TrackedSocialPlatformKey;
  label: string;
  url: string;
  utm_source: string;
  utm_medium: "social";
  utm_campaign: string;
  utm_content: string;
  channel: string;
};

export function getPublicAppOrigin(
  env?: { NEXT_PUBLIC_APP_URL?: string | null },
): string {
  const source = env ?? {
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  };
  const raw = String(source.NEXT_PUBLIC_APP_URL ?? "")
    .trim()
    .replace(/\/$/, "");
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
  return "https://app.highwaterctl.com";
}

export function buildCampaignLandingPath(
  organizationSlug: string,
  campaignSlug: string,
): string {
  return `/c/${organizationSlug}/${campaignSlug}`;
}

export function buildTrackedSocialUrl(input: {
  organizationSlug: string;
  campaignSlug: string;
  utmCampaign: string;
  platform: TrackedSocialPlatformKey;
  origin?: string;
  utmContent?: string;
}): TrackedSocialUrl {
  const label =
    TRACKED_SOCIAL_PLATFORMS.find((p) => p.key === input.platform)?.label ??
    input.platform;
  const utm_content =
    (input.utmContent ?? "organic_post").trim() || "organic_post";
  const origin = (input.origin ?? getPublicAppOrigin()).replace(/\/$/, "");
  const params = new URLSearchParams({
    utm_source: input.platform,
    utm_medium: "social",
    utm_campaign: input.utmCampaign,
    utm_content,
    channel: input.platform,
  });
  return {
    platform: input.platform,
    label,
    url: `${origin}${buildCampaignLandingPath(input.organizationSlug, input.campaignSlug)}?${params.toString()}`,
    utm_source: input.platform,
    utm_medium: "social",
    utm_campaign: input.utmCampaign,
    utm_content,
    channel: input.platform,
  };
}

export function listTrackedSocialUrls(input: {
  organizationSlug: string;
  campaignSlug: string;
  utmCampaign: string;
  origin?: string;
  utmContent?: string;
}): TrackedSocialUrl[] {
  return TRACKED_SOCIAL_PLATFORMS.map((p) =>
    buildTrackedSocialUrl({
      organizationSlug: input.organizationSlug,
      campaignSlug: input.campaignSlug,
      utmCampaign: input.utmCampaign,
      platform: p.key,
      origin: input.origin,
      utmContent: input.utmContent,
    }),
  );
}
