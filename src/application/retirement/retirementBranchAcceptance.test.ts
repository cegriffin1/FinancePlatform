import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetSimStore, getSimStore } from "@/application/growth/simulationStore";
import { AssessmentSessionService } from "@/application/growth/AssessmentSessionService";
import { processPublicLeadSubmission } from "@/application/growth/leadPipeline";
import { ensureDirectRetirementCampaign } from "@/application/growth/campaignService";
import { RetirementAssessmentEngine } from "@/application/retirement/RetirementAssessmentEngine";
import { pruneStaleBranchAnswers } from "@/application/retirement/pruneStaleBranchAnswers";
import { ACTIVE_RETIREMENT_ASSESSMENT } from "@/application/retirement/assessmentDefinition";
import { V3_BRANCH_MATRIX } from "@/application/retirement/retirementOpportunityV3";

const OBJECTIVES = ["GROW", "INCOME", "PROTECT", "BALANCE", "LEGACY"] as const;

const CORE: Record<string, string> = {
  age_range: "60–64",
  state: "FL",
  employment: "Working",
  retirement_timing: "Within 2 years",
  marital_status: "Married",
  total_retirement_assets: "$500,000–$749,999",
  repositionable_assets: "$500,000–$749,999",
  asset_location: "IRA|Brokerage account",
  employer_assets: "Former employer",
  existing_annuity: "None",
  liquidity_timeline: "1–3 years",
};

const BRANCH_FILL: Record<(typeof OBJECTIVES)[number], Record<string, string>> = {
  GROW: {
    principal_protection: "8",
    growth_participation: "7",
    market_drop_concern: "Somewhat concerned",
    risk_growth_preference: "B",
  },
  PROTECT: {
    principal_protection: "10",
    growth_participation: "3",
    market_drop_concern: "Extremely concerned",
    risk_growth_preference: "C",
  },
  INCOME: {
    income_start: "Within 1 year",
    desired_monthly_income: "$5,000–under $7,500",
    lifetime_income_importance: "9",
    existing_guaranteed_income: "Neither",
  },
  BALANCE: {
    principal_protection: "7",
    growth_participation: "6",
    income_start: "1–3 years",
    desired_monthly_income: "$5,000–under $7,500",
    lifetime_income_importance: "8",
    existing_guaranteed_income: "Pension",
  },
  LEGACY: {
    principal_protection: "8",
    growth_participation: "5",
    market_drop_concern: "Very concerned",
    risk_growth_preference: "C",
  },
};

const PRIORITIES = {
  inflation_concern: "7",
  liquidity_importance: "6",
  legacy_importance: "8",
  healthcare_concern: "6",
  carrier_strength_importance: "8",
  advisor_team_importance: "7",
  current_advisor: "Not currently",
  decision_timeline: "Within 30 days",
};

