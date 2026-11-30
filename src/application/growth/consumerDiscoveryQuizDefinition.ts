/**
 * Highwater Capital consumer discovery quiz (homepage).
 * Educational consultation inquiry — not product suitability or recommendations.
 *
 * Intake: only life-insurance interest may submit to the live RHP campaign until
 * retirement/annuity activation is separately authorized.
 */

export const CONSUMER_DISCOVERY_QUIZ_VERSION =
  "highwater-consumer-discovery-v1" as const;

export const CONSUMER_DISCOVERY_LIVE_ORG = "rhp-insurance";
export const CONSUMER_DISCOVERY_LIVE_CAMPAIGN = "fl-life-consultations";

export type DiscoveryQuestionType = "single";

export type DiscoveryQuestion = {
  id: string;
  prompt: string;
  help?: string;
  type: DiscoveryQuestionType;
  required: boolean;
  options: Array<{ value: string; label: string }>;
  /** Skip when prior answers do not match. */
  showWhen?: { key: string; values: string[] };
};

export const CONSUMER_DISCOVERY_QUESTIONS: DiscoveryQuestion[] = [
  {
    id: "customer_interest",
    prompt: "What are you most interested in exploring?",
    help: "Choose the topic that best matches your goals. You can always ask about more than one area in a consultation.",
    type: "single",
    required: true,
    options: [
      { value: "retirement", label: "Retirement income planning" },
      { value: "annuities", label: "Annuities" },
      { value: "life_insurance", label: "Life insurance" },
      { value: "education", label: "General education first" },
    ],
  },
  {
    id: "retirement_timeline",
    prompt: "When do you expect to need retirement income?",
    type: "single",
    required: true,
    options: [
      { value: "already_retired", label: "I’m already retired" },
      { value: "within_5_years", label: "Within 5 years" },
      { value: "5_to_10_years", label: "5–10 years" },
      { value: "more_than_10_years", label: "More than 10 years" },
      { value: "not_sure", label: "Not sure yet" },
    ],
    showWhen: {
      key: "customer_interest",
      values: ["retirement", "annuities", "education"],
    },
  },
  {
    id: "age_range",
    prompt: "Which age range best describes you? (optional)",
    type: "single",
    required: false,
    options: [
      { value: "under_50", label: "Under 50" },
      { value: "50_59", label: "50–59" },
      { value: "60_69", label: "60–69" },
      { value: "70_plus", label: "70+" },
      { value: "prefer_not_to_say", label: "Prefer not to say" },
    ],
  },
  {
    id: "primary_financial_goal",
    prompt: "What is your primary financial goal right now?",
    type: "single",
    required: true,
    options: [
      { value: "predictable_income", label: "Create more predictable income" },
      { value: "protect_savings", label: "Protect savings I’ve built" },
      { value: "leave_legacy", label: "Leave something for loved ones" },
      { value: "reduce_uncertainty", label: "Reduce uncertainty about the future" },
      { value: "learn_options", label: "Simply learn my options" },
    ],
  },
  {
    id: "existing_savings_type",
    prompt: "Where is most of your retirement savings today? (optional)",
    help: "We do not ask for account numbers or balances.",
    type: "single",
    required: false,
    options: [
      { value: "401k_403b", label: "401(k) / 403(b)" },
      { value: "ira", label: "IRA" },
      { value: "brokerage", label: "Brokerage / taxable account" },
      { value: "annuity", label: "Existing annuity" },
      { value: "mix", label: "A mix of accounts" },
      { value: "prefer_not_to_say", label: "Prefer not to say" },
    ],
    showWhen: {
      key: "customer_interest",
      values: ["retirement", "annuities", "education"],
    },
  },
  {
    id: "consultation_timeframe",
    prompt: "When would you like to talk with a licensed professional?",
    type: "single",
    required: true,
    options: [
      { value: "asap", label: "As soon as possible" },
      { value: "this_month", label: "Sometime this month" },
      { value: "next_few_months", label: "In the next few months" },
      { value: "just_exploring", label: "Just exploring for now" },
    ],
  },
  {
    id: "state_of_residence",
    prompt: "Which state do you live in?",
    help: "Licensed consultations are currently focused on Florida residents for RHP Insurance campaigns.",
    type: "single",
    required: true,
    options: [
      { value: "FL", label: "Florida" },
      { value: "other", label: "Another state" },
    ],
  },
  {
    id: "preferred_next_step",
    prompt: "What would you like to do next?",
    type: "single",
    required: true,
    options: [
      {
        value: "schedule_consultation",
        label: "Schedule a free consultation",
      },
      { value: "request_callback", label: "Request a callback" },
      {
        value: "educational_resources",
        label: "Get educational resources only",
      },
    ],
  },
];

export function getApplicableDiscoveryQuestions(
  answers: Record<string, string>,
): DiscoveryQuestion[] {
  return CONSUMER_DISCOVERY_QUESTIONS.filter((q) => {
    if (!q.showWhen) return true;
    const v = answers[q.showWhen.key];
    return Boolean(v && q.showWhen.values.includes(v));
  });
}

/**
 * Only life-insurance consultation interest may create a CRM lead today.
 * Retirement/annuity intake stays blocked until founder activation.
 */
export function resolveDiscoveryIntakeCampaign(answers: Record<string, string>): {
  organizationSlug: string;
  campaignSlug: string;
} | null {
  const interest = answers.customer_interest;
  const next = answers.preferred_next_step;
  if (interest !== "life_insurance") return null;
  if (next !== "schedule_consultation" && next !== "request_callback") {
    return null;
  }
  if (answers.state_of_residence && answers.state_of_residence !== "FL") {
    // Life campaign is Florida-focused; still allow inquiry but agents will review.
  }
  return {
    organizationSlug: CONSUMER_DISCOVERY_LIVE_ORG,
    campaignSlug: CONSUMER_DISCOVERY_LIVE_CAMPAIGN,
  };
}

export function isRetirementAnnuityInterest(answers: Record<string, string>): boolean {
  const interest = answers.customer_interest;
  return interest === "retirement" || interest === "annuities";
}

export function buildDiscoveryAnswerPayload(
  answers: Record<string, string>,
): Record<string, string> {
  return {
    ...answers,
    quiz_version: CONSUMER_DISCOVERY_QUIZ_VERSION,
    quiz_surface: "highwater_homepage",
  };
}
