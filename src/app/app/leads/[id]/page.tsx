"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { SimLead } from "@/application/growth/simulationStore";
import type { LeadEvent } from "@/domain/types";
import { actionLabel } from "@/application/intelligence/lifecycle";
import { PIPELINE_STAGES, type PipelineStage } from "@/domain/types/lead-intelligence";
import { AGENT_CRM_OUTCOMES } from "@/domain/types/retirement-crm";
import { buildPreCallBrief } from "@/application/crm/preCallBrief";
import {
  NextBestActionService,
  SpeedToLeadService,
} from "@/application/crm/SpeedToLeadService";
import { CallOutcomePanel } from "@/components/crm/CallOutcomePanel";
import { CallLeadAction } from "@/components/crm/CallLeadAction";
import {
  classifyCallActivity,
  normalizePhoneForTel,
  PHASE1_CALL_ATTEMPTED,
  PHASE1_CALL_OUTCOMES,
} from "@/domain/crm/phase1Calling";

const FOLLOW_UP_RESULTS = [
  ...PHASE1_CALL_OUTCOMES,
  "Text",
  "Email",
] as const;

export default function LeadDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [lead, setLead] = useState<SimLead | null>(null);
  const [events, setEvents] = useState<LeadEvent[]>([]);
  const [campaignName, setCampaignName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [note, setNote] = useState("");
  const [callbackAt, setCallbackAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [followUpOpen, setFollowUpOpen] = useState(false);
  const [callOutcomeOpen, setCallOutcomeOpen] = useState(false);
  const [followResult, setFollowResult] = useState<string>("Connected");
  const [followNote, setFollowNote] = useState("");
  const [assessmentOpen, setAssessmentOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [leadId, setLeadId] = useState<string | null>(null);

  async function load(id: string) {
    setLoadError(null);
    try {
      const res = await fetch("/api/leads/" + id, { cache: "no-store" });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setLead(null);
        setLoadError(
          typeof body.error === "string"
            ? body.error
            : `Unable to load lead (${res.status})`,
        );
        return;
      }
      const detail = await res.json();
      const next = (detail.lead ?? null) as SimLead | null;
      if (!next?.id) {
        setLead(null);
        setLoadError("Lead payload missing");
        return;
      }
      // Normalize sparse durable rows so render never crashes.
      setLead({
        ...next,
        state: next.state || String((next as { territory?: string }).territory || ""),
        assessment_answers:
          next.assessment_answers && typeof next.assessment_answers === "object"
            ? next.assessment_answers
            : {},
        attribution: next.attribution,
        contact_attempts: Array.isArray(next.contact_attempts)
          ? next.contact_attempts
          : [],
        crm_notes: Array.isArray(next.crm_notes) ? next.crm_notes : [],
        follow_ups: Array.isArray(next.follow_ups) ? next.follow_ups : [],
        pipeline_stage: next.pipeline_stage ?? "NEW",
      });
      setEvents(Array.isArray(detail.events) ? detail.events : []);
      setCampaignName(detail.campaignName ?? "");
      setOrgName(detail.organizationName ?? "");
    } catch (err) {
      setLead(null);
      setLoadError(
        err instanceof Error ? err.message : "Unable to load lead",
      );
    }
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const resolved = await params;
        const id = resolved?.id;
        if (!id || cancelled) return;
        setLeadId(id);
        await load(id);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : "Unable to resolve lead id",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [params]);

  useEffect(() => {
    if (!leadId || !lead?.id) return;
    if (lead.sla?.first_viewed_at) return;
    void fetch(`/api/leads/${lead.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "viewed" }),
    }).then(async (res) => {
      if (!res.ok) return;
      // Avoid reload loops on durable leads — GET already stamps first_viewed_at.
      setLead((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          sla: {
            lead_created_at: prev.sla?.lead_created_at ?? prev.created_at,
            ...(prev.sla ?? {}),
            first_viewed_at:
              prev.sla?.first_viewed_at ?? new Date().toISOString(),
          },
        } as SimLead;
      });
    });
  }, [leadId, lead?.id, lead?.sla?.first_viewed_at]);

  async function crm(action: string, extra: Record<string, unknown> = {}) {
    if (!lead) return;
    setBusy(true);
    try {
      const res = await fetch("/api/crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, lead_id: lead.id, ...extra }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setLoadError(
          typeof body.error === "string"
            ? body.error
            : `CRM action failed (${res.status})`,
        );
        return;
      }
      await load(lead.id);
    } finally {
      setBusy(false);
    }
  }

  if (loadError && !lead) {
    return (
      <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-900">
        {loadError}
      </p>
    );
  }

  if (!lead) {
    return <p className="text-sm text-[var(--altus-text-secondary)]">Loading lead…</p>;
  }

  const q = lead.qualification;
  const intel = lead.intelligence;
  const safeLead = {
    ...lead,
    state: lead.state || "",
    assessment_answers: lead.assessment_answers ?? {},
  };
  let brief = "";
  let nba = {
    action: "CALL_NOW",
    headline: "Call this lead",
    reasons: [] as string[],
  };
  let speedLabel = "—";
  try {
    brief = buildPreCallBrief(safeLead);
    nba = new NextBestActionService().recommend(lead);
    speedLabel = new SpeedToLeadService().formatCountdown(lead);
  } catch {
    brief = buildPreCallBrief(safeLead);
  }
  const temp =
    lead.operational_temperature ??
    q?.temperature?.temperature ??
    lead.temperature_key ??
    "—";
  const score =
    q?.opportunity?.opportunity_score ??
    lead.aging?.original_score ??
    lead.score ??
    "—";

  return (
    <div className="space-y-5 pb-24 sm:pb-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/app/leads" className="text-sm font-semibold text-[var(--altus-blue)]">
            ← Lead Command Center
          </Link>
          <div className="mt-2 flex flex-wrap gap-2">
            <Badge>{temp}</Badge>
            <Badge>{score} Opportunity Score</Badge>
            <Badge>
              {q?.asset?.repositionable_asset_band ??
                lead.assessment_answers?.repositionable_assets ??
                "Assets —"}
            </Badge>
            <Badge>
              {lead.assessment_answers?.decision_timeline ?? "Timeline —"}
            </Badge>
            {lead.recycled ? <Badge>RECYCLED LEAD</Badge> : null}
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            {lead.first_name} {lead.last_name}
          </h1>
          <p className="text-sm text-[var(--altus-text-secondary)]">
            {lead.state} · {lead.phone} · {lead.email}
          </p>
          <p className="mt-1 text-xs font-semibold text-[var(--altus-text-secondary)]">
            {speedLabel}
          </p>
        </div>
      </div>

      <CallLeadAction
        phone={lead.phone}
        disabled={busy}
        onDialAttempt={() => {
          void crm("contact_attempt", {
            channel: "call",
            result: PHASE1_CALL_ATTEMPTED,
            confirmation: "attempted",
          });
        }}
        onRecordOutcome={() => setCallOutcomeOpen(true)}
      />

      {/* Secondary quick actions */}
      <div className="sticky top-0 z-10 -mx-4 flex gap-2 overflow-x-auto border-b border-[var(--altus-border)] bg-[var(--altus-bg,#f6f8fb)] px-4 py-2 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0">
        {normalizePhoneForTel(lead.phone).telHref ? (
          <Action
            disabled={busy}
            href={normalizePhoneForTel(lead.phone).telHref!}
            onClick={() => {
              void crm("contact_attempt", {
                channel: "call",
                result: PHASE1_CALL_ATTEMPTED,
                confirmation: "attempted",
              });
              setCallOutcomeOpen(true);
            }}
            label="Call Lead"
          />
        ) : (
          <button
            type="button"
            disabled
            className="shrink-0 rounded-md border border-[var(--altus-border)] bg-white px-3 py-2 text-xs font-semibold opacity-50"
          >
            Call unavailable
          </button>
        )}
        <Action
          disabled={busy}
          href={`sms:${normalizePhoneForTel(lead.phone).e164ish || lead.phone}`}
          onClick={() =>
            void crm("contact_attempt", {
              channel: "sms",
              result: "Text",
              confirmation: "attempted",
            })
          }
          label="Text"
        />
        <Action
          disabled={busy}
          href={`mailto:${lead.email}`}
          onClick={() =>
            void crm("contact_attempt", {
              channel: "email",
              result: "Email",
              confirmation: "attempted",
            })
          }
          label="Email"
        />
        <button
          type="button"
          disabled={busy}
          className="shrink-0 rounded-md border border-[var(--altus-border)] bg-white px-3 py-2 text-xs font-semibold"
          onClick={() => setFollowUpOpen(true)}
        >
          Schedule
        </button>
        <button
          type="button"
          disabled={busy}
          className="shrink-0 rounded-md border border-[var(--altus-border)] bg-white px-3 py-2 text-xs font-semibold"
          onClick={() => {
            const body = window.prompt("Add note");
            if (body) void crm("add_note", { body });
          }}
        >
          Add Note
        </button>
      </div>
      <p className="text-[11px] text-[var(--altus-text-secondary)]">
        Text / Email open your device apps as attempts only. Call outcomes must
        be confirmed after you dial.
      </p>

      <section className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]">
        <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--altus-text-secondary)]">
          Next best action
        </p>
        <p className="mt-2 text-xl font-bold text-[var(--altus-text)]">
          {nba.headline}
        </p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-[var(--altus-text-secondary)]">
          {nba.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <button
          type="button"
          className="mt-4 min-h-11 rounded-md bg-[var(--altus-blue)] px-4 py-2 text-sm font-semibold text-white"
          onClick={() => setFollowUpOpen(true)}
        >
          Start Follow-Up
        </button>
      </section>

      {lead.routing_attention ? (
        <section className="rounded-[12px] border border-amber-300 bg-amber-50 p-4">
          <p className="text-[11px] font-bold uppercase text-amber-900">
            Routing attention required
          </p>
          <p className="mt-1 text-sm text-amber-950">{lead.routing_attention}</p>
          <p className="mt-2 text-xs">
            Assign manually via CRM ownership or setter handoff.
          </p>
        </section>
      ) : null}

      <CallOutcomePanel
        open={callOutcomeOpen}
        busy={busy}
        phone={lead.phone}
        onClose={() => setCallOutcomeOpen(false)}
        onSave={async ({ result, note, callbackAt, pipelineStage }) => {
          await crm("contact_attempt", {
            channel: "call",
            result,
            confirmation: "confirmed",
          });
          if (note) await crm("add_note", { body: note });
          if (callbackAt || result === "Follow-Up Required") {
            await crm("create_follow_up", {
              type: "Callback",
              title: `Follow-up ${lead.first_name}`,
              due_at: callbackAt
                ? new Date(callbackAt).toISOString()
                : new Date(Date.now() + 3600_000).toISOString(),
              body: note || null,
            });
          }
          if (pipelineStage) {
            await crm("set_stage", {
              stage: pipelineStage as PipelineStage,
            });
          }
          setCallOutcomeOpen(false);
        }}
      />

      {followUpOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Follow-up panel"
        >
          <div className="w-full max-w-md rounded-t-[16px] bg-white p-5 shadow-xl sm:rounded-[16px]">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Quick follow-up</h2>
              <button
                type="button"
                className="min-h-11 px-2 text-sm font-semibold"
                onClick={() => setFollowUpOpen(false)}
              >
                Close
              </button>
            </div>
            <label className="mt-3 block text-sm font-semibold">
              Disposition
              <select
                className="mt-1 min-h-11 w-full rounded border px-2"
                value={followResult}
                onChange={(e) => setFollowResult(e.target.value)}
              >
                {FOLLOW_UP_RESULTS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-sm font-semibold">
              Note
              <textarea
                className="mt-1 w-full rounded border px-2 py-2 text-sm"
                rows={3}
                value={followNote}
                onChange={(e) => setFollowNote(e.target.value)}
              />
            </label>
            <label className="mt-3 block text-sm font-semibold">
              Next follow-up
              <input
                type="datetime-local"
                className="mt-1 min-h-11 w-full rounded border px-2"
                value={callbackAt}
                onChange={(e) => setCallbackAt(e.target.value)}
              />
            </label>
            <button
              type="button"
              disabled={busy}
              className="mt-4 min-h-11 w-full rounded-md bg-[var(--altus-blue)] text-sm font-semibold text-white"
              onClick={async () => {
                const channel =
                  followResult === "Email"
                    ? "email"
                    : followResult === "Text"
                      ? "sms"
                      : "call";
                await crm("contact_attempt", {
                  channel,
                  result: followResult,
                });
                if (followNote) await crm("add_note", { body: followNote });
                if (callbackAt) {
                  await crm("create_follow_up", {
                    type: "Callback",
                    title: `Follow-up ${lead.first_name}`,
                    due_at: new Date(callbackAt).toISOString(),
                    body: followNote || null,
                  });
                }
                setFollowUpOpen(false);
                setFollowNote("");
              }}
            >
              Save
            </button>
          </div>
        </div>
      ) : null}

      {(() => {
        const days = lead.days_since_meaningful_interaction ??
          Math.floor(
            (Date.now() -
              new Date(
                lead.last_meaningful_interaction_at ?? lead.created_at,
              ).getTime()) /
              (24 * 60 * 60 * 1000),
          );
        const recycleAfter = 45;
        const remaining = Math.max(0, recycleAfter - days);
        const atRisk =
          (lead.operational_temperature === "COLD" || days >= 30) &&
          !lead.recycled &&
          lead.inventory_status !== "MARKETPLACE";
        if (!atRisk) return null;
        return (
          <section className="rounded-[12px] border border-amber-300 bg-amber-50 p-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-amber-900">
              Lead at risk of recycling
            </p>
            <p className="mt-2 text-sm text-amber-950">
              No prospect interaction for {days} days. {remaining} days remaining
              before this lead becomes eligible for release.
            </p>
            <p className="mt-1 text-xs text-amber-800">
              Opening this record does not reset the inactivity clock — only
              meaningful prospect interaction does.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {normalizePhoneForTel(lead.phone).telHref ? (
                <a
                  href={normalizePhoneForTel(lead.phone).telHref!}
                  className="rounded-md border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950"
                  onClick={() => {
                    void crm("contact_attempt", {
                      channel: "call",
                      result: PHASE1_CALL_ATTEMPTED,
                      confirmation: "attempted",
                    });
                    setCallOutcomeOpen(true);
                  }}
                >
                  Call Lead
                </a>
              ) : null}
              <button
                type="button"
                className="rounded-md border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950"
                onClick={() =>
                  void crm("create_follow_up", {
                    type: "Callback",
                    title: `Follow-up ${lead.first_name}`,
                    due_at: new Date(Date.now() + 3600000).toISOString(),
                  })
                }
              >
                Schedule Follow-Up
              </button>
              <a
                href="#temperature-history"
                className="rounded-md border border-amber-400 bg-white px-3 py-1.5 text-xs font-semibold text-amber-950"
              >
                View History
              </a>
            </div>
          </section>
        );
      })()}

      {lead.recycled ? (
        <section className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--altus-text-secondary)]">
            Recycled lead
          </p>
          <p className="mt-1 text-sm text-[var(--altus-text)]">
            This is not a fresh lead. Original Opportunity Score{" "}
            {lead.aging?.original_score ?? lead.score} is preserved. Current
            temperature: {lead.operational_temperature ?? lead.temperature_key}.
          </p>
          {lead.reengagement_plan ? (
            <div className="mt-3">
              <p className="text-xs font-semibold uppercase text-[var(--altus-text-secondary)]">
                Re-engagement plan (recommendations only)
              </p>
              <ul className="mt-1 list-disc pl-5 text-sm">
                {lead.reengagement_plan.suggested_actions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-[var(--altus-text-secondary)]">
                {lead.reengagement_plan.note}
              </p>
            </div>
          ) : null}
        </section>
      ) : null}

      {(lead.temperature_snapshots?.length ?? 0) > 0 ? (
        <section
          id="temperature-history"
          className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4"
        >
          <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--altus-text-secondary)]">
            Temperature history
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {[...(lead.temperature_snapshots ?? [])]
              .slice()
              .reverse()
              .map((s) => (
                <li key={s.id} className="border-b border-[var(--altus-border)] pb-2">
                  <span className="font-semibold">{s.temperature}</span>
                  {" · "}
                  {new Date(s.calculated_at).toLocaleDateString()}
                  <div className="text-xs text-[var(--altus-text-secondary)]">
                    {s.reason} ({s.trigger})
                  </div>
                </li>
              ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-[12px] border border-[var(--altus-border)] bg-[linear-gradient(145deg,#004C91,#0074C8)] p-4 text-white">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-white/80">
          PRE-CALL BRIEF
        </p>
        <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-relaxed">{brief}</pre>
      </section>

      <section className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4">
        <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--altus-text-secondary)]">
          Retirement assessment
        </p>
        <p className="mt-1 text-xs text-[var(--altus-text-secondary)]">
          Definition{" "}
          {lead.assessment_answers.assessment_definition_id ??
            lead.assessment_answers.quiz_version ??
            "—"}{" "}
          · version {lead.assessment_answers.quiz_version ?? "—"}
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
            Next step: {lead.assessment_answers.next_step ?? "—"}
          </span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 font-semibold text-slate-700">
            Distribution: {lead.distribution_status ?? "unassigned"}
          </span>
          {(typeof lead.assessment_answers.tags === "string"
            ? (() => {
                try {
                  const parsed = JSON.parse(lead.assessment_answers.tags);
                  return Array.isArray(parsed) ? parsed : [];
                } catch {
                  return lead.assessment_answers.tags.split(",");
                }
              })()
            : []
          ).map((tag: string) => (
            <span
              key={tag}
              className="rounded-full border border-slate-200 px-2.5 py-1 text-slate-600"
            >
              {String(tag).trim()}
            </span>
          ))}
        </div>
        <div className="mt-4 space-y-4 text-sm">
          <AssessmentGroup title="Personal profile">
            <Row
              label="State"
              value={
                lead.state ||
                lead.assessment_answers.state ||
                lead.assessment_answers.state_of_residence ||
                "—"
              }
            />
            <Row
              label="Age range"
              value={
                lead.assessment_answers.age_range ??
                lead.assessment_answers.age_band ??
                "—"
              }
            />
            <Row label="Employment" value={lead.assessment_answers.employment ?? "—"} />
            <Row
              label="Retirement timeline"
              value={
                lead.assessment_answers.retirement_timing ??
                lead.assessment_answers.retirement_timeline ??
                "—"
              }
            />
            <Row
              label="Marital status"
              value={lead.assessment_answers.marital_status ?? "—"}
            />
          </AssessmentGroup>
          <AssessmentGroup title="Financial profile">
            <Row
              label="Investable / retirement assets"
              value={lead.assessment_answers.total_retirement_assets ?? "—"}
            />
            <Row
              label="Repositionable assets"
              value={lead.assessment_answers.repositionable_assets ?? "—"}
            />
            <Row
              label="Employer-held assets"
              value={lead.assessment_answers.employer_assets ?? "—"}
            />
            <Row
              label="Existing annuity"
              value={lead.assessment_answers.existing_annuity ?? "—"}
            />
            <Row
              label="Liquidity timeline"
              value={lead.assessment_answers.liquidity_timeline ?? "—"}
            />
          </AssessmentGroup>
          <AssessmentGroup title="Asset locations">
            <Row
              label="Locations"
              value={
                lead.assessment_answers.asset_location?.replace(/\|/g, ", ") ?? "—"
              }
            />
          </AssessmentGroup>
          <AssessmentGroup title="Retirement objectives">
            <Row
              label="Primary objective"
              value={
                lead.assessment_answers.primary_objective ??
                lead.assessment_answers.primary_financial_goal ??
                lead.assessment_answers.customer_interest ??
                "—"
              }
            />
            <Row
              label="Income start"
              value={lead.assessment_answers.income_start ?? "—"}
            />
            <Row
              label="Desired monthly income"
              value={lead.assessment_answers.desired_monthly_income ?? "—"}
            />
            <Row
              label="Lifetime income importance"
              value={lead.assessment_answers.lifetime_income_importance ?? "—"}
            />
            <Row
              label="Existing guaranteed income"
              value={lead.assessment_answers.existing_guaranteed_income ?? "—"}
            />
          </AssessmentGroup>
          <AssessmentGroup title="Risk & growth preferences">
            <Row
              label="Principal protection"
              value={lead.assessment_answers.principal_protection ?? "—"}
            />
            <Row
              label="Growth participation"
              value={lead.assessment_answers.growth_participation ?? "—"}
            />
            <Row
              label="Market drop concern"
              value={lead.assessment_answers.market_drop_concern ?? "—"}
            />
            <Row
              label="Risk / growth preference"
              value={lead.assessment_answers.risk_growth_preference ?? "—"}
            />
          </AssessmentGroup>
          <AssessmentGroup title="Financial priorities (1–10)">
            <Row
              label="Inflation concern"
              value={lead.assessment_answers.inflation_concern ?? "—"}
            />
            <Row
              label="Liquidity importance"
              value={lead.assessment_answers.liquidity_importance ?? "—"}
            />
            <Row
              label="Legacy importance"
              value={lead.assessment_answers.legacy_importance ?? "—"}
            />
          </AssessmentGroup>
          <AssessmentGroup title="Contact & consent">
            <Row
              label="Preferred contact"
              value={
                lead.preferred_contact ??
                lead.assessment_answers.preferred_contact_method ??
                "—"
              }
            />
            <Row
              label="Base consent recorded"
              value={lead.consent ? "Yes" : "No"}
            />
            <Row
              label="Marketing consent"
              value={
                lead.assessment_answers.consent_marketing === "true" ||
                lead.assessment_answers.consentMarketing === "true"
                  ? "Yes"
                  : lead.assessment_answers.consent_marketing === "false" ||
                      lead.assessment_answers.consentMarketing === "false"
                    ? "No"
                    : "—"
              }
            />
            <Row
              label="Matching / share consent"
              value={
                lead.assessment_answers.consent_matching_share === "true" ||
                lead.assessment_answers.consentMatchingShare === "true"
                  ? "Yes"
                  : "—"
              }
            />
          </AssessmentGroup>
          <AssessmentGroup title="Marketing attribution">
            <Row
              label="Source"
              value={
                lead.attribution?.utm_source ??
                lead.ownership?.source ??
                lead.attribution?.source ??
                "—"
              }
            />
            <Row
              label="Medium"
              value={lead.attribution?.utm_medium ?? "—"}
            />
            <Row
              label="Campaign"
              value={lead.attribution?.utm_campaign ?? "—"}
            />
          </AssessmentGroup>
        </div>
        <button
          type="button"
          className="mt-3 text-sm font-semibold text-[var(--altus-blue)]"
          onClick={() => setAssessmentOpen((o) => !o)}
        >
          {assessmentOpen ? "Hide" : "View"} raw assessment keys
        </button>
        {assessmentOpen ? (
          <div className="mt-3 space-y-2 border-t border-[var(--altus-border)] pt-3 text-sm">
            {Object.entries(lead.assessment_answers).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2">
                <span className="text-[var(--altus-text-secondary)]">{k}</span>
                <span className="font-semibold text-right">{String(v)}</span>
              </div>
            ))}
            <p className="text-xs text-[var(--altus-text-secondary)]">
              Self-reported unless setter verification status says otherwise.
              Scoring is operational prioritization only — not underwriting or
              product suitability.
            </p>
          </div>
        ) : null}
      </section>

      <section className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]">
        <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--altus-text-secondary)]">
          Lead context · call workspace
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          <Row
            label="Contact"
            value={`${lead.first_name} ${lead.last_name} · ${normalizePhoneForTel(lead.phone).display}`}
          />
          <Row label="Email" value={lead.email || "—"} />
          <Row label="Pipeline" value={lead.pipeline_stage ?? "NEW"} />
          <Row
            label="Source"
            value={
              lead.ownership?.source ??
              lead.attribution?.source ??
              lead.attribution?.utm_source ??
              "—"
            }
          />
          <div className="sm:col-span-2">
            Campaign:{" "}
            {lead.campaign_id ? (
              <Link
                href={`/app/campaigns/${lead.campaign_id}`}
                className="font-semibold text-[var(--altus-blue)]"
              >
                {campaignName || lead.campaign_id.slice(0, 8)}
              </Link>
            ) : (
              <span className="font-semibold">{campaignName || "—"}</span>
            )}
          </div>
          <Row
            label="Channel"
            value={
              lead.attribution?.ad_provider ?? lead.attribution?.source ?? "—"
            }
          />
          <Row
            label="Creative"
            value={
              lead.attribution?.creative_id ??
              lead.attribution?.utm_content ??
              "—"
            }
          />
          <Row
            label="First touch"
            value={lead.attribution?.captured_at ?? lead.created_at}
          />
          <Row label="Organization" value={orgName || "—"} />
          {lead.assignment_reason ? (
            <Row label="Assigned because" value={lead.assignment_reason} />
          ) : null}
        </div>
        <div className="mt-4 border-t border-[var(--altus-border)] pt-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--altus-text-secondary)]">
            Call history
          </p>
          {(lead.contact_attempts ?? []).filter((c) => c.channel === "call")
            .length === 0 ? (
            <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
              No call attempts yet
            </p>
          ) : (
            <ul className="mt-2 space-y-2">
              {(lead.contact_attempts ?? [])
                .filter((c) => c.channel === "call")
                .slice()
                .reverse()
                .map((c) => {
                  const classified = classifyCallActivity(c.result);
                  const confirmation =
                    c.confirmation ?? classified.confirmation;
                  return (
                    <li
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <span className="font-semibold">
                        {classified.label}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          confirmation === "confirmed"
                            ? "bg-emerald-50 text-emerald-900"
                            : "bg-amber-50 text-amber-900"
                        }`}
                      >
                        {confirmation === "confirmed"
                          ? "Confirmed"
                          : "Attempted"}
                      </span>
                      <span className="w-full text-[10px] text-[var(--altus-text-secondary)]">
                        {new Date(c.created_at).toLocaleString()}
                      </span>
                    </li>
                  );
                })}
            </ul>
          )}
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card title="Opportunity">
          <Row label="Score" value={`${q?.opportunity?.opportunity_score ?? lead.score}`} />
          <Row label="Grade" value={q?.lead_grade ?? intel?.quality_grade ?? "—"} />
          <Row label="Temperature" value={`${temp}`} />
          <Row label="Asset tier" value={q?.asset?.commercial_tier ?? "—"} />
          <Row label="Assets" value={q?.asset?.repositionable_asset_band ?? "—"} />
          <Row
            label="Asset status"
            value={
              q?.asset?.verification_status === "SETTER_CONFIRMED"
                ? "Setter Confirmed"
                : "Self Reported"
            }
          />
        </Card>
        <Card title="Ownership">
          <Row label="Owner" value={lead.ownership?.owner_label ?? lead.assigned_agent_label ?? "—"} />
          <Row label="Organization" value={orgName || lead.ownership?.organization_id?.slice(0, 8) || "—"} />
          <Row
            label="Assigned"
            value={
              lead.ownership?.assigned_at
                ? new Date(lead.ownership.assigned_at).toLocaleDateString()
                : "—"
            }
          />
          <Row
            label="Expires"
            value={
              lead.ownership?.ownership_expires_at
                ? new Date(lead.ownership.ownership_expires_at).toLocaleDateString()
                : "—"
            }
          />
          <Row
            label="Period"
            value={lead.ownership ? `${lead.ownership.period_days} days` : "—"}
          />
          <Row
            label="Days remaining"
            value={
              lead.ownership?.ownership_expires_at
                ? `${Math.ceil(
                    (new Date(lead.ownership.ownership_expires_at).getTime() -
                      Date.now()) /
                      (24 * 60 * 60 * 1000),
                  )} Days Remaining`
                : "—"
            }
          />
          <Row label="Source" value={lead.ownership?.source ?? lead.attribution?.source ?? "—"} />
          {lead.aging ? (
            <>
              <Row
                label="Original score"
                value={String(lead.aging.original_score)}
              />
              <Row
                label="Current score"
                value={String(lead.aging.current_score)}
              />
              <Row
                label="Original temp"
                value={lead.aging.original_temperature}
              />
              <Row
                label="Current temp"
                value={lead.aging.current_temperature}
              />
            </>
          ) : null}
          <div className="pt-2">
            <button
              type="button"
              disabled={busy}
              className="rounded-md border border-[var(--altus-border)] px-2 py-1 text-xs font-semibold"
              onClick={() =>
                void fetch("/api/marketplace", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    action: "extend",
                    lead_id: lead.id,
                    days: 7,
                    reason: "Agent-requested eligible extension",
                  }),
                }).then(() => void load(lead.id))
              }
            >
              Request 7-day extension
            </button>
          </div>
        </Card>
        <Card title="Campaign">
          <Row label="Campaign" value={campaignName || "—"} />
          <Row
            label="Source"
            value={lead.attribution?.ad_provider ?? lead.attribution?.source ?? "—"}
          />
          <Row label="UTM" value={lead.attribution?.utm_source ?? "—"} />
          <Row label="External" value={lead.attribution?.external_campaign_id ?? "—"} />
        </Card>
        <Card title="Status">
          <label className="block text-xs text-[var(--altus-text-secondary)]">
            Pipeline stage
            <select
              className="mt-1 w-full rounded-md border border-[var(--altus-border)] px-2 py-2 text-sm text-[var(--altus-text)]"
              value={lead.pipeline_stage ?? "NEW"}
              disabled={busy}
              onChange={(e) =>
                void crm("set_stage", { stage: e.target.value as PipelineStage })
              }
            >
              {PIPELINE_STAGES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <Row label="Outcome" value={lead.outcome ?? "—"} />
          <Row label="SLA" value={lead.sla?.sla_status ?? "—"} />
          <Row
            label="Setter"
            value={lead.setter_verification?.disposition ?? "—"}
          />
        </Card>
      </div>

      <section className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]">
        <h2 className="text-lg font-bold">Quick actions</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <textarea
              className="min-h-[80px] w-full rounded-md border border-[var(--altus-border)] px-3 py-2 text-sm"
              placeholder="Add note…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <button
              type="button"
              disabled={busy || !note.trim()}
              className="mt-2 rounded-md bg-[var(--altus-blue)] px-3 py-2 text-xs font-semibold text-white"
              onClick={() => {
                void crm("add_note", { body: note }).then(() => setNote(""));
              }}
            >
              Add Note
            </button>
          </div>
          <div className="space-y-2">
            <input
              type="datetime-local"
              className="w-full rounded-md border border-[var(--altus-border)] px-3 py-2 text-sm"
              value={callbackAt}
              onChange={(e) => setCallbackAt(e.target.value)}
            />
            <button
              type="button"
              disabled={busy}
              className="rounded-md border border-[var(--altus-border)] px-3 py-2 text-xs font-semibold"
              onClick={() =>
                void crm("create_follow_up", {
                  type: "Task",
                  title: `Follow up ${lead.first_name}`,
                  due_at: callbackAt
                    ? new Date(callbackAt).toISOString()
                    : new Date(Date.now() + 86400000).toISOString(),
                })
              }
            >
              Create Task
            </button>
            <button
              type="button"
              disabled={busy}
              className="ml-2 rounded-md border border-[var(--altus-border)] px-3 py-2 text-xs font-semibold"
              onClick={() =>
                void crm("create_follow_up", {
                  type: "Appointment",
                  title: `Appointment ${lead.first_name}`,
                  due_at: callbackAt
                    ? new Date(callbackAt).toISOString()
                    : new Date(Date.now() + 86400000).toISOString(),
                })
              }
            >
              Schedule
            </button>
          </div>
        </div>
      </section>

      <section className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]">
        <h2 className="text-lg font-bold">Outcome</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {AGENT_CRM_OUTCOMES.map((outcome) => (
            <button
              key={outcome}
              type="button"
              disabled={busy}
              onClick={() => void crm("outcome", { outcome })}
              className="rounded-md border border-[var(--altus-border)] px-3 py-2 text-xs font-semibold"
            >
              {outcome}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]">
        <h2 className="text-lg font-bold">24-point profile</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {Object.entries(lead.assessment_answers).map(([k, v]) => (
            <div key={k} className="text-sm">
              <span className="font-semibold">{k.replaceAll("_", " ")}:</span> {v}
            </div>
          ))}
        </div>
        {q?.completeness ? (
          <p className="mt-3 text-xs text-[var(--altus-text-secondary)]">
            Profile {q.completeness.answered_core_questions}/
            {q.completeness.applicable_questions} applicable (
            {q.completeness.profile_completion_percentage}%)
          </p>
        ) : null}
      </section>

      <div className="grid gap-3 lg:grid-cols-3">
        <Card title="Notes">
          {(lead.crm_notes ?? []).length === 0 ? (
            <p className="text-sm text-[var(--altus-text-secondary)]">No notes yet</p>
          ) : (
            (lead.crm_notes ?? []).map((n) => (
              <div key={n.id} className="border-b border-[var(--altus-border)] py-2 text-sm">
                {n.body}
                <div className="text-[10px] text-[var(--altus-text-secondary)]">
                  {new Date(n.created_at).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </Card>
        <Card title="Tasks / Follow-ups">
          {(lead.follow_ups ?? []).filter((f) => f.type !== "Note").length === 0 ? (
            <p className="text-sm text-[var(--altus-text-secondary)]">None</p>
          ) : (
            (lead.follow_ups ?? [])
              .filter((f) => f.type !== "Note")
              .map((f) => (
                <div key={f.id} className="border-b border-[var(--altus-border)] py-2 text-sm">
                  <div className="font-semibold">
                    {f.type}: {f.title}
                  </div>
                  <div className="text-[10px] text-[var(--altus-text-secondary)]">
                    {f.status} · {f.due_at ? new Date(f.due_at).toLocaleString() : "—"}
                  </div>
                </div>
              ))
          )}
        </Card>
        <Card title="Contact attempts">
          {(lead.contact_attempts ?? []).length === 0 ? (
            <p className="text-sm text-[var(--altus-text-secondary)]">None</p>
          ) : (
            (lead.contact_attempts ?? []).map((c) => {
              const classified =
                c.channel === "call"
                  ? classifyCallActivity(c.result)
                  : {
                      confirmation: c.confirmation ?? "attempted",
                      label: c.result ?? c.channel,
                    };
              const confirmation = c.confirmation ?? classified.confirmation;
              return (
                <div
                  key={c.id}
                  className="border-b border-[var(--altus-border)] py-2 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold capitalize">
                      {c.channel}: {classified.label}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-[var(--altus-text-secondary)]">
                      {confirmation}
                    </span>
                  </div>
                  <div className="text-[10px] text-[var(--altus-text-secondary)]">
                    {new Date(c.created_at).toLocaleString()}
                  </div>
                </div>
              );
            })
          )}
        </Card>
      </div>

      {(lead.appointments ?? []).length > 0 ? (
        <Card title="Appointment">
          {lead.appointments!.map((a) => (
            <div key={a.id} className="text-sm">
              {new Date(a.scheduled_at).toLocaleString()} · {a.agent_name} ·{" "}
              {a.preferred_contact_method} · {a.status}
            </div>
          ))}
        </Card>
      ) : null}

      {intel?.explanation ? (
        <Card title="Why this lead matters">
          <p className="text-sm text-[var(--altus-text-secondary)]">{intel.explanation}</p>
          <p className="mt-2 text-sm font-semibold text-[var(--altus-blue)]">
            Recommended: {actionLabel(intel.recommended_action)}
          </p>
        </Card>
      ) : null}

      <Card title="Timeline">
        <ul className="space-y-2 text-sm">
          {events.map((e) => (
            <li key={e.id} className="flex gap-3 border-b border-[var(--altus-border)] pb-2">
              <span className="w-40 shrink-0 text-xs text-[var(--altus-text-secondary)]">
                {new Date(e.occurred_at).toLocaleString()}
              </span>
              <span className="font-semibold">{e.event_type}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-[var(--altus-soft)] px-2 py-0.5 text-[10px] font-bold uppercase text-[var(--altus-blue)]">
      {children}
    </span>
  );
}

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]">
      <h2 className="text-sm font-bold">{title}</h2>
      <div className="mt-2 space-y-1">{children}</div>
    </section>
  );
}

function AssessmentGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-[var(--altus-border)]/80 bg-[var(--altus-soft)]/40 p-3">
      <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--altus-text-secondary)]">
        {title}
      </p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">{children}</div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2 text-sm">
      <span className="text-[var(--altus-text-secondary)]">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}

function Action({
  label,
  href,
  onClick,
  disabled,
}: {
  label: string;
  href: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <a
      href={href}
      onClick={onClick}
      className={`shrink-0 rounded-md bg-[var(--altus-blue)] px-3 py-2 text-xs font-semibold text-white ${disabled ? "opacity-60" : ""}`}
    >
      {label}
    </a>
  );
}
