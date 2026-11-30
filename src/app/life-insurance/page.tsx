import type { Metadata } from "next";
import Link from "next/link";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import { HIGHWATER_PUBLIC_DISCLAIMER } from "@/domain/brand/highwater";
import { getPublicMarketingOrigin } from "@/lib/brand/siteMode";

export const metadata: Metadata = {
  title: "Life Insurance Education",
  description:
    "Learn the fundamentals of life insurance and how coverage can support family and legacy goals. Educational information from Highwater Capital.",
  alternates: { canonical: `${getPublicMarketingOrigin()}/life-insurance` },
};

export default function LifeInsurancePage() {
  return (
    <HighwaterPublicShell>
      <div className="mx-auto max-w-[820px] px-5 py-14 md:py-20">
        <p className="hw-label">Life Insurance</p>
        <h1 className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl">
          Life insurance education for family and legacy goals
        </h1>
        <div className="mt-6 space-y-4 text-base leading-relaxed text-[var(--hw-slate)]">
          <p>
            Life insurance can play different roles in a household plan — from
            income replacement to legacy intentions. Understanding policy types,
            costs, and ongoing reviews helps you prepare for conversations with a
            licensed professional.
          </p>
          <p>
            Highwater Capital offers educational articles only. We do not sell
            insurance policies or act as a licensed insurance agency.
          </p>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/resources/life-insurance/life-insurance-roles-in-a-household-plan"
            className={hwLinkButtonClass("primary")}
          >
            Roles in a household plan
          </Link>
          <Link
            href="/resources/legacy-planning"
            className={hwLinkButtonClass("secondary")}
          >
            Legacy planning resources
          </Link>
        </div>
        <p className="mt-10 text-xs leading-relaxed text-[var(--hw-slate)]">
          {HIGHWATER_PUBLIC_DISCLAIMER}
        </p>
      </div>
    </HighwaterPublicShell>
  );
}
