/**
 * Org-scoped educational nurture engine (simulation-first).
 * Never claims real email/SMS delivery without a provider adapter.
 */

import { createId } from "@/lib/safeId";

export type NurtureChannel =
  | "email"
  | "sms"
  | "internal_task"
  | "notification";

export type WorkflowStep = {
  id: string;
  dayOffset: number;
  templateKey: string;
  channel: NurtureChannel;
  /** Optional human label for ops / simulation logs */
  label?: string;
};

export type WorkflowDefinition = {
  id: string;
  orgSlug: string;
  name: string;
  version: string;
  steps: WorkflowStep[];
};

export type NurtureExitReason =
  | "consultation_booked"
  | "unsubscribed"
  | "consent_withdrawn"
  | "preference_changed";

export type NurtureEnrollmentStatus = "active" | "completed" | "exited";

export type NurtureEnrollment = {
  id: string;
  workflowId: string;
  orgSlug: string;
  leadId: string;
  status: NurtureEnrollmentStatus;
  marketingConsent: boolean;
  enrolledAt: string;
  exitReason: NurtureExitReason | null;
  exitedAt: string | null;
  /** Step ids already processed (idempotency). */
  completedStepIds: string[];
};

export type DeliveryAttemptStatus = "simulated" | "skipped" | "failed";

export type DeliveryAttempt = {
  id: string;
  enrollmentId: string;
  leadId: string;
  orgSlug: string;
  workflowId: string;
  stepId: string;
  templateKey: string;
  channel: NurtureChannel;
  status: DeliveryAttemptStatus;
  reason: string | null;
  attemptedAt: string;
};

export type SuppressionEntry = {
  orgSlug: string;
  leadId: string;
  reason: string;
  suppressedAt: string;
};

export type NurtureStoreSnapshot = {
  enrollments: NurtureEnrollment[];
  attempts: DeliveryAttempt[];
  suppressions: SuppressionEntry[];
};

export type NurtureStore = {
  listEnrollments(orgSlug?: string): NurtureEnrollment[];
  getActiveEnrollment(
    orgSlug: string,
    leadId: string,
    workflowId: string,
  ): NurtureEnrollment | null;
  saveEnrollment(enrollment: NurtureEnrollment): void;
  listAttempts(): DeliveryAttempt[];
  saveAttempt(attempt: DeliveryAttempt): void;
  isSuppressed(orgSlug: string, leadId: string): boolean;
  addSuppression(entry: SuppressionEntry): void;
  removeSuppression(orgSlug: string, leadId: string): void;
  listSuppressions(orgSlug?: string): SuppressionEntry[];
  serialize(): NurtureStoreSnapshot;
  hydrate(snapshot: NurtureStoreSnapshot): void;
};

export class SimulationNurtureStore implements NurtureStore {
  private enrollments: NurtureEnrollment[] = [];
  private attempts: DeliveryAttempt[] = [];
  private suppressions: SuppressionEntry[] = [];

  listEnrollments(orgSlug?: string): NurtureEnrollment[] {
    if (!orgSlug) return [...this.enrollments];
    return this.enrollments.filter((e) => e.orgSlug === orgSlug);
  }

  getActiveEnrollment(
    orgSlug: string,
    leadId: string,
    workflowId: string,
  ): NurtureEnrollment | null {
    return (
      this.enrollments.find(
        (e) =>
          e.orgSlug === orgSlug &&
          e.leadId === leadId &&
          e.workflowId === workflowId &&
          e.status === "active",
      ) ?? null
    );
  }

  saveEnrollment(enrollment: NurtureEnrollment): void {
    const idx = this.enrollments.findIndex((e) => e.id === enrollment.id);
    if (idx >= 0) {
      this.enrollments[idx] = enrollment;
    } else {
      this.enrollments.push(enrollment);
    }
  }

  listAttempts(): DeliveryAttempt[] {
    return [...this.attempts];
  }

  saveAttempt(attempt: DeliveryAttempt): void {
    this.attempts.push(attempt);
  }

