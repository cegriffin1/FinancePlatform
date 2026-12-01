/**
 * Campaign-scoped lead visibility for restricted agents.
 * Members with member_campaign_access rows may only see those campaigns.
 * Synthetic / test leads are excluded from agent opportunity surfaces.
 */

import { looksLikeTestInquiry } from "@/lib/acquisition/analytics";

export type CampaignScopedAuth = {
  organizationId: string | null;
  /** null = unrestricted within org; [] = no campaigns allowed; string[] = allowlist */
  allowedCampaignIds: string[] | null;
};

export function isLeadVisibleToAgent(
  lead: {
    organization_id?: string | null;
    assigned_organization_id?: string | null;
    campaign_id?: string | null;
    email?: string | null;
    last_name?: string | null;
    assessment_answers?: Record<string, string | null | undefined> | null;
    compliance?: {
      test_inquiry?: boolean;
      exclude_from_conversion_reporting?: boolean;
    } | null;
  },
  auth: CampaignScopedAuth,
): boolean {
  const orgId = auth.organizationId;
  if (!orgId) return false;
  const leadOrg = lead.organization_id ?? lead.assigned_organization_id;
  if (leadOrg !== orgId) return false;

  if (isSyntheticOrTestLead(lead)) return false;

  if (auth.allowedCampaignIds === null) return true;
  if (auth.allowedCampaignIds.length === 0) return false;
  if (!lead.campaign_id) return false;
  return auth.allowedCampaignIds.includes(lead.campaign_id);
}

export function isSyntheticOrTestLead(lead: {
  email?: string | null;
  last_name?: string | null;
  assessment_answers?: Record<string, string | null | undefined> | null;
  compliance?: {
    test_inquiry?: boolean;
    exclude_from_conversion_reporting?: boolean;
  } | null;
}): boolean {
  if (
    looksLikeTestInquiry({
      email: lead.email,
      lastName: lead.last_name,
    })
  ) {
    return true;
  }
  if (
    lead.compliance?.test_inquiry === true ||
    lead.compliance?.exclude_from_conversion_reporting === true
  ) {
    return true;
  }
  const answers = lead.assessment_answers ?? {};
  if (
    answers.test_inquiry === "true" ||
    answers.exclude_from_conversion_reporting === "true"
  ) {
    return true;
  }
  return false;
}

export function assertCampaignAccess(
  auth: CampaignScopedAuth,
  campaignId: string | null | undefined,
): boolean {
  if (auth.allowedCampaignIds === null) return true;
  if (!campaignId) return false;
  return auth.allowedCampaignIds.includes(campaignId);
}
