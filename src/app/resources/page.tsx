import type { Metadata } from "next";
import Link from "next/link";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { HIGHWATER_LITERATURE_CARDS } from "@/domain/brand/highwater";
import { getPublicMarketingOrigin } from "@/lib/brand/siteMode";

export const metadata: Metadata = {
  title: "Retirement resources",
  description:
    "Educational retirement, annuity, and life insurance resources from Highwater Capital. Not individualized financial advice.",
  alternates: { canonical: `${getPublicMarketingOrigin()}/resources` },
};

export default function ResourcesPage() {
  return (
    <HighwaterPublicShell>
      <article className="mx-auto max-w-[820px] px-5 py-12 md:py-16">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--hw-muted,#5B6F82)]">
          Resources
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">
          Guides for your next chapter
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[var(--hw-muted,#5B6F82)] md:text-base">
          Plain-language education on retirement income, annuities, and life
          insurance. These materials are general information — not personalized
          advice or product recommendations.
        </p>
        <div className="mt-10 space-y-6">
          {HIGHWATER_LITERATURE_CARDS.map((card) => (
            <section
              key={card.id}
              className="border-t border-[var(--hw-line,#D5DEE8)] pt-5"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--hw-accent,#1F6F5B)]">
                {card.category}
              </p>
              <h2 className="mt-2 text-xl font-semibold">{card.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--hw-muted,#5B6F82)]">
                {card.summary}
              </p>
            </section>
          ))}
        </div>
        <div className="mt-12 flex flex-wrap gap-3">
          <Link
            href="/#retirement-assessment"
            className="min-h-11 rounded-md bg-[var(--hw-navy,#0B3A5B)] px-4 py-2.5 text-sm font-semibold text-white"
          >
            Start the free quiz
          </Link>
          <Link
            href="/retirement"
            className="min-h-11 rounded-md border border-[var(--hw-line,#D5DEE8)] px-4 py-2.5 text-sm font-semibold"
          >
            Retirement options
          </Link>
        </div>
      </article>
    </HighwaterPublicShell>
  );
}
