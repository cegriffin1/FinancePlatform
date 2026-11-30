/**
 * Active public quiz: retirement-opportunity-v3
 * Rocketship 24-point Retirement Opportunity Profile + Q25 calendar (UI phase).
 * Does not overwrite historical v1/v2 lead records.
 */

import type { AssessmentQuestionDef } from "@/application/retirement/assessmentDefinition";
import {
  US_STATES,
  US_STATE_OPTION_LABELS,
} from "@/application/retirement/usStates";
import { isDisclosureDecline } from "@/application/retirement/retirementOpportunityV2";

export { isDisclosureDecline };

/** Non-overlapping investable asset bands (v3 copy). */
export const TOTAL_ASSET_OPTIONS_V3 = [
  "Under $250,000",
  "$250,000–$499,999",
  "$500,000–$749,999",
  "$750,000–$999,999",
  "$1 million–under $2 million",
  "$2 million–under $3 million",
  "$3 million or more",
  "Prefer not to answer",
] as const;

/** Potentially repositionable — distinct from total assets. */
export const REPOSITIONABLE_ASSET_OPTIONS_V3 = [
  "None currently available",
  "Under $250,000",
  "$250,000–$499,999",
  "$500,000–$749,999",
  "$750,000–$999,999",
  "$1 million–under $3 million",
  "$3 million or more",
  "Not sure",
  "Prefer not to answer",
] as const;

/** Target minimum opportunity threshold (documented; scoring remains configurable). */
export const OPPORTUNITY_REPOSITIONABLE_TARGET_MINIMUM = "$250,000";

