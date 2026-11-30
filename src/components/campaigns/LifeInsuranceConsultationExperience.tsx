"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { FLORIDA_LIFE_INSURANCE_CONSULTATION_V1 } from "@/application/life-insurance/assessmentDefinition";
import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import {
  LIFE_INSURANCE_CONSENT_EDUCATION_TEXT,
  LIFE_INSURANCE_CONSULTATION_CONSENT_VERSION,
  lifeInsuranceContactTextForAgency,
  lifeInsuranceSmsTextForAgency,
} from "@/domain/compliance/consent";
import { readAcquisitionAttribution } from "@/lib/acquisition/attribution";
import {
  grantAnalyticsConsent,
  trackAcquisitionEvent,
  looksLikeTestInquiry,
} from "@/lib/acquisition/analytics";

type Props = {
  organizationSlug: string;
  campaignSlug: string;
  headline: string;
  support: string;
  cta: string;
  thankYou: string;
  brandingName: string;
  privacyUrl?: string | null;
  termsUrl?: string | null;
};

function readAttribution() {
  return readAcquisitionAttribution();
}

/**
 * Subscriber-org Florida life insurance consultation funnel.
 * Agency branding first — not Highwater marketplace matching UI.
 * Minimal fields: name, email, phone, state, preferred contact + consents.
 */
