/**
 * RHP Florida retirement & annuity — Google organic tracked URLs.
 * Separate from life campaign. Paid budget remains $0.
 */

import {
  buildGoogleTrackedUrl,
  listGoogleTrackedUrls,
  type GoogleAcquisitionChannelKey,
  type GoogleTrackedUrl,
} from "@/lib/acquisition/googleTrackedUrls";
import {
  buildTrackedSocialUrl,
  listTrackedSocialUrls,
  type TrackedSocialPlatformKey,
  type TrackedSocialUrl,
} from "@/lib/social/trackedSocialUrls";

export const RHP_RETIREMENT_ORG_SLUG = "rhp-insurance";
export const RHP_RETIREMENT_CAMPAIGN_SLUG = "fl-retirement-annuity-consultations";
export const RHP_RETIREMENT_UTM_CAMPAIGN = "fl-retirement-annuity-consultations";

export function listRhpRetirementGoogleTrackedUrls(input?: {
  origin?: string;
}): GoogleTrackedUrl[] {
  return listGoogleTrackedUrls({
    organizationSlug: RHP_RETIREMENT_ORG_SLUG,
    campaignSlug: RHP_RETIREMENT_CAMPAIGN_SLUG,
    utmCampaign: RHP_RETIREMENT_UTM_CAMPAIGN,
    origin: input?.origin,
  });
}

export function buildRhpRetirementGoogleTrackedUrl(input: {
  channel: GoogleAcquisitionChannelKey;
  origin?: string;
  utmContent?: string;
  utmTerm?: string;
}): GoogleTrackedUrl {
  return buildGoogleTrackedUrl({
    organizationSlug: RHP_RETIREMENT_ORG_SLUG,
    campaignSlug: RHP_RETIREMENT_CAMPAIGN_SLUG,
    utmCampaign: RHP_RETIREMENT_UTM_CAMPAIGN,
    channel: input.channel,
    origin: input.origin,
    utmContent: input.utmContent,
    utmTerm: input.utmTerm,
  });
}

export function listRhpRetirementSocialTrackedUrls(input?: {
  origin?: string;
  utmContent?: string;
}): TrackedSocialUrl[] {
  return listTrackedSocialUrls({
    organizationSlug: RHP_RETIREMENT_ORG_SLUG,
    campaignSlug: RHP_RETIREMENT_CAMPAIGN_SLUG,
    utmCampaign: RHP_RETIREMENT_UTM_CAMPAIGN,
    origin: input?.origin,
    utmContent: input?.utmContent,
  });
}

export function buildRhpRetirementSocialTrackedUrl(input: {
  platform: TrackedSocialPlatformKey;
  origin?: string;
  utmContent?: string;
}): TrackedSocialUrl {
  return buildTrackedSocialUrl({
    organizationSlug: RHP_RETIREMENT_ORG_SLUG,
    campaignSlug: RHP_RETIREMENT_CAMPAIGN_SLUG,
    utmCampaign: RHP_RETIREMENT_UTM_CAMPAIGN,
    platform: input.platform,
    origin: input.origin,
    utmContent: input.utmContent,
  });
}
