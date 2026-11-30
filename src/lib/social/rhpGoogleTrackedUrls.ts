/**
 * RHP Florida life consultation — Google ecosystem tracked URLs.
 * Paid channels are prepared for future use; authorized ad budget remains $0.
 */

import {
  buildGoogleTrackedUrl,
  listGoogleTrackedUrls,
  type GoogleAcquisitionChannelKey,
  type GoogleTrackedUrl,
} from "@/lib/acquisition/googleTrackedUrls";
import {
  RHP_SOCIAL_CAMPAIGN_SLUG,
  RHP_SOCIAL_ORG_SLUG,
  RHP_SOCIAL_UTM_CAMPAIGN,
} from "@/lib/social/rhpTrackedUrls";

export type RhpGoogleChannelKey = GoogleAcquisitionChannelKey;
export type RhpGoogleTrackedUrl = GoogleTrackedUrl;

export function buildRhpGoogleTrackedUrl(input: {
  channel: RhpGoogleChannelKey;
  origin?: string;
  utmContent?: string;
  utmTerm?: string;
}): RhpGoogleTrackedUrl {
  return buildGoogleTrackedUrl({
    organizationSlug: RHP_SOCIAL_ORG_SLUG,
    campaignSlug: RHP_SOCIAL_CAMPAIGN_SLUG,
    utmCampaign: RHP_SOCIAL_UTM_CAMPAIGN,
    channel: input.channel,
    origin: input.origin,
    utmContent: input.utmContent,
    utmTerm: input.utmTerm,
  });
}

export function listRhpGoogleTrackedUrls(input?: {
  origin?: string;
  utmContent?: string;
}): RhpGoogleTrackedUrl[] {
  return listGoogleTrackedUrls({
    organizationSlug: RHP_SOCIAL_ORG_SLUG,
    campaignSlug: RHP_SOCIAL_CAMPAIGN_SLUG,
    utmCampaign: RHP_SOCIAL_UTM_CAMPAIGN,
    origin: input?.origin,
    utmContent: input?.utmContent,
  });
}
