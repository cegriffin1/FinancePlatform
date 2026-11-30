import { describe, expect, it, beforeEach } from "vitest";
import {
  HIGHWATER_EDUCATION_NURTURE_V1,
  NurtureEngine,
  SimulationNurtureStore,
} from "@/application/automation/nurtureEngine";

const ORG = HIGHWATER_EDUCATION_NURTURE_V1.orgSlug;
const LEAD = "10000000-0000-4000-8000-000000000001";

describe("NurtureEngine", () => {
  let store: SimulationNurtureStore;
  let engine: NurtureEngine;

  beforeEach(() => {
    store = new SimulationNurtureStore();
    engine = new NurtureEngine(store);
  });

  it("enrolls with marketing consent", () => {
    const result = engine.enroll({
      leadId: LEAD,
      orgSlug: ORG,
      marketingConsent: true,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.duplicate).toBe(false);
    expect(result.enrollment.status).toBe("active");
    expect(result.enrollment.marketingConsent).toBe(true);
    expect(result.enrollment.workflowId).toBe(HIGHWATER_EDUCATION_NURTURE_V1.id);
  });

  it("refuses enrollment without marketing consent", () => {
    const result = engine.enroll({
      leadId: LEAD,
      orgSlug: ORG,
      marketingConsent: false,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.code).toBe("MARKETING_CONSENT_REQUIRED");
    expect(store.listEnrollments()).toHaveLength(0);
  });

  it("exits on consultation_booked", () => {
    const enrolled = engine.enroll({
      leadId: LEAD,
      orgSlug: ORG,
      marketingConsent: true,
    });
    expect(enrolled.ok).toBe(true);
    if (!enrolled.ok) return;

    const exited = engine.exitLead({
      orgSlug: ORG,
      leadId: LEAD,
      reason: "consultation_booked",
    });
    expect(exited).toHaveLength(1);
    expect(exited[0]!.status).toBe("exited");
    expect(exited[0]!.exitReason).toBe("consultation_booked");
    expect(store.getActiveEnrollment(ORG, LEAD, HIGHWATER_EDUCATION_NURTURE_V1.id)).toBeNull();
  });

  it("does not create duplicate active enrollments", () => {
    const first = engine.enroll({
      leadId: LEAD,
      orgSlug: ORG,
      marketingConsent: true,
    });
    const second = engine.enroll({
      leadId: LEAD,
      orgSlug: ORG,
      marketingConsent: true,
    });
    expect(first.ok && second.ok).toBe(true);
    if (!first.ok || !second.ok) return;
    expect(second.duplicate).toBe(true);
    expect(second.enrollment.id).toBe(first.enrollment.id);
    expect(store.listEnrollments(ORG)).toHaveLength(1);
  });

  it("processDueSteps is idempotent and never claims delivered", () => {
    const enrolledAt = "2026-11-01T00:00:00.000Z";
    const enrolled = engine.enroll({
      leadId: LEAD,
      orgSlug: ORG,
      marketingConsent: true,
      enrolledAt,
    });
    expect(enrolled.ok).toBe(true);
    if (!enrolled.ok) return;

    const now = new Date("2026-11-10T00:00:00.000Z"); // day 9 → steps through day 8
    const first = engine.processDueSteps(now);
    expect(first.length).toBeGreaterThan(0);
    expect(first.every((a) => a.status === "simulated")).toBe(true);
    expect(first.every((a) => a.status !== ("delivered" as string))).toBe(true);

    const second = engine.processDueSteps(now);
    expect(second).toHaveLength(0);

    const attempts = store.listAttempts();
    expect(attempts).toHaveLength(first.length);
    const stepIds = attempts.map((a) => a.stepId);
    expect(new Set(stepIds).size).toBe(stepIds.length);

    // Due steps through day 8: 0,2,5,8
    expect(stepIds).toEqual(
      expect.arrayContaining([
        "day-0-welcome",
        "day-2-timeline",
        "day-5-income",
        "day-8-annuity",
      ]),
    );
    expect(stepIds).not.toContain("day-12-liquidity");
  });

  it("serializes and hydrates the simulation store", () => {
    engine.enroll({
      leadId: LEAD,
      orgSlug: ORG,
      marketingConsent: true,
    });
    engine.addToSuppressionList({
      orgSlug: ORG,
      leadId: "10000000-0000-4000-8000-000000000099",
      reason: "unsubscribed",
    });
    const snap = store.serialize();
    const restored = new SimulationNurtureStore();
    restored.hydrate(snap);
    expect(restored.listEnrollments()).toHaveLength(1);
    expect(restored.listSuppressions(ORG)).toHaveLength(1);
  });
});
