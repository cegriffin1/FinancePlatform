import { beforeEach, describe, expect, it } from "vitest";
import { resetSimStore, getSimStore } from "@/application/growth/simulationStore";
import {
  ensureDirectRetirementCampaign,
  DIRECT_RETIREMENT_CAMPAIGN_SLUG,
  DIRECT_RETIREMENT_ORG_SLUG,
} from "@/application/growth/campaignService";
import { processPublicLeadSubmission } from "@/application/growth/leadPipeline";
import {
  persistPreferredAppointmentRequest,
  resetAppointmentRequestLocksForTests,
} from "@/application/growth/appointmentRequestService";
import {
  PUBLIC_CONSENT_VERSION,
  parseConsentEvidenceFromStorage,
} from "@/domain/compliance/consent";
import { validateAppointmentPreference } from "@/domain/appointments/preferredRequest";
import { RetirementCrmService } from "@/application/crm/RetirementCrmService";

beforeEach(() => {
  resetSimStore();
  resetAppointmentRequestLocksForTests();
  delete process.env.ALTUS_DATA_MODE;
  // Unit-test fixture only: simulate counsel-approved Highwater docs so the
  // open-launch retirement path can exercise CRM/appointment behavior.
  // Does NOT authorize production — never set this in real deploy env without counsel.
  process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
  process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS = "published";
  process.env.HIGHWATER_EDUCATIONAL_LEAD_INTAKE_AUTHORIZED = "true";
  process.env.HIGHWATER_PUBLIC_CONSENT_AUTHORIZED = "true";
  process.env.ALTUS_PUBLIC_CONSENT_APPROVED = "true";
});

/** Canonical 24-question retirement answer set used across Highwater QA. */
const ANSWERS_24: Record<string, string> = {
  age_range: "60–64",
  state: "FL",
  employment: "Working",
  retirement_timing: "Within 2 years",
  marital_status: "Married",
  total_retirement_assets: "$1M–$1.99M",
  repositionable_assets: "$750K–$999K",
  asset_location: "401(k)",
  employer_assets: "Former employer",
  existing_annuity: "None",
  liquidity_timeline: "1–3 years",
  primary_objective: "INCOME",
  income_start: "Within 1 year",
  desired_monthly_income: "$5,000–$7,500",
  lifetime_income_importance: "9",
  existing_guaranteed_income: "Neither",
  inflation_concern: "8",
  liquidity_importance: "7",
  legacy_importance: "5",
  healthcare_concern: "6",
  carrier_strength_importance: "8",
  advisor_team_importance: "7",
  current_advisor: "Not currently",
  decision_timeline: "Immediately",
};

