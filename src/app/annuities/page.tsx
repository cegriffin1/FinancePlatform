import type { Metadata } from "next";
import Link from "next/link";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import { HIGHWATER_PUBLIC_DISCLAIMER } from "@/domain/brand/highwater";
import { getPublicMarketingOrigin } from "@/lib/brand/siteMode";

export const metadata: Metadata = {
  title: "Annuities Education",
  description:
    "Learn how annuities work, including benefits, limitations, fees, and liquidity considerations. Educational content from Highwater Capital.",
  alternates: { canonical: `${getPublicMarketingOrigin()}/annuities` },
};

export default function AnnuitiesPage() {
  return (
    <HighwaterPublicShell>
      <div className="mx-auto max-w-[820px] px-5 py-14 md:py-20">
        <p className="hw-label">Annuities</p>
        <h1 className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl">
          Understanding annuities — benefits and tradeoffs
        </h1>
        <div className="mt-6 space-y-4 text-base leading-relaxed text-[var(--hw-slate)]">
          <p>
            Annuities are contracts typically issued by insurance companies. Some
            emphasize income; others emphasize accumulation with optional
            features. Every design involves tradeoffs such as fees, surrender
            charges, and limits on liquidity.
          </p>
          <p>
            Highwater Capital provides educational overviews so you can ask better
            questions. This is not a product recommendation or an insurance
            illustration.
          </p>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/resources/annuities/annuity-basics-contracts-and-tradeoffs"
            className={hwLinkButtonClass("primary")}
          >
            Annuity basics
          </Link>
          <Link
            href="/resources/annuities/understanding-surrender-periods-and-fees"
            className={hwLinkButtonClass("secondary")}
          >
            Surrender periods &amp; fees
          </Link>
        </div>
        <p className="mt-10 text-xs leading-relaxed text-[var(--hw-slate)]">
          {HIGHWATER_PUBLIC_DISCLAIMER}
        </p>
      </div>
    </HighwaterPublicShell>
  );
}
