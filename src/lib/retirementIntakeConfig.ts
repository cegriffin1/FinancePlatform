/**
 * Highwater retirement assessment — capability gates.
 *
 * Visibility (educational demo) is independent of live lead collection.
 * Server-side allowlist / compliance / Turnstile remain the source of truth
 * for lead submission, booking, and communications.
 *
 * NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED=true
 *   — founder-authorized live intake surface (still subject to allowlist + compliance)
 * unset / false
 *   — public educational demonstration (interactive v3 UI; no lead/session persistence)
 *
 * NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_VISIBLE
 *   — optional hard hide (default: visible). Set false only to suppress the embed entirely.
 */

function envFlagTrue(raw: string | undefined | null): boolean {
  const v = String(raw ?? "")
    .trim()
    .toLowerCase();
  return v === "true" || v === "1" || v === "yes" || v === "on" || v === "open";
}

function envFlagFalse(raw: string | undefined | null): boolean {
  const v = String(raw ?? "")
    .trim()
    .toLowerCase();
  return v === "false" || v === "0" || v === "no" || v === "off" || v === "closed";
}

/** Live production lead collection (homepage + standalone). */
export function isRetirementAssessmentPubliclyEnabled(
  raw = process.env.NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED,
): boolean {
  return envFlagTrue(raw);
}

/** Alias — live intake authorization. */
export function isRetirementAssessmentLiveIntakeEnabled(
  raw = process.env.NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_ENABLED,
): boolean {
  return isRetirementAssessmentPubliclyEnabled(raw);
}

/**
 * Whether the interactive assessment UI should render publicly.
 * Defaults to true (educational demo) unless explicitly closed.
 */
export function isRetirementAssessmentVisible(
  visibleRaw = process.env.NEXT_PUBLIC_HIGHWATER_RETIREMENT_ASSESSMENT_VISIBLE,
): boolean {
  if (envFlagFalse(visibleRaw)) return false;
  if (envFlagTrue(visibleRaw)) return true;
  // Default: show educational demonstration when live intake is closed.
  return true;
}

/**
 * Public educational demonstration — real v3 UI, memory-only, no intake.
 */
export function isRetirementAssessmentEducationalDemo(): boolean {
  return (
    isRetirementAssessmentVisible() && !isRetirementAssessmentLiveIntakeEnabled()
  );
}

export const RETIREMENT_EDUCATIONAL_DEMO_BANNER =
  "Explore our retirement assessment. This educational preview does not save your answers or schedule appointments.";

export const RETIREMENT_DIRECT_ORG_SLUG = "altus";
export const RETIREMENT_DIRECT_CAMPAIGN_SLUG = "retirement-opportunity";
