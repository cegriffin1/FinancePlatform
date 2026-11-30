import { describe, expect, it } from "vitest";
import {
  RETIREMENT_OPPORTUNITY_V2,
  TOTAL_ASSET_OPTIONS_V2,
  REPOSITIONABLE_ASSET_OPTIONS_V2,
} from "@/application/retirement/retirementOpportunityV2";
import { getApplicableQuestions } from "@/application/retirement/assessmentDefinition";
import { US_STATES, US_STATE_LABELS } from "@/application/retirement/usStates";
import {
  filterSlotsAgainstBusyBlocks,
  revalidateConsultationSlot,
} from "@/domain/appointments/calendarBusyBlocks";
import { listConsultationSlots } from "@/domain/appointments/consultationBooking";

describe("retirement-opportunity-v2 (historical)", () => {
  it("puts state first with full-name labels and abbreviation values", () => {
    const q1 = RETIREMENT_OPPORTUNITY_V2.questions[0];
    expect(q1?.id).toBe("state");
    expect(q1?.number).toBe(1);
    expect(q1?.options).toEqual([...US_STATES]);
    expect(q1?.options).toHaveLength(51);
    expect(q1?.option_labels?.["FL"]).toBe("Florida");
    expect(US_STATE_LABELS.DC).toBe("Washington DC");
    expect(RETIREMENT_OPPORTUNITY_V2.questions[1]?.id).toBe("age_range");
  });

  it("uses non-overlapping asset bands", () => {
    expect(TOTAL_ASSET_OPTIONS_V2).toContain("$2M–$2.99M");
    expect(TOTAL_ASSET_OPTIONS_V2).toContain("$3M+");
    expect(TOTAL_ASSET_OPTIONS_V2).not.toContain("$2M+");
    expect(REPOSITIONABLE_ASSET_OPTIONS_V2).toContain("$1M–$2.99M");
  });

  it("excludes archived healthcare/decision questions from v2 path", () => {
    const ids = getApplicableQuestions({}, RETIREMENT_OPPORTUNITY_V2).map(
      (q) => q.id,
    );
    expect(ids).not.toContain("healthcare_concern");
    expect(ids).not.toContain("decision_timeline");
    expect(ids).not.toContain("consultation_scheduler");
  });

  it.each([
    ["GROW", ["principal_protection", "growth_participation", "market_drop_concern", "risk_growth_preference"]],
    ["PROTECT", ["principal_protection", "growth_participation", "market_drop_concern", "risk_growth_preference"]],
    ["INCOME", ["income_start", "desired_monthly_income", "lifetime_income_importance", "existing_guaranteed_income"]],
    ["BALANCE", ["principal_protection", "growth_participation", "income_start", "lifetime_income_importance"]],
    ["LEGACY", []],
  ] as const)("branch path for %s", (objective, expectedBranchIds) => {
    const answers: Record<string, string> = {
      state: "FL",
      age_range: "60–64",
      employment: "Working",
      retirement_timing: "Within 2 years",
      marital_status: "Married",
      total_retirement_assets: "$500K–$749K",
      repositionable_assets: "$250K–$499K",
      asset_location: "IRA",
      employer_assets: "No employer-sponsored assets",
      existing_annuity: "None",
      liquidity_timeline: "5–10 years",
      primary_objective: objective,
    };
    const ids = getApplicableQuestions(answers, RETIREMENT_OPPORTUNITY_V2).map(
      (q) => q.id,
    );
    for (const id of expectedBranchIds) {
      expect(ids).toContain(id);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("calculates progress from applicable v2 path", () => {
    const partial = getApplicableQuestions(
      { state: "FL", age_range: "55–59" },
      RETIREMENT_OPPORTUNITY_V2,
    );
    const answered = partial.filter(
      (q) =>
        q.id === "state" ||
        q.id === "age_range",
    ).length;
    expect(answered).toBe(2);
    expect(partial.length).toBeGreaterThan(2);
  });
});

describe("calendar busy-block readiness", () => {
  it("filters slots that overlap opaque busy blocks", () => {
    const slots = listConsultationSlots({
      timeZone: "America/New_York",
      durationMinutes: 30,
      days: 5,
      now: new Date("2026-12-01T12:00:00.000Z"),
    });
    expect(slots.length).toBeGreaterThan(0);
    const first = slots[0]!;
    const filtered = filterSlotsAgainstBusyBlocks(slots, [
      {
        startsAtIso: first.startsAtIso,
        endsAtIso: new Date(
          Date.parse(first.startsAtIso) + 30 * 60_000,
        ).toISOString(),
        source: "icloud_freebusy",
      },
    ]);
    expect(filtered.some((s) => s.startsAtIso === first.startsAtIso)).toBe(false);
  });

  it("revalidates slot before confirm", () => {
    const slots = listConsultationSlots({
      timeZone: "America/New_York",
      durationMinutes: 30,
      now: new Date("2026-12-01T12:00:00.000Z"),
    });
    const slot = slots[0]!;
    expect(
      revalidateConsultationSlot({
        date: slot.date,
        time: slot.time,
        timeZone: slot.timeZone,
        durationMinutes: 30,
        startsAtIso: slot.startsAtIso,
        takenStartsAtIso: [slot.startsAtIso],
        now: new Date("2026-12-01T12:00:00.000Z"),
      }).ok,
    ).toBe(false);
  });
});
