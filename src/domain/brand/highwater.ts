/** Highwater Capital — public consumer brand (separate from ALTUS advisor app). */

export const HIGHWATER_BRAND = {
  name: "Highwater Capital",
  positioning: "Your Future. Your Retirement. Your Peace of Mind.",
  description:
    "Educational retirement income, annuity, and life insurance resources for people planning their next chapter. Explore your retirement priorities, better understand your options, and take the next step toward an informed financial future.",
  assessmentLabel: "FREE RETIREMENT QUIZ",
} as const;

/** Public disclaimer — draft for counsel review; do not treat as legally approved. */
export const HIGHWATER_PUBLIC_DISCLAIMER =
  "Highwater Capital is an independent educational and marketing platform. Information provided is for educational purposes only and does not constitute individualized financial, tax, legal, investment, or insurance advice. Highwater Capital does not provide insurance products or act as a licensed insurance agency or investment adviser. Where available, regulated services are provided independently by appropriately licensed and authorized professionals. Participation in the retirement assessment does not require an ALTUS account or obligate you to purchase any product or service.";

export const EDUCATION_VS_ADVICE_DISCLAIMER =
  "This assessment provides general educational information only. It is not individualized financial, tax, legal, or investment advice, and it does not create an advisor–client relationship. Decisions about your finances should be made with a qualified professional who understands your full situation.";

/** Next-step conversion options after contact (Q20). */
export const RETIREMENT_NEXT_STEP_OPTIONS = [
  {
    id: "consultation",
    label: "Schedule a Free Consultation",
    description:
      "Choose a convenient date and time to speak with a retirement professional, where available.",
    icon: "calendarCheck" as const,
    engagement: "high_engagement",
    tags: ["retirement_assessment_completed", "consultation_requested", "high_engagement"],
  },
  {
    id: "callback",
    label: "Request a Callback",
    description:
      "Have someone contact you to discuss your assessment and answer your questions.",
    icon: "phoneCall" as const,
    engagement: "medium_engagement",
    tags: ["retirement_assessment_completed", "callback_requested", "medium_engagement"],
  },
  {
    id: "resources",
    label: "Get Educational Resources",
    description:
      "Explore retirement articles, educational videos and helpful guides at your own pace.",
    icon: "bookOpen" as const,
    engagement: "education_engagement",
    tags: ["retirement_assessment_completed", "education_requested", "education_engagement"],
  },
] as const;

export type RetirementNextStepId =
  (typeof RETIREMENT_NEXT_STEP_OPTIONS)[number]["id"];

export type LiteratureCard = {
  id: string;
  title: string;
  summary: string;
  category: string;
};

/** Static educational literature — no performance claims or credentials. */
export const HIGHWATER_LITERATURE_CARDS: LiteratureCard[] = [
  {
    id: "income-basics",
    title: "Retirement income basics",
    summary:
      "An overview of how guaranteed and market-linked income sources can work together in a retirement plan.",
    category: "Education",
  },
  {
    id: "timeline-planning",
    title: "Planning around your timeline",
    summary:
      "Educational considerations for near-term versus longer-horizon retirement decisions.",
    category: "Education",
  },
  {
    id: "conversation-prep",
    title: "Preparing for a professional conversation",
    summary:
      "Questions you may want to ask when speaking with a financial professional about your goals and priorities.",
    category: "Next steps",
  },
];
