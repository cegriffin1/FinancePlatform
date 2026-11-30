/**
 * Florida life insurance consultation assessment — RHP launch sprint.
 * Short, consultation-oriented; not an offer of insurance.
 */

import type { AssessmentQuestion } from "@/application/growth/assessmentTemplate";

export const FLORIDA_LIFE_INSURANCE_CONSULTATION_V1 = {
  key: "florida-life-insurance-consultation-v1",
  version: "v1",
  title: "Florida Life Insurance Consultation",
  estimatedMinutes: 2,
  territoryDefault: "FL",
  questions: [
    {
      key: "coverage_goal",
      prompt: "What is your primary life insurance goal?",
      options: [
        "Protect my family if something happens to me",
        "Replace income for dependents",
        "Cover final expenses / burial costs",
        "Leave a legacy or gift",
        "Business or key-person protection",
        "Not sure — I want guidance",
      ],
    },
    {
      key: "life_stage",
      prompt: "Which best describes you today?",
      options: [
        "Growing family / young dependents",
        "Established household",
        "Approaching retirement",
        "Already retired",
        "Business owner",
      ],
    },
    {
      key: "existing_coverage",
      prompt: "Do you currently have life insurance?",
      options: [
        "None",
        "Employer-only coverage",
        "Individual term policy",
        "Permanent / whole life",
        "Not sure what I have",
      ],
    },
    {
      key: "coverage_amount_band",
      prompt: "About how much coverage are you considering?",
      options: [
        "Under $100K",
        "$100K–$250K",
        "$250K–$500K",
        "$500K–$1M",
        "$1M+",
        "I need a recommendation",
      ],
    },
    {
      key: "timeline",
      prompt: "When would you like to speak with a licensed Florida agent?",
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

export function isLifeInsuranceTemplateKey(
  key: string | null | undefined,
): boolean {
  if (!key) return false;
  const k = key.toLowerCase();
  return (
    k.includes("life-insurance") ||
    k.includes("life_insurance") ||
    k === FLORIDA_LIFE_INSURANCE_CONSULTATION_V1.key
  );
}

export function resolveQualificationTemplateKey(
  strategy: string | null | undefined,
  explicit?: string | null,
): string {
  if (explicit && explicit.trim()) return explicit.trim();
  const s = (strategy || "").toLowerCase();
  if (
    s.includes("life insurance") ||
    s.includes("life-insurance") ||
    (s.includes("life") && s.includes("insurance"))
  ) {
    return FLORIDA_LIFE_INSURANCE_CONSULTATION_V1.key;
  }
  if (s.includes("retirement")) return "retirement-opportunity-v1";
  return "business-growth-assessment-v1";
}
