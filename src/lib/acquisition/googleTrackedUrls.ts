/**
 * Tracked Google ecosystem URLs for organic search, GBP, Ads, Display, YouTube.
 * Budget remains $0 until founder authorizes paid spend — links are prepared only.
 */

import {
  buildCampaignLandingPath,
  getPublicAppOrigin,
} from "@/lib/social/trackedSocialUrls";

export const GOOGLE_ACQUISITION_CHANNELS = [
  {
    key: "google_organic",
    label: "Google organic search",
    utm_source: "google",
    utm_medium: "organic",
    utm_content: "seo",
    channel: "google_organic",
  },
  {
    key: "google_business",
    label: "Google Business Profile",
    utm_source: "google",
    utm_medium: "local",
    utm_content: "gbp",
    channel: "google_business",
  },
  {
    key: "google_ads",
    label: "Google Ads search",
    utm_source: "google",
    utm_medium: "cpc",
    utm_content: "search",
    channel: "google_ads",
  },
  {
    key: "google_display",
    label: "Google Display",
    utm_source: "google",
    utm_medium: "display",
    utm_content: "display",
    channel: "google_display",
  },
  {
    key: "youtube",
    label: "YouTube organic",
    utm_source: "youtube",
    utm_medium: "social",
    utm_content: "organic_post",
    channel: "youtube",
  },
  {
    key: "youtube_paid",
    label: "YouTube paid",
    utm_source: "youtube",
    utm_medium: "cpc",
    utm_content: "paid_video",
    channel: "youtube_paid",
  },
] as const;

export type GoogleAcquisitionChannelKey =
  (typeof GOOGLE_ACQUISITION_CHANNELS)[number]["key"];

export type GoogleTrackedUrl = {
  platform: GoogleAcquisitionChannelKey;
  label: string;
  url: string;
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  utm_term?: string;
  channel: string;
  paid: boolean;
};

export function buildGoogleTrackedUrl(input: {
  organizationSlug: string;
  campaignSlug: string;
  utmCampaign: string;
  channel: GoogleAcquisitionChannelKey;
  origin?: string;
  utmContent?: string;
  utmTerm?: string;
}): GoogleTrackedUrl {
  const def = GOOGLE_ACQUISITION_CHANNELS.find((c) => c.key === input.channel);
  if (!def) {
    throw new Error(`Unknown Google acquisition channel: ${input.channel}`);
  }
  const origin = (input.origin ?? getPublicAppOrigin()).replace(/\/$/, "");
  const utm_content =
    (input.utmContent ?? def.utm_content).trim() || def.utm_content;
  const params = new URLSearchParams({
    utm_source: def.utm_source,
    utm_medium: def.utm_medium,
    utm_campaign: input.utmCampaign,
    utm_content,
    channel: def.channel,
  });
  const utm_term = (input.utmTerm ?? "").trim();
  if (utm_term) params.set("utm_term", utm_term);

  const paid =
    def.key === "google_ads" ||
    def.key === "google_display" ||
    def.key === "youtube_paid";

  return {
    platform: def.key,
    label: def.label,
    url: `${origin}${buildCampaignLandingPath(input.organizationSlug, input.campaignSlug)}?${params.toString()}`,
    utm_source: def.utm_source,
    utm_medium: def.utm_medium,
    utm_campaign: input.utmCampaign,
    utm_content,
    utm_term: utm_term || undefined,
    channel: def.channel,
    paid,
  };
}

export function listGoogleTrackedUrls(input: {
  organizationSlug: string;
  campaignSlug: string;
  utmCampaign: string;
  origin?: string;
  utmContent?: string;
}): GoogleTrackedUrl[] {
  return GOOGLE_ACQUISITION_CHANNELS.map((c) =>
    buildGoogleTrackedUrl({
      organizationSlug: input.organizationSlug,
      campaignSlug: input.campaignSlug,
      utmCampaign: input.utmCampaign,
      channel: c.key,
      origin: input.origin,
      utmContent: input.utmContent,
    }),
  );
}
