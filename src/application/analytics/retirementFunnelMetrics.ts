/**
 * First-party retirement assessment funnel metrics.
 * Excludes synthetic / test leads from genuine conversion rates.
 */

import { AssessmentSessionService } from "@/application/growth/AssessmentSessionService";
import {
  getSimStore,
  type SimLead,
} from "@/application/growth/simulationStore";
import { looksLikeTestInquiry } from "@/lib/acquisition/analytics";

export type RetirementFunnelMetrics = {
  assessment_visitors: number;
  assessment_starts: number;
  question_answered: number;
  question_abandonment_by_id: Record<string, number>;
  assessments_completed: number;
  consented_leads: number;
  appointment_requests: number;
  appointments_confirmed: number;
  conversion_rates: {
    start_to_complete: number | null;
    complete_to_lead: number | null;
    lead_to_appointment_request: number | null;
    request_to_confirmed: number | null;
  };
  acquisition_sources: Record<string, number>;
  excluded_test_leads: number;
};

function rate(n: number, d: number): number | null {
  if (!d) return null;
  return Math.round((n / d) * 1000) / 1000;
}

function isTestLead(lead: SimLead): boolean {
  if (
    looksLikeTestInquiry({ email: lead.email, lastName: lead.last_name })
  ) {
    return true;
  }
  const a = lead.assessment_answers ?? {};
  if (a.test_inquiry === "true" || a.exclude_from_conversion_reporting === "true") {
    return true;
  }
  return false;
}

export function buildRetirementFunnelMetrics(input?: {
  campaignId?: string;
}): RetirementFunnelMetrics {
  const store = getSimStore();
  const funnel = new AssessmentSessionService().funnelCounts(input?.campaignId);
  const events = store.assessment_funnel_events.filter(
    (e) => !input?.campaignId || e.campaign_id === input.campaignId,
  );

  const questionAnswered = events.filter((e) => e.type === "question_answered");
  const lastQuestionBySession = new Map<string, string>();
  for (const e of questionAnswered) {
    const qid = String(e.payload.question_id ?? "");
    if (qid) lastQuestionBySession.set(e.session_id, qid);
  }
  const completedSessions = new Set(
    events
      .filter((e) => e.type === "assessment_completed" || e.type === "contact_submitted")
      .map((e) => e.session_id),
  );
  const abandonedByQuestion: Record<string, number> = {};
  for (const [sessionId, qid] of lastQuestionBySession) {
    if (completedSessions.has(sessionId)) continue;
    abandonedByQuestion[qid] = (abandonedByQuestion[qid] ?? 0) + 1;
  }

  const leads = store.leads.filter(
    (l) => !input?.campaignId || l.campaign_id === input.campaignId,
  );
  const excluded = leads.filter(isTestLead);
  const genuine = leads.filter((l) => !isTestLead(l));

  const consented = genuine.filter((l) => l.consent === true);
  const apptRequests = genuine.filter(
    (l) =>
      (l.appointments?.length ?? 0) > 0 ||
      l.assessment_answers.appointment_requested === "true",
  ).length;
  const apptConfirmed = genuine.filter((l) =>
    (l.appointments ?? []).some(
      (a) =>
        a.status === "confirmed" ||
        a.status === "scheduled" ||
        a.status === "completed",
    ),
  ).length;
  const apptRequestsOnly = genuine.filter((l) =>
    (l.appointments ?? []).some((a) => a.status === "requested"),
  ).length;

  const sources: Record<string, number> = {};
  for (const lead of genuine) {
    const key =
      lead.attribution?.utm_source ||
      lead.attribution?.source ||
      lead.ownership?.source ||
      "direct";
    sources[key] = (sources[key] ?? 0) + 1;
  }

  const starts = funnel.assessment_starts;
  const completed = funnel.assessment_completed || funnel.contact_captured;

  return {
    assessment_visitors: funnel.campaign_clicks,
    assessment_starts: starts,
    question_answered: questionAnswered.length,
    question_abandonment_by_id: abandonedByQuestion,
    assessments_completed: completed,
    consented_leads: consented.length,
    appointment_requests: Math.max(apptRequests, apptRequestsOnly),
    appointments_confirmed: apptConfirmed,
    conversion_rates: {
      start_to_complete: rate(completed, starts),
      complete_to_lead: rate(consented.length, Math.max(completed, 1)),
      lead_to_appointment_request: rate(apptRequests, consented.length),
      request_to_confirmed: rate(apptConfirmed, apptRequests),
    },
    acquisition_sources: sources,
    excluded_test_leads: excluded.length,
  };
}
