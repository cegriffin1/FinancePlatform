/**
 * Founder-facing tracked URLs for RHP organic social distribution.
 * Thin wrapper over reusable trackedSocialUrls — no OAuth / passwords.
 */

import {
  TRACKED_SOCIAL_PLATFORMS,
  buildTrackedSocialUrl,
  getPublicAppOrigin,
  listTrackedSocialUrls,
  type TrackedSocialPlatformKey,
  type TrackedSocialUrl,
} from "@/lib/social/trackedSocialUrls";

export const RHP_SOCIAL_ORG_SLUG = "rhp-insurance";
export const RHP_SOCIAL_CAMPAIGN_SLUG = "fl-life-consultations";
export const RHP_SOCIAL_UTM_CAMPAIGN = "fl-life-consultations";

export const RHP_SOCIAL_PLATFORMS = TRACKED_SOCIAL_PLATFORMS;

export type RhpSocialPlatformKey = TrackedSocialPlatformKey;
export type RhpTrackedSocialUrl = TrackedSocialUrl;

export { getPublicAppOrigin };

export function buildRhpSocialLandingPath(): string {
  return `/c/${RHP_SOCIAL_ORG_SLUG}/${RHP_SOCIAL_CAMPAIGN_SLUG}`;
}

export function buildRhpTrackedSocialUrl(input: {
  platform: RhpSocialPlatformKey;
  origin?: string;
  utmContent?: string;
}): RhpTrackedSocialUrl {
  return buildTrackedSocialUrl({
    organizationSlug: RHP_SOCIAL_ORG_SLUG,
    campaignSlug: RHP_SOCIAL_CAMPAIGN_SLUG,
    utmCampaign: RHP_SOCIAL_UTM_CAMPAIGN,
    platform: input.platform,
    origin: input.origin,
    utmContent: input.utmContent,
  });
}

export function listRhpTrackedSocialUrls(input?: {
  origin?: string;
  utmContent?: string;
}): RhpTrackedSocialUrl[] {
  return listTrackedSocialUrls({
    organizationSlug: RHP_SOCIAL_ORG_SLUG,
    campaignSlug: RHP_SOCIAL_CAMPAIGN_SLUG,
    utmCampaign: RHP_SOCIAL_UTM_CAMPAIGN,
    origin: input?.origin,
    utmContent: input?.utmContent,
  });
}
