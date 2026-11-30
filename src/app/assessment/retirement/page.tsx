import { redirect } from "next/navigation";
import {
  ensureDirectRetirementCampaign,
  DIRECT_RETIREMENT_ORG_SLUG,
  DIRECT_RETIREMENT_CAMPAIGN_SLUG,
} from "@/application/growth/campaignService";
import { getSimStore } from "@/application/growth/simulationStore";
import { PublicCampaignExperience } from "@/components/campaigns/PublicCampaignExperience";
import { isRetirementAssessmentPubliclyEnabled } from "@/lib/retirementIntakeConfig";
import { isStagingSupabaseTarget } from "@/lib/environmentIdentity";
import { getDataMode } from "@/lib/dataMode";

/**
 * Founder-only Vercel preview surface. Never honored on production
 * (VERCEL_ENV=production). Set ALTUS_FOUNDER_ASSESSMENT_PREVIEW=true on a
 * preview deployment to walk the UI with synthetic/local data without
 * enabling public production intake.
 */
function isFounderAssessmentPreview(): boolean {
  // Never on production aliases / production target.
  const vercelEnv = String(process.env.VERCEL_ENV ?? "").trim().toLowerCase();
  if (vercelEnv === "production") return false;
  if (String(process.env.VERCEL_TARGET_ENV ?? "").trim().toLowerCase() === "production") {
    return false;
  }
  const v = String(process.env.ALTUS_FOUNDER_ASSESSMENT_PREVIEW ?? "")
    .trim()
    .toLowerCase();
  return v === "true" || v === "1" || v === "yes" || v === "on";
}

/**
 * Direct homepage entry to the Retirement Opportunity Assessment.
 * Same engine/session/lead pipeline as campaign traffic.
 * Attribution: DIRECT_ASSESSMENT
 *
 * Public production visitors are redirected to /assessment/unavailable until
 * NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED is set after founder
 * authorization. Staging + local simulation + founder preview remain available
 * for engineering without activating production intake.
 */
export default function DirectRetirementAssessmentPage() {
  const publiclyEnabled = isRetirementAssessmentPubliclyEnabled();
  const staging = isStagingSupabaseTarget();
  const simulation = getDataMode() === "simulation";
  const founderPreview = isFounderAssessmentPreview();
  if (!publiclyEnabled && !staging && !simulation && !founderPreview) {
    redirect("/assessment/unavailable");
  }

  getSimStore();
  const campaign = ensureDirectRetirementCampaign();

  return (
    <PublicCampaignExperience
      organizationSlug={DIRECT_RETIREMENT_ORG_SLUG}
      campaignSlug={DIRECT_RETIREMENT_CAMPAIGN_SLUG}
      headline="Your next chapter starts here."
      support="Discover your retirement priorities, explore your financial goals, and better understand your options with our free retirement assessment."
      cta="Start Assessment"
      thankYou={
        campaign.branding.thank_you_message ??
        "Thanks — your Highwater Capital educational summary is ready."
      }
      strategy="Retirement"
      brandingName="Highwater Capital"
      assessmentTemplateKey="retirement-opportunity-v2"
      trafficSource="DIRECT_ASSESSMENT"
      forceRetirement
    />
  );
}
