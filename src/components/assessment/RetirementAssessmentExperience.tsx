"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { RetirementAssessmentEngine } from "@/application/retirement/RetirementAssessmentEngine";
import { HighwaterResultsPanel } from "@/components/assessment/HighwaterResultsPanel";
import { HighwaterMark } from "@/components/brand/HighwaterMark";
import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { cn } from "@/lib/cn";
import {
  HIGHWATER_BRAND,
  RETIREMENT_NEXT_STEP_OPTIONS,
  type RetirementNextStepId,
} from "@/domain/brand/highwater";
import { HwIcon } from "@/components/highwater/ui/HwIcon";
import { HIGHWATER_PUBLIC_CONSENT_VERSION } from "@/domain/compliance/consent";
import { readAcquisitionAttribution } from "@/lib/acquisition/attribution";
import {
  grantAnalyticsConsent,
  looksLikeTestInquiry,
  trackAcquisitionEvent,
  trackAssessmentFunnelEvent,
} from "@/lib/acquisition/analytics";
import { formatAmPmFromHmm } from "@/lib/datetime/formatAmPm";

export type RetirementAssessmentProps = {
  organizationSlug: string;
  campaignSlug: string;
  thankYou: string;
  brandingName: string;
  trafficSource?: string;
  /** When true, renders inside homepage section (no full-page chrome). */
  embedded?: boolean;
  /**
   * Public Highwater navy/gold presentation. Does not change assessment logic.
   * Default remains ALTUS blue so CRM/homepage embeds are unchanged.
   */
  visualTheme?: "altus" | "highwater";
  /**
   * Homepage embed: skip intro and open Question 1 once the session is ready.
   * Does not bypass allowlist/Turnstile/consent — only skips the Start click.
   */
  autoStart?: boolean;
  /**
   * live — durable session + lead intake when authorized.
   * educational_demo — real v3 UI in memory only; no sessions, leads, or bookings.
   */
  interactionMode?: "live" | "educational_demo";
};

type Phase =
  | "intro"
  | "bridge_money"
  | "questions"
  | "contact"
  | "next_step"
  | "callback"
  | "schedule"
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
  return readAcquisitionAttribution({ trafficSource });
}