  isSuppressed(orgSlug: string, leadId: string): boolean {
    return this.suppressions.some(
      (s) => s.orgSlug === orgSlug && s.leadId === leadId,
    );
  }

  addSuppression(entry: SuppressionEntry): void {
    if (this.isSuppressed(entry.orgSlug, entry.leadId)) return;
    this.suppressions.push(entry);
  }

  removeSuppression(orgSlug: string, leadId: string): void {
    this.suppressions = this.suppressions.filter(
      (s) => !(s.orgSlug === orgSlug && s.leadId === leadId),
    );
  }

  listSuppressions(orgSlug?: string): SuppressionEntry[] {
    if (!orgSlug) return [...this.suppressions];
    return this.suppressions.filter((s) => s.orgSlug === orgSlug);
  }

  serialize(): NurtureStoreSnapshot {
    return {
      enrollments: this.enrollments.map((e) => ({
        ...e,
        completedStepIds: [...e.completedStepIds],
      })),
      attempts: [...this.attempts],
      suppressions: [...this.suppressions],
    };
  }

  hydrate(snapshot: NurtureStoreSnapshot): void {
    this.enrollments = (snapshot.enrollments ?? []).map((e) => ({
      ...e,
      completedStepIds: [...(e.completedStepIds ?? [])],
    }));
    this.attempts = [...(snapshot.attempts ?? [])];
    this.suppressions = [...(snapshot.suppressions ?? [])];
  }
}

/** Day 0,2,5,8,12,16,21,30 + monthly placeholder for Highwater education. */
export const HIGHWATER_EDUCATION_NURTURE_V1: WorkflowDefinition = {
  id: "highwater-education-nurture-v1",
  orgSlug: "altus",
  name: "Highwater Educational Nurture",
  version: "1.0.0",
  steps: [
    {
      id: "day-0-welcome",
      dayOffset: 0,
      templateKey: "hw_edu_welcome",
      channel: "email",
      label: "Day 0 — welcome + disclosure",
    },
    {
      id: "day-2-timeline",
      dayOffset: 2,
      templateKey: "hw_edu_timeline",
      channel: "email",
      label: "Day 2 — retirement timeline",
    },
    {
      id: "day-5-income",
      dayOffset: 5,
      templateKey: "hw_edu_income_sources",
      channel: "email",
      label: "Day 5 — income sources",
    },
    {
      id: "day-8-annuity",
      dayOffset: 8,
      templateKey: "hw_edu_annuity_tradeoffs",
      channel: "email",
      label: "Day 8 — annuity trade-offs",
    },
    {
      id: "day-12-liquidity",
      dayOffset: 12,
      templateKey: "hw_edu_liquidity_fees",
      channel: "email",
      label: "Day 12 — liquidity & fees",
    },
    {
      id: "day-16-life",
      dayOffset: 16,
      templateKey: "hw_edu_life_insurance",
      channel: "email",
      label: "Day 16 — life insurance basics",
    },
    {
      id: "day-21-legacy",
      dayOffset: 21,
      templateKey: "hw_edu_legacy",
      channel: "email",
      label: "Day 21 — legacy intentions",
    },
    {
      id: "day-30-checkup",
      dayOffset: 30,
      templateKey: "hw_edu_30_day_checkup",
      channel: "email",
      label: "Day 30 — checkup + next step reminder",
    },
    {
      id: "monthly-placeholder",
      dayOffset: 60,
      templateKey: "hw_edu_monthly_placeholder",
      channel: "email",
      label: "Monthly placeholder (not activated for production send)",
    },
  ],
};

export type EnrollInput = {
  leadId: string;
  orgSlug: string;
  workflow?: WorkflowDefinition;
  marketingConsent: boolean;
  enrolledAt?: string;
};

export type EnrollResult =
  | { ok: true; enrollment: NurtureEnrollment; duplicate: boolean }
  | {
      ok: false;
      code: "MARKETING_CONSENT_REQUIRED" | "SUPPRESSED";
      error: string;
    };

