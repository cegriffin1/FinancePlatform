/**
 * Public retirement assessment intake gate (Highwater-owned).
 *
 * Engineering may ship the UI, but the homepage CTA and direct assessment
 * route must not invite lead submission until this flag is explicitly enabled
 * after allowlist + legal + consent authorization.
 *
 * NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true
 *   — founder-activated surface (still subject to allowlist + compliance gates)
 * unset / false
 *   — educational CTAs only; /assessment/retirement shows unavailable
 */

export function isRetirementAssessmentPubliclyEnabled(
  raw = process.env.NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED,
): boolean {
  const v = String(raw ?? "")
    .trim()
    .toLowerCase();
  return v === "true" || v === "1" || v === "yes" || v === "on" || v === "open";
}

export const RETIREMENT_DIRECT_ORG_SLUG = "altus";
export const RETIREMENT_DIRECT_CAMPAIGN_SLUG = "retirement-opportunity";
