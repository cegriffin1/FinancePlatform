import type { Metadata } from "next";
import Link from "next/link";
import { appCampaignUrl, getPublicMarketingOrigin } from "@/lib/brand/siteMode";

export type RhpPartnerTopic =
  | "hub"
  | "retirement"
  | "annuities"
  | "fixed"
  | "fixed-indexed"
  | "life-insurance";

const UPDATED = "2026-11-25";

const TOPIC: Record<
  RhpPartnerTopic,
  {
    title: string;
    description: string;
    h1: string;
    sections: Array<{ h2: string; body: string }>;
    ctaLabel: string;
    /** Only live/allowlisted campaigns may receive outbound CTAs. */
    campaignSlug: string | null;
    utmContent: string;
    intakeNote?: string;
  }
> = {
  hub: {
    title: "RHP Insurance · Highwater Capital Partner",
    description:
      "Educational retirement, annuity, and life insurance consultation pathways for Florida residents. RHP Insurance is the licensed provider.",
    h1: "RHP Insurance partner experience",
    sections: [
      {
        h2: "Who provides insurance services?",
        body: "RHP Insurance is the licensed insurance service provider. Highwater Capital operates the public acquisition technology. ALTUS manages lead intake and CRM infrastructure. Highwater Capital and ALTUS are not the insurance agency, carrier, or investment adviser unless independently verified.",
      },
      {
        h2: "Available educational pathways",
        body: "Explore retirement income options, fixed and fixed indexed annuities, and Florida life insurance consultations. Requests are educational consultation inquiries — not quotes, applications, or guarantees of coverage.",
      },
    ],
    ctaLabel: "Request a life insurance consultation",
    campaignSlug: "fl-life-consultations",
    utmContent: "partner_hub",
    intakeNote:
      "Life insurance consultation intake is live. Retirement and annuity consultation requests open only after separate RHP authorization.",
  },
  retirement: {
    title: "Retirement income options Florida · RHP Insurance",
    description:
      "Learn about retirement income options and insurance-based strategies with RHP Insurance. Educational consultation for Florida residents.",
    h1: "Retirement income options in Florida",
    sections: [
      {
        h2: "Retirement income considerations",
        body: "Many Florida residents combine Social Security, workplace plans, personal savings, and insurance products when planning retirement income. An educational consultation can help you understand tradeoffs. It is not personalized investment advice.",
      },
      {
        h2: "Benefits and limitations",
        body: "Insurance-based retirement products may offer income features or accumulation features under contract terms. Limitations can include surrender charges, liquidity restrictions, fees, and dependence on the insurer’s claims-paying ability. No product is universally suitable.",
      },
    ],
    ctaLabel: "Retirement consultation — opening soon",
    campaignSlug: null,
    utmContent: "retirement_page",
    intakeNote:
      "Educational content is available now. Consultation forms open only after separate Florida annuity authority, appointments, training, and consent authorization.",
  },
  annuities: {
    title: "Annuity consultation Florida · RHP Insurance",
    description:
      "How annuities can support retirement income — benefits, limitations, and risks. Educational content from RHP Insurance via Highwater Capital technology.",
    h1: "Annuities for retirement income",
    sections: [
      {
        h2: "How do annuities work?",
        body: "An annuity is an insurance contract. In exchange for premium, an insurer may provide accumulation or income features under the contract. Annuities are not bank deposits and are not FDIC insured.",
      },
      {
        h2: "Risks to understand",
        body: "Consider surrender charges, liquidity needs, optional rider fees, opportunity cost, inflation, and insurer claims-paying ability. Index-linked interest (where applicable) can be limited or zero in some periods.",
      },
    ],
    ctaLabel: "Annuity consultation — opening soon",
    campaignSlug: null,
    utmContent: "annuities_page",
    intakeNote:
      "Life Approval C does not authorize annuity intake. Forms remain closed until the retirement activation package is signed.",
  },
  fixed: {
    title: "Fixed annuities Florida · RHP Insurance",
    description:
      "Educational overview of fixed annuities for Florida residents — rates, liquidity, and insurer guarantees backed by claims-paying ability.",
    h1: "Fixed annuities",
    sections: [
      {
        h2: "What is a fixed annuity?",
        body: "Fixed annuities generally credit interest at a rate declared by the insurer, subject to contract terms and any minimum guarantees. Features and rates vary by product and insurer.",
      },
      {
        h2: "Liquidity and surrender charges",
        body: "Early withdrawals may incur surrender charges and limits on free withdrawals. Confirm contract terms with a licensed professional before purchasing.",
      },
    ],
    ctaLabel: "Fixed annuity consultation — opening soon",
    campaignSlug: null,
    utmContent: "fixed_annuity",
  },
  "fixed-indexed": {
    title: "Fixed indexed annuities Florida · RHP Insurance",
    description:
      "Educational overview of fixed indexed annuities — caps, participation, liquidity, and risks. Not a securities recommendation.",
    h1: "Fixed indexed annuities",
    sections: [
      {
        h2: "Index-linked interest — with limits",
        body: "Fixed indexed annuities may credit interest linked in part to a market index, subject to caps, participation rates, spreads, and other limits. You are not directly invested in the index.",
      },
      {
        h2: "Complexity and suitability",
        body: "These contracts can be complex. A licensed insurance professional should explain charges, riders, and withdrawal rules. This page is not investment advice and does not recommend any specific product.",
      },
    ],
    ctaLabel: "Fixed indexed consultation — opening soon",
    campaignSlug: null,
    utmContent: "fixed_indexed",
  },
  "life-insurance": {
    title: "Life insurance consultations Florida · RHP Insurance",
    description:
      "Request a Florida life insurance consultation with a licensed RHP Insurance agent. Educational intake powered by Highwater Capital / ALTUS.",
    h1: "Florida life insurance consultations",
    sections: [
      {
        h2: "Licensed provider",
        body: "RHP Insurance provides life insurance consultations for Florida residents. Highwater Capital provides acquisition technology. ALTUS operates the secure intake and CRM systems.",
      },
      {
        h2: "What to expect",
        body: "A short educational questionnaire and consultation request. This is not a binding quote or guarantee of coverage. A licensed agent must review eligibility.",
      },
    ],
    ctaLabel: "Request a life insurance consultation",
    campaignSlug: "fl-life-consultations",
    utmContent: "life_partner_page",
  },
};

