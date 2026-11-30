/**
 * Florida retirement & annuity consultation — RHP Google organic funnel.
 * Fixed / fixed indexed annuity education only — not securities or variable annuities.
 * Intake remains blocked until campaign-specific authorization.
 */

import type { AssessmentQuestion } from "@/application/growth/assessmentTemplate";

export const FLORIDA_RETIREMENT_ANNUITY_CONSULTATION_V1 = {
  key: "florida-retirement-annuity-consultation-v1",
  version: "v1",
  title: "Florida Retirement & Annuity Consultation",
  estimatedMinutes: 3,
  territoryDefault: "FL",
  /** Explicit product scope — variable/securities excluded until separately verified. */
  productScope: [
    "retirement_income_education",
    "fixed_annuities",
    "fixed_indexed_annuities",
  ] as const,
  excludedUntilVerified: ["variable_annuities", "securities", "investment_advisory"] as const,
  questions: [
    {
      key: "retirement_income_goal",
      prompt: "What is your primary retirement income goal?",
      options: [
        "Create reliable income in retirement",
        "Protect savings from market downturns",
        "Leave money for heirs",
        "Understand how annuities work",
        "Review an existing annuity",
        "Not sure — I want education first",
      ],
    },
    {
      key: "retirement_stage",
      prompt: "Which best describes you today?",
      options: [
        "5+ years from retirement",
        "Within 5 years of retirement",
        "Recently retired",
        "Already taking retirement income",
        "Helping a spouse or parent",
      ],
    },
    {
      key: "annuity_interest",
      prompt: "Which topics are you most interested in learning about?",
      options: [
        "How annuities can support retirement income",
        "Fixed annuities",
        "Fixed indexed annuities",
        "Benefits and limitations of annuities",
        "Comparing options with a licensed professional",
        "Not sure yet",
      ],
    },
    {
      key: "liquidity_priority",
      prompt: "How important is access to your money (liquidity)?",
      options: [
        "Very important — I may need funds soon",
        "Somewhat important",
        "I can set money aside longer term",
        "Not sure — want to discuss",
      ],
    },
    {
      key: "timeline",
      prompt: "When would you like to speak with a licensed Florida insurance professional?",
      options: [
        "Immediately",
        "Within 30 days",
        "Within 3 months",
        "Just exploring",
      ],
    },
    {
      key: "state",
      prompt: "Which state do you live in?",
      options: ["FL", "Other"],
    },
  ] satisfies AssessmentQuestion[],
} as const;

export function isRetirementAnnuityTemplateKey(
  key: string | null | undefined,
): boolean {
  if (!key) return false;
  const k = key.toLowerCase();
  return (
    k === FLORIDA_RETIREMENT_ANNUITY_CONSULTATION_V1.key ||
    k.includes("retirement-annuity") ||
    k.includes("retirement_annuity") ||
    (k.includes("annuity") && k.includes("consultation"))
  );
}