export const RETIREMENT_OPPORTUNITY_V3 = {
  key: "retirement-opportunity-v3",
  version: "v3",
  title: "Retirement Opportunity Profile",
  parent_key: "retirement-opportunity-v2",
  questions: [
    // —— Stage 1: Prospect & retirement profile ——
    {
      id: "age_range",
      number: 1,
      stage: "ABOUT_YOU",
      label: "What is your age range?",
      type: "cards",
      options: [
        "Under 45",
        "45–49",
        "50–54",
        "55–59",
        "60–64",
        "65–69",
        "70–74",
        "75+",
      ],
      required: true,
      branch: "core",
      analytics_key: "age_range",
    },
    {
      id: "state",
      number: 2,
      stage: "ABOUT_YOU",
      label: "What state do you currently live in?",
      type: "cards",
      options: [...US_STATES],
      option_labels: US_STATE_OPTION_LABELS,
      required: true,
      branch: "core",
      analytics_key: "state",
    },
    {
      id: "employment",
      number: 3,
      stage: "ABOUT_YOU",
      label: "What is your current employment status?",
      type: "cards",
      options: ["Working", "Self-employed", "Retired", "Semi-retired"],
      required: true,
      branch: "core",
      analytics_key: "employment",
    },
    {
      id: "retirement_timing",
      number: 4,
      stage: "ABOUT_YOU",
      label: "When do you expect to retire?",
      type: "cards",
      options: [
        "Already retired",
        "Within 2 years",
        "2–5 years",
        "5–10 years",
        "More than 10 years",
      ],
      required: true,
      branch: "core",
      scoring_dimension: "retirement_need",
      analytics_key: "retirement_timing",
    },
    {
      id: "marital_status",
      number: 5,
      stage: "ABOUT_YOU",
      label: "What is your current marital status?",
      type: "cards",
      options: [
        "Single",
        "Married",
        "Widowed",
        "Divorced",
        "Prefer not to answer",
      ],
      required: true,
      branch: "core",
      analytics_key: "marital_status",
    },

    // —— Stage 2: Assets ——
    {
      id: "total_retirement_assets",
      number: 6,
      stage: "YOUR_MONEY",
      label:
        "Approximately how much do you currently have in investable or retirement assets?",
      type: "cards",
      options: [...TOTAL_ASSET_OPTIONS_V3],
      required: true,
      branch: "core",
      scoring_dimension: "opportunity_size",
      analytics_key: "total_retirement_assets",
    },
    {
      id: "repositionable_assets",
      number: 7,
      stage: "YOUR_MONEY",
      label:
        "Approximately how much of your retirement assets may be available to reposition as part of a future retirement strategy?",
      type: "cards",
      options: [...REPOSITIONABLE_ASSET_OPTIONS_V3],
      required: true,
      branch: "core",
      scoring_dimension: "opportunity_size",
      analytics_key: "repositionable_assets",
    },
    {
      id: "asset_location",
      number: 8,
      stage: "YOUR_MONEY",
      label: "Where are your retirement assets currently held?",
      type: "multi",
      options: [
        "401(k)",
        "403(b)",
        "457 plan",
        "IRA",
        "Brokerage account",
        "Certificates of deposit",
        "Savings",
        "Existing annuity",
        "Other",
        "Not sure",
        "Prefer not to answer",
      ],
      required: true,
      branch: "core",
      scoring_dimension: "strategy_alignment",
      analytics_key: "asset_location",
    },
    {
      id: "employer_assets",
      number: 9,
      stage: "YOUR_MONEY",
      label:
        "Are your employer-sponsored retirement assets associated with your current or former employer?",
      type: "cards",
      options: [
        "Current employer",
        "Former employer",
        "No employer-sponsored retirement assets",
        "Both",
        "Not sure",
      ],
      required: true,
      branch: "core",
      scoring_dimension: "strategy_alignment",
      analytics_key: "employer_assets",
    },
    {
      id: "existing_annuity",
      number: 10,
      stage: "YOUR_MONEY",
      label: "Do you currently own an annuity?",
      type: "cards",
      options: [
        "None",
        "Fixed indexed annuity",
        "Variable annuity",
        "Fixed annuity or MYGA",
        "I own an annuity but do not know the type",
        "Prefer not to answer",
      ],
      required: true,
      branch: "core",
      scoring_dimension: "strategy_alignment",
      analytics_key: "existing_annuity",
    },
    {
      id: "liquidity_timeline",
      number: 11,
      stage: "YOUR_MONEY",
      label: "When do you anticipate needing access to these retirement assets?",
      type: "cards",
      options: [
        "Within 1 year",
        "1–3 years",
        "3–5 years",
        "5–10 years",
        "More than 10 years",
        "Not sure",
      ],
      required: true,
      branch: "core",
      scoring_dimension: "strategy_alignment",
      analytics_key: "liquidity_timeline",
    },

    // —— Stage 3: Primary objective ——
    {
      id: "primary_objective",
      number: 12,
      stage: "YOUR_GOAL",
      label: "What is most important to you when it comes to your retirement money?",
      type: "cards",
      options: ["GROW", "INCOME", "PROTECT", "BALANCE", "LEGACY"],
      option_labels: {
        GROW: "Growing my money",
        INCOME: "Creating retirement income",
        PROTECT: "Protecting what I have accumulated",
        BALANCE: "Growth, protection and retirement income",
        LEGACY: "Leaving money to my family",
      },
      required: true,
      branch: "core",
      scoring_dimension: "strategy_alignment",
      analytics_key: "primary_objective",
    },

    // —— Accumulation branch (GROW / PROTECT / BALANCE / LEGACY) ——
    {
      id: "principal_protection",
      number: 13,
      stage: "DYNAMIC_BRANCH",
      label: "How important is protecting your principal from market losses?",
      type: "slider",
      required: true,
      branch: "accumulation",
      condition: {
        when_key: "primary_objective",
        when_values: ["GROW", "PROTECT", "BALANCE", "LEGACY"],
      },
      scoring_dimension: "retirement_need",
      analytics_key: "principal_protection",
    },
    {
      id: "growth_participation",
      number: 14,
      stage: "DYNAMIC_BRANCH",
      label:
        "How important is continuing to participate in market growth potential?",
      type: "slider",
      required: true,
      branch: "accumulation",
      condition: {
        when_key: "primary_objective",
        when_values: ["GROW", "PROTECT", "BALANCE", "LEGACY"],
      },
      scoring_dimension: "retirement_need",
      analytics_key: "growth_participation",
    },
    {
      id: "market_drop_concern",
      number: 15,
      stage: "DYNAMIC_BRANCH",
      label:
        "If the market dropped 20–30%, how concerned would you be about your retirement savings?",
      type: "cards",
      options: [
        "Not concerned",
        "Somewhat concerned",
        "Very concerned",
        "Extremely concerned",
      ],
      required: true,
      branch: "accumulation",
      condition: {
        when_key: "primary_objective",
        when_values: ["GROW", "PROTECT", "LEGACY"],
      },
      scoring_dimension: "retirement_need",
      analytics_key: "market_drop_concern",
    },
    {
      id: "risk_growth_preference",
      number: 16,
      stage: "DYNAMIC_BRANCH",
      label: "Which statement sounds most like you?",
      type: "cards",
      options: ["A", "B", "C"],
      option_labels: {
        A: "I'm comfortable accepting market losses for potentially higher returns.",
        B: "I'd prefer some growth potential without directly losing money due to market declines.",
        C: "Protecting my principal is more important than maximizing growth.",
      },
      required: true,
      branch: "accumulation",
      condition: {
        when_key: "primary_objective",
        when_values: ["GROW", "PROTECT", "LEGACY"],
      },
      scoring_dimension: "strategy_alignment",
      analytics_key: "risk_growth_preference",
    },

    // —— Income branch (INCOME / BALANCE) ——
    {
      id: "income_start",
      number: 13,
      stage: "DYNAMIC_BRANCH",
      label: "When would you like your retirement income to begin?",
      type: "cards",
      options: [
        "Immediately",
        "Within 1 year",
        "1–3 years",
        "3–5 years",
        "More than 5 years",
      ],
      required: true,
      branch: "income",
      condition: {
        when_key: "primary_objective",
        when_values: ["INCOME", "BALANCE"],
      },
      scoring_dimension: "retirement_need",
      analytics_key: "income_start",
    },
    {
      id: "desired_monthly_income",
      number: 14,
      stage: "DYNAMIC_BRANCH",
      label: "Approximately how much monthly retirement income would you like?",
      type: "cards",
      options: [
        "Under $2,500",
        "$2,500–under $5,000",
        "$5,000–under $7,500",
        "$7,500–under $10,000",
        "$10,000 or more",
        "Not sure",
      ],
      required: true,
      branch: "income",
      condition: {
        when_key: "primary_objective",
        when_values: ["INCOME", "BALANCE"],
      },
      scoring_dimension: "retirement_need",
      analytics_key: "desired_monthly_income",
    },
    {
      id: "lifetime_income_importance",
      number: 15,
      stage: "DYNAMIC_BRANCH",
      label:
        "How important is it that your retirement income cannot be outlived?",
      type: "slider",
      required: true,
      branch: "income",
      condition: {
        when_key: "primary_objective",
        when_values: ["INCOME", "BALANCE"],
      },
      scoring_dimension: "retirement_need",
      analytics_key: "lifetime_income_importance",
    },
    {
      id: "existing_guaranteed_income",
      number: 16,
      stage: "DYNAMIC_BRANCH",
      label:
        "Do you currently have guaranteed lifetime income besides Social Security?",
      type: "cards",
      options: ["Pension", "Existing annuity", "Both", "Neither", "Not sure"],
      required: true,
      branch: "income",
      condition: {
        when_key: "primary_objective",
        when_values: ["INCOME", "BALANCE"],
      },
      scoring_dimension: "retirement_need",
      analytics_key: "existing_guaranteed_income",
    },

    // —— Universal priorities (all branches) ——
    {
      id: "inflation_concern",
      number: 17,
      stage: "YOUR_PRIORITIES",
      label:
        "How concerned are you about inflation reducing your purchasing power during retirement?",
      type: "slider",
      required: true,
      branch: "core",
      scoring_dimension: "retirement_need",
      analytics_key: "inflation_concern",
    },
    {
      id: "liquidity_importance",
      number: 18,
      stage: "YOUR_PRIORITIES",
      label:
        "How important is maintaining access to a portion of your money for emergencies or unexpected expenses?",
      type: "slider",
      required: true,
      branch: "core",
      scoring_dimension: "strategy_alignment",
      analytics_key: "liquidity_importance",
    },
    {
      id: "legacy_importance",
      number: 19,
      stage: "YOUR_PRIORITIES",
      label:
        "How important is leaving money behind to your spouse, children or beneficiaries?",
      type: "slider",
      required: true,
      branch: "core",
      analytics_key: "legacy_importance",
    },
    {
      id: "healthcare_concern",
      number: 20,
      stage: "YOUR_PRIORITIES",
      label:
        "How concerned are you about healthcare or long-term care expenses affecting your retirement savings?",
      type: "slider",
      required: true,
      branch: "core",
      scoring_dimension: "retirement_need",
      analytics_key: "healthcare_concern",
    },
    {
      id: "carrier_strength_importance",
      number: 21,
      stage: "YOUR_PRIORITIES",
      label:
        "How important is the financial strength and rating of an insurance company when considering retirement options?",
      type: "slider",
      required: true,
      branch: "core",
      analytics_key: "carrier_strength_importance",
    },
    {
      id: "advisor_team_importance",
      number: 22,
      stage: "YOUR_PRIORITIES",
      label:
        "How important is working with an experienced retirement planning team rather than making these decisions alone?",
      type: "slider",
      required: true,
      branch: "core",
      analytics_key: "advisor_team_importance",
    },

    // —— Plan / intent ——
    {
      id: "current_advisor",
      number: 23,
      stage: "YOUR_PLAN",
      label: "Are you currently working with a financial professional?",
      type: "cards",
      options: [
        "Yes, actively",
        "Yes, but considering alternatives",
        "Not currently",
      ],
      required: true,
      branch: "core",
      scoring_dimension: "intent_timing",
      analytics_key: "current_advisor",
    },
    {
      id: "advisor_improvement",
      number: 23,
      stage: "YOUR_PLAN",
      label:
        "What would you most like improved about your current retirement strategy?",
      type: "multi",
      options: [
        "Growth",
        "Safety",
        "Income",
        "Fees",
        "Communication",
        "Tax efficiency",
        "Diversification",
        "Not sure",
      ],
      required: true,
      branch: "conditional",
      condition: {
        when_key: "current_advisor",
        when_values: [
          "Yes, actively",
          "Yes, but considering alternatives",
        ],
      },
      analytics_key: "advisor_improvement",
    },
    {
      id: "decision_timeline",
      number: 24,
      stage: "YOUR_PLAN",
      label:
        "If you found a strategy that better matched your retirement goals, when would you be comfortable considering a change?",
      type: "cards",
      options: [
        "Immediately",
        "Within 30 days",
        "1–3 months",
        "3–6 months",
        "6–12 months",
        "Just researching",
      ],
      required: true,
      branch: "core",
      scoring_dimension: "intent_timing",
      analytics_key: "decision_timeline",
    },

    /**
     * Q25 — interactive appointment calendar (UI phase, not a card question).
     */
    {
      id: "consultation_scheduler",
      number: 25,
      stage: "CONTACT",
      label: "Your next chapter starts here.",
      type: "cards",
      options: ["__scheduler__"],
      required: false,
      branch: "core",
      analytics_key: "consultation_scheduler",
    },
  ] as AssessmentQuestionDef[],
};

/** Branching matrix for documentation / tests. */
export const V3_BRANCH_MATRIX = {
  GROW: {
    accumulation: [
      "principal_protection",
      "growth_participation",
      "market_drop_concern",
      "risk_growth_preference",
    ],
    income: [] as string[],
  },
  PROTECT: {
    accumulation: [
      "principal_protection",
      "growth_participation",
      "market_drop_concern",
      "risk_growth_preference",
    ],
    income: [] as string[],
  },
  INCOME: {
    accumulation: [] as string[],
    income: [
      "income_start",
      "desired_monthly_income",
      "lifetime_income_importance",
      "existing_guaranteed_income",
    ],
  },
  BALANCE: {
    accumulation: ["principal_protection", "growth_participation"],
    income: [
      "income_start",
      "desired_monthly_income",
      "lifetime_income_importance",
      "existing_guaranteed_income",
    ],
  },
  LEGACY: {
    accumulation: [
      "principal_protection",
      "growth_participation",
      "market_drop_concern",
      "risk_growth_preference",
    ],
    income: [] as string[],
  },
} as const;