export function RetirementAssessmentExperience(props: RetirementAssessmentProps) {
  const isDemo = props.interactionMode === "educational_demo";
  const [phase, setPhase] = useState<Phase>(isDemo && props.autoStart ? "questions" : "intro");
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
  const [sliderInteracted, setSliderInteracted] = useState(false);
  const [multiDraft, setMultiDraft] = useState<string[]>([]);
  const [stateQuery, setStateQuery] = useState("");
  const [moneyBridgeSeen, setMoneyBridgeSeen] = useState(false);
  const [profile, setProfile] = useState<ConsumerProfile | null>(null);
  const [leadId, setLeadId] = useState<string | null>(null);
  const [icsPath, setIcsPath] = useState<string | null>(null);
  const [bookedSlotLabel, setBookedSlotLabel] = useState<string | null>(null);
  const [sessionReady, setSessionReady] = useState(isDemo);
  const [sessionBootError, setSessionBootError] = useState<string | null>(null);
  const [nextStepChoice, setNextStepChoice] =
    useState<RetirementNextStepId | null>(null);
  const [appointmentConfirmed, setAppointmentConfirmed] = useState(false);
  const sessionInit = useRef(false);
  const autoStartInit = useRef(isDemo && Boolean(props.autoStart));

  const current = engine.nextQuestion(answers);
  const stageMeta = engine.stageProgress(answers);
  const pathMeta = engine.pathProgress(answers);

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

    if (isDemo) {
      setSessionReady(true);
      setSessionBootError(null);
      if (props.autoStart) {
        setPhase("questions");
      }
      return;
    }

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

  // Homepage embed: open Question 1 automatically once the session is ready.
  useEffect(() => {
    if (!props.autoStart || !props.embedded) return;
    if (autoStartInit.current) return;
    if (isDemo) {
      autoStartInit.current = true;
      setPhase("questions");
      return;
    }
    if (!sessionReady || sessionBootError) return;
    if (phase !== "intro") return;
    if (restored) return;
    autoStartInit.current = true;
    void startAssessment({ scrollIntoView: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot auto-start after session boot
  }, [
    props.autoStart,
    props.embedded,
    isDemo,
    sessionReady,
    sessionBootError,
    phase,
    restored,
  ]);

  useEffect(() => {
    if (isDemo) return;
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
    isDemo,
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
      // Never treat the default thumb position as a confirmed answer.
      setSliderDraft(answers[current.id] || "5");
      setSliderInteracted(Boolean(answers[current.id]));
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

  // First-party question_viewed (id only — never answer values). Skip in demo.
  useEffect(() => {
    if (isDemo) return;
    if (phase !== "questions" || !current) return;
    trackAssessmentFunnelEvent("question_viewed", {
      dedupeKey: `ret_view:${sessionId}:${current.id}`,
      organization_slug: props.organizationSlug,
      campaign_slug: props.campaignSlug,
      question_id: current.id,
    });
  }, [
    isDemo,
    phase,
    current?.id,
    sessionId,
    props.organizationSlug,
    props.campaignSlug,
  ]);

  async function patchSession(body: Record<string, unknown>) {
    if (isDemo) return;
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

  async function startAssessment(options?: { scrollIntoView?: boolean }) {
    if (isDemo) {
      setError(null);
      setSessionReady(true);
      setPhase("questions");
      if (props.embedded && options?.scrollIntoView !== false) {
        const el = document.getElementById("retirement-quiz");
        if (el) {
          const headerOffset = 96;
          const top =
            el.getBoundingClientRect().top + window.scrollY - headerOffset;
          window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
        }
      }
      return;
    }
    // Never advance without a durable (or mode-valid) session — no silent sim path.
    if (!sessionId || !resumeToken || !sessionReady) {
      const ok = await createDurableSession();
      if (!ok) return;
    }
    setError(null);
    setPhase("questions");
    await patchSession({ action: "start" });
    trackAssessmentFunnelEvent("assessment_started", {
      dedupeKey: `ret_start:${sessionId}`,
      organization_slug: props.organizationSlug,
      campaign_slug: props.campaignSlug,
      template: engine.definition.key,
      version: engine.definition.version,
    });
    if (props.embedded && options?.scrollIntoView !== false) {
      const el = document.getElementById("retirement-quiz");
      if (el) {
        const headerOffset = 96;
        const top =
          el.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
      }
    }
  }

  async function finalizeAnswer(questionId: string, value: string, stage: string) {
    let next = { ...answers, [questionId]: value };
    // When primary objective changes, drop stale conditional branch answers.
    if (questionId === "primary_objective") {
      const branchIds = engine.definition.questions
        .filter((q) => q.stage === "DYNAMIC_BRANCH")
        .map((q) => q.id);
      for (const id of branchIds) {
        delete next[id];
      }
      next = { ...next, [questionId]: value };
    }
    // Keep only answers still on the applicable path (plus meta keys later).
    const applicableIds = new Set(
      engine.getOrderedQuestions(next).map((q) => q.id),
    );
    for (const key of Object.keys(next)) {
      if (
        key === "primary_objective" ||
        key === questionId ||
        applicableIds.has(key) ||
        !engine.definition.questions.some((q) => q.id === key)
      ) {
        continue;
      }
      // Drop answers for questions no longer on this branch path.
      if (engine.definition.questions.some((q) => q.id === key && q.condition)) {
        delete next[key];
      }
    }
    setAnswers(next);
    setHistory((h) => {
      const base = h.includes(questionId) ? h : [...h, questionId];
      return base.filter((id) => id === questionId || next[id] != null);
    });
    const stageKey = stage as Parameters<typeof engine.isStageComplete>[0];
    const wasComplete = engine.isStageComplete(stageKey, answers);
    const nowComplete = engine.isStageComplete(stageKey, next);
    if (!isDemo) {
      await patchSession({
        action: "answer",
        questionId,
        value,
        stage: !wasComplete && nowComplete ? stage : null,
      });
      trackAssessmentFunnelEvent("question_answered", {
        dedupeKey: `ret_q:${sessionId}:${questionId}`,
        organization_slug: props.organizationSlug,
        campaign_slug: props.campaignSlug,
        question_id: questionId,
      });
    }
    const following = engine.nextQuestion(next);
    if (!following) {
      if (isDemo) {
        setProfile(engine.consumerProfile(next));
        setNextStepChoice("consultation");
        setPhase("schedule");
        return;
      }
      setPhase("contact");
      await patchSession({ action: "contact_started" });
      trackAssessmentFunnelEvent("assessment_completed", {
        dedupeKey: `ret_done:${sessionId}`,
        organization_slug: props.organizationSlug,
        campaign_slug: props.campaignSlug,
        template: engine.definition.key,
      });
    }
  }

  async function recordNextStep(
    nextStep: RetirementNextStepId,
    callback?: { preferredContact: string; preferredCallbackWindow: string },
  ) {
    if (!sessionId || !resumeToken || !leadId) return;
    const option = RETIREMENT_NEXT_STEP_OPTIONS.find((o) => o.id === nextStep);
    try {
      await fetch("/api/public/retirement-next-step", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          resumeToken,
          leadId,
          nextStep,
          tags: option ? [...option.tags] : [],
          preferredCallbackContact: callback?.preferredContact,
          preferredCallbackWindow: callback?.preferredCallbackWindow,
        }),
      });
    } catch {
      /* confirmation pages still work offline from sessionStorage */
    }
    trackAssessmentFunnelEvent("next_step_selected", {
      dedupeKey: `ret_next:${leadId}:${nextStep}`,
      organization_slug: props.organizationSlug,
      campaign_slug: props.campaignSlug,
      next_step: nextStep,
    });
    if (nextStep === "callback") {
      trackAssessmentFunnelEvent("callback_requested", {
        dedupeKey: `ret_cb:${leadId}`,
        organization_slug: props.organizationSlug,
        campaign_slug: props.campaignSlug,
      });
    }
    if (nextStep === "resources") {
      trackAssessmentFunnelEvent("resources_requested", {
        dedupeKey: `ret_res:${leadId}`,
        organization_slug: props.organizationSlug,
        campaign_slug: props.campaignSlug,
      });
    }
    void patchSession({
      action: "answer",
      questionId: "next_step",
      value: nextStep,
    });
  }

  function goBack() {
    if (phase === "callback") {
      setPhase("schedule");
      return;
    }
    if (phase === "schedule") {
      setPhase(isDemo ? "questions" : "contact");
      return;
    }
    if (phase === "next_step") {
      setPhase("contact");
      return;
    }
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
    consentPhone?: boolean;
    consentEmail?: boolean;
    consentSms?: boolean;
    consentMatchingShare: boolean;
    turnstileToken: string | null;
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
          answers: {
            ...answers,
            quiz_version: engine.definition.version,
            assessment_definition_id: engine.definition.key,
            state: contact.state || answers.state,
          },
          contact: {
            firstName: contact.firstName,
            lastName: contact.lastName,
            email: contact.email,
            phone: contact.phone,
            state: contact.state || answers.state,
            preferredContact: contact.preferredContact,
            businessName: `${contact.firstName} ${contact.lastName}`.trim(),
            consent: true,
            consentEducation: contact.consentEducation,
            consentMarketing:
              contact.consentMarketing ||
              Boolean(contact.consentPhone) ||
              Boolean(contact.consentEmail) ||
              Boolean(contact.consentSms),
            consentPhone: Boolean(contact.consentPhone),
            consentEmail: Boolean(contact.consentEmail),
            consentSms: Boolean(contact.consentSms),
            consentMatchingShare: contact.consentMatchingShare,
          },
          appointmentRequested: false,
          attribution: readAttribution(props.trafficSource),
          sessionId,
          resumeToken,
          honeypot,
          submissionStartedAt: startedAt,
          turnstileToken: contact.turnstileToken,
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Submission failed");
      setProfile(json.consumerProfile ?? engine.consumerProfile(answers));
      setLeadId(json.leadId ?? null);
      setPreferredContact(contact.preferredContact);
      setAppointmentRequested(false);
      if (
        !looksLikeTestInquiry({
          email: contact.email,
          lastName: contact.lastName,
        })
      ) {
        grantAnalyticsConsent();
        trackAcquisitionEvent("generate_lead", {
          dedupeKey: `ret_lead:${sessionId}`,
          organization_slug: props.organizationSlug,
          campaign_slug: props.campaignSlug,
          template: engine.definition.key,
        });
        trackAssessmentFunnelEvent("contact_submitted", {
          dedupeKey: `ret_contact:${sessionId}`,
          organization_slug: props.organizationSlug,
          campaign_slug: props.campaignSlug,
        });
      }
      // Q25 — calendar-first scheduler; callback / resources remain secondary.
      setNextStepChoice("consultation");
      setPhase("schedule");
      try {
        sessionStorage.removeItem(
          storageKey(props.organizationSlug, props.campaignSlug),
        );
      } catch {
        // ignore
      }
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
    if (phase === "bridge_money") return Math.max(8, pathMeta.percent);
    if (phase === "questions") return Math.max(8, pathMeta.percent);
    if (phase === "contact") return 90;
    if (phase === "next_step" || phase === "callback") return 92;
    if (phase === "schedule") return 96;
    if (phase === "analyzing") return 93;
    if (phase === "results") return 97;
    return 100;
  }, [phase, pathMeta.percent]);

  const stateOptions =
    current?.id === "state"
      ? current.display_options.filter((o) =>
          o.label.toLowerCase().includes(stateQuery.trim().toLowerCase()),
        )
      : current?.display_options ?? [];

  const highwaterTheme = props.visualTheme === "highwater";
  const shellClass = cn(
    props.embedded
      ? "w-full"
      : highwaterTheme
        ? "hw-assessment-theme min-h-screen bg-[linear-gradient(180deg,var(--hw-ivory)_0%,#ffffff_42%,var(--hw-ivory)_100%)]"
        : "min-h-screen bg-[linear-gradient(180deg,#f4f7fb_0%,#eef3f9_40%,#f8fafc_100%)]",
    highwaterTheme && props.embedded && "hw-assessment-theme",
  );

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
                  : phase === "next_step" ||
                      phase === "callback" ||
                      phase === "schedule"
                    ? "QUESTION 25"
                    : phase === "bridge_money"
                      ? "YOUR MONEY"
                      : phase === "questions"
                        ? `QUESTION ${pathMeta.displayIndex} OF ${pathMeta.total}`
                        : stageMeta.stage_label}
              </p>
              {(history.length > 0 ||
                phase === "contact" ||
                phase === "next_step" ||
                phase === "callback" ||
                phase === "schedule" ||
                phase === "bridge_money") && (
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
          <section
            className={
              props.embedded && highwaterTheme
                ? "rounded-[18px] border border-[var(--hw-border)] bg-white p-6 text-[var(--hw-navy)] shadow-[var(--hw-shadow)] md:p-8"
                : highwaterTheme
                  ? "rounded-[18px] bg-[linear-gradient(145deg,var(--hw-navy),var(--hw-navy-deep))] p-8 text-white shadow-[var(--hw-shadow)] md:p-10"
                  : "rounded-[18px] bg-[linear-gradient(145deg,#003d73,#0074C8)] p-8 text-white shadow-[var(--altus-shadow)] md:p-10"
            }
          >
            {props.embedded && highwaterTheme ? (
              <>
                {sessionBootError ? (
                  <div
                    className="rounded-[14px] border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
                    role="alert"
                  >
                    <p className="font-semibold">Assessment unavailable</p>
                    <p className="mt-1">{sessionBootError}</p>
                    <button
                      type="button"
                      className="mt-3 inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--hw-navy)] px-5 !text-[var(--hw-white)] text-sm font-semibold"
                      onClick={() => void createDurableSession()}
                    >
                      Retry
                    </button>
                  </div>
                ) : props.autoStart ? (
                  <p
                    className="text-sm font-medium text-[var(--hw-slate)]"
                    role="status"
                    aria-live="polite"
                  >
                    Preparing your first question…
                  </p>
                ) : (
                  <>
                    <h3 className="text-xl text-[var(--hw-navy)] md:text-2xl">
                      Ready to begin?
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[var(--hw-slate)] md:text-base">
                      One question at a time — covering your goals, timeline, and
                      how you would like to take the next step.
                    </p>
                    <button
                      type="button"
                      disabled={!sessionReady && !sessionBootError}
                      className="mt-8 inline-flex min-h-12 items-center justify-center rounded-full bg-[var(--hw-navy)] px-5 text-sm font-semibold !text-[var(--hw-white)] transition hover:bg-[var(--hw-navy-deep)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--hw-navy)] disabled:cursor-not-allowed disabled:opacity-55"
                      onClick={() => void startAssessment()}
                    >
                      {!sessionReady ? "Preparing…" : "Continue"}
                    </button>
                  </>
                )}
              </>
            ) : (
              <>
                <p className="text-[11px] font-semibold tracking-[0.16em] text-white/75">
                  {HIGHWATER_BRAND.assessmentLabel}
                </p>
                <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight md:text-4xl">
                  Your next chapter starts here.
                </h1>
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/90 md:text-base">
                  Discover your retirement priorities, explore your financial
                  goals, and better understand your options with our free
                  retirement assessment.
                </p>
                <p className="mt-3 text-sm font-semibold text-white/85">
                  Free. Educational. No obligation.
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
                  disabled={
                    Boolean(sessionBootError) ||
                    (!sessionReady && !sessionBootError)
                  }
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
              </>
            )}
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
                  onChange={(e) => {
                    setSliderDraft(e.target.value);
                    setSliderInteracted(true);
                  }}
                  className="w-full accent-[var(--altus-blue)]"
                />
                <div className="flex items-center justify-between text-xs font-semibold text-[var(--altus-text-secondary)]">
                  <span>1 — Low</span>
                  <span className="text-2xl font-bold text-[var(--altus-blue)]">
                    {sliderInteracted ? sliderDraft : "—"}
                  </span>
                  <span>10 — High</span>
                </div>
                <p className="text-xs text-[var(--altus-text-secondary)]">
                  Move the slider to set your rating, then continue.
                </p>
                <button
                  type="button"
                  disabled={!sliderInteracted}
                  className="min-h-12 w-full rounded-md bg-[var(--altus-blue)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-50"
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
                      ? "grid max-h-80 grid-cols-1 overflow-y-auto sm:grid-cols-2"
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

        {phase === "next_step" && sessionId && resumeToken && leadId ? (
          <NextStepSelection
            organizationSlug={props.organizationSlug}
            campaignSlug={props.campaignSlug}
            sessionId={sessionId}
            resumeToken={resumeToken}
            leadId={leadId}
            onSelectConsultation={() => {
              setNextStepChoice("consultation");
              setPhase("schedule");
            }}
            onSelectCallback={() => {
              setNextStepChoice("callback");
              setPhase("callback");
            }}
            onSelectResources={async () => {
              setNextStepChoice("resources");
              await recordNextStep("resources");
              window.location.assign(
                "/assessment/retirement/confirmation/resources",
              );
            }}
          />
        ) : null}

        {phase === "callback" && sessionId && resumeToken && leadId ? (
          <CallbackPreferenceStep
            preferredContact={preferredContact}
            onSubmit={async (input) => {
              setPreferredContact(input.preferredContact);
              await recordNextStep("callback", input);
              window.location.assign(
                "/assessment/retirement/confirmation/callback",
              );
            }}
            onBack={() => setPhase("schedule")}
          />
        ) : null}

        {phase === "schedule" && (isDemo || (sessionId && resumeToken && leadId)) ? (
          <ConsultationSchedulerStep
            questionNumber={25}
            questionLabel="Your next chapter starts here."
            supportCopy={
              isDemo
                ? "Illustrative availability for educational preview only — appointments cannot be reserved here."
                : "Schedule a free consultation to discuss your retirement goals, explore your options and ask questions."
            }
            illustrativeOnly={isDemo}
            organizationSlug={props.organizationSlug}
            campaignSlug={props.campaignSlug}
            sessionId={sessionId ?? "demo"}
            resumeToken={resumeToken ?? "demo"}
            leadId={leadId ?? "demo"}
            preferredContact={preferredContact}
            onSelectCallback={
              isDemo
                ? undefined
                : () => {
                    setNextStepChoice("callback");
                    setPhase("callback");
                  }
            }
            onSelectResources={async () => {
              setNextStepChoice("resources");
              if (!isDemo) await recordNextStep("resources");
              window.location.assign(
                isDemo ? "/resources" : "/assessment/retirement/confirmation/resources",
              );
            }}
            onBooked={async (result) => {
              if (isDemo) return;
              setAppointmentRequested(true);
              setAppointmentConfirmed(result.confirmed);
              setIcsPath(result.icsPath);
              setBookedSlotLabel(result.label);
              setAppointmentConfirmedMessage(
                result.confirmed
                  ? `Consultation reserved for ${result.label}.`
                  : result.message,
              );
              await recordNextStep("consultation");
              void patchSession({
                action: "answer",
                questionId: "consultation_scheduler",
                value: result.label,
              });
              trackAssessmentFunnelEvent(
                result.confirmed ? "appointment_confirmed" : "appointment_requested",
                {
                  dedupeKey: `ret_appt:${leadId}:${result.label}`,
                  organization_slug: props.organizationSlug,
                  campaign_slug: props.campaignSlug,
                  confirmed: result.confirmed,
                },
              );
              if (result.confirmed) {
                trackAcquisitionEvent("appointment_booked", {
                  dedupeKey: `ret_appt_ga:${leadId}`,
                  organization_slug: props.organizationSlug,
                  campaign_slug: props.campaignSlug,
                });
              }
              try {
                sessionStorage.setItem(
                  "hw_ret_confirmation",
                  JSON.stringify({
                    nextStep: "consultation",
                    confirmed: result.confirmed,
                    label: result.label,
                    icsPath: result.icsPath,
                    preferredContact,
                  }),
                );
              } catch {
                /* ignore */
              }
              window.location.assign(
                "/assessment/retirement/confirmation/consultation",
              );
            }}
            onSkip={async (message) => {
              if (isDemo) {
                window.location.assign("/resources");
                return;
              }
              setAppointmentRequested(false);
              setAppointmentConfirmedMessage(message);
              await recordNextStep("consultation");
              try {
                sessionStorage.setItem(
                  "hw_ret_confirmation",
                  JSON.stringify({
                    nextStep: "consultation",
                    confirmed: false,
                    message,
                    preferredContact,
                  }),
                );
              } catch {
                /* ignore */
              }
              window.location.assign(
                "/assessment/retirement/confirmation/consultation",
              );
            }}
            onFallbackRequest={async (input) => {
              if (isDemo) return;
              await submitAppointmentPreference(input);
              await recordNextStep("consultation");
              try {
                sessionStorage.setItem(
                  "hw_ret_confirmation",
                  JSON.stringify({
                    nextStep: "consultation",
                    confirmed: false,
                    label: `${input.preferredDate} ${input.preferredTime}`,
                    preferredContact: input.preferredContact,
                    timeZone: input.timeZone,
                  }),
                );
              } catch {
                /* ignore */
              }
              window.location.assign(
                "/assessment/retirement/confirmation/consultation",
              );
            }}
          />
        ) : null}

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

        {phase === "results" && profile ? (
          <HighwaterResultsPanel profile={profile} />
        ) : null}

        {phase === "done" && (
          <section className="rounded-[18px] border border-[var(--altus-border)] bg-white p-6 shadow-[var(--altus-shadow)] md:p-8">
            <p className="text-[11px] font-bold tracking-[0.14em] text-[var(--altus-blue)]">
              THANK YOU
            </p>
            <h3 className="mt-2 text-xl font-bold text-[var(--altus-text)]">
              {appointmentRequested
                ? "Consultation request received"
                : "Request received"}
            </h3>
            {bookedSlotLabel ? (
              <p className="mt-3 text-sm font-semibold text-[var(--altus-blue)]">
                Scheduled for {bookedSlotLabel}
              </p>
            ) : null}
            <p className="mt-3 text-sm text-[var(--altus-text-secondary)]">
              {appointmentConfirmedMessage ||
                props.thankYou ||
                "Thanks — a licensed professional will follow up according to your contact preferences when appropriate."}
            </p>
            {icsPath ? (
              <a
                href={icsPath}
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--altus-blue)] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Download Apple Calendar invite (.ics)
              </a>
            ) : null}
            <p className="mt-3 text-xs leading-relaxed text-[var(--altus-text-secondary)]">
              .ics files work with Apple Calendar. This is not automatic iCloud
              sync until calendar connection is implemented and tested.
            </p>
            {profile ? (
              <div className="mt-6">
                <HighwaterResultsPanel profile={profile} />
              </div>
            ) : null}
          </section>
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
    consentPhone: boolean;
    consentEmail: boolean;
    consentSms: boolean;
    consentMatchingShare: boolean;
    turnstileToken: string | null;
  }) => Promise<void>;
  submitting: boolean;
  error: string | null;
}) {
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileSiteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const consentPhone = form.get("consentPhone") === "on";
    const consentEmail = form.get("consentEmail") === "on";
    const consentSms = form.get("consentSms") === "on";
    await onSubmit({
      firstName: String(form.get("firstName") ?? ""),
      lastName: String(form.get("lastName") ?? ""),
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? ""),
      state: String(form.get("state") ?? defaultState).toUpperCase(),
      preferredContact: String(form.get("preferredContact") ?? "Phone"),
      consentEducation: form.get("consentEducation") === "on",
      consentPhone,
      consentEmail,
      consentSms,
      consentMarketing: consentPhone || consentEmail || consentSms,
      consentMatchingShare: form.get("consentMatchingShare") === "on",
      turnstileToken,
    });
  }

  return (
    <form
      className="rounded-[16px] border border-[var(--altus-border)] bg-white p-6 shadow-[var(--altus-shadow)] md:p-8"
      onSubmit={(e) => void handleSubmit(e)}
    >
      <p className="text-[11px] font-bold tracking-[0.14em] text-[var(--altus-blue)]">
        CONTACT &amp; CONSENT
      </p>
      <h2 className="mt-2 text-xl font-bold text-[var(--altus-text)] md:text-2xl">
        How should we reach you before scheduling?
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
          Required acknowledgment
        </legend>
        <p className="text-[10px] uppercase tracking-wide text-[var(--altus-text-secondary)]">
          Consent version {HIGHWATER_PUBLIC_CONSENT_VERSION}
        </p>
        <label className="flex items-start gap-3 text-sm text-[var(--altus-text-secondary)]">
          <input
            required
            type="checkbox"
            name="consentEducation"
            className="mt-1 h-5 w-5 shrink-0"
          />
          <span>
            <span className="font-semibold text-[var(--altus-text)]">
              Required to continue.{" "}
            </span>
            I agree to the{" "}
            <a
              href="/privacy-policy"
              className="font-semibold text-[var(--altus-blue)] underline"
              target="_blank"
              rel="noreferrer"
            >
              Privacy Policy
            </a>{" "}
            and{" "}
            <a
              href="/terms"
              className="font-semibold text-[var(--altus-blue)] underline"
              target="_blank"
              rel="noreferrer"
            >
              Terms of Use
            </a>{" "}
            and authorize Highwater Capital to use my submitted information to
            process my assessment and respond to my requested consultation or
            callback.
          </span>
        </label>
        {/* Optional marketing / matching remain off unless separately authorized. */}
        <input type="hidden" name="consentPhone" value="" />
        <input type="hidden" name="consentEmail" value="" />
        <input type="hidden" name="consentSms" value="" />
        <input type="hidden" name="consentMatchingShare" value="" />
      </fieldset>

      {turnstileSiteKey ? (
        <div className="mt-5">
          <TurnstileWidget
            siteKey={turnstileSiteKey}
            action="public_lead_submit"
            onToken={setTurnstileToken}
          />
        </div>
      ) : null}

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
        {submitting ? "Saving…" : "Continue to next steps"}
      </button>
    </form>
  );
}