describe("Highwater customer journey QA", () => {
  it("uses a complete 24-answer retirement payload", () => {
    expect(Object.keys(ANSWERS_24)).toHaveLength(24);
  });

  it("enforces required education consent and preserves optional choices", async () => {
    ensureDirectRetirementCampaign();
    const { lead, consumerProfile } = await processPublicLeadSubmission({
      organizationSlug: DIRECT_RETIREMENT_ORG_SLUG,
      campaignSlug: DIRECT_RETIREMENT_CAMPAIGN_SLUG,
      answers: { ...ANSWERS_24 },
      contact: {
        firstName: "Avery",
        lastName: "Nguyen",
        businessName: "Avery Nguyen",
        email: "avery.nguyen.journey@example.com",
        phone: "5552223344",
        state: "FL",
        preferredContact: "Email",
        consent: true,
        consentEducation: true,
        consentMarketing: true,
        consentMatchingShare: false,
      },
      appointmentRequested: false,
      attribution: { source_channel: "DIRECT_ASSESSMENT" },
    });

    expect(lead.compliance?.consent_version).toBe(PUBLIC_CONSENT_VERSION);
    expect(lead.compliance?.consent_captured_at).toBeTruthy();
    const evidence = parseConsentEvidenceFromStorage(
      lead.compliance?.sharing_permissions_note,
    );
    expect(evidence?.choices.educationAcknowledged).toBe(true);
    expect(evidence?.choices.marketingOptIn).toBe(true);
    expect(evidence?.choices.matchingShareOptIn).toBe(false);
    expect(evidence?.draft_for_legal_review).toBe(false);
    expect(lead.compliance?.marketing_consent).toBe(true);
    expect(lead.distribution_status).toBe("held");

    expect(consumerProfile).not.toHaveProperty("score");
    expect(consumerProfile).not.toHaveProperty("grade");
    expect(JSON.stringify(consumerProfile)).not.toMatch(
      /sim_access_|service_role|credential_ref/i,
    );
  });

  it("creates leads and keeps scoring consistent for identical answers", async () => {
    ensureDirectRetirementCampaign();
    const first = await processPublicLeadSubmission({
      organizationSlug: DIRECT_RETIREMENT_ORG_SLUG,
      campaignSlug: DIRECT_RETIREMENT_CAMPAIGN_SLUG,
      answers: { ...ANSWERS_24 },
      contact: {
        firstName: "Blake",
        lastName: "Ortiz",
        businessName: "Blake Ortiz",
        email: "blake.ortiz.one@example.com",
        phone: "5553334455",
        state: "FL",
        preferredContact: "Phone",
        consent: true,
        consentEducation: true,
        consentMarketing: false,
        consentMatchingShare: false,
      },
      appointmentRequested: false,
      attribution: { source_channel: "DIRECT_ASSESSMENT" },
    });
    const second = await processPublicLeadSubmission({
      organizationSlug: DIRECT_RETIREMENT_ORG_SLUG,
      campaignSlug: DIRECT_RETIREMENT_CAMPAIGN_SLUG,
      answers: { ...ANSWERS_24 },
      contact: {
        firstName: "Blake",
        lastName: "Two",
        businessName: "Blake Two",
        email: "blake.ortiz.two@example.com",
        phone: "5553334466",
        state: "FL",
        preferredContact: "Phone",
        consent: true,
        consentEducation: true,
        consentMarketing: false,
        consentMatchingShare: false,
      },
      appointmentRequested: false,
      attribution: { source_channel: "DIRECT_ASSESSMENT" },
    });

    expect(first.lead.id).toBeTruthy();
    expect(second.lead.id).not.toBe(first.lead.id);
    expect(first.lead.score).toBe(second.lead.score);
    expect(
      first.lead.qualification?.opportunity.opportunity_score,
    ).toBe(second.lead.qualification?.opportunity.opportunity_score);
    expect(getSimStore().leads.length).toBeGreaterThanOrEqual(2);
  });

  it("keeps appointment preference as request-only (not a confirmed booking)", async () => {
    ensureDirectRetirementCampaign();
    const { lead } = await processPublicLeadSubmission({
      organizationSlug: DIRECT_RETIREMENT_ORG_SLUG,
      campaignSlug: DIRECT_RETIREMENT_CAMPAIGN_SLUG,
      answers: { ...ANSWERS_24 },
      contact: {
        firstName: "Drew",
        lastName: "Patel",
        businessName: "Drew Patel",
        email: "drew.patel.appt@example.com",
        phone: "5554445566",
        state: "FL",
        preferredContact: "Phone",
        consent: true,
        consentEducation: true,
        consentMarketing: false,
        consentMatchingShare: false,
      },
      appointmentRequested: false,
      attribution: { source_channel: "DIRECT_ASSESSMENT" },
    });

    const pref = validateAppointmentPreference(
      {
        preferredDate: "2026-11-12",
        preferredTime: "10:00",
        timeZone: "America/New_York",
      },
      new Date("2026-10-31T12:00:00.000Z"),
    );
    expect(pref.ok).toBe(true);
    if (!pref.ok) return;

    const result = await persistPreferredAppointmentRequest({
      lead,
      preference: pref.value,
      preferredContactMethod: "Phone",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const stored = lead.appointments?.[0];
    expect(stored?.status).toBe("requested");
    expect(stored?.notes ?? "").toContain("PREFERRED_REQUEST_NOT_CONFIRMED");
    expect(JSON.stringify(result).toLowerCase()).not.toMatch(
      /confirmed booking|appointment confirmed/,
    );
  });

  it("surfaces the lead in-store for the owning org and enforces tenant isolation", async () => {
    ensureDirectRetirementCampaign();
    const { lead } = await processPublicLeadSubmission({
      organizationSlug: DIRECT_RETIREMENT_ORG_SLUG,
      campaignSlug: DIRECT_RETIREMENT_CAMPAIGN_SLUG,
      answers: { ...ANSWERS_24 },
      contact: {
        firstName: "Eden",
        lastName: "Quinn",
        businessName: "Eden Quinn",
        email: "eden.quinn.crm@example.com",
        phone: "5555556677",
        state: "FL",
        preferredContact: "Email",
        consent: true,
        consentEducation: true,
        consentMarketing: false,
        consentMatchingShare: true,
      },
      appointmentRequested: false,
      attribution: { source_channel: "DIRECT_ASSESSMENT" },
    });

    const ownerOrg = lead.organization_id;
    const visible = getSimStore().leads.find(
      (l) => l.id === lead.id && l.organization_id === ownerOrg,
    );
    expect(visible).toBeTruthy();

    const foreignOrg = "00000000-0000-4000-8000-000000000099";
    const leaked = getSimStore().leads.find(
      (l) => l.id === lead.id && l.organization_id === foreignOrg,
    );
    expect(leaked).toBeUndefined();

    // CRM note attachment stays on the same org-scoped lead object
    const crm = new RetirementCrmService();
    crm.addNote(lead, "Journey QA follow-up", "tester");
    expect(lead.crm_notes?.some((n) => n.body.includes("Journey QA"))).toBe(
      true,
    );
  });
});

describe("public leads API consent + error hygiene", () => {
  it("rejects missing required education consent without leaking internals", async () => {
    ensureDirectRetirementCampaign();
    const { POST } = await import("@/app/api/public/leads/route");
    const res = await POST(
      new Request("http://localhost/api/public/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationSlug: DIRECT_RETIREMENT_ORG_SLUG,
          campaignSlug: DIRECT_RETIREMENT_CAMPAIGN_SLUG,
          answers: ANSWERS_24,
          contact: {
            firstName: "No",
            lastName: "Education",
            email: "no.education@example.com",
            phone: "5556667788",
            state: "FL",
            preferredContact: "Email",
            consentMarketing: true,
            consentMatchingShare: true,
          },
        }),
      }),
    );
    expect(res.status).toBeGreaterThanOrEqual(400);
    const json = await res.json();
    expect(JSON.stringify(json)).not.toMatch(
      /stack|SUPABASE_SERVICE_ROLE|password|credential_ref/i,
    );
  });
});
