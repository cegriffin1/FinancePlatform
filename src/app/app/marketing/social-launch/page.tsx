import { SocialLaunchDashboard } from "@/components/marketing/SocialLaunchDashboard";
import { DurableProspectService } from "@/application/growth/DurableProspectService";
import { computeSocialLaunchMetrics } from "@/application/marketing/socialLaunchMetrics";
import { getSearchConsoleSnapshot } from "@/application/marketing/searchConsoleSnapshot";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { isPublicConsumerLaunchOpen } from "@/lib/launchGate";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";

/** Canonical production consumer origin for tracked social distribution. */
const RHP_TRACKED_ORIGIN = "https://app.highwaterctl.com";
const RHP_ORG_SLUG = "rhp-insurance";
const RHP_CAMPAIGN_SLUG = "fl-life-consultations";

export default async function SocialLaunchPage() {
  let campaignStatus = "unknown";
  let campaignId: string | null = null;
  let organizationId: string | null = null;
  let leads: Array<Record<string, unknown>> = [];
  let appointments: Array<Record<string, unknown>> = [];
  let landingVisitors: number | null = null;

  if (isSupabaseDataMode()) {
    try {
      const durable = new DurableProspectService();
      const campaign = await durable.resolveCampaign(
        RHP_ORG_SLUG,
        RHP_CAMPAIGN_SLUG,
      );
      campaignStatus = String(campaign?.status ?? "missing");
      campaignId = (campaign?.id as string | undefined) ?? null;
      organizationId =
        (campaign?.organization_id as string | undefined) ?? null;
    } catch {
      campaignStatus = "unavailable";
    }

    if (campaignId && organizationId) {
      try {
        const supabase = createSupabaseServiceClient();
        const { data: leadRows } = await supabase
          .from("leads")
          .select(
            "id,email,last_name,score,attribution,compliance,crm_pipeline_stage,created_at",
          )
          .eq("organization_id", organizationId)
          .eq("campaign_id", campaignId);
        leads = (leadRows as Array<Record<string, unknown>> | null) ?? [];

        const leadIds = leads.map((l) => String(l.id));
        if (leadIds.length > 0) {
          const { data: apptRows } = await supabase
            .from("lead_appointments")
            .select("id,lead_id,status,created_at")
            .eq("organization_id", organizationId)
            .in("lead_id", leadIds);
          appointments =
            (apptRows as Array<Record<string, unknown>> | null) ?? [];
        }

        // Best-effort landing visitors from assessment funnel events (no PII).
        const { count } = await supabase
          .from("assessment_funnel_events")
          .select("id", { count: "exact", head: true })
          .eq("event_type", "landing_view");
        if (typeof count === "number") landingVisitors = count;
      } catch {
        /* metrics best-effort */
      }
    }
  }

  const metrics = computeSocialLaunchMetrics({
    leads: leads as never,
    appointments: appointments as never,
    landingVisitors,
    advertisingSpendUsd: 0,
  });

  return (
    <SocialLaunchDashboard
      origin={RHP_TRACKED_ORIGIN}
      campaignStatus={campaignStatus}
      launchOpen={isPublicConsumerLaunchOpen()}
      metrics={metrics}
      searchConsole={getSearchConsoleSnapshot()}
    />
  );
}