function daysBetween(fromIso: string, to: Date): number {
  const from = new Date(fromIso).getTime();
  const ms = to.getTime() - from;
  return Math.floor(ms / (24 * 60 * 60 * 1000));
}

export class NurtureEngine {
  constructor(
    private readonly store: NurtureStore,
    private readonly workflows: WorkflowDefinition[] = [
      HIGHWATER_EDUCATION_NURTURE_V1,
    ],
  ) {}

  getWorkflow(id: string): WorkflowDefinition | null {
    return this.workflows.find((w) => w.id === id) ?? null;
  }

  enroll(input: EnrollInput): EnrollResult {
    const workflow = input.workflow ?? HIGHWATER_EDUCATION_NURTURE_V1;

    if (this.store.isSuppressed(input.orgSlug, input.leadId)) {
      return {
        ok: false,
        code: "SUPPRESSED",
        error: "Lead is on the nurture suppression list.",
      };
    }

    if (!input.marketingConsent) {
      return {
        ok: false,
        code: "MARKETING_CONSENT_REQUIRED",
        error:
          "Marketing consent is required to enroll in educational marketing email nurture.",
      };
    }

    const existing = this.store.getActiveEnrollment(
      input.orgSlug,
      input.leadId,
      workflow.id,
    );
    if (existing) {
      return { ok: true, enrollment: existing, duplicate: true };
    }

    const enrollment: NurtureEnrollment = {
      id: createId(),
      workflowId: workflow.id,
      orgSlug: input.orgSlug,
      leadId: input.leadId,
      status: "active",
      marketingConsent: true,
      enrolledAt: input.enrolledAt ?? new Date().toISOString(),
      exitReason: null,
      exitedAt: null,
      completedStepIds: [],
    };
    this.store.saveEnrollment(enrollment);
    return { ok: true, enrollment, duplicate: false };
  }

  exitEnrollment(input: {
    enrollmentId: string;
    reason: NurtureExitReason;
    at?: string;
  }): NurtureEnrollment | null {
    const enrollment = this.store
      .listEnrollments()
      .find((e) => e.id === input.enrollmentId);
    if (!enrollment) return null;
    if (enrollment.status !== "active") return enrollment;

    enrollment.status = "exited";
    enrollment.exitReason = input.reason;
    enrollment.exitedAt = input.at ?? new Date().toISOString();
    this.store.saveEnrollment(enrollment);

    if (
      input.reason === "unsubscribed" ||
      input.reason === "consent_withdrawn"
    ) {
      this.store.addSuppression({
        orgSlug: enrollment.orgSlug,
        leadId: enrollment.leadId,
        reason: input.reason,
        suppressedAt: enrollment.exitedAt,
      });
    }
    return enrollment;
  }

  exitLead(input: {
    orgSlug: string;
    leadId: string;
    reason: NurtureExitReason;
    workflowId?: string;
    at?: string;
  }): NurtureEnrollment[] {
    const active = this.store
      .listEnrollments(input.orgSlug)
      .filter(
        (e) =>
          e.leadId === input.leadId &&
          e.status === "active" &&
          (!input.workflowId || e.workflowId === input.workflowId),
      );
    return active
      .map((e) =>
        this.exitEnrollment({
          enrollmentId: e.id,
          reason: input.reason,
          at: input.at,
        }),
      )
      .filter((e): e is NurtureEnrollment => Boolean(e));
  }

  addToSuppressionList(input: {
    orgSlug: string;
    leadId: string;
    reason: string;
    at?: string;
  }): void {
    this.store.addSuppression({
      orgSlug: input.orgSlug,
      leadId: input.leadId,
      reason: input.reason,
      suppressedAt: input.at ?? new Date().toISOString(),
    });
  }

  removeFromSuppressionList(orgSlug: string, leadId: string): void {
    this.store.removeSuppression(orgSlug, leadId);
  }

  isSuppressed(orgSlug: string, leadId: string): boolean {
    return this.store.isSuppressed(orgSlug, leadId);
  }

