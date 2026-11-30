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
 * Direct homepage entry to the Retirement Opportunity Assessment.
 * Same engine/session/lead pipeline as campaign traffic.
 * Attribution: DIRECT_ASSESSMENT
 *
 * Public production visitors are redirected to /assessment/unavailable until
 * NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED is set after founder
 * authorization. Staging + local simulation remain available for engineering
 * and synthetic testing without activating production intake.
 */
export default function DirectRetirementAssessmentPage() {
  const publiclyEnabled = isRetirementAssessmentPubliclyEnabled();
  const staging = isStagingSupabaseTarget();
  const simulation = getDataMode() === "simulation";
  if (!publiclyEnabled && !staging && !simulation) {
    redirect("/assessment/unavailable");
  }

  getSimStore();
  const campaign = ensureDirectRetirementCampaign();

  return (
    <PublicCampaignExperience
      organizationSlug={DIRECT_RETIREMENT_ORG_SLUG}
      campaignSlug={DIRECT_RETIREMENT_CAMPAIGN_SLUG}
      headline="Build Your Retirement Profile"
      support="Answer a few questions about your retirement, financial priorities and goals."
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
