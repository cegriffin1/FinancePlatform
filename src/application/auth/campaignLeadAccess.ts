/**
 * Campaign-scoped lead visibility for restricted agents.
 * Members with member_campaign_access rows may only see those campaigns.
 * Synthetic / test leads are excluded from restricted-agent opportunity surfaces.
 * Unrestricted org members (founders/owners) retain full authorized CRM visibility,
 * including synthetic recovery leads, so ops can reconcile confirmed bookings.
 */

import { looksLikeTestInquiry } from "@/lib/acquisition/analytics";

export type CampaignScopedAuth = {
  organizationId: string | null;
  /** null = unrestricted within org; [] = no campaigns allowed; string[] = allowlist */
  allowedCampaignIds: string[] | null;
};

/** Permissive lead shape so SimLead / durable mapped leads type-check. */
export type LeadVisibilityInput = {
  organization_id?: string | null;
  assigned_organization_id?: string | null;
  campaign_id?: string | null;
  email?: string | null;
  last_name?: string | null;
  assessment_answers?: Record<string, unknown> | null;
  compliance?: unknown;
};

function complianceFlag(
  compliance: unknown,
  key: "test_inquiry" | "exclude_from_conversion_reporting",
): boolean {
  if (!compliance || typeof compliance !== "object") return false;
  return (compliance as Record<string, unknown>)[key] === true;
}

export function isLeadVisibleToAgent(
  lead: LeadVisibilityInput,
  auth: CampaignScopedAuth,
): boolean {
  const orgId = auth.organizationId;
  if (!orgId) return false;
  const leadOrg = lead.organization_id ?? lead.assigned_organization_id;
  if (leadOrg !== orgId) return false;

  // Restricted sales agents never see synthetic / test inquiries.
  // Unrestricted founders keep full org CRM visibility for ops reconciliation.
  if (auth.allowedCampaignIds !== null && isSyntheticOrTestLead(lead)) {
    return false;
  }

  if (auth.allowedCampaignIds === null) return true;
  if (auth.allowedCampaignIds.length === 0) return false;
  if (!lead.campaign_id) return false;
  return auth.allowedCampaignIds.includes(lead.campaign_id);
}

export function isSyntheticOrTestLead(lead: LeadVisibilityInput): boolean {
  if (
    looksLikeTestInquiry({
      email: lead.email,
      lastName: lead.last_name,
    })
  ) {
    return true;
  }
  if (
    complianceFlag(lead.compliance, "test_inquiry") ||
    complianceFlag(lead.compliance, "exclude_from_conversion_reporting")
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