  /**
   * Process due steps for active enrollments.
   * Returns synthetic DeliveryAttempt records — status is never "delivered".
   */
  processDueSteps(now: Date = new Date()): DeliveryAttempt[] {
    const created: DeliveryAttempt[] = [];
    const active = this.store
      .listEnrollments()
      .filter((e) => e.status === "active");

    for (const enrollment of active) {
      const workflow = this.getWorkflow(enrollment.workflowId);
      if (!workflow) {
        const attempt: DeliveryAttempt = {
          id: createId(),
          enrollmentId: enrollment.id,
          leadId: enrollment.leadId,
          orgSlug: enrollment.orgSlug,
          workflowId: enrollment.workflowId,
          stepId: "unknown",
          templateKey: "unknown",
          channel: "email",
          status: "failed",
          reason: "Workflow definition not found",
          attemptedAt: now.toISOString(),
        };
        this.store.saveAttempt(attempt);
        created.push(attempt);
        continue;
      }

      if (this.store.isSuppressed(enrollment.orgSlug, enrollment.leadId)) {
        this.exitEnrollment({
          enrollmentId: enrollment.id,
          reason: "unsubscribed",
          at: now.toISOString(),
        });
        continue;
      }

      if (!enrollment.marketingConsent) {
        for (const step of workflow.steps) {
          if (enrollment.completedStepIds.includes(step.id)) continue;
          if (daysBetween(enrollment.enrolledAt, now) < step.dayOffset) continue;
          if (step.channel === "email" || step.channel === "sms") {
            const attempt = this.recordAttempt({
              enrollment,
              step,
              now,
              status: "skipped",
              reason: "Marketing consent missing",
            });
            created.push(attempt);
            enrollment.completedStepIds.push(step.id);
          }
        }
        this.store.saveEnrollment(enrollment);
        continue;
      }

      const elapsed = daysBetween(enrollment.enrolledAt, now);
      for (const step of workflow.steps) {
        if (enrollment.completedStepIds.includes(step.id)) continue;
        if (elapsed < step.dayOffset) continue;

        const attempt = this.recordAttempt({
          enrollment,
          step,
          now,
          status: "simulated",
          reason:
            "Synthetic delivery only — no provider send. COMMUNICATION_PROVIDER not claiming delivered.",
        });
        created.push(attempt);
        enrollment.completedStepIds.push(step.id);
      }

      const allDone = workflow.steps.every((s) =>
        enrollment.completedStepIds.includes(s.id),
      );
      if (allDone) {
        enrollment.status = "completed";
      }
      this.store.saveEnrollment(enrollment);
    }

    return created;
  }

  private recordAttempt(input: {
    enrollment: NurtureEnrollment;
    step: WorkflowStep;
    now: Date;
    status: DeliveryAttemptStatus;
    reason: string;
  }): DeliveryAttempt {
    const attempt: DeliveryAttempt = {
      id: createId(),
      enrollmentId: input.enrollment.id,
      leadId: input.enrollment.leadId,
      orgSlug: input.enrollment.orgSlug,
      workflowId: input.enrollment.workflowId,
      stepId: input.step.id,
      templateKey: input.step.templateKey,
      channel: input.step.channel,
      status: input.status,
      reason: input.reason,
      attemptedAt: input.now.toISOString(),
    };
    this.store.saveAttempt(attempt);
    return attempt;
  }
}

/** Convenience helpers for suppression list management. */
export function addSuppression(
  store: NurtureStore,
  entry: Omit<SuppressionEntry, "suppressedAt"> & { suppressedAt?: string },
): void {
  store.addSuppression({
    orgSlug: entry.orgSlug,
    leadId: entry.leadId,
    reason: entry.reason,
    suppressedAt: entry.suppressedAt ?? new Date().toISOString(),
  });
}

export function removeSuppression(
  store: NurtureStore,
  orgSlug: string,
  leadId: string,
): void {
  store.removeSuppression(orgSlug, leadId);
}

export function listSuppressions(
  store: NurtureStore,
  orgSlug?: string,
): SuppressionEntry[] {
  return store.listSuppressions(orgSlug);
}
