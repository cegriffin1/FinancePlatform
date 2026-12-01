/**
 * Auditable founder authorization for Highwater educational lead collection.
 *
 * This is NOT counsel approval, licensing, or external-distribution authority.
 * It records that the founder authorized genuine educational lead intake within
 * the stated business scope after reviewing published disclosures and controls.
 */

export const HIGHWATER_EDUCATIONAL_LEAD_SCOPE =
  "independent_educational_lead_generation" as const;

export const HIGHWATER_EDUCATIONAL_LEAD_AUTHORIZATION_RECORD = {
  authorized_by: "founder",
  business: "Highwater Capital",
  platform: "ALTUS",
  scope: HIGHWATER_EDUCATIONAL_LEAD_SCOPE,
  organization_slug: "altus",
  campaign_slug: "retirement-opportunity",
  campaign_id: "2f3c71dc-0e03-417c-a9e6-661b446bf29c",
  lead_destination: "altus_crm_only",
  external_distribution: "disabled",
  automated_sms: "disabled",
  automated_marketing_email: "disabled",
  hard_booking: "native_altus_when_published_and_agents_confirmed",
  icloud_required: false,
  authorized_capabilities: [
    "educational_assessment",
    "contact_capture_with_consent",
    "consultation_request",
    "callback_request",
    "educational_resources",
    "crm_persistence",
    "opportunity_score_internal",
    "founder_notifications",
    "native_confirmed_appointment_booking",
  ] as const,
  restricted_capabilities: [
    "external_agency_distribution",
    "individualized_investment_advice",
    "insurance_product_recommendation",
    "regulated_product_sale",
    "automated_customer_sms",
    "automated_customer_email",
  ] as const,
  policy_version_privacy: "highwater-privacy-v1.0",
  policy_version_terms: "highwater-terms-v1.0",
  consent_version: "highwater-public-consent-v2.2",
  authorization_source:
    "Founder written authorization in chat 2026-11-30 — FINAL AUTHORIZED LIVE LAUNCH",
  authorization_recorded_at: "2026-12-01T03:00:00.000Z",
} as const;

function envFlagTrue(raw: string | undefined | null): boolean {
  const v = String(raw ?? "")
    .trim()
    .toLowerCase();
  return v === "true" || v === "1" || v === "yes" || v === "on";
}

/**
 * Runtime gate: founder explicitly set the educational intake authorization env.
 * Record above is the auditable companion; env is the deploy-time switch.
 */
export function isHighwaterEducationalLeadIntakeAuthorized(
  raw = process.env.HIGHWATER_EDUCATIONAL_LEAD_INTAKE_AUTHORIZED,
): boolean {
  return envFlagTrue(raw);
}
