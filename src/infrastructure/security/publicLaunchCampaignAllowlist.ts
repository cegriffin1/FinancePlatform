/**
 * When HIGHWATER_PUBLIC_LAUNCH=open, only explicitly allowlisted campaigns
 * may accept public intake. Empty allowlist fails closed (blocks all).
 *
 * Format: org-slug/campaign-slug[,org-slug/campaign-slug...]
 * Example: rhp-insurance/fl-life-consultations
 */

import { isPublicConsumerLaunchOpen } from "@/lib/launchGate";

export const CAMPAIGN_NOT_ACTIVATED_CODE = "CAMPAIGN_NOT_ACTIVATED" as const;

export type CampaignRef = {
  organizationSlug: string;
  campaignSlug: string;
};

export function getPublicLaunchCampaignAllowlist(): CampaignRef[] {
  const raw = process.env.ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST?.trim() || "";
  if (!raw) return [];
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [organizationSlug, ...rest] = entry.split("/");
      return {
        organizationSlug: (organizationSlug || "").toLowerCase(),
        campaignSlug: rest.join("/").toLowerCase(),
      };
    })
    .filter((e) => e.organizationSlug && e.campaignSlug);
}

/**
 * Returns null when allowed; otherwise a block reason.
 * While launch is closed, returns null (other gates handle denial).
 */
export function publicLaunchCampaignBlock(
  ref: CampaignRef,
): { code: typeof CAMPAIGN_NOT_ACTIVATED_CODE; reason: string } | null {
  if (!isPublicConsumerLaunchOpen()) return null;

  const allow = getPublicLaunchCampaignAllowlist();
  if (allow.length === 0) {
    return {
      code: CAMPAIGN_NOT_ACTIVATED_CODE,
      reason:
        "Public launch is open but ALTUS_PUBLIC_LAUNCH_CAMPAIGN_ALLOWLIST is empty — fail closed.",
    };
  }

  const org = ref.organizationSlug.trim().toLowerCase();
  const camp = ref.campaignSlug.trim().toLowerCase();
  const ok = allow.some((e) => e.organizationSlug === org && e.campaignSlug === camp);
  if (ok) return null;

  return {
    code: CAMPAIGN_NOT_ACTIVATED_CODE,
    reason: "This campaign is not activated for public intake.",
  };
}
