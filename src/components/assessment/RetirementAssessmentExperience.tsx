"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { RetirementAssessmentEngine } from "@/application/retirement/RetirementAssessmentEngine";
import { AppointmentPreferenceForm } from "@/components/assessment/AppointmentPreferenceForm";
import { HighwaterResultsPanel } from "@/components/assessment/HighwaterResultsPanel";
import { HighwaterMark } from "@/components/brand/HighwaterMark";
import { cn } from "@/lib/cn";
import { HIGHWATER_BRAND } from "@/domain/brand/highwater";
import {
  HIGHWATER_CONSENT_EDUCATION_TEXT,
  HIGHWATER_CONSENT_MARKETING_TEXT,
  HIGHWATER_CONSENT_MATCHING_SHARE_TEXT,
  HIGHWATER_CONSENT_PRIVACY_NOTE,
  HIGHWATER_PUBLIC_CONSENT_VERSION,
} from "@/domain/compliance/consent";

export type RetirementAssessmentProps = {
  organizationSlug: string;
  campaignSlug: string;
  thankYou: string;
  brandingName: string;
  trafficSource?: string;
  /** When true, renders inside homepage section (no full-page chrome). */
  embedded?: boolean;
};

type Phase =
  | "intro"
  | "bridge_money"
  | "questions"
  | "contact"
  | "analyzing"
  | "results"
  | "done";

type ConsumerProfile = {
  primary_goal: string | null;
  retirement_timeline: string | null;
  important_priorities: string[];
  planning_horizon: string | null;
  repositionable_band: string | null;
};

const engine = new RetirementAssessmentEngine();

function storageKey(org: string, campaign: string) {
  return `altus-assessment:${org}:${campaign}`;
}

function readAttribution(trafficSource?: string) {
  const params = new URLSearchParams(window.location.search);
  const hasPaidSignals = Boolean(
    params.get("utm_source") ||
      params.get("utm_medium") ||
      params.get("utm_campaign") ||
      params.get("utm_content") ||
      params.get("utm_term") ||
      params.get("altus_campaign_id") ||
      params.get("altus_click_id") ||
      params.get("fbclid") ||
      params.get("gclid") ||
      params.get("li_fat_id"),
  );
  // Homepage defaults to DIRECT_ASSESSMENT only when no paid/ad signals are present.
  const useDirectDefaults =
    trafficSource === "DIRECT_ASSESSMENT" && !hasPaidSignals;
  return {
    provider: useDirectDefaults
      ? "direct"
      : params.get("provider") || params.get("utm_source") || params.get("channel"),
    utm_source: useDirectDefaults
      ? "DIRECT_ASSESSMENT"
      : params.get("utm_source"),
    utm_medium: useDirectDefaults ? "direct" : params.get("utm_medium"),
    utm_campaign: useDirectDefaults
      ? "direct_assessment"
      : params.get("utm_campaign"),
    utm_content: params.get("utm_content"),
    utm_term: params.get("utm_term"),
    altus_campaign_id: params.get("altus_campaign_id"),
    altus_click_id:
      params.get("altus_click_id") ||
      params.get("fbclid") ||
      params.get("gclid") ||
      params.get("li_fat_id"),
    external_campaign_id:
      params.get("campaign_id") || params.get("external_campaign_id"),
    external_ad_set_id: params.get("adset_id") || params.get("ad_set_id"),
    external_ad_id: params.get("ad_id"),
    external_creative_id:
      params.get("creative_id") || params.get("ad_creative_id"),
    referrer: document.referrer || null,
    source_channel: useDirectDefaults
      ? "DIRECT_ASSESSMENT"
      : params.get("channel") || params.get("utm_source") || "direct",
    landing_page: window.location.pathname,
    ad_provider: useDirectDefaults
      ? "direct"
      : params.get("provider") || params.get("utm_source"),
  };
}

