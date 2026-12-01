import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetSimStore, getSimStore } from "@/application/growth/simulationStore";
import { ensureDirectRetirementCampaign } from "@/application/growth/campaignService";
import { AssessmentSessionService } from "@/application/growth/AssessmentSessionService";
import { processPublicLeadSubmission } from "@/application/growth/leadPipeline";
import { buildRetirementFunnelMetrics } from "@/application/analytics/retirementFunnelMetrics";

describe("buildRetirementFunnelMetrics", () => {
  beforeEach(() => {
    resetSimStore();
    vi.stubEnv("ALTUS_DATA_MODE", "simulation");
    vi.stubEnv("HIGHWATER_LEGAL_DOCUMENTS_STATUS", "published");
  vi.stubEnv("HIGHWATER_EDUCATIONAL_LEAD_INTAKE_AUTHORIZED", "true");
  vi.stubEnv("HIGHWATER_PUBLIC_CONSENT_AUTHORIZED", "true");
    vi.stubEnv("ALTUS_PUBLIC_CONSENT_APPROVED", "true");
  });

  it("excludes synthetic test leads from consented counts", async () => {
    const campaign = ensureDirectRetirementCampaign();
    const svc = new AssessmentSessionService();
    const session = svc.create({
      campaign_id: campaign.id,
      organization_id: campaign.organization_id!,
      organization_slug: campaign.organization_slug,
      campaign_slug: campaign.slug,
      attribution: { utm_source: "google", utm_medium: "organic" },
    });
    svc.markStarted(session.id);
    svc.persistAnswer(session.id, "state", "FL");
    svc.persistAnswer(session.id, "primary_objective", "LEGACY");

    await processPublicLeadSubmission({
      organizationSlug: campaign.organization_slug,
      campaignSlug: campaign.slug,
      answers: {
        state: "FL",
        primary_objective: "LEGACY",
        quiz_version: "v2",
        assessment_definition_id: "retirement-opportunity-v2",
      },
      contact: {
        firstName: "Syn",
        lastName: "FunnelTEST",
        businessName: "Syn FunnelTEST",
        email: "syn.funnel@example.invalid",
        phone: "5555550100",
        state: "FL",
        preferredContact: "Email",
        consent: true,
        consentEducation: true,
      },
      appointmentRequested: false,
      attribution: { utm_source: "google", utm_medium: "organic" },
      sessionId: session.id,
      resumeToken: session.resume_token,
    });

    expect(getSimStore().leads).toHaveLength(1);
    const metrics = buildRetirementFunnelMetrics({ campaignId: campaign.id });
    expect(metrics.excluded_test_leads).toBe(1);
    expect(metrics.consented_leads).toBe(0);
    expect(metrics.assessment_starts).toBeGreaterThanOrEqual(1);
  });
});
