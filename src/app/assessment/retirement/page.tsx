import {
  ensureDirectRetirementCampaign,
  DIRECT_RETIREMENT_ORG_SLUG,
  DIRECT_RETIREMENT_CAMPAIGN_SLUG,
} from "@/application/growth/campaignService";
import { getSimStore } from "@/application/growth/simulationStore";
import { PublicCampaignExperience } from "@/components/campaigns/PublicCampaignExperience";
import { RetirementAssessmentExperience } from "@/components/assessment/RetirementAssessmentExperience";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import {
  RETIREMENT_EDUCATIONAL_DEMO_BANNER,
  isRetirementAssessmentEducationalDemo,
  isRetirementAssessmentLiveIntakeEnabled,
  isRetirementAssessmentVisible,
} from "@/lib/retirementIntakeConfig";
import { isFounderAssessmentPreviewEnabled } from "@/lib/founderPreview";
import { isStagingSupabaseTarget } from "@/lib/environmentIdentity";
import { getDataMode } from "@/lib/dataMode";
import { redirect } from "next/navigation";

/**
 * Direct retirement assessment route — shares retirement-opportunity-v3 engine
 * with the homepage embed.
 *
 * Public visitors: educational demo when live intake is closed.
 * Live intake: durable session + lead pipeline when enabled.
 * Founder preview / staging / simulation: live UI for authorized testing.
 */
export default function DirectRetirementAssessmentPage() {
  const visible = isRetirementAssessmentVisible();
  const liveIntake = isRetirementAssessmentLiveIntakeEnabled();
  const educationalDemo = isRetirementAssessmentEducationalDemo();
  const staging = isStagingSupabaseTarget();
  const simulation = getDataMode() === "simulation";
  const founderPreview = isFounderAssessmentPreviewEnabled();

  if (!visible && !liveIntake && !staging && !simulation && !founderPreview) {
    redirect("/assessment/unavailable");
  }

  if (educationalDemo && !staging && !simulation && !founderPreview) {
    return (
      <HighwaterPublicShell>
        <main className="mx-auto max-w-[760px] px-5 py-12 md:py-16">
          <p className="hw-label">Free retirement assessment</p>
          <h1 className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl">
            Your next chapter starts here.
          </h1>
          <p
            className="mt-4 rounded-[12px] border border-[var(--hw-border)] bg-white/90 px-4 py-3 text-sm leading-relaxed text-[var(--hw-navy)]"
            role="status"
          >
            {RETIREMENT_EDUCATIONAL_DEMO_BANNER}
          </p>
          <div className="mt-6 hw-quiz-embed">
            <RetirementAssessmentExperience
              organizationSlug={DIRECT_RETIREMENT_ORG_SLUG}
              campaignSlug={DIRECT_RETIREMENT_CAMPAIGN_SLUG}
              thankYou="Thanks — your Highwater Capital educational summary is ready."
              brandingName="Highwater Capital"
              trafficSource="DIRECT_ASSESSMENT"
              visualTheme="highwater"
              autoStart
              interactionMode="educational_demo"
            />
          </div>
        </main>
      </HighwaterPublicShell>
    );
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
      assessmentTemplateKey="retirement-opportunity-v3"
      trafficSource="DIRECT_ASSESSMENT"
      forceRetirement
    />
  );
}