export function RetirementAssessmentExperience(props: RetirementAssessmentProps) {
  const [phase, setPhase] = useState<Phase>("intro");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [history, setHistory] = useState<string[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [resumeToken, setResumeToken] = useState<string | null>(null);
  const [startedAt] = useState(() => new Date().toISOString());
  const [appointmentRequested, setAppointmentRequested] = useState(false);
  const [appointmentConfirmedMessage, setAppointmentConfirmedMessage] =
    useState<string | null>(null);
  const [preferredContact, setPreferredContact] = useState("Phone");
  const [submitting, setSubmitting] = useState(false);
  const [appointmentSubmitting, setAppointmentSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appointmentError, setAppointmentError] = useState<string | null>(null);
  const brandName =
    props.brandingName?.trim() || HIGHWATER_BRAND.name;
  const [honeypot, setHoneypot] = useState("");
  const [restored, setRestored] = useState(false);
  const [sliderDraft, setSliderDraft] = useState("5");
  const [multiDraft, setMultiDraft] = useState<string[]>([]);
  const [stateQuery, setStateQuery] = useState("");
  const [moneyBridgeSeen, setMoneyBridgeSeen] = useState(false);
  const [profile, setProfile] = useState<ConsumerProfile | null>(null);
  const [leadId, setLeadId] = useState<string | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [sessionBootError, setSessionBootError] = useState<string | null>(null);
  const sessionInit = useRef(false);

  const current = engine.nextQuestion(answers);
  const stageMeta = engine.stageProgress(answers);

  async function createDurableSession(): Promise<boolean> {
    setSessionBootError(null);
    setSessionReady(false);
    try {
      const res = await fetch("/api/public/assessment-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationSlug: props.organizationSlug,
          campaignSlug: props.campaignSlug,
          attribution: readAttribution(props.trafficSource),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        sessionId?: string;
        resumeToken?: string;
        error?: string;
      };
      if (!res.ok || !json.sessionId || !json.resumeToken) {
        setSessionBootError(
          json.error ||
            "Unable to start a secure assessment session. Please try again.",
        );
        setSessionId(null);
        setResumeToken(null);
        setSessionReady(false);
        return false;
      }
      setSessionId(json.sessionId);
      setResumeToken(json.resumeToken);
      setSessionReady(true);
      return true;
    } catch {
      setSessionBootError(
        "Unable to start a secure assessment session. Check your connection and try again.",
      );
      setSessionId(null);
      setResumeToken(null);
      setSessionReady(false);
      return false;
    }
  }

  useEffect(() => {
    if (sessionInit.current) return;
    sessionInit.current = true;

    const params = new URLSearchParams(window.location.search);
    if (params.get("reset") === "1") {
      try {
        sessionStorage.removeItem(
          storageKey(props.organizationSlug, props.campaignSlug),
        );
      } catch {
        // ignore
      }
    }

    void (async () => {
      try {
        const raw = sessionStorage.getItem(
          storageKey(props.organizationSlug, props.campaignSlug),
        );
        if (raw && params.get("reset") !== "1") {
          const parsed = JSON.parse(raw) as {
            answers?: Record<string, string>;
            phase?: Phase;
            sessionId?: string;
            resumeToken?: string;
            history?: string[];
            moneyBridgeSeen?: boolean;
          };
          if (parsed.resumeToken) {
            const r = await fetch(
              `/api/public/assessment-session?resumeToken=${encodeURIComponent(parsed.resumeToken)}`,
            );
            const json = (await r.json().catch(() => ({}))) as {
              sessionId?: string;
              resumeToken?: string;
              answers?: Record<string, string>;
            };
            if (r.ok && json.sessionId && json.resumeToken) {
              setSessionId(json.sessionId);
              setResumeToken(json.resumeToken);
              setSessionReady(true);
              if (json.answers && Object.keys(json.answers).length > 0) {
                setAnswers(json.answers);
                setHistory(Object.keys(json.answers));
                setPhase(
                  parsed.phase === "contact"
                    ? "contact"
                    : parsed.phase === "done"
                      ? "done"
                      : "questions",
                );
                setRestored(true);
              } else if (parsed.answers && Object.keys(parsed.answers).length) {
                setAnswers(parsed.answers);
                setHistory(parsed.history ?? Object.keys(parsed.answers));
                setPhase(
                  parsed.phase === "contact" ? "contact" : "questions",
                );
                setRestored(true);
              }
              return;
            }
          }
        }
      } catch {
        // fall through to create
      }
      await createDurableSession();
    })();
    // Boot once on mount for this org/campaign pair; createDurableSession closes over latest props.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional one-shot session boot
  }, [props.organizationSlug, props.campaignSlug, props.trafficSource]);

  useEffect(() => {
    if (phase === "done" || phase === "intro" || phase === "analyzing") return;
    try {
      sessionStorage.setItem(
        storageKey(props.organizationSlug, props.campaignSlug),
        JSON.stringify({
          answers,
          phase,
          sessionId,
          resumeToken,
          history,
          moneyBridgeSeen,
        }),
      );
    } catch {
      // ignore
    }
  }, [
    answers,
    phase,
    sessionId,
    resumeToken,
    history,
    moneyBridgeSeen,
    props.organizationSlug,
    props.campaignSlug,
  ]);

  useEffect(() => {
    if (current?.type === "slider") {
      setSliderDraft(answers[current.id] || "5");
    }
    if (current?.type === "multi") {
      const existing = answers[current.id];
      setMultiDraft(existing ? existing.split("|").filter(Boolean) : []);
    }
    if (current?.id === "state") setStateQuery("");
  }, [current?.id, current?.type, answers]);

  // Stage bridge into YOUR MONEY
  useEffect(() => {
    if (phase !== "questions" || !current) return;
    if (current.stage === "YOUR_MONEY" && !moneyBridgeSeen) {
      setPhase("bridge_money");
    }
  }, [phase, current, moneyBridgeSeen]);

  async function patchSession(body: Record<string, unknown>) {
    if (!sessionId || !resumeToken) return;
    try {
      const res = await fetch("/api/public/assessment-session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, resumeToken, ...body }),
      });
      if (!res.ok) {
        // Surface persistence failures — do not fake success silently
        const json = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setError(json.error ?? "Unable to save progress. Please retry.");
      }
    } catch {
      setError("Unable to save progress. Check your connection and retry.");
    }
  }

  async function startAssessment() {
    // Never advance without a durable (or mode-valid) session — no silent sim path.
    if (!sessionId || !resumeToken || !sessionReady) {
      const ok = await createDurableSession();
      if (!ok) return;
    }
    setError(null);
    setPhase("questions");
    await patchSession({ action: "start" });
    if (props.embedded) {
      document
        .getElementById("retirement-assessment")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function finalizeAnswer(questionId: string, value: string, stage: string) {
    const next = { ...answers, [questionId]: value };
    setAnswers(next);
    setHistory((h) => (h.includes(questionId) ? h : [...h, questionId]));
    const stageKey = stage as Parameters<typeof engine.isStageComplete>[0];
    const wasComplete = engine.isStageComplete(stageKey, answers);
    const nowComplete = engine.isStageComplete(stageKey, next);
    await patchSession({
      action: "answer",
      questionId,
      value,
      stage: !wasComplete && nowComplete ? stage : null,
    });
    const following = engine.nextQuestion(next);
    if (!following) {
      setPhase("contact");
      await patchSession({ action: "contact_started" });
    }
  }

  function goBack() {
    if (phase === "contact") {
      setPhase("questions");
      return;
    }
    if (phase === "bridge_money") {
      setPhase("questions");
      return;
    }
    const last = history[history.length - 1];
    if (!last) {
      setPhase("intro");
      return;
    }
    const nextHistory = history.slice(0, -1);
    const nextAnswers = { ...answers };
    delete nextAnswers[last];
    setHistory(nextHistory);
    setAnswers(nextAnswers);
  }

  async function submit(contact: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    state: string;
    preferredContact: string;
    consentEducation: boolean;
    consentMarketing: boolean;
    consentMatchingShare: boolean;
  }) {
    if (!sessionId || !resumeToken || !sessionReady) {
      setError(
        "Assessment session is not ready. Please retry starting the assessment.",
      );
      return;
    }
    if (!contact.consentEducation) {
      setError("Please acknowledge the educational information notice to continue.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/public/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationSlug: props.organizationSlug,
          campaignSlug: props.campaignSlug,
          answers,
          contact: {
            firstName: contact.firstName,
            lastName: contact.lastName,
            email: contact.email,
            phone: contact.phone,
            state: contact.state,
            preferredContact: contact.preferredContact,
            businessName: `${contact.firstName} ${contact.lastName}`.trim(),
            consent: true,
            consentEducation: contact.consentEducation,
            consentMarketing: contact.consentMarketing,
            consentMatchingShare: contact.consentMatchingShare,
          },
          // Appointment preference is optional and collected after results.
          appointmentRequested: false,
          attribution: readAttribution(props.trafficSource),
          sessionId,
          resumeToken,
          honeypot,
          submissionStartedAt: startedAt,
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Submission failed");
      setProfile(json.consumerProfile ?? engine.consumerProfile(answers));
      setLeadId(json.leadId ?? null);
      setPreferredContact(contact.preferredContact);
      setAppointmentRequested(false);
      setPhase("analyzing");
      try {
        sessionStorage.removeItem(
          storageKey(props.organizationSlug, props.campaignSlug),
        );
      } catch {
        // ignore
      }
      window.setTimeout(() => setPhase("results"), 1600);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitAppointmentPreference(input: {
    preferredDate: string;
    preferredTime: string;
    timeZone: string;
    preferredContact: string;
  }) {
    if (!sessionId || !resumeToken || !leadId) {
      setAppointmentError(
        "Your assessment session is no longer available. Please restart the assessment.",
      );
      return;
    }
    setAppointmentSubmitting(true);
    setAppointmentError(null);
    try {
      const response = await fetch("/api/public/appointment-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationSlug: props.organizationSlug,
          campaignSlug: props.campaignSlug,
          sessionId,
          resumeToken,
          leadId,
          ...input,
        }),
      });
      const json = (await response.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        duplicate?: boolean;
        confirmed?: boolean;
      };
      if (!response.ok) {
        throw new Error(json.error ?? "Unable to submit appointment request");
      }
      setAppointmentRequested(true);
      setAppointmentConfirmedMessage(
        json.duplicate
          ? "We already have your preferred time on file. This remains a request only — not a confirmed appointment."
          : json.message ||
              "Preference received. This is a request only — not a confirmed appointment.",
      );
      setPreferredContact(input.preferredContact);
      setPhase("done");
    } catch (err) {
      setAppointmentError(
        err instanceof Error ? err.message : "Unable to submit request",
      );
    } finally {
      setAppointmentSubmitting(false);
    }
  }

  const progress = useMemo(() => {
    if (phase === "intro") return 4;
    if (phase === "bridge_money") return Math.max(8, stageMeta.percent);
    if (phase === "questions") return Math.max(8, stageMeta.percent);
    if (phase === "contact") return 88;
    if (phase === "analyzing") return 93;
    if (phase === "results") return 97;
    return 100;
  }, [phase, stageMeta.percent]);

  const stateOptions =
    current?.id === "state"
      ? current.display_options.filter((o) =>
          o.label.toLowerCase().includes(stateQuery.trim().toLowerCase()),
        )
      : current?.display_options ?? [];

  const shellClass = props.embedded
    ? "w-full"
    : "min-h-screen bg-[linear-gradient(180deg,#f4f7fb_0%,#eef3f9_40%,#f8fafc_100%)]";

  const mainClass = props.embedded
    ? "mx-auto max-w-[720px] px-0 py-2"
    : "mx-auto max-w-[720px] px-5 py-8 md:py-12";

  return (
    <div className={shellClass}>
      {!props.embedded ? (
        <header className="border-b border-[var(--altus-border)] bg-white/90 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-[1180px] items-center justify-between px-5">
            <div className="flex items-center gap-2">
              <HighwaterMark className="h-7 w-7" />
              <div className="text-sm font-semibold tracking-wide">
                {brandName}
              </div>
            </div>
            <div className="text-xs font-semibold text-[var(--altus-text-secondary)]">
              ~2–4 min
            </div>
          </div>
        </header>
      ) : null}

      <div className={mainClass}>
        {phase !== "intro" &&
        phase !== "done" &&
        phase !== "results" &&
        phase !== "analyzing" ? (
          <div className="mb-5">
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-[11px] font-bold tracking-[0.14em] text-[var(--altus-blue)]">
                {phase === "contact"
                  ? "CONTACT"
                  : phase === "bridge_money"
                    ? "YOUR MONEY"
                    : stageMeta.stage_label}
              </p>
              {(history.length > 0 || phase === "contact" || phase === "bridge_money") && (
                <button
                  type="button"
                  onClick={goBack}
                  className="text-xs font-semibold text-[var(--altus-text-secondary)] underline-offset-2 hover:underline"
                >
                  Back
                </button>
              )}
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-white shadow-inner"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              aria-label="Assessment progress"
            >
              <div
                className="h-full rounded-full bg-[var(--altus-blue)] transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        ) : null}

        {restored && phase !== "done" ? (
          <p className="mb-3 text-xs font-semibold text-[var(--altus-blue)]" role="status">
            Progress restored.{" "}
            <a className="underline" href="?reset=1">
              Start over
            </a>
          </p>
        ) : null}

        {phase === "intro" && (
          <section className="rounded-[18px] bg-[linear-gradient(145deg,#003d73,#0074C8)] p-8 text-white shadow-[var(--altus-shadow)] md:p-10">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-white/75">
              {brandName.toUpperCase()}
            </p>
            <p className="mt-2 text-sm font-medium text-white/90">
              {HIGHWATER_BRAND.positioning}
            </p>
            <p className="mt-3 text-[11px] font-bold tracking-[0.14em] text-white/85">
              {HIGHWATER_BRAND.assessmentLabel}
            </p>
            <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight md:text-4xl">
              Build Your Retirement Profile
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/90 md:text-base">
              {HIGHWATER_BRAND.description} Discover how your retirement goals,
              timeline, and priorities fit together — for education, not advice.
            </p>
            <p className="mt-3 text-sm font-semibold text-white/85">
              Takes approximately 2–4 minutes.
            </p>
            {sessionBootError ? (
              <div
                className="mt-6 rounded-md bg-white/15 px-4 py-3 text-sm text-white"
                role="alert"
              >
                <p className="font-semibold">Assessment unavailable</p>
                <p className="mt-1 text-white/90">{sessionBootError}</p>
                <button
                  type="button"
                  className="mt-3 min-h-10 rounded-md bg-white px-4 py-2 text-sm font-semibold text-[var(--altus-blue)]"
                  onClick={() => void createDurableSession()}
                >
                  Retry
                </button>
              </div>
            ) : null}
            <button
              type="button"
              disabled={Boolean(sessionBootError) || (!sessionReady && !sessionBootError)}
              className="mt-8 min-h-12 rounded-md bg-white px-5 py-3 text-sm font-semibold text-[var(--altus-blue)] transition hover:bg-white/95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-60"
              onClick={() => void startAssessment()}
            >
              {!sessionReady && !sessionBootError
                ? "Preparing…"
                : "Start Assessment"}
            </button>
            <p className="mt-5 text-xs font-medium tracking-wide text-white/70">
              Private · Secure · Personalized
            </p>
          </section>
        )}

        {phase === "bridge_money" && (
          <section className="rounded-[16px] border border-[var(--altus-border)] bg-white p-8 text-center shadow-[var(--altus-shadow)]">
            <p className="text-[11px] font-bold tracking-[0.14em] text-[var(--altus-blue)]">
              YOUR MONEY
            </p>
            <h2 className="mt-3 text-2xl font-bold text-[var(--altus-text)]">
              Great — now let&apos;s look at the money you&apos;re preparing for
              retirement.
            </h2>
            <button
              type="button"
              className="mt-8 min-h-12 rounded-md bg-[var(--altus-blue)] px-5 py-3 text-sm font-semibold text-white"
              onClick={() => {
                setMoneyBridgeSeen(true);
                setPhase("questions");
              }}
            >
              Continue
            </button>
          </section>
        )}

        {phase === "questions" && current && (
          <section className="rounded-[16px] border border-[var(--altus-border)] bg-white p-6 shadow-[var(--altus-shadow)] transition-all duration-300 md:p-8">
            {current.id === "primary_objective" ? (
              <p className="text-[11px] font-bold tracking-[0.14em] text-[var(--altus-blue)]">
                WHAT MATTERS MOST?
              </p>
            ) : null}
            <h2
              id="question-prompt"
              className="mt-2 text-xl font-bold leading-snug text-[var(--altus-text)] md:text-2xl"
            >
              {current.prompt}
            </h2>

            {current.type === "slider" ? (
              <div className="mt-8 space-y-5">
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={sliderDraft}
                  aria-labelledby="question-prompt"
                  onChange={(e) => setSliderDraft(e.target.value)}
                  className="w-full accent-[var(--altus-blue)]"
                />
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--altus-text-secondary)]">
                  <span>1 — Low</span>
                  <span className="text-2xl font-bold text-[var(--altus-blue)]">
                    {sliderDraft}
                  </span>
                  <span>10 — High</span>
                </div>
                <button
                  type="button"
                  className="min-h-12 w-full rounded-md bg-[var(--altus-blue)] px-4 py-3 text-sm font-semibold text-white"
                  onClick={() =>
                    void finalizeAnswer(current.id, sliderDraft, current.stage)
                  }
                >
                  Continue
                </button>
              </div>
            ) : current.type === "multi" ? (
              <div className="mt-6 space-y-4">
                <div className="grid gap-2 sm:grid-cols-2" role="group" aria-labelledby="question-prompt">
                  {current.display_options.map((option) => {
                    const selected = multiDraft.includes(option.value);
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          setMultiDraft((prev) =>
                            selected
                              ? prev.filter((v) => v !== option.value)
                              : [...prev, option.value],
                          );
                        }}
                        className={cn(
                          "min-h-12 rounded-[12px] border px-4 py-3 text-left text-sm font-semibold transition",
                          selected
                            ? "border-[var(--altus-blue)] bg-[var(--altus-soft)] text-[var(--altus-blue)]"
                            : "border-[var(--altus-border)]",
                        )}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={multiDraft.length === 0}
                  className="min-h-12 w-full rounded-md bg-[var(--altus-blue)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
                  onClick={() =>
                    void finalizeAnswer(
                      current.id,
                      multiDraft.join("|"),
                      current.stage,
                    )
                  }
                >
                  Continue
                </button>
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                {current.id === "state" ? (
                  <input
                    value={stateQuery}
                    onChange={(e) => setStateQuery(e.target.value)}
                    placeholder="Search state…"
                    aria-label="Search state"
                    className="min-h-11 w-full rounded-[10px] border border-[var(--altus-border)] px-3 py-2 text-sm"
                  />
                ) : null}
                <div
                  className={cn(
                    "gap-2",
                    current.id === "state"
                      ? "grid max-h-72 grid-cols-6 overflow-y-auto sm:grid-cols-8"
                      : "space-y-2",
                  )}
                  role="radiogroup"
                  aria-labelledby="question-prompt"
                >
                  {stateOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={answers[current.id] === option.value}
                      onClick={() =>
                        void finalizeAnswer(current.id, option.value, current.stage)
                      }
                      className={cn(
                        "min-h-12 rounded-[12px] border px-4 py-3 text-left text-sm font-semibold transition hover:border-[var(--altus-blue)] hover:bg-[var(--altus-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--altus-blue)]",
                        current.id === "state" && "px-2 py-2.5 text-center text-xs",
                        current.id === "primary_objective" && "min-h-[4.5rem]",
                        answers[current.id] === option.value
                          ? "border-[var(--altus-blue)] bg-[var(--altus-soft)] text-[var(--altus-blue)]"
                          : "border-[var(--altus-border)] bg-white",
                      )}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <label className="absolute left-[-10000px] top-auto h-px w-px overflow-hidden">
              Company website
              <input
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </label>
          </section>
        )}

        {phase === "contact" && (
          <ContactForm
            defaultState={answers.state ?? ""}
            error={error}
            submitting={submitting}
            onSubmit={submit}
          />
        )}

        {phase === "analyzing" && (
          <section className="rounded-[16px] border border-[var(--altus-border)] bg-white p-10 text-center shadow-[var(--altus-shadow)]">
            <p className="text-[11px] font-bold tracking-[0.14em] text-[var(--altus-blue)]">
              ANALYZING PROFILE
            </p>
            <h2 className="mt-3 text-2xl font-bold text-[var(--altus-text)]">
              Preparing your educational summary…
            </h2>
            <p className="mt-3 text-sm text-[var(--altus-text-secondary)]">
              Reviewing your answers — this is educational information, not
              personalized financial advice.
            </p>
            <div className="mx-auto mt-8 h-2 w-48 overflow-hidden rounded-full bg-[var(--altus-soft)]">
              <div className="h-full w-2/3 animate-pulse rounded-full bg-[var(--altus-blue)]" />
            </div>
          </section>
        )}

        {phase === "results" && profile && (
          <HighwaterResultsPanel profile={profile}>
            <AppointmentPreferenceForm
              defaultContact={preferredContact}
              submitting={appointmentSubmitting}
              error={appointmentError}
              onSubmit={submitAppointmentPreference}
              onSkip={() => setPhase("done")}
            />
          </HighwaterResultsPanel>
        )}

        {phase === "done" && profile && (
          <HighwaterResultsPanel profile={profile}>
            <section className="rounded-[18px] border border-[var(--altus-border)] bg-white p-6 shadow-[var(--altus-shadow)] md:p-8">
              <p className="text-[11px] font-bold tracking-[0.14em] text-[var(--altus-blue)]">
                THANK YOU
              </p>
              <h3 className="mt-2 text-xl font-bold text-[var(--altus-text)]">
                {appointmentRequested
                  ? "Preferred time request received"
                  : "Your educational summary is ready"}
              </h3>
              {appointmentRequested ? (
                <p className="mt-3 text-sm font-semibold text-[var(--altus-blue)]">
                  {appointmentConfirmedMessage ||
                    "Preference received. This is a request only — not a confirmed appointment, and no advisor has been assigned yet."}
                </p>
              ) : (
                <p className="mt-3 text-sm text-[var(--altus-text-secondary)]">
                  {props.thankYou ||
                    "Thanks — you can request a conversation anytime after reviewing your educational summary."}
                </p>
              )}
              <p className="mt-4 text-xs leading-relaxed text-[var(--altus-text-secondary)]">
                Highwater Capital will follow up using your preferred contact method
                when appropriate. Matching depends on eligibility and consent — never
                automatic assignment.
              </p>
            </section>
          </HighwaterResultsPanel>
        )}
      </div>
    </div>
  );
}

function ContactForm({
  onSubmit,
  submitting,
  error,
  defaultState,
}: {
  defaultState: string;
  onSubmit: (contact: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    state: string;
    preferredContact: string;
    consentEducation: boolean;
    consentMarketing: boolean;
    consentMatchingShare: boolean;
  }) => Promise<void>;
  submitting: boolean;
  error: string | null;
}) {
  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    await onSubmit({
      firstName: String(form.get("firstName") ?? ""),
      lastName: String(form.get("lastName") ?? ""),
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? ""),
      state: String(form.get("state") ?? defaultState).toUpperCase(),
      preferredContact: String(form.get("preferredContact") ?? "Phone"),
      consentEducation: form.get("consentEducation") === "on",
      consentMarketing: form.get("consentMarketing") === "on",
      consentMatchingShare: form.get("consentMatchingShare") === "on",
    });
  }

  return (
    <form
      className="rounded-[16px] border border-[var(--altus-border)] bg-white p-6 shadow-[var(--altus-shadow)] md:p-8"
      onSubmit={(e) => void handleSubmit(e)}
    >
      <p className="text-[11px] font-bold tracking-[0.14em] text-[var(--altus-blue)]">
        YOUR EDUCATIONAL SUMMARY IS READY
      </p>
      <h2 className="mt-2 text-xl font-bold text-[var(--altus-text)] md:text-2xl">
        Tell us where to send your Highwater Capital summary.
      </h2>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {[
          ["firstName", "First name"],
          ["lastName", "Last name"],
          ["email", "Email"],
          ["phone", "Mobile phone"],
        ].map(([name, label]) => (
          <label key={name} className="block space-y-1 text-sm font-semibold">
            {label}
            <input
              required
              name={name}
              aria-required="true"
              className="min-h-12 w-full rounded-[10px] border border-[var(--altus-border)] px-3 py-2.5 text-sm font-normal"
            />
          </label>
        ))}
        <label className="block space-y-1 text-sm font-semibold">
          State
          <input
            required
            name="state"
            defaultValue={defaultState}
            maxLength={2}
            className="min-h-12 w-full rounded-[10px] border border-[var(--altus-border)] px-3 py-2.5 text-sm font-normal uppercase"
          />
        </label>
        <label className="block space-y-1 text-sm font-semibold">
          Preferred contact
          <select
            name="preferredContact"
            className="min-h-12 w-full rounded-[10px] border border-[var(--altus-border)] px-3 py-2.5 text-sm font-normal"
          >
            <option>Phone</option>
            <option value="SMS">Text</option>
            <option>Email</option>
          </select>
        </label>
      </div>

      <fieldset className="mt-5 space-y-3">
        <legend className="text-sm font-bold text-[var(--altus-text)]">
          Acknowledgments & optional permissions
        </legend>
        <p className="text-[10px] uppercase tracking-wide text-[var(--altus-text-secondary)]">
          Consent version {HIGHWATER_PUBLIC_CONSENT_VERSION} · draft for legal review
        </p>
        <label className="flex items-start gap-3 text-sm text-[var(--altus-text-secondary)]">
          <input
            required
            type="checkbox"
            name="consentEducation"
            className="mt-1 h-5 w-5 shrink-0"
          />
          <span>
            <span className="font-semibold text-[var(--altus-text)]">Required. </span>
            {HIGHWATER_CONSENT_EDUCATION_TEXT}
          </span>
        </label>
        <label className="flex items-start gap-3 text-sm text-[var(--altus-text-secondary)]">
          <input
            type="checkbox"
            name="consentMarketing"
            className="mt-1 h-5 w-5 shrink-0"
          />
          <span>{HIGHWATER_CONSENT_MARKETING_TEXT}</span>
        </label>
        <label className="flex items-start gap-3 text-sm text-[var(--altus-text-secondary)]">
          <input
            type="checkbox"
            name="consentMatchingShare"
            className="mt-1 h-5 w-5 shrink-0"
          />
          <span>{HIGHWATER_CONSENT_MATCHING_SHARE_TEXT}</span>
        </label>
        <p className="text-xs leading-relaxed text-[var(--altus-text-secondary)]">
          {HIGHWATER_CONSENT_PRIVACY_NOTE}{" "}
          <a
            href="/privacy/request"
            className="font-semibold text-[var(--altus-blue)] underline"
          >
            Open privacy request form
          </a>
          {" · "}
          <a
            href="/privacy-policy"
            className="font-semibold text-[var(--altus-blue)] underline"
          >
            Privacy Policy
          </a>
          {" · "}
          <a
            href="/terms"
            className="font-semibold text-[var(--altus-blue)] underline"
          >
            Terms
          </a>
        </p>
        <p className="text-[10px] uppercase tracking-wide text-[var(--altus-text-secondary)]">
          Optional boxes stay unchecked unless you select them. Education vs advice
          distinction is required before viewing your summary.
        </p>
      </fieldset>

      {error ? (
        <p className="mt-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={submitting}
        className="mt-6 min-h-12 w-full rounded-md bg-[var(--altus-blue)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60 sm:w-auto"
      >
        {submitting ? "Saving…" : "View my educational summary"}
      </button>
    </form>
  );
}