export function RhpPartnerPage({ topic }: { topic: RhpPartnerTopic }) {
  const cfg = TOPIC[topic];
  const intakeLive = Boolean(cfg.campaignSlug);
  const ctaHref = cfg.campaignSlug
    ? appCampaignUrl("rhp-insurance", cfg.campaignSlug, {
        utm_source: "highwater_site",
        utm_medium: "referral",
        utm_campaign: "rhp_partner",
        utm_content: cfg.utmContent,
        channel: "referral",
      })
    : null;

  return (
    <article className="mx-auto max-w-[820px] px-5 py-12 md:py-16">
      <p className="hw-label">Partner · RHP Insurance</p>
      <h1 className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl">{cfg.h1}</h1>
      <p className="mt-4 text-base leading-relaxed text-[var(--hw-slate)]">
        {cfg.description}
      </p>

      <nav className="mt-6 flex flex-wrap gap-2 text-xs font-semibold">
        {(
          [
            ["/partners/rhp-insurance", "Overview"],
            ["/partners/rhp-insurance/retirement", "Retirement"],
            ["/partners/rhp-insurance/annuities", "Annuities"],
            ["/partners/rhp-insurance/annuities/fixed", "Fixed"],
            ["/partners/rhp-insurance/annuities/fixed-indexed", "Fixed indexed"],
            ["/partners/rhp-insurance/life-insurance", "Life insurance"],
          ] as const
        ).map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className="rounded-full border border-[var(--hw-border)] bg-white px-3.5 py-1.5 text-[var(--hw-slate)] transition hover:border-[var(--hw-gold)]/50 hover:text-[var(--hw-navy)]"
          >
            {label}
          </Link>
        ))}
      </nav>

      <div className="mt-10 space-y-8">
        {cfg.sections.map((s) => (
          <section
            key={s.h2}
            className="rounded-[18px] border border-[var(--hw-border)] bg-white p-5 shadow-[var(--hw-shadow)] md:p-6"
          >
            <h2 className="text-xl text-[var(--hw-navy)]">{s.h2}</h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--hw-slate)] md:text-base">
              {s.body}
            </p>
          </section>
        ))}
      </div>

      <div className="mt-10 rounded-[18px] border border-[var(--hw-gold)]/35 bg-[var(--hw-ivory)] p-6 shadow-[var(--hw-shadow)] ring-1 ring-[var(--hw-champagne)]/50">
        <h2 className="text-lg text-[var(--hw-navy)]">Next step</h2>
        <p className="mt-2 text-sm text-[var(--hw-slate)]">
          {intakeLive
            ? "Continue to the secure consultation experience. No ALTUS account is required."
            : "This educational page is available now. Consultation intake for this topic is not open yet."}
        </p>
        {cfg.intakeNote ? (
          <p className="mt-2 text-xs text-[var(--hw-slate)]">{cfg.intakeNote}</p>
        ) : null}
        {ctaHref ? (
          <a
            href={ctaHref}
            className="mt-4 inline-flex min-h-12 items-center rounded-full bg-[var(--hw-navy)] px-5 text-sm font-semibold text-white"
          >
            {cfg.ctaLabel}
          </a>
        ) : (
          <p className="mt-4 inline-flex min-h-12 items-center rounded-full border border-[var(--hw-border)] bg-white px-5 text-sm font-semibold text-[var(--hw-slate)]">
            {cfg.ctaLabel}
          </p>
        )}
        {intakeLive ? null : (
          <p className="mt-3 text-sm">
            <Link
              href="/partners/rhp-insurance/life-insurance"
              className="font-semibold text-[var(--hw-gold-accessible)] underline underline-offset-2"
            >
              Request a live Florida life insurance consultation instead
            </Link>
          </p>
        )}
      </div>

      <p className="mt-8 text-xs text-[var(--hw-slate)]">
        Educational content · Updated {UPDATED} · Service provider: RHP Insurance
        · Technology: Highwater Capital / ALTUS · Reviewer: licensed Florida
        insurance professional (campaign authorization pending where noted)
      </p>
    </article>
  );
}

const PARTNER_PATH: Record<RhpPartnerTopic, string> = {
  hub: "/partners/rhp-insurance",
  retirement: "/partners/rhp-insurance/retirement",
  annuities: "/partners/rhp-insurance/annuities",
  fixed: "/partners/rhp-insurance/annuities/fixed",
  "fixed-indexed": "/partners/rhp-insurance/annuities/fixed-indexed",
  "life-insurance": "/partners/rhp-insurance/life-insurance",
};

export function rhpPartnerMetadata(topic: RhpPartnerTopic): Metadata {
  const cfg = TOPIC[topic];
  const canonical = `${getPublicMarketingOrigin()}${PARTNER_PATH[topic]}`;
  return {
    title: cfg.title,
    description: cfg.description,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      title: cfg.title,
      description: cfg.description,
      url: canonical,
      siteName: "Highwater Capital",
      type: "website",
    },
  };
}