function NextStepSelection(props: {
  organizationSlug: string;
  campaignSlug: string;
  sessionId: string;
  resumeToken: string;
  leadId: string;
  onSelectConsultation: () => void;
  onSelectCallback: () => void;
  onSelectResources: () => void | Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <section className="rounded-[16px] border border-[var(--altus-border)] bg-white p-6 shadow-[var(--altus-shadow)] md:p-8">
      <p className="text-[11px] font-bold tracking-[0.14em] text-[var(--altus-blue)]">
        QUESTION 25
      </p>
      <h2 className="mt-2 text-xl font-bold text-[var(--altus-text)] md:text-2xl">
        How would you like to take the next step?
      </h2>
      <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
        Choose the option that best fits your needs. There is no obligation to
        purchase anything.
      </p>
      <div className="mt-6 grid gap-3">
        {RETIREMENT_NEXT_STEP_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                if (option.id === "consultation") props.onSelectConsultation();
                else if (option.id === "callback") props.onSelectCallback();
                else await props.onSelectResources();
              } finally {
                setBusy(false);
              }
            }}
            className="flex min-h-[5.5rem] items-start gap-4 rounded-2xl border border-[var(--altus-border)] bg-[var(--altus-soft)]/40 p-4 text-left transition hover:border-[var(--altus-blue)] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--altus-blue)] disabled:opacity-60"
          >
            <span className="mt-0.5 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--hw-border)] bg-white">
              <HwIcon name={option.icon} size="md" />
            </span>
            <span>
              <span className="block text-base font-bold text-[var(--altus-text)]">
                {option.label}
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-[var(--altus-text-secondary)]">
                {option.description}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