describe("retirement branch acceptance → CRM (v3)", () => {
  beforeEach(() => {
    resetSimStore();
    vi.stubEnv("ALTUS_DATA_MODE", "simulation");
    vi.stubEnv("HIGHWATER_LEGAL_DOCUMENTS_STATUS", "published");
  vi.stubEnv("HIGHWATER_EDUCATIONAL_LEAD_INTAKE_AUTHORIZED", "true");
  vi.stubEnv("HIGHWATER_PUBLIC_CONSENT_AUTHORIZED", "true");
    vi.stubEnv("ALTUS_PUBLIC_CONSENT_APPROVED", "true");
  });

  it.each(OBJECTIVES)(
    "persists full %s path with version, consent, attribution",
    async (objective) => {
      const campaign = ensureDirectRetirementCampaign();
      expect(campaign.assessment_template_key).toBe("retirement-opportunity-v3");
      expect(campaign.qualification_template_key).toBe(
        "retirement-opportunity-v3",
      );

      const engine = new RetirementAssessmentEngine();
      const answers: Record<string, string> = {
        ...CORE,
        primary_objective: objective,
        ...BRANCH_FILL[objective],
        ...PRIORITIES,
        quiz_version: ACTIVE_RETIREMENT_ASSESSMENT.version,
        assessment_definition_id: ACTIVE_RETIREMENT_ASSESSMENT.key,
      };

      const pathIds = engine.getOrderedQuestions(answers).map((q) => q.id);
      const matrix = V3_BRANCH_MATRIX[objective];
      for (const id of [...matrix.accumulation, ...matrix.income]) {
        expect(pathIds).toContain(id);
      }
      const pruned = pruneStaleBranchAnswers(answers);
      for (const id of Object.keys(BRANCH_FILL[objective])) {
        expect(pruned[id]).toBeDefined();
      }
      if (objective === "GROW") {
        expect(pruned.income_start).toBeUndefined();
      }
      if (objective === "INCOME") {
        expect(pruned.principal_protection).toBeUndefined();
      }
      if (objective === "LEGACY") {
        expect(pruned.income_start).toBeUndefined();
        expect(pruned.principal_protection).toBeDefined();
      }

      const svc = new AssessmentSessionService();
      const session = svc.create({
        campaign_id: campaign.id,
        organization_id: campaign.organization_id!,
        organization_slug: campaign.organization_slug,
        campaign_slug: campaign.slug,
        attribution: {
          utm_source: "google",
          utm_medium: "organic",
          utm_campaign: `retire-${objective.toLowerCase()}`,
          channel: "google_organic",
        },
      });
      svc.markStarted(session.id);
      for (const [qid, value] of Object.entries(pruned)) {
        if (qid === "quiz_version" || qid === "assessment_definition_id") {
          continue;
        }
        svc.persistAnswer(session.id, qid, value);
      }

      const result = await processPublicLeadSubmission({
        organizationSlug: campaign.organization_slug,
        campaignSlug: campaign.slug,
        answers: pruned,
        contact: {
          firstName: "Syn",
          lastName: `${objective}TEST`,
          businessName: `Syn ${objective}TEST`,
          email: `syn.retire.${objective.toLowerCase()}@example.invalid`,
          phone: "5555550100",
          state: "FL",
          preferredContact: "Phone",
          consent: true,
          consentEducation: true,
          consentMarketing: false,
          consentMatchingShare: true,
        },
        appointmentRequested: true,
        attribution: {
          utm_source: "google",
          utm_medium: "organic",
          utm_campaign: `retire-${objective.toLowerCase()}`,
          source_channel: "google_organic",
        },
        sessionId: session.id,
        resumeToken: session.resume_token,
      });

      expect(result.duplicate).toBe(false);
      const lead = result.lead;
      expect(lead.assessment_answers.primary_objective).toBe(objective);
      expect(lead.assessment_answers.quiz_version).toBe("v3");
      expect(lead.assessment_answers.assessment_definition_id).toBe(
        "retirement-opportunity-v3",
      );
      expect(lead.assessment_answers.state).toBe("FL");
      expect(lead.assessment_answers.total_retirement_assets).toBe(
        "$500,000–$749,999",
      );
      expect(lead.consent).toBe(true);
      expect(lead.attribution.utm_source).toBe("google");
      expect(lead.attribution.utm_medium).toBe("organic");
      expect(lead.campaign_id).toBe(campaign.id);
      expect(
        lead.organization_id ??
          lead.assigned_organization_id ??
          campaign.organization_id,
      ).toBeTruthy();
      expect(
        lead.assessment_template_version || lead.assessment_answers.quiz_version,
      ).toBeTruthy();

      for (const [k, v] of Object.entries(BRANCH_FILL[objective])) {
        expect(lead.assessment_answers[k]).toBe(v);
      }
      expect(lead.assessment_answers.inflation_concern).toBe("7");
      expect(lead.assessment_answers.healthcare_concern).toBe("6");
      expect(lead.assessment_answers.decision_timeline).toBe("Within 30 days");
    },
  );

  it("removes stale conditional answers when objective changes INCOME → GROW", () => {
    const svc = new AssessmentSessionService();
    const campaign = ensureDirectRetirementCampaign();
    const session = svc.create({
      campaign_id: campaign.id,
      organization_id: campaign.organization_id!,
      organization_slug: campaign.organization_slug,
      campaign_slug: campaign.slug,
      attribution: {},
    });
    svc.persistAnswer(session.id, "primary_objective", "INCOME", "YOUR_GOAL");
    svc.persistAnswer(session.id, "income_start", "Immediately");
    svc.persistAnswer(
      session.id,
      "desired_monthly_income",
      "$5,000–under $7,500",
    );
    svc.persistAnswer(session.id, "primary_objective", "GROW", "YOUR_GOAL");

    const resumed = svc.getAuthorized(session.id, session.resume_token);
    expect(resumed?.answers.primary_objective).toBe("GROW");
    expect(resumed?.answers.income_start).toBeUndefined();
    expect(resumed?.answers.desired_monthly_income).toBeUndefined();
    expect(resumed?.branch).toBe("ACCUMULATION");
  });

  it("builds a complete synthetic CRM record shape for agent review", async () => {
    const campaign = ensureDirectRetirementCampaign();
    const svc = new AssessmentSessionService();
    const session = svc.create({
      campaign_id: campaign.id,
      organization_id: campaign.organization_id!,
      organization_slug: campaign.organization_slug,
      campaign_slug: campaign.slug,
      attribution: {
        utm_source: "google",
        utm_medium: "cpc",
        utm_campaign: "fl-retire",
        gclid: "TEST_GCLID_NOT_FOR_ADS",
      },
    });
    const answers = {
      ...CORE,
      primary_objective: "INCOME",
      ...BRANCH_FILL.INCOME,
      ...PRIORITIES,
      quiz_version: "v3",
      assessment_definition_id: "retirement-opportunity-v3",
    };
    for (const [k, v] of Object.entries(answers)) {
      if (k.startsWith("quiz_") || k.startsWith("assessment_")) continue;
      svc.persistAnswer(session.id, k, v);
    }
    const { lead } = await processPublicLeadSubmission({
      organizationSlug: campaign.organization_slug,
      campaignSlug: campaign.slug,
      answers,
      contact: {
        firstName: "Syn",
        lastName: "CrmRecordTEST",
        businessName: "Syn CrmRecordTEST",
        email: "syn.retire.crmrecord@example.invalid",
        phone: "5555550111",
        state: "FL",
        preferredContact: "Email",
        consent: true,
        consentEducation: true,
        consentMarketing: false,
        consentMatchingShare: true,
      },
      appointmentRequested: true,
      attribution: {
        utm_source: "google",
        utm_medium: "cpc",
        utm_campaign: "fl-retire",
        source_channel: "google_ads",
      },
      sessionId: session.id,
      resumeToken: session.resume_token,
    });

    const store = getSimStore();
    expect(store.leads.some((l) => l.id === lead.id)).toBe(true);

    const personal = {
      state: lead.assessment_answers.state,
      age_range: lead.assessment_answers.age_range,
      employment: lead.assessment_answers.employment,
      retirement_timing: lead.assessment_answers.retirement_timing,
      marital_status: lead.assessment_answers.marital_status,
    };
    const financial = {
      total_retirement_assets: lead.assessment_answers.total_retirement_assets,
      repositionable_assets: lead.assessment_answers.repositionable_assets,
      asset_location: lead.assessment_answers.asset_location,
      employer_assets: lead.assessment_answers.employer_assets,
      existing_annuity: lead.assessment_answers.existing_annuity,
    };
    const objectives = {
      primary_objective: lead.assessment_answers.primary_objective,
      income_start: lead.assessment_answers.income_start,
      desired_monthly_income: lead.assessment_answers.desired_monthly_income,
    };
    const priorities = {
      inflation_concern: lead.assessment_answers.inflation_concern,
      liquidity_importance: lead.assessment_answers.liquidity_importance,
      legacy_importance: lead.assessment_answers.legacy_importance,
      healthcare_concern: lead.assessment_answers.healthcare_concern,
    };

    expect(personal.state).toBe("FL");
    expect(financial.repositionable_assets).toBe("$500,000–$749,999");
    expect(objectives.primary_objective).toBe("INCOME");
    expect(priorities.inflation_concern).toBe("7");
    expect(priorities.healthcare_concern).toBe("6");
    expect(lead.consent).toBe(true);
    expect(lead.attribution.utm_campaign).toBe("fl-retire");
    expect(lead.assessment_answers.assessment_definition_id).toBe(
      "retirement-opportunity-v3",
    );
  });
});
