"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import {
  buildDiscoveryAnswerPayload,
  getApplicableDiscoveryQuestions,
  isRetirementAnnuityInterest,
  resolveDiscoveryIntakeCampaign,
  CONSUMER_DISCOVERY_QUIZ_VERSION,
} from "@/application/growth/consumerDiscoveryQuizDefinition";
import { TurnstileWidget } from "@/components/security/TurnstileWidget";
import { HwButton, hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import { HwCard } from "@/components/highwater/ui/HwCard";
import { HwIcon } from "@/components/highwater/ui/HwIcon";
import {
  LIFE_INSURANCE_CONSENT_EDUCATION_TEXT,
  LIFE_INSURANCE_CONSULTATION_CONSENT_VERSION,
  lifeInsuranceContactTextForAgency,
  lifeInsuranceSmsTextForAgency,
} from "@/domain/compliance/consent";
import { readAcquisitionAttribution } from "@/lib/acquisition/attribution";
import {
  grantAnalyticsConsent,
  looksLikeTestInquiry,
  trackAcquisitionEvent,
} from "@/lib/acquisition/analytics";

type Phase = "questions" | "contact" | "gated" | "done";

/**
 * Homepage discovery quiz — stays on Highwater; submits to ALTUS public APIs
 * only when the selected path is an authorized campaign (life today).
 */
export function ConsumerDiscoveryQuiz() {
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("questions");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [resumeToken, setResumeToken] = useState<string | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [leadId, setLeadId] = useState<string | null>(null);

  const turnstileSiteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";

  const questions = useMemo(
    () => getApplicableDiscoveryQuestions(answers),
    [answers],
  );
  const current = questions[index];
  const progress = questions.length
    ? Math.round(((index + (phase === "questions" ? 0 : 1)) / (questions.length + 1)) * 100)
    : 0;

  function selectOption(value: string) {
    if (!current) return;
    setAnswers((prev) => ({ ...prev, [current.id]: value }));
    setError(null);
  }

  function goBack() {
    setError(null);
    if (phase === "contact" || phase === "gated") {
      setPhase("questions");
      setIndex(Math.max(0, questions.length - 1));
      return;
    }
    if (index > 0) setIndex((i) => i - 1);
  }

  function goContinue() {
    if (!current) return;
    if (current.required && !answers[current.id]) {
      setError("Please select an option to continue.");
      return;
    }
    setError(null);
    const nextAnswers = { ...answers };
    const nextList = getApplicableDiscoveryQuestions(nextAnswers);
    if (index < nextList.length - 1) {
      setIndex((i) => i + 1);
      return;
    }
    // Finished questions → contact or gated
    if (isRetirementAnnuityInterest(nextAnswers)) {
      const next = nextAnswers.preferred_next_step;
      if (next === "schedule_consultation" || next === "request_callback") {
        setPhase("gated");
        trackAcquisitionEvent("consultation_cta_click", {
          dedupeKey: `gated:${nextAnswers.customer_interest}`,
          organization_slug: "rhp-insurance",
          campaign_slug: "pending_retirement_annuity",
          template: "discovery_gated",
        });
        return;
      }
    }
    const campaign = resolveDiscoveryIntakeCampaign(nextAnswers);
    if (!campaign) {
      setPhase("done");
      trackAcquisitionEvent("consultation_cta_click", {
        dedupeKey: `edu:${nextAnswers.customer_interest ?? "none"}`,
        organization_slug: "highwater",
        template: "discovery_education",
      });
      return;
    }
    trackAcquisitionEvent("lead_form_start", {
      dedupeKey: `form:${campaign.organizationSlug}/${campaign.campaignSlug}`,
      organization_slug: campaign.organizationSlug,
      campaign_slug: campaign.campaignSlug,
    });
    setPhase("contact");
  }

  async function ensureSession(organizationSlug: string, campaignSlug: string) {
    if (sessionId && resumeToken) return { sessionId, resumeToken };
    const response = await fetch("/api/public/assessment-session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationSlug,
        campaignSlug,
        attribution: {
          ...readAcquisitionAttribution(),
          landing_page:
            typeof window !== "undefined" ? window.location.href : undefined,
          source_channel: "highwater_discovery_quiz",
        },
      }),
    });
    const json = await response.json();
    if (!response.ok) {
      throw new Error(json.error ?? "Unable to start secure session");
    }
    setSessionId(json.sessionId);
    setResumeToken(json.resumeToken);
    return {
      sessionId: json.sessionId as string,
      resumeToken: json.resumeToken as string,
    };
  }

  async function persistAnswers(
    sid: string,
    token: string,
    payload: Record<string, string>,
  ) {
    for (const [questionId, value] of Object.entries(payload)) {
      await fetch("/api/public/assessment-session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: sid,
          resumeToken: token,
          action: "answer",
          questionId,
          value,
        }),
      });
    }
  }

  async function onContactSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const form = new FormData(event.currentTarget);
    const contact = {
      firstName: String(form.get("firstName") ?? "").trim(),
      lastName: String(form.get("lastName") ?? "").trim(),
      email: String(form.get("email") ?? "").trim(),
      phone: String(form.get("phone") ?? "").trim(),
      state: answers.state_of_residence === "FL" ? "FL" : String(form.get("state") ?? "").trim(),
      preferredContact: String(form.get("preferredContact") ?? "email").trim(),
      preferredTime: String(form.get("preferredTime") ?? "").trim(),
      consentEducation: form.get("consentEducation") === "on",
      consentMarketing: form.get("consentMarketing") === "on",
      consentSms: form.get("consentSms") === "on",
    };

    if (!contact.consentEducation) {
      setError("Please confirm the required educational disclosure to continue.");
      return;
    }
    if (!contact.firstName || !contact.lastName || !contact.email) {
      setError("First name, last name, and email are required.");
      return;
    }
    if (
      (contact.preferredContact === "phone" || contact.preferredContact === "sms") &&
      !contact.phone
    ) {
      setError("Please include a phone number for your preferred contact method.");
      return;
    }

    const campaign = resolveDiscoveryIntakeCampaign(answers);
    if (!campaign) {
      setPhase("gated");
      return;
    }

    setSubmitting(true);
    try {
      const session = await ensureSession(
        campaign.organizationSlug,
        campaign.campaignSlug,
      );
      const payload = buildDiscoveryAnswerPayload({
        ...answers,
        preferred_contact_method: contact.preferredContact,
        preferred_consultation_time: contact.preferredTime || "unspecified",
      });
      await persistAnswers(session.sessionId, session.resumeToken, payload);

      const response = await fetch("/api/public/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationSlug: campaign.organizationSlug,
          campaignSlug: campaign.campaignSlug,
          firstName: contact.firstName,
          lastName: contact.lastName,
          email: contact.email,
          phone: contact.phone || undefined,
          state: contact.state || answers.state_of_residence || undefined,
          preferredContact: contact.preferredContact,
          answers: payload,
          sessionId: session.sessionId,
          resumeToken: session.resumeToken,
          consentEducation: true,
          consentMarketing: contact.consentMarketing,
          consentSms: contact.consentSms,
          consentVersion: LIFE_INSURANCE_CONSULTATION_CONSENT_VERSION,
          website: honeypot,
          turnstileToken,
          attribution: {
            ...readAcquisitionAttribution(),
            landing_page:
              typeof window !== "undefined" ? window.location.href : undefined,
            source_channel: "highwater_discovery_quiz",
            utm_campaign:
              readAcquisitionAttribution().utm_campaign ||
              "highwater_discovery_quiz",
          },
        }),
      });
      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error ?? "Unable to submit your request");
      }
      setLeadId(json.leadId ?? null);
      if (!looksLikeTestInquiry({ email: contact.email, lastName: contact.lastName })) {
        grantAnalyticsConsent();
        trackAcquisitionEvent("generate_lead", {
          dedupeKey: `lead:${session.sessionId}`,
          organization_slug: campaign.organizationSlug,
          campaign_slug: campaign.campaignSlug,
          template: CONSUMER_DISCOVERY_QUIZ_VERSION,
        });
      }
      setPhase("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="retirement-quiz"
      className="scroll-mt-24 border-y border-[var(--hw-border)]/80 bg-[color-mix(in_srgb,var(--hw-ivory)_55%,white)]"
      aria-labelledby="quiz-heading"
    >
      <div className="mx-auto max-w-[760px] px-5 py-14 md:py-20">
        <p className="hw-label">Short interest quiz</p>
        <h2
          id="quiz-heading"
          className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl"
        >
          Not sure where to start?
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[var(--hw-slate)] md:text-base">
          A short educational interest quiz — separate from the full retirement
          assessment above. Highwater Capital is an independent educational
          platform. Authorized life insurance consultations, where available,
          are offered only through separately authorized partner campaigns.
        </p>
        <p className="mt-3 text-sm">
          <Link
            href="/assessment/retirement"
            className="font-semibold text-[var(--hw-gold-accessible)] underline-offset-2 hover:underline"
          >
            Prefer the full 20-question retirement assessment? Start here.
          </Link>
        </p>

        <div className="mt-7" aria-hidden={phase === "done"}>
          <div className="h-2.5 overflow-hidden rounded-full bg-white ring-1 ring-[var(--hw-border)]">
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,var(--hw-navy),var(--hw-gold))] transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(8, progress))}%` }}
            />
          </div>
          <p className="mt-2 text-xs font-medium text-[var(--hw-slate)]">
            {phase === "questions"
              ? `Question ${index + 1} of ${questions.length}`
              : phase === "contact"
                ? "Contact details"
                : phase === "gated"
                  ? "Next steps"
                  : "Complete"}
          </p>
        </div>

        {error ? (
          <p
            className="mt-4 rounded-[14px] border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        {phase === "questions" && current ? (
          <HwCard variant="white" className="mt-8 md:p-8">
            <h3 className="text-xl text-[var(--hw-navy)] md:text-2xl">
              {current.prompt}
            </h3>
            {current.help ? (
              <p className="mt-2 text-sm text-[var(--hw-slate)]">{current.help}</p>
            ) : null}
            <div
              className="mt-6 grid gap-3"
              role="radiogroup"
              aria-label={current.prompt}
            >
              {current.options.map((opt) => {
                const selected = answers[current.id] === opt.value;
                return (
                  <HwCard
                    key={opt.value}
                    as="button"
                    variant="quiz"
                    selected={selected}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => selectOption(opt.value)}
                    className="min-h-14 p-4 text-left text-base font-medium"
                  >
                    {opt.label}
                  </HwCard>
                );
              })}
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <HwButton variant="secondary" onClick={goBack} disabled={index === 0}>
                Back
              </HwButton>
              <HwButton variant="primary" onClick={goContinue}>
                Continue
              </HwButton>
              {!current.required ? (
                <HwButton
                  variant="ghost"
                  onClick={() => {
                    const without = { ...answers };
                    delete without[current.id];
                    setAnswers(without);
                    setError(null);
                    if (index < questions.length - 1) {
                      setIndex((i) => i + 1);
                      return;
                    }
                    if (isRetirementAnnuityInterest(without)) {
                      const next = without.preferred_next_step;
                      if (
                        next === "schedule_consultation" ||
                        next === "request_callback"
                      ) {
                        setPhase("gated");
                        return;
                      }
                    }
                    if (!resolveDiscoveryIntakeCampaign(without)) {
                      setPhase("done");
                      return;
                    }
                    setPhase("contact");
                  }}
                >
                  Skip
                </HwButton>
              ) : null}
            </div>
          </HwCard>
        ) : null}

        {phase === "gated" ? (
          <HwCard variant="ivory" className="mt-8">
            <HwIcon name="consultation" well />
            <h3 className="mt-4 text-xl text-[var(--hw-navy)]">
              Consultation opening soon
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[var(--hw-slate)]">
              Retirement and annuity consultation intake is not open yet. We do
              not collect those inquiries until Florida annuity authority,
              appointments, training, and campaign consent are separately
              authorized. Life Approval does not cover annuities.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/partners/rhp-insurance/retirement"
                className={hwLinkButtonClass("primary")}
              >
                Explore retirement education
              </Link>
              <Link
                href="/partners/rhp-insurance/life-insurance"
                className={hwLinkButtonClass("secondary")}
              >
                Life insurance consultations (live)
              </Link>
              <HwButton variant="ghost" onClick={goBack}>
                Back
              </HwButton>
            </div>
          </HwCard>
        ) : null}

        {phase === "contact" ? (
          <HwCard variant="scheduler" as="form" className="mt-8 space-y-4 md:p-8" onSubmit={onContactSubmit}>
            <h3 className="text-xl text-[var(--hw-navy)]">How should we reach you?</h3>
            <p className="text-sm text-[var(--hw-slate)]">
              Your answers are shared with RHP Insurance through ALTUS so a
              licensed Florida agent can prepare for your consultation.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">
                First name
                <input
                  name="firstName"
                  required
                  autoComplete="given-name"
                  className="mt-1 min-h-12 w-full rounded-[14px] border border-[var(--hw-border)] bg-white px-3"
                />
              </label>
              <label className="text-sm font-medium">
                Last name
                <input
                  name="lastName"
                  required
                  autoComplete="family-name"
                  className="mt-1 min-h-12 w-full rounded-[14px] border border-[var(--hw-border)] bg-white px-3"
                />
              </label>
            </div>
            <label className="block text-sm font-medium">
              Email
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                className="mt-1 min-h-12 w-full rounded-[14px] border border-[var(--hw-border)] bg-white px-3"
              />
            </label>
            <label className="block text-sm font-medium">
              Phone
              <input
                name="phone"
                type="tel"
                autoComplete="tel"
                className="mt-1 min-h-12 w-full rounded-[14px] border border-[var(--hw-border)] bg-white px-3"
              />
            </label>
            {answers.state_of_residence !== "FL" ? (
              <label className="block text-sm font-medium">
                State
                <input
                  name="state"
                  maxLength={2}
                  placeholder="e.g. GA"
                  className="mt-1 min-h-12 w-full rounded-[14px] border border-[var(--hw-border)] bg-white px-3 uppercase"
                />
              </label>
            ) : null}
            <label className="block text-sm font-medium">
              Preferred contact method
              <select
                name="preferredContact"
                className="mt-1 min-h-12 w-full rounded-[14px] border border-[var(--hw-border)] bg-white px-3"
                defaultValue="email"
              >
                <option value="email">Email</option>
                <option value="phone">Phone</option>
                <option value="sms">SMS</option>
              </select>
            </label>
            <label className="block text-sm font-medium">
              Preferred consultation time (optional)
              <input
                name="preferredTime"
                placeholder="e.g. Weekday mornings"
                className="mt-1 min-h-12 w-full rounded-[14px] border border-[var(--hw-border)] bg-white px-3"
              />
            </label>

            <fieldset className="space-y-3 rounded-[16px] border border-[var(--hw-border)] bg-[var(--hw-ivory)] p-4">
              <legend className="px-1 text-sm font-semibold">Consent</legend>
              <label className="flex gap-3 text-sm leading-relaxed">
                <input
                  type="checkbox"
                  name="consentEducation"
                  required
                  className="mt-1"
                />
                <span>{LIFE_INSURANCE_CONSENT_EDUCATION_TEXT}</span>
              </label>
              <label className="flex gap-3 text-sm leading-relaxed">
                <input type="checkbox" name="consentMarketing" className="mt-1" />
                <span>
                  {lifeInsuranceContactTextForAgency("RHP Insurance")} (optional)
                </span>
              </label>
              <label className="flex gap-3 text-sm leading-relaxed">
                <input type="checkbox" name="consentSms" className="mt-1" />
                <span>
                  {lifeInsuranceSmsTextForAgency("RHP Insurance")} (optional)
                </span>
              </label>
            </fieldset>

            <p className="text-xs text-[var(--hw-slate)]">
              Privacy:{" "}
              <Link href="/privacy-policy" className="underline">
                Privacy Policy
              </Link>{" "}
              ·{" "}
              <Link href="/terms" className="underline">
                Terms
              </Link>
              . Consent version {LIFE_INSURANCE_CONSULTATION_CONSENT_VERSION}.
            </p>

            <div className="absolute -left-[9999px]" aria-hidden>
              <label>
                Website
                <input
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </label>
            </div>

            {turnstileSiteKey ? (
              <TurnstileWidget
                siteKey={turnstileSiteKey}
                action="public_lead_submit"
                onToken={setTurnstileToken}
              />
            ) : null}

            <div className="flex flex-wrap gap-3 pt-2">
              <HwButton type="button" variant="secondary" onClick={goBack}>
                Back
              </HwButton>
              <HwButton type="submit" variant="primary" disabled={submitting}>
                {submitting ? "Submitting…" : "Submit my request"}
              </HwButton>
            </div>
          </HwCard>
        ) : null}

        {phase === "done" ? (
          <HwCard variant="ivory" className="mt-8">
            <HwIcon name="completed" well />
            <h3 className="mt-4 text-xl text-[var(--hw-navy)]">Thank you</h3>
            <p className="mt-3 text-sm leading-relaxed text-[var(--hw-slate)]">
              {leadId
                ? "Your consultation request was received. A licensed RHP Insurance professional will follow up according to your contact preferences."
                : "Thanks for exploring. Browse educational resources below — consultation forms for retirement and annuities open after separate authorization."}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href="/partners/rhp-insurance/retirement"
                className={hwLinkButtonClass("primary")}
              >
                Retirement options
              </Link>
              <Link
                href="/partners/rhp-insurance/life-insurance"
                className={hwLinkButtonClass("secondary")}
              >
                Life insurance
              </Link>
            </div>
          </HwCard>
        ) : null}
      </div>
    </section>
  );
}