function CallbackPreferenceStep(props: {
  preferredContact: string;
  onSubmit: (input: {
    preferredContact: string;
    preferredCallbackWindow: string;
  }) => Promise<void>;
  onBack: () => void;
}) {
  const [preferredContact, setPreferredContact] = useState(
    props.preferredContact || "Phone",
  );
  const [windowPref, setWindowPref] = useState("Morning (9am–12pm)");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <section className="rounded-[16px] border border-[var(--altus-border)] bg-white p-6 shadow-[var(--altus-shadow)] md:p-8">
      <p className="text-[11px] font-bold tracking-[0.14em] text-[var(--altus-blue)]">
        CALLBACK PREFERENCES
      </p>
      <h2 className="mt-2 text-xl font-bold text-[var(--altus-text)] md:text-2xl">
        How should we reach you?
      </h2>
      <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
        Share your preferred contact method and a convenient callback window.
        Availability depends on authorized follow-up capacity.
      </p>
      <label className="mt-5 block space-y-1 text-sm font-semibold">
        Preferred contact method
        <select
          className="min-h-11 w-full rounded-[10px] border border-[var(--altus-border)] px-3 py-2 text-sm font-normal"
          value={preferredContact}
          onChange={(e) => setPreferredContact(e.target.value)}
        >
          <option value="Phone">Phone</option>
          <option value="Email">Email</option>
          <option value="SMS">SMS</option>
        </select>
      </label>
      <label className="mt-4 block space-y-1 text-sm font-semibold">
        Preferred callback window
        <select
          className="min-h-11 w-full rounded-[10px] border border-[var(--altus-border)] px-3 py-2 text-sm font-normal"
          value={windowPref}
          onChange={(e) => setWindowPref(e.target.value)}
        >
          <option>Morning (9am–12pm)</option>
          <option>Afternoon (12pm–4pm)</option>
          <option>Evening (4pm–7pm)</option>
          <option>Anytime during business hours</option>
        </select>
      </label>
      {error ? (
        <p className="mt-3 text-sm text-[var(--altus-danger)]" role="alert">
          {error}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          className="min-h-11 rounded-md border border-[var(--altus-border)] px-4 text-sm font-semibold"
          onClick={props.onBack}
          disabled={busy}
        >
          Back
        </button>
        <button
          type="button"
          disabled={busy}
          className="min-h-11 rounded-md bg-[var(--altus-blue)] px-4 text-sm font-semibold text-white disabled:opacity-60"
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await props.onSubmit({
                preferredContact,
                preferredCallbackWindow: windowPref,
              });
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "Unable to save preferences",
              );
              setBusy(false);
            }
          }}
        >
          {busy ? "Saving…" : "Submit callback request"}
        </button>
      </div>
    </section>
  );
}

