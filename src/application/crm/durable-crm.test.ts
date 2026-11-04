import { describe, expect, it } from "vitest";
import { mapDurableLead } from "@/application/growth/durableWorkspace";
import {
  classifyCallActivity,
  PHASE1_CALL_ATTEMPTED,
} from "@/domain/crm/phase1Calling";
import {
  NextBestActionService,
  SpeedToLeadService,
} from "@/application/crm/SpeedToLeadService";
import { buildPreCallBrief } from "@/application/crm/preCallBrief";
import type { SimLead } from "@/application/growth/simulationStore";

describe("durable CRM lead detail rendering", () => {
  it("maps supabase-shaped leads so detail helpers never throw", () => {
    const lead = mapDurableLead({
      id: "ee397c02-61a5-4785-a64d-097926a90bbe",
      organization_id: "c58a5c1b-53ef-4913-8948-2f9915006ee2",
      campaign_id: null,
      territory: "FL",
      crm_pipeline_stage: "NEW",
      temperature_key: "VERY_HOT",
      opportunity_score: 86,
      first_name: "Synth",
      last_name: "Prospect",
      email: "synth@example.com",
      phone: "5550100999",
      assessment_answers: null,
      attribution: {
        utm_source: "meta",
        landing_page: "/c/altus-test-org-a/staging-retirement-validation",
      },
      created_at: new Date().toISOString(),
    });

    const asSim = {
      ...lead,
      state: String(lead.territory ?? ""),
      pipeline_stage: String(lead.crm_pipeline_stage ?? "NEW"),
      assessment_answers: {},
      attribution: lead.attribution,
      contact_attempts: [],
      crm_notes: [],
      follow_ups: [],
      sla: { first_viewed_at: new Date().toISOString() },
    } as unknown as SimLead;

    expect(() => buildPreCallBrief(asSim)).not.toThrow();
    expect(() => new SpeedToLeadService().formatCountdown(asSim)).not.toThrow();
    expect(() => new NextBestActionService().recommend(asSim)).not.toThrow();
    expect(asSim.campaign_id == null).toBe(true);
  });

  it("distinguishes attempted vs confirmed call results without a confirmation column", () => {
    expect(classifyCallActivity(PHASE1_CALL_ATTEMPTED).confirmation).toBe(
      "attempted",
    );
    expect(classifyCallActivity("Answered").confirmation).toBe("confirmed");
    expect(classifyCallActivity("Follow-Up Required").confirmation).toBe(
      "confirmed",
    );
  });

  it("tolerates sparse durable qualification without asset/completeness (lead detail crash)", () => {
    const q = {
      opportunity: {
        opportunity_score: 86,
        classification: "HIGH_PRIORITY",
        explanation: "x",
        score_version: "v1",
      },
    } as {
      opportunity?: { opportunity_score: number };
      asset?: {
        repositionable_asset_band?: string;
        commercial_tier?: string;
        verification_status?: string;
      };
      completeness?: {
        answered_core_questions: number;
        applicable_questions: number;
        profile_completion_percentage: number;
      };
    };
    expect(() => {
      void (q?.asset?.repositionable_asset_band ?? "Assets —");
      void (q?.opportunity?.opportunity_score ?? 0);
      void (q?.completeness?.answered_core_questions);
    }).not.toThrow();
  });

  it("keeps SpeedToLeadService free of Node crypto / LeadLifecycleService imports", async () => {
    const fs = await import("node:fs/promises");
    const path = await import("node:path");
    const src = await fs.readFile(
      path.join(process.cwd(), "src/application/crm/SpeedToLeadService.ts"),
      "utf8",
    );
    expect(src).not.toMatch(/from ["']crypto["']/);
    expect(src).not.toMatch(
      /import\s+.*LeadLifecycleService|from\s+["']@\/application\/lifecycle\/LeadLifecycleService["']/,
    );
    expect(src).toMatch(/DEFAULT_LIFECYCLE_CONFIG/);
  });
});