export function LifeInsuranceConsultationExperience(props: Props) {
  const questions = FLORIDA_LIFE_INSURANCE_CONSULTATION_V1.questions;
  const [phase, setPhase] = useState<
    "intro" | "questions" | "contact" | "booking" | "done"
  >("intro");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [startedAt] = useState(() => new Date().toISOString());
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [resumeToken, setResumeToken] = useState<string | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [leadId, setLeadId] = useState<string | null>(null);
  const [icsPath, setIcsPath] = useState<string | null>(null);
  const turnstileSiteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";

  const current = questions[index];
  const progress = useMemo(
    () => Math.round((Object.keys(answers).length / questions.length) * 100),
    [answers, questions.length],
  );

  useEffect(() => {
    trackAcquisitionEvent("landing_page_view", {
      dedupeKey: `landing:${props.organizationSlug}/${props.campaignSlug}`,
      organization_slug: props.organizationSlug,
      campaign_slug: props.campaignSlug,
      template: "life_insurance",
    });
  }, [props.organizationSlug, props.campaignSlug]);

  async function ensureSession() {
    if (sessionReady && sessionId && resumeToken) return;
    const response = await fetch("/api/public/assessment-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationSlug: props.organizationSlug,
        campaignSlug: props.campaignSlug,
        attribution: readAttribution(),
      }),
    });
    const json = await response.json();
    if (!response.ok) {
      throw new Error(json.error ?? "Unable to start consultation session");
    }
    setSessionId(json.sessionId);
    setResumeToken(json.resumeToken);
    setSessionReady(true);
  }

  async function startQuestions() {
    setError(null);
    try {
      trackAcquisitionEvent("consultation_cta_click", {
        dedupeKey: `cta:${props.organizationSlug}/${props.campaignSlug}`,
        organization_slug: props.organizationSlug,
        campaign_slug: props.campaignSlug,
      });
      await ensureSession();
      setPhase("questions");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start");
    }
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
    consentSms: boolean;
  }) {
    if (!contact.consentEducation) {
      setError("Please acknowledge the educational notice to continue.");
      return;
    }
    const prefersSms = /^(sms|text)$/i.test(contact.preferredContact);
    if (prefersSms && !contact.consentSms) {
      setError("Please agree to transactional text messages to use SMS as preferred contact.");
      return;
    }
    if (!sessionId || !resumeToken) {
      setError("Consultation session is not ready. Please restart.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      if (contact.consentMarketing) {
        grantAnalyticsConsent();
      }
      const isTest = looksLikeTestInquiry({
        email: contact.email,
        lastName: contact.lastName,
      });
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
            businessName: "",
            email: contact.email,
            phone: contact.phone,
            state: contact.state,
            preferredContact: contact.preferredContact,
            consentEducation: true,
            consentMarketing: contact.consentMarketing,
            consentSms: contact.consentSms,
            consentMatchingShare: false,
          },
          appointmentRequested: true,
          attribution: readAttribution(),
          sessionId,
          resumeToken,
          honeypot,
          turnstileToken,
          submissionStartedAt: startedAt,
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Submission failed");
      if (json.leadId) setLeadId(String(json.leadId));
      trackAcquisitionEvent("generate_lead", {
        dedupeKey: `lead:${String(json.leadId ?? sessionId)}`,
        organization_slug: props.organizationSlug,
        campaign_slug: props.campaignSlug,
        excludeFromBusinessReporting: isTest,
      });
      setPhase("booking");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[linear-gradient(165deg,#F3F7F5_0%,#E7F0EC_42%,#F7F5F1_100%)]">
      <header className="border-b border-[#1F6F5B]/15 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between px-5">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1F6F5B]">
              Florida licensed
            </p>
            <div className="text-lg font-semibold tracking-tight text-[#0B3D2E]">
              {props.brandingName}
            </div>
          </div>
          <div className="text-xs font-semibold text-[#4D6B60]">
            ~{FLORIDA_LIFE_INSURANCE_CONSULTATION_V1.estimatedMinutes} min
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[720px] px-5 py-8 md:py-12">
        {phase === "intro" && (
          <section className="overflow-hidden rounded-[18px] bg-[linear-gradient(145deg,#0B3D2E_0%,#145A48_48%,#1F6F5B_100%)] p-8 text-white shadow-[0_24px_60px_rgba(11,61,46,0.28)] md:p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/75">
              {props.brandingName}
            </p>
            <h1 className="mt-4 max-w-[18ch] text-3xl font-bold leading-tight tracking-tight md:text-4xl">
              {props.headline}
            </h1>
            <p className="mt-4 max-w-[36ch] text-sm leading-relaxed text-white/90 md:text-base">
              {props.support}
            </p>
            <button
              type="button"
              className="mt-8 min-h-12 rounded-md bg-white px-5 py-3 text-sm font-semibold text-[#0B3D2E] transition hover:bg-[#F3F7F5]"
              onClick={() => void startQuestions()}
            >
              {props.cta}
            </button>
            {error ? <p className="mt-3 text-sm text-red-100">{error}</p> : null}
          </section>
        )}

        {phase === "questions" && current && (
          <section className="rounded-[14px] border border-[#1F6F5B]/15 bg-white p-6 shadow-sm md:p-8">
            <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-[#E7F0EC]">
              <div
                className="h-full bg-[#1F6F5B] transition-[width] duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs font-semibold text-[#4D6B60]">
              Question {index + 1} of {questions.length}
            </p>
            <h2 className="mt-2 text-xl font-bold text-[#0B3D2E] md:text-2xl">
              {current.prompt}
            </h2>
            <div className="mt-5 space-y-2" role="radiogroup">
              {current.options.map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={answers[current.key] === option}
                  onClick={() => {
                    const next = { ...answers, [current.key]: option };
                    setAnswers(next);
                    if (index + 1 >= questions.length) {
                      trackAcquisitionEvent("lead_form_start", {
                        dedupeKey: `form_start:${props.organizationSlug}/${props.campaignSlug}`,
                        organization_slug: props.organizationSlug,
                        campaign_slug: props.campaignSlug,
                      });
                      setPhase("contact");
                    } else {
                      setIndex(index + 1);
                    }
                  }}
                  className="block min-h-12 w-full rounded-[10px] border border-[#1F6F5B]/18 px-4 py-3 text-left text-sm font-medium text-[#0B3D2E] transition hover:border-[#1F6F5B] hover:bg-[#F3F7F5]"
                >
                  {option}
                </button>
              ))}
            </div>
            <label className="absolute left-[-10000px] h-px w-px overflow-hidden">
              Company website
              <input
                tabIndex={-1}
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </label>
          </section>
        )}

        {phase === "contact" && (
          <ContactForm
            brandingName={props.brandingName}
            defaultState={answers.state === "Other" ? "" : answers.state || "FL"}
            error={error}
            submitting={submitting}
            turnstileSiteKey={turnstileSiteKey}
            privacyUrl={props.privacyUrl}
            termsUrl={props.termsUrl}
            onTurnstileToken={setTurnstileToken}
            onSubmit={submit}
          />
        )}

        {phase === "booking" && sessionId && resumeToken && leadId ? (
          <ConsultationBookingStep
            brandingName={props.brandingName}
            organizationSlug={props.organizationSlug}
            campaignSlug={props.campaignSlug}
            sessionId={sessionId}
            resumeToken={resumeToken}
            leadId={leadId}
            onBooked={(path) => {
              setIcsPath(path);
              setPhase("done");
            }}
            onSkip={() => setPhase("done")}
          />
        ) : null}

        {phase === "done" && (
          <section className="rounded-[14px] border border-[#1F6F5B]/15 bg-white p-8 text-center shadow-sm md:p-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#1F6F5B]">
              {props.brandingName}
            </p>
            <h2 className="mt-3 text-2xl font-bold text-[#0B3D2E]">
              Request received
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4D6B60]">
              {props.thankYou}
            </p>
            {icsPath ? (
              <a
                href={icsPath}
                className="mt-5 inline-flex min-h-11 items-center justify-center rounded-md bg-[#1F6F5B] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Download Apple Calendar invite (.ics)
              </a>
            ) : null}
            <p className="mt-3 text-xs text-[#4D6B60]">
              .ics downloads work with Apple Calendar. This is not automatic iCloud
              sync.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}

function ConsultationBookingStep(props: {
  brandingName: string;
  organizationSlug: string;
  campaignSlug: string;
  sessionId: string;
  resumeToken: string;
  leadId: string;
  onBooked: (icsPath: string | null) => void;
  onSkip: () => void;
}) {
  const [duration, setDuration] = useState<30 | 60>(30);
  const [slots, setSlots] = useState<
    Array<{ date: string; time: string; timeZone: string; label: string }>
  >([]);
  const [selected, setSelected] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadSlots(nextDuration: 30 | 60) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/public/appointment-slots?durationMinutes=${nextDuration}&timeZone=${encodeURIComponent("America/New_York")}`,
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Unable to load times");
      setSlots(Array.isArray(json.slots) ? json.slots : []);
      setSelected("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load times");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void loadSlots(30);
  }, []);

  async function book() {
    const slot = slots.find((s) => `${s.date}|${s.time}` === selected);
    if (!slot) {
      setError("Select an available consultation time.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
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
          timeZone: slot.timeZone || "America/New_York",
          durationMinutes: duration,
          action: "request",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Unable to book");
      trackAcquisitionEvent("appointment_booked", {
        dedupeKey: `appt:${props.leadId}`,
        organization_slug: props.organizationSlug,
        campaign_slug: props.campaignSlug,
        duration_minutes: duration,
      });
      props.onBooked(typeof json.icsPath === "string" ? json.icsPath : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to book");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-[14px] border border-[#1F6F5B]/15 bg-white p-6 shadow-sm md:p-8">
      <h2 className="text-xl font-bold text-[#0B3D2E]">Choose a consultation time</h2>
      <p className="mt-1 text-sm text-[#4D6B60]">
        America/New_York windows · {props.brandingName}. You can reschedule or cancel
        later with your confirmation details.
      </p>
      <div className="mt-4 flex gap-2">
        {[30, 60].map((mins) => (
          <button
            key={mins}
            type="button"
            className={`min-h-11 rounded-md px-4 text-sm font-semibold ${
              duration === mins
                ? "bg-[#1F6F5B] text-white"
                : "border border-[#1F6F5B]/20 text-[#0B3D2E]"
            }`}
            onClick={() => {
              setDuration(mins as 30 | 60);
              void loadSlots(mins as 30 | 60);
            }}
          >
            {mins} minutes
          </button>
        ))}
      </div>
      <label className="mt-4 block space-y-1 text-sm font-semibold text-[#0B3D2E]">
        Available times
        <select
          className="min-h-11 w-full rounded-[8px] border border-[#1F6F5B]/20 px-3 py-2 text-sm font-normal"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
        >
          <option value="">Select a time</option>
          {slots.map((s) => (
            <option key={`${s.date}|${s.time}`} value={`${s.date}|${s.time}`}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      <div className="mt-5 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => void book()}
          className="min-h-11 rounded-md bg-[#1F6F5B] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Saving…" : "Confirm preferred time"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={props.onSkip}
          className="min-h-11 rounded-md border border-[#1F6F5B]/20 px-4 py-2.5 text-sm font-semibold text-[#0B3D2E]"
        >
          Skip for now
        </button>
      </div>
    </section>
  );
}

function ContactForm({
  brandingName,
  defaultState,
  onSubmit,
  submitting,
  error,
  turnstileSiteKey,
  privacyUrl,
  termsUrl,
  onTurnstileToken,
}: {
  brandingName: string;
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
    consentSms: boolean;
  }) => Promise<void>;
  submitting: boolean;
  error: string | null;
  turnstileSiteKey: string;
  privacyUrl?: string | null;
  termsUrl?: string | null;
  onTurnstileToken: (token: string | null) => void;
}) {
  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    await onSubmit({
      firstName: String(form.get("firstName") ?? ""),
      lastName: String(form.get("lastName") ?? ""),
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? ""),
      state: String(form.get("state") ?? "FL").toUpperCase(),
      preferredContact: String(form.get("preferredContact") ?? "Phone"),
      consentEducation: form.get("consentEducation") === "on",
      consentMarketing: form.get("consentContact") === "on",
      consentSms: form.get("consentSms") === "on",
    });
  }

  return (
    <form
      className="rounded-[14px] border border-[#1F6F5B]/15 bg-white p-6 shadow-sm md:p-8"
      onSubmit={(e) => void handleSubmit(e)}
    >
      <h2 className="text-xl font-bold text-[#0B3D2E] md:text-2xl">
        Request your consultation
      </h2>
      <p className="mt-1 text-sm text-[#4D6B60]">
        A licensed agent from {brandingName} will follow up.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {[
          ["firstName", "First name"],
          ["lastName", "Last name"],
          ["email", "Email"],
          ["phone", "Phone"],
        ].map(([name, label]) => (
          <label key={name} className="block space-y-1 text-sm font-semibold text-[#0B3D2E]">
            {label}
            <input
              required
              name={name}
              autoComplete={
                name === "email"
                  ? "email"
                  : name === "phone"
                    ? "tel"
                    : name === "firstName"
                      ? "given-name"
                      : "family-name"
              }
              className="min-h-12 w-full rounded-[8px] border border-[#1F6F5B]/20 px-3 py-2 text-sm font-normal"
            />
          </label>
        ))}
        <label className="block space-y-1 text-sm font-semibold text-[#0B3D2E]">
          State
          <input
            required
            name="state"
            defaultValue={defaultState || "FL"}
            maxLength={2}
            className="min-h-12 w-full rounded-[8px] border border-[#1F6F5B]/20 px-3 py-2 text-sm font-normal uppercase"
          />
        </label>
        <label className="block space-y-1 text-sm font-semibold text-[#0B3D2E]">
          Preferred contact
          <select
            name="preferredContact"
            className="min-h-12 w-full rounded-[8px] border border-[#1F6F5B]/20 px-3 py-2 text-sm"
            defaultValue="Phone"
          >
            <option>Phone</option>
            <option>Email</option>
            <option>SMS</option>
          </select>
        </label>
      </div>
      <label className="mt-4 flex items-start gap-3 text-sm text-[#0B3D2E]">
        <input
          required
          type="checkbox"
          name="consentEducation"
          className="mt-1 h-5 w-5"
        />
        <span>{LIFE_INSURANCE_CONSENT_EDUCATION_TEXT}</span>
      </label>
      <label className="mt-3 flex items-start gap-3 text-sm text-[#0B3D2E]">
        <input type="checkbox" name="consentContact" className="mt-1 h-5 w-5" />
        <span>{lifeInsuranceContactTextForAgency(brandingName)}</span>
      </label>
      <label className="mt-3 flex items-start gap-3 text-sm text-[#0B3D2E]">
        <input type="checkbox" name="consentSms" className="mt-1 h-5 w-5" />
        <span>{lifeInsuranceSmsTextForAgency(brandingName)}</span>
      </label>
      <p className="mt-3 text-xs text-[#4D6B60]">
        Consent version {LIFE_INSURANCE_CONSULTATION_CONSENT_VERSION}
        {privacyUrl || termsUrl ? (
          <>
            {" · "}
            {privacyUrl ? (
              <a
                href={privacyUrl}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2"
              >
                Privacy
              </a>
            ) : null}
            {privacyUrl && termsUrl ? " · " : null}
            {termsUrl ? (
              <a
                href={termsUrl}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2"
              >
                Terms
              </a>
            ) : null}
          </>
        ) : null}
        {" · "}
        Optional contact and SMS are not required to submit.
      </p>
      {turnstileSiteKey ? (
        <div className="mt-4">
          <TurnstileWidget
            siteKey={turnstileSiteKey}
            action="public_lead_submit"
            onToken={onTurnstileToken}
          />
        </div>
      ) : null}
      {error ? <p className="mt-3 text-sm text-red-700">{error}</p> : null}
      <button
        type="submit"
        disabled={submitting}
        className="mt-5 min-h-12 rounded-md bg-[#1F6F5B] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#145A48] disabled:opacity-60"
      >
        {submitting ? "Submitting…" : "Request consultation"}
      </button>
    </form>
  );
}