function ConsultationSchedulerStep(props: {
  questionNumber?: number;
  questionLabel: string;
  supportCopy?: string;
  illustrativeOnly?: boolean;
  organizationSlug: string;
  campaignSlug: string;
  sessionId: string;
  resumeToken: string;
  leadId: string;
  preferredContact: string;
  onSelectCallback?: () => void;
  onSelectResources?: () => void | Promise<void>;
  onBooked: (result: {
    icsPath: string | null;
    label: string;
    confirmed: boolean;
    message: string;
  }) => void;
  onSkip: (message: string) => void;
  onFallbackRequest: (input: {
    preferredDate: string;
    preferredTime: string;
    timeZone: string;
    preferredContact: string;
  }) => Promise<void>;
}) {
  const [duration, setDuration] = useState<30 | 60>(30);
  const [timeZone, setTimeZone] = useState("America/New_York");
  const [slots, setSlots] = useState<
    Array<{ date: string; time: string; timeZone: string; label: string }>
  >([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bookingNeedsRecovery, setBookingNeedsRecovery] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const dates = useMemo(
    () => [...new Set(slots.map((s) => s.date))].sort(),
    [slots],
  );
  const availableDateSet = useMemo(() => new Set(dates), [dates]);
  const timesForDate = useMemo(
    () => slots.filter((s) => s.date === selectedDate),
    [slots, selectedDate],
  );
  const nextAvailableDate = useMemo(() => {
    if (!selectedDate) return dates[0] ?? null;
    return dates.find((d) => d > selectedDate) ?? null;
  }, [dates, selectedDate]);
  const monthCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const first = new Date(year, month, 1);
    const startPad = (first.getDay() + 6) % 7; // Monday-first
    const gridStart = new Date(year, month, 1 - startPad);
    const cells: Array<{
      key: string;
      date: string;
      day: number;
      inMonth: boolean;
      available: boolean;
      weekend: boolean;
    }> = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const weekend = d.getDay() === 0 || d.getDay() === 6;
      cells.push({
        key: date,
        date,
        day: d.getDate(),
        inMonth: d.getMonth() === month,
        available: availableDateSet.has(date),
        weekend,
      });
    }
    return cells;
  }, [calendarMonth, availableDateSet]);

  function applyLoadedSlots(
    nextSlots: Array<{ date: string; time: string; timeZone: string; label: string }>,
  ) {
    setSlots(nextSlots);
    setSelectedTime("");
    const firstDate = [...new Set(nextSlots.map((s) => s.date))].sort()[0] ?? "";
    setSelectedDate(firstDate);
    if (firstDate) {
      const [y, m] = firstDate.split("-").map(Number);
      if (y && m) setCalendarMonth(new Date(y, m - 1, 1));
    }
  }

  function friendlySlotLabel(date: string, time: string, minutes: number) {
    const dateLabel = new Date(`${date}T12:00:00`).toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    return `${dateLabel} · ${formatAmPmFromHmm(time)} ET · ${minutes} minutes`;
  }

  function buildIllustrativeSlots(nextDuration: 30 | 60, zone: string) {
    const out: Array<{ date: string; time: string; timeZone: string; label: string }> =
      [];
    const base = new Date();
    for (let d = 1; d <= 5; d++) {
      const day = new Date(base);
      day.setDate(base.getDate() + d);
      if (day.getDay() === 0 || day.getDay() === 6) continue;
      const date = day.toISOString().slice(0, 10);
      for (const time of ["10:00", "14:00"] as const) {
        out.push({
          date,
          time,
          timeZone: zone,
          label: `Illustrative · ${date} ${time} (${nextDuration} min)`,
        });
      }
    }
    return out;
  }

  async function loadSlots(nextDuration: 30 | 60, zone: string) {
    setBusy(true);
    setError(null);
    try {
      if (props.illustrativeOnly) {
        applyLoadedSlots(buildIllustrativeSlots(nextDuration, zone));
        return;
      }
      const res = await fetch(
        `/api/public/appointment-slots?durationMinutes=${nextDuration}&timeZone=${encodeURIComponent(zone)}&organizationSlug=${encodeURIComponent(props.organizationSlug)}`,
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Unable to load times");
      const nextSlots = Array.isArray(json.slots) ? json.slots : [];
      applyLoadedSlots(nextSlots);
      if (nextSlots.length === 0) {
        setError(
          "No times available in this period. Request a callback or submit a preference below.",
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load times");
      setSlots([]);
      setSelectedDate("");
      setSelectedTime("");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void loadSlots(30, timeZone);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- boot once
  }, []);

  async function confirmBooking() {
    if (props.illustrativeOnly) {
      setError(
        "This is an educational preview. Appointments cannot be reserved here. Continue with educational resources below.",
      );
      return;
    }
    if (!selectedDate || !selectedTime) {
      setError("Select both a date and an available time to confirm.");
      return;
    }
    const slot = slots.find(
      (s) => s.date === selectedDate && s.time === selectedTime,
    );
    if (!slot) {
      setError("That time is no longer available. Choose another slot.");
      return;
    }
    setBusy(true);
    setError(null);
    setBookingNeedsRecovery(false);
    try {
      // Re-fetch slots to revalidate availability before confirm.
      const refresh = await fetch(
        `/api/public/appointment-slots?durationMinutes=${duration}&timeZone=${encodeURIComponent(timeZone)}&organizationSlug=${encodeURIComponent(props.organizationSlug)}`,
      );
      const refreshJson = await refresh.json();
      const fresh: Array<{ date: string; time: string }> = Array.isArray(
        refreshJson.slots,
      )
        ? refreshJson.slots
        : [];
      const stillOpen = fresh.some(
        (s) => s.date === slot.date && s.time === slot.time,
      );
      if (!stillOpen) {
        setError("That slot was just taken. Please select another time.");
        applyLoadedSlots(
          Array.isArray(refreshJson.slots) ? refreshJson.slots : [],
        );
        return;
      }

      const res = await fetch("/api/public/appointment-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationSlug: props.organizationSlug,
          campaignSlug: props.campaignSlug,
          sessionId: props.sessionId,
          resumeToken: props.resumeToken,
          leadId: props.leadId,
          preferredDate: slot.date,
          preferredTime: slot.time,
          timeZone: slot.timeZone || timeZone,
          durationMinutes: duration,
          preferredContact: props.preferredContact,
          action: "request",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const code = typeof json.code === "string" ? json.code : "";
        if (
          code === "FORBIDDEN" ||
          code === "SESSION_INVALID" ||
          code === "SESSION_MISMATCH" ||
          code === "NOT_FOUND"
        ) {
          setError(
            typeof json.error === "string" && json.error.length > 0
              ? json.error
              : "We could not match this booking to your current assessment. Please request a callback, or continue with educational resources.",
          );
          setBookingNeedsRecovery(true);
          return;
        }
        if (code === "CONFLICT" || code === "SLOT_UNAVAILABLE") {
          setError(
            "That time is no longer available. Please choose another time, or request a callback.",
          );
          applyLoadedSlots(
            Array.isArray(refreshJson.slots) ? refreshJson.slots : [],
          );
          return;
        }
        if (code === "PERSISTENCE_ERROR") {
          setError(
            typeof json.error === "string" && json.error.length > 0
              ? json.error
              : "We could not finalize your consultation reservation. Please retry, choose another time, or request a callback.",
          );
          setBookingNeedsRecovery(true);
          return;
        }
        throw new Error(
          typeof json.error === "string"
            ? json.error
            : "Unable to confirm that appointment right now.",
        );
      }
      props.onBooked({
        icsPath: typeof json.icsPath === "string" ? json.icsPath : null,
        label: friendlySlotLabel(slot.date, slot.time, duration),
        confirmed: Boolean(json.confirmed),
        message:
          json.message ||
          "Consultation preference saved. Your agent will confirm final details.",
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to confirm that appointment right now. You can request a callback instead.",
      );
      setBookingNeedsRecovery(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="consultation-scheduler"
      className="rounded-[16px] border border-[var(--altus-border)] bg-white p-6 shadow-[var(--altus-shadow)] md:p-8"
    >
      <p className="text-[11px] font-bold tracking-[0.14em] text-[var(--altus-blue)]">
        QUESTION {props.questionNumber ?? 25}
        {props.illustrativeOnly ? " · EDUCATIONAL PREVIEW" : ""}
      </p>
      <h2 className="mt-2 text-xl font-bold text-[var(--altus-text)] md:text-2xl">
        {props.questionLabel}
      </h2>
      <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
        {props.supportCopy ??
          "Schedule a free consultation to discuss your retirement goals, explore your options and ask questions."}
      </p>
      {props.illustrativeOnly ? (
        <p
          className="mt-3 rounded-[10px] border border-[var(--altus-border)] bg-[var(--altus-soft)] px-3 py-2 text-sm text-[var(--altus-text)]"
          role="status"
        >
          Times below are illustrative samples for education only — not real
          availability and not bookable.
        </p>
      ) : null}

      <p className="mt-4 text-sm font-semibold text-[var(--altus-text)]">
        All consultation times are shown in Eastern Time (ET).
      </p>
      <p className="mt-1 text-xs text-[var(--altus-text-secondary)]">
        Monday–Friday · 9:00 AM–5:00 PM ET · 30-minute meetings · 2-hour notice
      </p>

      <fieldset className="mt-4">
        <legend className="text-sm font-semibold">Consultation date</legend>
        {dates.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
            {busy
              ? "Loading available dates…"
              : "No times available in this period."}
          </p>
        ) : (
          <div className="mt-3 rounded-[14px] border border-[var(--altus-border)] bg-[var(--altus-soft)]/40 p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <button
                type="button"
                className="min-h-11 min-w-11 rounded-md border border-[var(--altus-border)] bg-white px-3 text-sm font-semibold"
                aria-label="Previous month"
                onClick={() =>
                  setCalendarMonth(
                    (m) => new Date(m.getFullYear(), m.getMonth() - 1, 1),
                  )
                }
              >
                ‹
              </button>
              <p className="text-base font-bold text-[var(--altus-text)]">
                {calendarMonth.toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </p>
              <button
                type="button"
                className="min-h-11 min-w-11 rounded-md border border-[var(--altus-border)] bg-white px-3 text-sm font-semibold"
                aria-label="Next month"
                onClick={() =>
                  setCalendarMonth(
                    (m) => new Date(m.getFullYear(), m.getMonth() + 1, 1),
                  )
                }
              >
                ›
              </button>
            </div>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase tracking-wide text-[var(--altus-text-secondary)] sm:text-xs">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
                <div key={d} className="py-1">
                  {d}
                </div>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {monthCells.map((cell) => {
                const selected = selectedDate === cell.date;
                const disabled = !cell.available;
                return (
                  <button
                    key={cell.key}
                    type="button"
                    disabled={disabled}
                    aria-label={`${cell.date}${cell.available ? " available" : " unavailable"}`}
                    aria-pressed={selected}
                    onClick={() => {
                      setSelectedDate(cell.date);
                      setSelectedTime("");
                      setError(null);
                    }}
                    className={`min-h-11 rounded-[10px] text-sm font-semibold transition ${
                      !cell.inMonth
                        ? "text-[var(--altus-text-secondary)]/50"
                        : ""
                    } ${
                      selected
                        ? "border-2 border-[var(--altus-blue)] bg-[var(--altus-blue)] text-white"
                        : cell.available
                          ? "border border-[var(--altus-blue)]/40 bg-white text-[var(--altus-blue)] hover:bg-[var(--altus-soft)]"
                          : "cursor-not-allowed border border-transparent bg-transparent text-[var(--altus-text-secondary)]/40 line-through"
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-xs text-[var(--altus-text-secondary)]">
              Available dates are highlighted. Weekends and filled weekdays are
              unavailable.
            </p>
          </div>
        )}
      </fieldset>

      <fieldset className="mt-4">
        <legend className="text-sm font-semibold">Available times</legend>
        {!selectedDate ? (
          <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
            {dates.length === 0
              ? "No bookable appointments are published for this period."
              : "Choose a date to see open times."}
          </p>
        ) : timesForDate.length === 0 ? (
          <div className="mt-2 space-y-3 text-sm text-[var(--altus-text-secondary)]">
            <p>No open times on this date.</p>
            {nextAvailableDate ? (
              <button
                type="button"
                className="min-h-11 rounded-md border border-[var(--altus-border)] bg-white px-4 text-sm font-semibold text-[var(--altus-text)]"
                onClick={() => {
                  setSelectedDate(nextAvailableDate);
                  setSelectedTime("");
                  setError(null);
                }}
              >
                Show next available —{" "}
                {new Date(`${nextAvailableDate}T12:00:00`).toLocaleDateString(
                  "en-US",
                  { weekday: "short", month: "short", day: "numeric" },
                )}
              </button>
            ) : null}
            {props.onSelectCallback ? (
              <button
                type="button"
                disabled={busy}
                onClick={props.onSelectCallback}
                className="min-h-11 rounded-md border border-[var(--altus-border)] px-4 text-sm font-semibold text-[var(--altus-text)]"
              >
                Request a callback instead
              </button>
            ) : null}
          </div>
        ) : (
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {timesForDate.map((s) => {
              const selected = selectedTime === s.time;
              return (
                <button
                  key={`${s.date}|${s.time}`}
                  type="button"
                  onClick={() => setSelectedTime(s.time)}
                  className={`min-h-12 rounded-[10px] border px-3 py-2 text-base font-semibold ${
                    selected
                      ? "border-[var(--altus-blue)] bg-[var(--altus-soft)] text-[var(--altus-blue)]"
                      : "border-[var(--altus-border)]"
                  }`}
                >
                  {formatAmPmFromHmm(s.time)}
                </button>
              );
            })}
          </div>
        )}
      </fieldset>

      {error ? (
        <p className="mt-3 text-sm text-red-700" role="alert">
          {error.includes("Lead does not belong") ||
          error.includes("SLOT") ||
          error.includes("session")
            ? "That time is no longer available. Please choose another appointment or request a callback."
            : error}
        </p>
      ) : null}

      {selectedDate && selectedTime ? (
        <div className="mt-4 rounded-[12px] border border-[var(--altus-border)] bg-[var(--altus-soft)] px-4 py-3 text-sm text-[var(--altus-text)]">
          <p className="font-semibold">Selected appointment</p>
          <p className="mt-1">
            {new Date(`${selectedDate}T12:00:00`).toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}{" "}
            · {formatAmPmFromHmm(selectedTime)} ET · {duration} minutes
          </p>
        </div>
      ) : null}

      {bookingNeedsRecovery && !props.illustrativeOnly ? (
        <div className="mt-4 rounded-[12px] border border-[var(--altus-border)] bg-[var(--altus-soft)] p-4">
          <p className="text-sm font-semibold text-[var(--altus-text)]">
            Need help finishing?
          </p>
          <p className="mt-1 text-sm text-[var(--altus-text-secondary)]">
            Your assessment answers are saved. Request a callback and an agent
            will follow up — this does not reserve a calendar time.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            {props.onSelectCallback ? (
              <button
                type="button"
                disabled={busy}
                onClick={props.onSelectCallback}
                className="min-h-11 rounded-md bg-[var(--altus-blue)] px-4 text-sm font-semibold text-white"
              >
                Request a callback instead
              </button>
            ) : null}
            {props.onSelectResources ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void props.onSelectResources?.()}
                className="min-h-11 rounded-md border border-[var(--altus-border)] bg-white px-4 text-sm font-semibold"
              >
                Educational resources only
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={
            busy ||
            props.illustrativeOnly ||
            !selectedDate ||
            !selectedTime
          }
          onClick={() => void confirmBooking()}
          className="min-h-12 rounded-md bg-[var(--altus-blue)] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50"
        >
          {busy
            ? "Confirming…"
            : props.illustrativeOnly
              ? "Preview only — not bookable"
              : "Confirm My Free Consultation"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            props.onSkip(
              props.illustrativeOnly
                ? "Educational preview complete — continue with resources."
                : "No appointment confirmed. Educational follow-up only — an agent may contact you based on your consent preferences.",
            )
          }
          className="min-h-12 rounded-md border border-[var(--altus-border)] px-5 py-3 text-sm font-semibold"
        >
          {props.illustrativeOnly
            ? "Continue with educational resources"
            : "Continue without booking"}
        </button>
      </div>

      {!props.illustrativeOnly && slots.length === 0 ? (
        <div className="mt-6 rounded-[12px] border border-[var(--altus-border)] bg-[var(--altus-soft)] p-4">
          <p className="text-sm font-semibold text-[var(--altus-text)]">
            Prefer a different time?
          </p>
          <p className="mt-1 text-sm text-[var(--altus-text-secondary)]">
            Submit a preference request (not a confirmed booking) or continue
            education-only.
          </p>
          <button
            type="button"
            className="mt-3 min-h-11 rounded-md border border-[var(--altus-border)] bg-white px-4 text-sm font-semibold"
            onClick={() =>
              void props.onFallbackRequest({
                preferredDate: selectedDate || new Date().toISOString().slice(0, 10),
                preferredTime: selectedTime || "10:00",
                timeZone,
                preferredContact: props.preferredContact,
              })
            }
          >
            Submit preference request
          </button>
        </div>
      ) : null}

      {props.onSelectCallback || props.onSelectResources ? (
        <div className="mt-8 border-t border-[var(--altus-border)] pt-6">
          <p className="text-sm font-semibold text-[var(--altus-text)]">
            Other ways to continue
          </p>
          <p className="mt-1 text-sm text-[var(--altus-text-secondary)]">
            Scheduling is recommended. You can also request a callback or
            continue with educational resources only.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {props.onSelectCallback ? (
              <button
                type="button"
                disabled={busy}
                onClick={props.onSelectCallback}
                className="min-h-11 rounded-md border border-[var(--altus-border)] px-4 text-sm font-semibold"
              >
                Prefer a callback instead
              </button>
            ) : null}
            {props.onSelectResources ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void props.onSelectResources?.()}
                className="min-h-11 rounded-md border border-[var(--altus-border)] px-4 text-sm font-semibold"
              >
                Educational resources only
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
