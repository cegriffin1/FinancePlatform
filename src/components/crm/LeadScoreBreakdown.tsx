"use client";

import { useMemo, useState } from "react";
import { RetirementOpportunityScoringService } from "@/application/retirement/RetirementOpportunityScoringService";

type LeadLike = {
  score?: number | null;
  consent?: boolean | null;
  temperature_key?: string | null;
  operational_temperature?: string | null;
  assessment_answers?: Record<string, string> | null;
  qualification?: {
    opportunity?: {
      opportunity_score?: number;
      opportunity_size?: number;
      intent_timing?: number;
      retirement_need?: number;
      strategy_alignment?: number;
      engagement_quality?: number;
      classification?: string;
      score_version?: string;
      factors?: Array<{
        key: string;
        dimension: string;
        points: number;
        reason: string;
      }>;
      explanation?: string;
    } | null;
    temperature?: { temperature?: string | null } | null;
  } | null;
  appointments?: Array<{ status?: string }> | null;
  consent_text?: string | null;
};

const DIMENSION_CAPS: Record<string, number> = {
  opportunity_size: 30,
  intent_timing: 25,
  retirement_need: 20,
  strategy_alignment: 15,
  engagement_quality: 10,
};

const DIMENSION_LABELS: Record<string, string> = {
  opportunity_size: "Opportunity size (assets)",
  intent_timing: "Intent / decision timing",
  retirement_need: "Retirement need",
  strategy_alignment: "Strategy alignment",
  engagement_quality: "Engagement / profile quality",
};

export function LeadScoreBreakdown({ lead }: { lead: LeadLike }) {
  const [open, setOpen] = useState(false);

  const computed = useMemo(() => {
    const answers = lead.assessment_answers ?? {};
    const appointmentRequested = Boolean(
      (lead.appointments ?? []).some(
        (a) => a.status === "confirmed" || a.status === "requested",
      ) || answers.preferred_next_step === "schedule_consultation",
    );
    return new RetirementOpportunityScoringService().score({
      answers,
      consent:
        Boolean(lead.consent) ||
        Boolean(lead.consent_text) ||
        Boolean(answers.consent),
      appointmentRequested,
      assessmentCompleted: Object.keys(answers).length >= 10,
      contactSubmitted: Boolean(answers.email || answers.phone),
    });
  }, [lead]);

  const opp = lead.qualification?.opportunity;
  const score =
    opp?.opportunity_score ?? computed.opportunity_score ?? lead.score ?? 0;
  const temp =
    lead.operational_temperature ??
    lead.qualification?.temperature?.temperature ??
    lead.temperature_key ??
    computed.classification;
  const version = opp?.score_version ?? computed.score_version;
  const factors = opp?.factors?.length ? opp.factors : computed.factors;
  const explanation = opp?.explanation ?? computed.explanation;

  const byDimension = useMemo(() => {
    const map = new Map<string, { earned: number; reasons: string[] }>();
    for (const key of Object.keys(DIMENSION_CAPS)) {
      map.set(key, { earned: 0, reasons: [] });
    }
    for (const f of factors) {
      const row = map.get(f.dimension) ?? { earned: 0, reasons: [] };
      row.earned += f.points;
      row.reasons.push(f.reason);
      map.set(f.dimension, row);
    }
    return [...map.entries()].map(([dimension, row]) => {
      const available = DIMENSION_CAPS[dimension] ?? 0;
      const earned = Math.min(available, row.earned);
      return {
        dimension,
        label: DIMENSION_LABELS[dimension] ?? dimension,
        earned,
        available,
        reasons: row.reasons,
        notAwarded:
          earned < available
            ? `${available - earned} of ${available} points not awarded from captured answers.`
            : null,
      };
    });
  }, [factors]);

  const answerCount = Object.keys(lead.assessment_answers ?? {}).length;
  const assessmentStatus =
    answerCount >= 20
      ? "Assessment substantially complete"
      : answerCount >= 10
        ? "Assessment in progress"
        : "Limited assessment answers captured";
  const apptStatuses = (lead.appointments ?? []).map((a) => a.status ?? "");
  const consultationStatus = apptStatuses.includes("confirmed")
    ? "Consultation confirmed"
    : apptStatuses.includes("requested")
      ? "Consultation requested"
      : lead.assessment_answers?.preferred_next_step === "schedule_consultation"
        ? "Consultation intent recorded"
        : lead.assessment_answers?.preferred_next_step === "callback" ||
            lead.assessment_answers?.next_step === "callback"
          ? "Callback requested"
          : "No consultation/callback on record";

  return (
    <section className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-3 text-left"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <div>
          <h2 className="text-lg font-bold text-[var(--altus-text)]">
            Lead Score Breakdown
          </h2>
          <p className="mt-1 text-sm text-[var(--altus-text-secondary)]">
            {score}/100 · {temp} · internal prioritization only
          </p>
        </div>
        <span className="text-sm font-semibold text-[var(--altus-blue)]">
          {open ? "Hide" : "Show"}
        </span>
      </button>

      {open ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm text-[var(--altus-text-secondary)]">
            {explanation}
          </p>
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <p>
              <span className="text-[var(--altus-text-secondary)]">
                Scoring version:{" "}
              </span>
              <span className="font-semibold">{version}</span>
            </p>
            <p>
              <span className="text-[var(--altus-text-secondary)]">
                Assessment:{" "}
              </span>
              <span className="font-semibold">{assessmentStatus}</span>
            </p>
            <p className="sm:col-span-2">
              <span className="text-[var(--altus-text-secondary)]">
                Consultation / callback:{" "}
              </span>
              <span className="font-semibold">{consultationStatus}</span>
            </p>
          </div>
          <ul className="space-y-3">
            {byDimension.map((row) => (
              <li
                key={row.dimension}
                className="rounded-[10px] border border-[var(--altus-border)] p-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-[var(--altus-text)]">
                    {row.label}
                  </p>
                  <p className="text-sm font-bold text-[var(--altus-text)]">
                    {row.earned}/{row.available}
                  </p>
                </div>
                {row.reasons.length ? (
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[var(--altus-text-secondary)]">
                    {row.reasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-[var(--altus-text-secondary)]">
                    No points awarded in this category from captured answers.
                  </p>
                )}
                {row.notAwarded ? (
                  <p className="mt-2 text-xs text-[var(--altus-text-secondary)]">
                    {row.notAwarded}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="text-xs text-[var(--altus-text-secondary)]">
            Lead scores are internal marketing prioritization indicators, not
            financial suitability determinations or personalized advice.
          </p>
        </div>
      ) : null}
    </section>
  );
}
