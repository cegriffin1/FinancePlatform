import { describe, expect, it, beforeEach } from "vitest";
import { resetSimStore, getSimStore } from "@/application/growth/simulationStore";
import { createSimCampaign, launchSimCampaign } from "@/application/growth/campaignService";
import { processPublicLeadSubmission, generateTestLead } from "@/application/growth/leadPipeline";
import { applyScoringRules } from "@/application/growth/scoringRules";
import { PRIORITY_TO_STRATEGY } from "@/application/growth/assessmentTemplate";
import { RetirementCrmService } from "@/application/crm/RetirementCrmService";

beforeEach(() => {
  resetSimStore();
  // Unit-test fixture only: simulate counsel-approved docs so pipeline
  // ownership/distribution assertions can run under the compliance gate.
  process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS = "published";
  process.env.HIGHWATER_EDUCATIONAL_LEAD_INTAKE_AUTHORIZED = "true";
  process.env.HIGHWATER_PUBLIC_CONSENT_AUTHORIZED = "true";
  process.env.ALTUS_PUBLIC_CONSENT_APPROVED = "true";
});

describe("vertical slice scoring rules", () => {
  it("scores fit/intent/engagement and temperature from configurable rules", () => {
    const result = applyScoringRules(
      {
        team_size: "26–50",
        revenue_range: "$5M–$10M",
        financial_priority: "Reduce tax exposure",
        timeline: "Within 30 days",
      },
      {
        assessmentCompleted: true,
        contactSubmitted: true,
        appointmentRequested: true,
      },
    );
    expect(result.fit).toBeGreaterThanOrEqual(40);
    expect(result.intent).toBeGreaterThanOrEqual(20);
    expect(result.engagement).toBe(20);
    expect(result.total).toBeGreaterThanOrEqual(80);
    expect(["HOT", "PRIORITY"]).toContain(result.temperature);
  });
});

describe("strategy classification mapping", () => {
  it("maps priorities to internal strategy buckets", () => {
    expect(PRIORITY_TO_STRATEGY["Reduce tax exposure"]).toContain("Tax Strategy");
    expect(PRIORITY_TO_STRATEGY["Retain key employees"]).toEqual(
      expect.arrayContaining(["Key Employee Strategy", "Executive Benefits"]),
    );
  });
});

describe("platform vs subscriber ownership", () => {
  it("distributes ALTUS platform leads to Premier when eligible", async () => {
    const campaign = createSimCampaign({
      owner_type: "ALTUS_PLATFORM_CAMPAIGN",
      owner_id: "20000000-0000-4000-8000-000000000001",
      organization_id: null,
      organization_slug: "altus",
      name: "Platform Tax FL",
      description: "",
      goal: "generate_leads",
      strategy: "Tax Strategy",
      audience: {},
      territories: ["FL"],
      channels: ["meta"],
      destination: "interactive_assessment",
      budget_cents: 100000,
      template_id: null,
      branding: { organization_name: "ALTUS" },
      qualification_template_key: "business-growth-assessment-v1",
      distribution_config: { method: "priority_tier" },
    });
    launchSimCampaign(campaign.id);

    const { lead } = await processPublicLeadSubmission({
      organizationSlug: "altus",
      campaignSlug: campaign.slug,
      answers: {
        business_stage: "Growing steadily",
        financial_priority: "Reduce tax exposure",
        team_size: "26–50",
        revenue_range: "$5M–$10M",
        timeline: "Immediately",
      },
      contact: {
        firstName: "Sam",
        lastName: "Lee",
        businessName: "Lee Manufacturing",
        email: "sam.lee@example.com",
        phone: "3055550100",
        state: "FL",
        preferredContact: "Email",
        consent: true,
      },
      appointmentRequested: true,
      attribution: { utm_source: "test", source_channel: "meta" },
    });

    expect(lead.owner_type).toBe("ALTUS_PLATFORM_CAMPAIGN");
    expect(lead.distribution_status).toBe("assigned");
    expect(lead.assigned_organization_id).toBe(
      "20000000-0000-4000-8000-000000000002",
    );
    expect(lead.attribution.campaign_id).toBe(campaign.id);
    expect(Object.isFrozen(lead.attribution)).toBe(true);
  });

  it("keeps subscriber campaign leads with the subscriber org", async () => {
    const campaign = createSimCampaign({
      owner_type: "SUBSCRIBER_CAMPAIGN",
      owner_id: "20000000-0000-4000-8000-000000000003",
      organization_id: "20000000-0000-4000-8000-000000000003",
      organization_slug: "demo-org",
      name: "Demo Growth",
      description: "",
      goal: "generate_leads",
      strategy: "Business Growth",
      audience: {},
      territories: ["FL"],
      channels: ["linkedin"],
      destination: "interactive_assessment",
      budget_cents: 50000,
      template_id: null,
      branding: { organization_name: "Demo Organization" },
      qualification_template_key: "business-growth-assessment-v1",
      distribution_config: { method: "campaign_owner" },
    });
    launchSimCampaign(campaign.id);

    const { lead } = await generateTestLead(campaign.id);
    expect(lead.owner_type).toBe("SUBSCRIBER_CAMPAIGN");
    expect(lead.distribution_status).toBe("subscriber_owned");
    expect(lead.assigned_organization_id).toBe(
      "20000000-0000-4000-8000-000000000003",
    );
    expect(getSimStore().notifications.some((n) => n.lead_id === lead.id)).toBe(
      true,
    );
  });
});

