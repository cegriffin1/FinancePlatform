import { beforeEach, describe, expect, it } from "vitest";
import { AssessmentSessionService } from "@/application/growth/AssessmentSessionService";
import { ensureDirectRetirementCampaign } from "@/application/growth/campaignService";
import { processPublicLeadSubmission } from "@/application/growth/leadPipeline";
import { resetSimStore, getSimStore } from "@/application/growth/simulationStore";

describe("session-scoped lead ownership for Q25 booking", () => {
  beforeEach(() => {
    resetSimStore();
    delete process.env.ALTUS_DATA_MODE;
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS = "published";
    process.env.HIGHWATER_EDUCATIONAL_LEAD_INTAKE_AUTHORIZED = "true";
    process.env.HIGHWATER_PUBLIC_CONSENT_AUTHORIZED = "true";
    process.env.ALTUS_PUBLIC_CONSENT_APPROVED = "true";
  });

  it("creates distinct leads for the same email across different assessment sessions", async () => {
    const campaign = ensureDirectRetirementCampaign();
    const sessions = new AssessmentSessionService();
    const email = `reuse.${Date.now()}@example.com`;

    const a = sessions.create({
      campaign_id: campaign.id,
      organization_id: campaign.organization_id!,
      organization_slug: campaign.organization_slug,
      campaign_slug: campaign.slug,
      attribution: {},
    });
    const b = sessions.create({
      campaign_id: campaign.id,
      organization_id: campaign.organization_id!,
      organization_slug: campaign.organization_slug,
      campaign_slug: campaign.slug,
      attribution: {},
    });

    const contact = {
      firstName: "Ops",
      lastName: "TEST",
      businessName: "Ops TEST",
      email,
      phone: "5550100123",
      state: "FL",
      preferredContact: "Phone",
      consent: true,
      consentEducation: true as const,
      consentMarketing: false,
      consentMatchingShare: false,
    };
    const answers = {
      age_range: "55–59",
      state: "FL",
      primary_objective: "INCOME",
      quiz_version: "retirement-opportunity-v3",
    };

    const first = await processPublicLeadSubmission({
      organizationSlug: campaign.organization_slug,
      campaignSlug: campaign.slug,
      answers,
      contact,
      appointmentRequested: false,
      attribution: {},
      sessionId: a.id,
      resumeToken: a.resume_token,
    });
    const second = await processPublicLeadSubmission({
      organizationSlug: campaign.organization_slug,
      campaignSlug: campaign.slug,
      answers,
      contact,
      appointmentRequested: false,
      attribution: {},
      sessionId: b.id,
      resumeToken: b.resume_token,
    });

    expect(first.duplicate).toBe(false);
    // In sim mode there is no email-org short-circuit; each session keeps its lead.
    expect(second.lead.id).not.toBe(first.lead.id);
    expect(sessions.get(a.id)?.lead_id).toBe(first.lead.id);
    expect(sessions.get(b.id)?.lead_id).toBe(second.lead.id);
    expect(
      getSimStore().leads.filter((l) => l.email.toLowerCase() === email.toLowerCase())
        .length,
    ).toBe(2);
  });

  it("retries on the same session stay idempotent", async () => {
    const campaign = ensureDirectRetirementCampaign();
    const sessions = new AssessmentSessionService();
    const session = sessions.create({
      campaign_id: campaign.id,
      organization_id: campaign.organization_id!,
      organization_slug: campaign.organization_slug,
      campaign_slug: campaign.slug,
      attribution: {},
    });
    const payload = {
      organizationSlug: campaign.organization_slug,
      campaignSlug: campaign.slug,
      answers: {
        age_range: "55–59",
        state: "FL",
        primary_objective: "INCOME",
      },
      contact: {
        firstName: "Ops",
        lastName: "TEST",
        businessName: "Ops TEST",
        email: `idem.${Date.now()}@example.com`,
        phone: "5550100456",
        state: "FL",
        preferredContact: "Phone",
        consent: true,
        consentEducation: true as const,
        consentMarketing: false,
        consentMatchingShare: false,
      },
      appointmentRequested: false,
      attribution: {},
      sessionId: session.id,
      resumeToken: session.resume_token,
    };

    const first = await processPublicLeadSubmission(payload);
    const second = await processPublicLeadSubmission(payload);
    expect(second.duplicate).toBe(true);
    expect(second.lead.id).toBe(first.lead.id);
    expect(sessions.get(session.id)?.lead_id).toBe(first.lead.id);
  });
});
