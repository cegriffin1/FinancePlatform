import { notFound } from "next/navigation";
import { PublicCampaignExperience } from "@/components/campaigns/PublicCampaignExperience";
import {
  findCampaignBySlug,
  getSimStore,
} from "@/application/growth/simulationStore";
import { recordCampaignView } from "@/application/growth/campaignService";
import { DurableProspectService } from "@/application/growth/DurableProspectService";
import { publicLaunchCampaignBlock } from "@/infrastructure/security/publicLaunchCampaignAllowlist";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { isPublicConsumerLaunchOpen } from "@/lib/launchGate";
import { isStagingSupabaseTarget } from "@/lib/environmentIdentity";

type Params = Promise<{ organizationSlug: string; campaignSlug: string }>;

/**
 * Public campaign pages: when consumer launch is open, only allowlisted
 * campaigns may render an intake journey. Non-allowlisted campaigns
 * (including retirement) return 404 so visitors are not shown an
 * unauthorized financial data collection UI.
 *
 * Staging Supabase targets may still render for engineering previews.
 */
function assertCampaignMayRender(organizationSlug: string, campaignSlug: string) {
  if (isStagingSupabaseTarget()) return;
  if (!isPublicConsumerLaunchOpen()) return;
  const block = publicLaunchCampaignBlock({ organizationSlug, campaignSlug });
  if (block) notFound();
}

export default async function PublicCampaignPage({
  params,
}: {
  params: Params;
}) {
  const { organizationSlug, campaignSlug } = await params;
  assertCampaignMayRender(organizationSlug, campaignSlug);

  if (isSupabaseDataMode()) {
    const durable = new DurableProspectService();
    const campaign = await durable.resolveCampaign(
      organizationSlug,
      campaignSlug,
    );
    if (!campaign) notFound();

    const branding =
      campaign.branding && typeof campaign.branding === "object"
        ? (campaign.branding as Record<string, unknown>)
        : {};
    const headline =
      (typeof branding.landing_headline === "string"
        ? branding.landing_headline
        : null) ||
      (typeof campaign.name === "string" ? campaign.name : null) ||
      "Retirement opportunity assessment";
    const support =
      (typeof branding.landing_support === "string"
        ? branding.landing_support
        : null) ||
      (typeof campaign.description === "string" ? campaign.description : null) ||
      "Complete a short assessment so a professional can review your goals.";
    const cta =
      (typeof branding.custom_cta === "string" && branding.custom_cta) ||
      "Start My Assessment";
    const thankYou =
      (typeof branding.thank_you_message === "string" &&
        branding.thank_you_message) ||
      "Thanks — an advisor will follow up shortly.";
    const brandingName =
      (typeof branding.organization_name === "string" &&
        branding.organization_name) ||
      ("organization_name" in campaign &&
      typeof campaign.organization_name === "string"
        ? campaign.organization_name
        : "ALTUS");

    return (
      <PublicCampaignExperience
        organizationSlug={organizationSlug}
        campaignSlug={campaignSlug}
        headline={headline}
        support={support}
        cta={cta}
        thankYou={thankYou}
        strategy={
          typeof campaign.strategy === "string" ? campaign.strategy : "Retirement"
        }
        brandingName={brandingName}
        assessmentTemplateKey={
          (typeof campaign.qualification_template_key === "string" &&
            campaign.qualification_template_key) ||
          "retirement-opportunity-v1"
        }
      />
    );
  }

  // Simulation mode only
  getSimStore();
  const campaign = findCampaignBySlug(organizationSlug, campaignSlug);
  if (!campaign) notFound();

  recordCampaignView(organizationSlug, campaignSlug);

  return (
    <PublicCampaignExperience
      organizationSlug={organizationSlug}
      campaignSlug={campaignSlug}
      headline={campaign.landing_headline}
      support={campaign.landing_support}
      cta={campaign.branding.custom_cta ?? "Start My Assessment"}
      thankYou={
        campaign.branding.thank_you_message ??
        "Thanks — an advisor will follow up shortly."
      }
      strategy={campaign.strategy}
      brandingName={campaign.branding.organization_name ?? "ALTUS"}
      assessmentTemplateKey={
        campaign.qualification_template_key ??
        campaign.assessment_template_key ??
        "retirement-opportunity-v1"
      }
    />
  );
}