describe("campaign → landing → lead → call outcome → pipeline", () => {
  it("records click-to-call attempt, follow-up, and pipeline without claiming ACS", async () => {
    const campaign = createSimCampaign({
      owner_type: "SUBSCRIBER_CAMPAIGN",
      owner_id: "20000000-0000-4000-8000-000000000003",
      organization_id: "20000000-0000-4000-8000-000000000003",
      organization_slug: "demo-org",
      name: "Controlled Landing Beta",
      description: "Landing-only publish path",
      goal: "generate_leads",
      strategy: "Retirement",
      audience: {},
      territories: ["FL"],
      channels: ["email"],
      destination: "interactive_assessment",
      budget_cents: 0,
      template_id: null,
      branding: { organization_name: "Demo Organization" },
      qualification_template_key: "retirement-opportunity-v1",
      distribution_config: { method: "campaign_owner" },
    });
    const launched = launchSimCampaign(campaign.id);
    expect(["active", "active_simulation", "published"]).toContain(
      launched.status,
    );

    const { lead } = await processPublicLeadSubmission({
      organizationSlug: "demo-org",
      campaignSlug: launched.slug,
      answers: {
        decision_timeline: "Within 30 days",
        repositionable_assets: "$500k–$1M",
      },
      contact: {
        firstName: "Synth",
        lastName: "Tester",
        businessName: "N/A",
        email: "synth.tester@example.com",
        phone: "5550100999",
        state: "FL",
        preferredContact: "Phone",
        consent: true,
      },
      appointmentRequested: false,
      attribution: {
        utm_source: "controlled_test",
        source_channel: "direct",
        landing_page: `/c/demo-org/${launched.slug}`,
      },
    });

    expect(lead.attribution.campaign_id).toBe(campaign.id);
    expect(
      lead.assigned_organization_id ?? lead.organization_id,
    ).toBe("20000000-0000-4000-8000-000000000003");

    const crm = new RetirementCrmService();
    const attempt = crm.recordContactAttempt(
      lead,
      "call",
      "Attempted",
      "agent",
      "attempted",
    );
    const confirmed = crm.recordContactAttempt(
      lead,
      "call",
      "Answered",
      "agent",
      "confirmed",
    );
    crm.createFollowUp(lead, {
      type: "Callback",
      title: `Follow-up ${lead.first_name}`,
      dueAt: new Date(Date.now() + 3600_000).toISOString(),
      createdBy: "agent",
    });
    crm.setStage(lead, "OPPORTUNITY", "Agent confirmed after click-to-call");

    expect(attempt.confirmation).toBe("attempted");
    expect(confirmed.confirmation).toBe("confirmed");
    expect(lead.contact_attempts?.length).toBeGreaterThanOrEqual(2);
    expect(lead.pipeline_stage).toBe("OPPORTUNITY");
    expect((lead.follow_ups ?? []).some((f) => f.type === "Callback")).toBe(
      true,
    );
  });
});
