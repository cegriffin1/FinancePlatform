/**
 * Highwater educational resource content model.
 * Original educational copy only — not individualized advice.
 * Do not treat as counsel-approved legal disclosure.
 */

import { HIGHWATER_PUBLIC_DISCLAIMER } from "@/domain/brand/highwater";

export type ResourceCategory =
  | "retirement-planning"
  | "annuities"
  | "retirement-income"
  | "life-insurance"
  | "legacy-planning"
  | "videos"
  | "guides";

export type EducationalResource = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: ResourceCategory;
  readingMinutes: number;
  publishedAt: string;
  reviewedAt: string;
  bodyMarkdown: string;
  /** Present for category "videos" — educational stubs only; no third-party embeds. */
  videoStub?: {
    durationLabel: string;
    topics: string[];
  };
};

export const RESOURCE_EDUCATIONAL_DISCLOSURE = HIGHWATER_PUBLIC_DISCLAIMER;

const DISCLOSURE_FOOTER = `

---

*${RESOURCE_EDUCATIONAL_DISCLOSURE}*
`;

export const HIGHWATER_EDUCATIONAL_RESOURCES: EducationalResource[] = [
  {
    id: "res-retirement-timeline",
    slug: "building-a-retirement-timeline",
    title: "Building a retirement timeline you can revisit",
    summary:
      "How to map near-term decisions, mid-horizon milestones, and longer planning questions without treating any single product as the answer.",
    category: "retirement-planning",
    readingMinutes: 7,
    publishedAt: "2026-10-01T12:00:00.000Z",
    reviewedAt: "2026-11-15T12:00:00.000Z",
    bodyMarkdown: `## Why a timeline helps

Retirement planning is less about picking one product and more about sequencing decisions. A written timeline makes trade-offs visible: when you may want income to start, when large expenses might occur, and how long you want funds to remain accessible.

## Three horizons to sketch

1. **Near term (0–3 years)** — cash needs, debt decisions, and whether workplace accounts will change when you leave an employer.
2. **Mid horizon (3–10 years)** — Social Security claiming windows, healthcare bridging, and whether portfolio risk should gradually change.
3. **Longer horizon (10+ years)** — longevity assumptions, legacy intent, and how inflation could affect purchasing power.

## Questions worth writing down

- Which expenses are fixed versus flexible?
- How much of your savings would you want available within one year without penalties?
- Who else depends on this plan (spouse, partner, dependents)?

## What this is not

A timeline is an educational organizing tool. It does not recommend securities, insurance contracts, or tax strategies. Fees, taxes, and product rules vary widely; a licensed professional can review your full situation before you make irreversible moves.
${DISCLOSURE_FOOTER}`,
  },
  {
    id: "res-retirement-checklist",
    slug: "pre-retirement-conversation-checklist",
    title: "A pre-retirement conversation checklist",
    summary:
      "Practical prompts to bring into a professional conversation so you cover income, liquidity, fees, and risk without rushing into a product decision.",
    category: "retirement-planning",
    readingMinutes: 5,
    publishedAt: "2026-10-08T12:00:00.000Z",
    reviewedAt: "2026-11-15T12:00:00.000Z",
    bodyMarkdown: `## Prepare before you decide

Many retirement choices are hard to reverse. Use this checklist to keep conversations educational and concrete.

### Income and spending

- Rough monthly spending today versus expected spending in retirement
- Sources you already expect (wages, Social Security, pensions)
- How long you want “guaranteed-feeling” income versus flexible investments

### Liquidity and access

- Emergency reserves you want outside long-term accounts
- Upcoming large purchases (home, healthcare, family support)
- How you feel about surrender periods or withdrawal limits if a product has them

### Costs and complexity

- Ask what **fees** apply (product, advisory, fund, rider)
- Ask what happens if you need money earlier than planned
- Ask what is guaranteed by a contract versus dependent on markets or insurer claims-paying ability

Bring notes, not a sales mandate. You can always pause and request written illustrations before signing anything.
${DISCLOSURE_FOOTER}`,
  },
  {
    id: "res-annuity-basics",
    slug: "annuity-basics-contracts-and-tradeoffs",
    title: "Annuity basics: contracts, income, and trade-offs",
    summary:
      "A plain-language overview of how annuity contracts can create income streams, and why fees, surrender charges, and liquidity limits matter.",
    category: "annuities",
    readingMinutes: 9,
    publishedAt: "2026-10-12T12:00:00.000Z",
    reviewedAt: "2026-11-18T12:00:00.000Z",
    bodyMarkdown: `## What an annuity is (educational framing)

An annuity is an insurance contract. In exchange for a premium (lump sum or series of payments), the contract may provide income for a period of time or for life, depending on the design. Features, guarantees, and costs differ by product and insurer.

## Common design families (high level)

- **Immediate or deferred income** — income starts soon or later.
- **Fixed** — credited interest declared by the insurer (subject to contract terms).
- **Fixed indexed** — interest linked in part to an index formula with caps, participation rates, or spreads — not a direct stock investment.
- **Variable** — account values tied to investment subaccounts (market risk applies). Securities features may require additional licensing; this article does not discuss suitability.

## Trade-offs to understand

### Surrender charges and liquidity

Many contracts limit free withdrawals for a period of years. Taking more than the free amount can trigger **surrender charges**. Liquidity is often lower than a brokerage or bank account. Ask for the free-withdrawal percentage, charge schedule, and market-value adjustment rules if any.

### Fees and riders

Optional riders (income, enhanced death benefit, long-term care style features) can add **annual fees**. Fees reduce credited growth or income potential. Request a clear fee schedule in writing.

### Guarantees are contractual

“Guaranteed” usually means guaranteed by the issuing insurer under the contract — subject to the insurer’s claims-paying ability — not a government guarantee like FDIC deposit insurance.

## Balanced takeaway

Annuities can help some people structure income, but they are not free, not always liquid, and not automatically suitable. Compare against keeping assets invested or in cash reserves before committing funds you may need soon.
${DISCLOSURE_FOOTER}`,
  },
  {
    id: "res-annuity-surrender",
    slug: "understanding-surrender-periods-and-fees",
    title: "Understanding surrender periods, fees, and free withdrawals",
    summary:
      "How surrender schedules, rider fees, and free-withdrawal provisions can affect flexibility after purchase.",
    category: "annuities",
    readingMinutes: 6,
    publishedAt: "2026-10-20T12:00:00.000Z",
    reviewedAt: "2026-11-18T12:00:00.000Z",
    bodyMarkdown: `## Why surrender schedules exist

Insurers often recover acquisition and distribution costs over time. A **surrender period** is the window when exiting early can reduce your value through charges.

## Questions to ask before funding a contract

1. How many years does the surrender schedule last?
2. What percentage charge applies in each year?
3. How much can I withdraw annually without a surrender charge?
4. Are there exceptions (nursing home, terminal illness, required minimum distributions)?
5. What **ongoing fees** apply if I add income or other riders?

## Liquidity stress test

Imagine needing 20–30% of the contract value in year two for a family or health expense. Would charges and remaining limits leave you short? If yes, keep a larger liquid reserve outside the contract — or reconsider the allocation size.

## Educational caution

Illustrations are hypothetical. Caps, spreads, and declared rates can change within contract rules. Never treat a sample illustration as a promise of future results.
${DISCLOSURE_FOOTER}`,
  },
  {
    id: "res-income-sources",
    slug: "blending-retirement-income-sources",
    title: "Blending retirement income sources",
    summary:
      "Educational ways to think about Social Security, pensions, portfolio withdrawals, and optional insurance-based income — including fee and liquidity considerations.",
    category: "retirement-income",
    readingMinutes: 8,
    publishedAt: "2026-10-15T12:00:00.000Z",
    reviewedAt: "2026-11-16T12:00:00.000Z",
    bodyMarkdown: `## Multiple sources, one budget

Most retirees combine several income types. Educational planning starts by listing what is relatively predictable versus what fluctuates.

| Source type | Typical characteristics |
| --- | --- |
| Social Security / pension | Rules-based; claiming age matters |
| Portfolio withdrawals | Flexible; market and sequence risk |
| Annuity income (if used) | Contractual; fees, surrender, insurer risk |
| Part-time work | Optional bridge; tax and benefit interactions |

## Sequencing ideas (not advice)

- Cover essential expenses with more predictable sources first.
- Keep a cash or short-term reserve so you are not forced to sell investments or surrender a contract in a down market.
- Revisit withdrawal rates when markets, health, or family needs change.

## Costs hide in plain sight

Advisory fees, fund expense ratios, annuity rider fees, and surrender charges all reduce what you can spend. Ask for an all-in cost summary before changing a large account.

## Inflation and longevity

Purchasing power can erode over a multi-decade retirement. Longevity is uncertain. Educational plans often stress-test both “live longer than expected” and “need liquidity earlier than expected.”
${DISCLOSURE_FOOTER}`,
  },
  {
    id: "res-income-withdrawal",
    slug: "withdrawal-flexibility-versus-guarantees",
    title: "Withdrawal flexibility versus contractual guarantees",
    summary:
      "A side-by-side educational look at keeping assets liquid versus using contracts that trade flexibility for defined income features.",
    category: "retirement-income",
    readingMinutes: 6,
    publishedAt: "2026-11-01T12:00:00.000Z",
    reviewedAt: "2026-11-20T12:00:00.000Z",
    bodyMarkdown: `## The core trade-off

**Flexibility** means you can change withdrawals, rebalance, or pause spending — but markets and behavior risk remain yours.

**Contractual income features** may define a payment stream under stated conditions — but often reduce liquidity, add fees, and depend on insurer strength and contract rules.

## When people revisit this choice

- Within a few years of stopping full-time work
- After a large rollover or inheritance
- When a spouse’s longevity or healthcare needs change

## Balanced questions

- What percentage of assets would I still want accessible within 12 months?
- Am I comfortable with surrender charges if my plans change?
- Do I understand every recurring fee?

There is no universally correct split. Document your priorities, then review options with a licensed professional who can see your full picture.
${DISCLOSURE_FOOTER}`,
  },
  {
    id: "res-life-basics",
    slug: "life-insurance-roles-in-a-household-plan",
    title: "Life insurance roles in a household plan",
    summary:
      "Educational overview of income replacement, debt coverage, and legacy uses — plus premium, underwriting, and liquidity notes.",
    category: "life-insurance",
    readingMinutes: 7,
    publishedAt: "2026-10-18T12:00:00.000Z",
    reviewedAt: "2026-11-17T12:00:00.000Z",
    bodyMarkdown: `## Why households consider coverage

Life insurance is a contract that may pay a death benefit to beneficiaries if premiums are paid and policy conditions are met. Educational uses people discuss include:

- Replacing income for dependents
- Covering debts or final expenses
- Supporting legacy or charitable goals
- Business succession planning (advanced; needs specialized guidance)

## Term versus permanent (high level)

- **Term** — coverage for a set period; often lower initial premiums; typically no cash value.
- **Permanent** (whole, universal, and related designs) — potential lifelong coverage if kept in force; may build cash value subject to fees, loans, and policy performance. Cash value access can involve interest, surrender charges, or reduced death benefits.

## Costs and risks to surface

- Premiums can rise on some designs if funding is inadequate.
- Policy loans and withdrawals may reduce benefits or cause lapse.
- Illustrations are not guarantees (except where a contract explicitly guarantees a feature).
- Underwriting may decline or rate coverage based on health and other factors.

## Liquidity note

A life policy is not a checking account. Accessing cash value, if any, can have costs. Keep emergency reserves separate when possible.
${DISCLOSURE_FOOTER}`,
  },
  {
    id: "res-life-beneficiaries",
    slug: "beneficiaries-and-policy-reviews",
    title: "Beneficiaries, ownership, and periodic policy reviews",
    summary:
      "Practical educational reminders to keep designations current and understand how loans, riders, and lapses can affect outcomes.",
    category: "life-insurance",
    readingMinutes: 5,
    publishedAt: "2026-11-05T12:00:00.000Z",
    reviewedAt: "2026-11-20T12:00:00.000Z",
    bodyMarkdown: `## Keep designations current

Life events — marriage, divorce, births, deaths — can leave beneficiary forms outdated. Review ownership and beneficiary designations after major changes.

## Review checklist

- Who owns the policy, and who is insured?
- Are contingent beneficiaries named?
- Are there outstanding loans or withdrawals?
- Which riders are active, and what do they cost?
- Is the premium still sustainable in your budget?

## Educational caution

This is not estate, tax, or legal advice. Ownership and trust structures can have significant consequences; coordinate with qualified professionals when situations are complex.
${DISCLOSURE_FOOTER}`,
  },
  {
    id: "res-legacy-intent",
    slug: "clarifying-legacy-intentions",
    title: "Clarifying legacy intentions before products",
    summary:
      "How to document who you want to help, what “enough” means, and which accounts or policies might support those wishes — without jumping to a sale.",
    category: "legacy-planning",
    readingMinutes: 6,
    publishedAt: "2026-10-22T12:00:00.000Z",
    reviewedAt: "2026-11-19T12:00:00.000Z",
    bodyMarkdown: `## Start with intent, not instruments

Legacy planning is clearer when you first write:

1. Who you hope to support (people, charities, community)
2. What you want them to receive (income, lump sum, education help)
3. When support should arrive (at death, during life, at milestones)
4. What you want to keep flexible

## Then map tools educationally

Wills, beneficiary designations, transferable accounts, life insurance, and trusts can play different roles. Each has costs, paperwork, and trade-offs. Some reduce liquidity during life; some require legal drafting.

## Balance living needs and legacy

Funding legacy goals by locking up too much in long-surrender or high-fee products can stress retirement income. Stress-test: if you live longer than expected, do living expenses still work?

Coordinate educational discussions with estate attorneys and tax professionals for documents and tax treatment — Highwater materials do not replace that counsel.
${DISCLOSURE_FOOTER}`,
  },
  {
    id: "res-legacy-conversations",
    slug: "family-money-conversations-without-pressure",
    title: "Family money conversations without pressure",
    summary:
      "A gentle structure for talking about roles, documents, and expectations so legacy wishes are understood before urgency hits.",
    category: "legacy-planning",
    readingMinutes: 5,
    publishedAt: "2026-11-08T12:00:00.000Z",
    reviewedAt: "2026-11-22T12:00:00.000Z",
    bodyMarkdown: `## Why talk early

Emergency decisions are harder when locations of documents, passwords, and wishes are unknown. An educational family conversation is about clarity, not pressure to buy products.

## Suggested agenda

1. Where key documents live
2. Who the emergency contacts and professionals are
3. What “help” looks like (hands-on vs. financial only)
4. What topics are off-limits for now

## Guardrails

- No one should feel forced into a financial product during a family meeting.
- Separate educational reading from formal legal or tax advice.
- Revisit after major life events.
${DISCLOSURE_FOOTER}`,
  },
  {
    id: "res-video-income-overview",
    slug: "video-retirement-income-overview",
    title: "Video stub: Retirement income overview",
    summary:
      "Educational video card describing a short overview of income sources and liquidity trade-offs. No third-party embed — replace with owned media when available.",
    category: "videos",
    readingMinutes: 3,
    publishedAt: "2026-11-10T12:00:00.000Z",
    reviewedAt: "2026-11-22T12:00:00.000Z",
    videoStub: {
      durationLabel: "About 4 minutes",
      topics: [
        "Income source inventory",
        "Liquidity vs. contractual features",
        "Fee questions to ask",
      ],
    },
    bodyMarkdown: `## Educational video card (stub)

This is a placeholder for an owned Highwater educational video. **No third-party player or embed is included.**

### Intended outline

1. List income sources you already expect
2. Separate essentials from discretionary spending
3. Note where fees, surrender charges, or withdrawal limits could reduce flexibility
4. Encourage pausing before irreversible product decisions

### Viewer takeaway

Use the outline as a discussion guide with a licensed professional. This stub does not constitute advice or a product recommendation.
${DISCLOSURE_FOOTER}`,
  },
  {
    id: "res-video-annuity-questions",
    slug: "video-questions-before-an-annuity",
    title: "Video stub: Questions to ask before an annuity",
    summary:
      "Educational video card focused on surrender periods, rider fees, and free withdrawals. Stub only — no external embed.",
    category: "videos",
    readingMinutes: 3,
    publishedAt: "2026-11-12T12:00:00.000Z",
    reviewedAt: "2026-11-22T12:00:00.000Z",
    videoStub: {
      durationLabel: "About 5 minutes",
      topics: [
        "Surrender schedule",
        "Rider fees",
        "Insurer claims-paying ability",
      ],
    },
    bodyMarkdown: `## Educational video card (stub)

Owned-media placeholder. **Do not embed third-party video hosts in this card.**

### Intended outline

1. What is guaranteed by contract vs. illustrated
2. How surrender charges and free withdrawals work
3. Which fees continue every year
4. Why liquidity stress-testing matters

When production media is ready, swap this stub for captioned owned video hosted on Highwater infrastructure.
${DISCLOSURE_FOOTER}`,
  },
  {
    id: "res-guide-glossary",
    slug: "guide-retirement-terms-glossary",
    title: "Guide: Retirement terms glossary",
    summary:
      "Short definitions for fees, surrender charges, liquidity, riders, and related terms used across Highwater education.",
    category: "guides",
    readingMinutes: 8,
    publishedAt: "2026-10-05T12:00:00.000Z",
    reviewedAt: "2026-11-14T12:00:00.000Z",
    bodyMarkdown: `## Glossary (educational)

**Fee** — A charge that reduces returns or income (advisory, product, fund, or rider). Always ask for a written list.

**Surrender charge** — A reduction applied when exiting or withdrawing beyond free amounts during a surrender period.

**Liquidity** — How quickly you can access funds without large penalties or delays.

**Rider** — An optional contract feature, often with an extra cost.

**Claims-paying ability** — An insurer’s capacity to meet contractual obligations; guarantees are not FDIC insurance.

**Required minimum distribution (RMD)** — Tax rules that may require withdrawals from certain retirement accounts after specified ages; product rules interact with RMDs differently.

**Illustration** — A hypothetical projection; not a promise unless a specific contractual guarantee applies.

Use this glossary while reading other Highwater resources. Definitions are general and may not match every product’s legal prospectus or contract.
${DISCLOSURE_FOOTER}`,
  },
  {
    id: "res-guide-next-steps",
    slug: "guide-choosing-a-next-step-after-the-quiz",
    title: "Guide: Choosing a next step after the quiz",
    summary:
      "How to decide among a consultation request, a callback, or self-paced educational resources — including consent and expectation setting.",
    category: "guides",
    readingMinutes: 4,
    publishedAt: "2026-11-18T12:00:00.000Z",
    reviewedAt: "2026-11-25T12:00:00.000Z",
    bodyMarkdown: `## Three educational paths

After the Highwater retirement quiz you may:

1. **Request a consultation** — schedule a preferred time to speak with a professional where available. Preferences are requests, not confirmed bookings until separately confirmed.
2. **Request a callback** — share a window when you can talk; no product purchase is required.
3. **Explore resources** — read articles and guides at your own pace.

## Consent matters

Marketing follow-up emails or texts require your marketing consent. You can choose education-only acknowledgment without opting into proactive marketing. You may withdraw consent later through Highwater privacy request flows.

## What Highwater does not do here

Highwater provides educational information and optional matching pathways. It does not guarantee advisor availability, product approval, or investment performance.
${DISCLOSURE_FOOTER}`,
  },
];

export function listCategories(): ResourceCategory[] {
  return [
    "retirement-planning",
    "annuities",
    "retirement-income",
    "life-insurance",
    "legacy-planning",
    "videos",
    "guides",
  ];
}

export function listResources(category?: ResourceCategory): EducationalResource[] {
  if (!category) return [...HIGHWATER_EDUCATIONAL_RESOURCES];
  return HIGHWATER_EDUCATIONAL_RESOURCES.filter((r) => r.category === category);
}

export function getResourceBySlug(slug: string): EducationalResource | null {
  const normalized = slug.trim().toLowerCase();
  return (
    HIGHWATER_EDUCATIONAL_RESOURCES.find((r) => r.slug === normalized) ?? null
  );
}

export function searchResources(query: string): EducationalResource[] {
  const q = query.trim().toLowerCase();
  if (!q) return listResources();
  return HIGHWATER_EDUCATIONAL_RESOURCES.filter((r) => {
    const haystack = [
      r.title,
      r.summary,
      r.category,
      r.bodyMarkdown,
      ...(r.videoStub?.topics ?? []),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}
