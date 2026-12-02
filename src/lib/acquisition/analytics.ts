/**
 * Consent-aware, non-PII acquisition analytics helpers (GA4 + dataLayer).
 * Never transmit names, emails, phones, health, or insurance application details.
 * Click IDs (gclid/gbraid/wbraid) stay first-party CRM-only — not sent here.
 */

export type AcquisitionAnalyticsEvent =
  | "landing_page_view"
  | "consultation_cta_click"
  | "lead_form_start"
  | "generate_lead"
  | "appointment_booked";

/** First-party funnel milestones — dataLayer only; never send answer values or PII. */
export type AssessmentFunnelEvent =
  | "assessment_started"
  | "question_viewed"
  | "question_answered"
  | "question_abandoned"
  | "assessment_completed"
  | "contact_submitted"
  | "appointment_requested"
  | "appointment_confirmed"
  | "next_step_selected"
  | "callback_requested"
  | "resources_requested"
  | "nurture_enrolled"
  | "unsubscribed";

type AnalyticsParams = Record<string, string | number | boolean | null | undefined>;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    __altusAnalyticsConsent?: "granted" | "denied";
  }
}

const FIRED_KEY = "altus_acq_events_fired";

function firedSet(): Set<string> {
  if (typeof sessionStorage === "undefined") return new Set();
  try {
    const raw = sessionStorage.getItem(FIRED_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as string[];
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function markFired(dedupeKey: string) {
  if (typeof sessionStorage === "undefined") return;
  const set = firedSet();
  set.add(dedupeKey);
  try {
    sessionStorage.setItem(FIRED_KEY, JSON.stringify([...set]));
  } catch {
    /* ignore quota */
  }
}

export function looksLikeTestInquiry(input: {
  email?: string | null;
  lastName?: string | null;
}): boolean {
  if ((input.lastName ?? "").trim().toUpperCase().endsWith("TEST")) return true;
  const email = (input.email ?? "").toLowerCase();
  if (email.includes("approvalc.test") || email.endsWith("@example.invalid")) {
    return true;
  }
  if (email.includes("+test@") || email.startsWith("test+")) return true;
  return false;
}

export function grantAnalyticsConsent() {
  if (typeof window === "undefined") return;
  window.__altusAnalyticsConsent = "granted";
  if (typeof window.gtag === "function") {
    window.gtag("consent", "update", {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "granted",
    });
  }
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: "altus_consent_update",
    analytics_storage: "granted",
  });
}

/** Strip anything that could be PII or ad click identifiers. */
export function sanitizeAnalyticsParams(
  params?: AnalyticsParams,
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (!params) return out;
  const blocked = /email|phone|name|gclid|gbraid|wbraid|fbclid|address|ssn|dob|health|policy|license|token|password/i;
  for (const [key, value] of Object.entries(params)) {
    if (value == null) continue;
    if (blocked.test(key)) continue;
    if (typeof value === "string" && value.includes("@")) continue;
    out[key] = value;
  }
  return out;
}

/**
 * Fire a conversion/engagement event once per session key.
 * Skips business conversions for test-looking inquiries.
 */
export function trackAcquisitionEvent(
  event: AcquisitionAnalyticsEvent,
  params?: AnalyticsParams & {
    dedupeKey?: string;
    excludeFromBusinessReporting?: boolean;
  },
) {
  if (typeof window === "undefined") return;
  const { dedupeKey, excludeFromBusinessReporting, ...rest } = params ?? {};
  if (excludeFromBusinessReporting) return;

  const key = dedupeKey ?? event;
  if (firedSet().has(key)) return;
  markFired(key);

  const safe = sanitizeAnalyticsParams(rest);
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event, ...safe });

  if (typeof window.gtag === "function") {
    // Prefer recommended GA4 event names where they exist.
    const gaEvent =
      event === "generate_lead"
        ? "generate_lead"
        : event === "landing_page_view"
          ? "page_view"
          : event;
    window.gtag("event", gaEvent, {
      ...safe,
      send_to: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || undefined,
    });
  }
}

/**
 * First-party assessment funnel (aggregate reporting).
 * Pushes to dataLayer only — does not invent GA4 conversions or send answers/PII.
 */
export function trackAssessmentFunnelEvent(
  event: AssessmentFunnelEvent,
  params?: AnalyticsParams & { dedupeKey?: string },
) {
  if (typeof window === "undefined") return;
  const { dedupeKey, ...rest } = params ?? {};
  const key = dedupeKey ?? `funnel:${event}`;
  if (firedSet().has(key)) return;
  markFired(key);
  const safe = sanitizeAnalyticsParams(rest);
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({
    event: `altus_funnel_${event}`,
    funnel_event: event,
    ...safe,
  });
}
