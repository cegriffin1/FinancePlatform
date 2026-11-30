import { RetirementAssessmentExperience } from "@/components/assessment/RetirementAssessmentExperience";
import {
  DIRECT_RETIREMENT_CAMPAIGN_SLUG,
  DIRECT_RETIREMENT_ORG_SLUG,
  ensureDirectRetirementCampaign,
} from "@/application/growth/campaignService";
import { getSimStore } from "@/application/growth/simulationStore";
import { isFounderSimulationPreview } from "@/lib/founderPreview";
import { getDataMode } from "@/lib/dataMode";

/**
 * Authenticated founder preview (/app requires login via middleware).
 * Production: educational demo UI walkthrough (no genuine leads/appointments).
 * Preview/staging with founder simulation flags: synthetic live path for CRM tests.
 */
export default function FounderRetirementPreviewPage() {
  const vercelEnv = String(process.env.VERCEL_ENV ?? "").toLowerCase();
  const syntheticLive =
    vercelEnv !== "production" &&
    (isFounderSimulationPreview() || getDataMode() === "simulation");

  if (syntheticLive) {
    getSimStore();
    ensureDirectRetirementCampaign();
  }

  return (
    <div className="mx-auto max-w-[900px] px-4 py-8">
      <p className="text-[11px] font-bold tracking-[0.14em] text-[var(--altus-blue)]">
        FOUNDER PREVIEW
      </p>
      <h1 className="mt-2 text-2xl font-bold text-[var(--altus-text)] md:text-3xl">
        Retirement opportunity assessment (v3)
      </h1>
      <p className="mt-3 text-sm text-[var(--altus-text-secondary)]">
        {syntheticLive
          ? "Synthetic live path — simulation data mode. Do not use real customer information."
          : "Educational UI walkthrough on production. Answers stay in browser memory; no CRM leads or appointments are created. For synthetic CRM/booking tests, use a Vercel Preview deployment with ALTUS_FOUNDER_ASSESSMENT_PREVIEW=true and ALTUS_DATA_MODE=simulation."}
      </p>
      <p className="mt-2 text-xs text-[var(--altus-text-secondary)]">
        Public homepage embed: https://www.highwaterctl.com/#retirement-quiz · Campaign
        UUID 2f3c71dc-0e03-417c-a9e6-661b446bf29c · Template retirement-opportunity-v3
      </p>
      <div className="mt-8">
        <RetirementAssessmentExperience
          organizationSlug={DIRECT_RETIREMENT_ORG_SLUG}
          campaignSlug={DIRECT_RETIREMENT_CAMPAIGN_SLUG}
          thankYou="Founder preview summary ready."
          brandingName="Highwater Capital"
          trafficSource="FOUNDER_PREVIEW"
          visualTheme="highwater"
          autoStart
          interactionMode={syntheticLive ? "live" : "educational_demo"}
        />
      </div>
    </div>
  );
}
