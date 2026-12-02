import type { Metadata } from "next";
import Link from "next/link";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import { HIGHWATER_PUBLIC_DISCLAIMER } from "@/domain/brand/highwater";
import { getPublicMarketingOrigin } from "@/lib/brand/siteMode";
import { isRetirementAssessmentPubliclyEnabled } from "@/lib/retirementIntakeConfig";

export const metadata: Metadata = {
  title: "Retirement Planning",
  description:
    "Explore retirement planning concepts, income considerations, and educational resources from Highwater Capital.",
  alternates: { canonical: `${getPublicMarketingOrigin()}/retirement` },
};

export default function RetirementPage() {
  const intakeOpen = isRetirementAssessmentPubliclyEnabled();

  return (
    <HighwaterPublicShell>
      <div className="mx-auto max-w-[820px] px-5 py-14 md:py-20">
        <p className="hw-label">Retirement Planning</p>
        <h1 className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl">
          Prepare for your next chapter with clearer priorities
        </h1>
        <div className="mt-6 space-y-4 text-base leading-relaxed text-[var(--hw-slate)]">
          <p>
            Retirement planning is personal. Some people focus on income
            longevity, others on growth, protection, or legacy. Highwater Capital
            provides educational resources so you can explore these ideas at your
            own pace.
          </p>
          <p>
            Our free retirement assessment walks through the questions that often
            shape retirement conversations — without recommending a specific
            product or creating an advisor relationship.
          </p>
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          {intakeOpen ? (
            <Link href="/#retirement-quiz" className={hwLinkButtonClass("primary")}>
              Start Your Retirement Planning
            </Link>
          ) : (
            <Link
              href="/resources/retirement-planning"
              className={hwLinkButtonClass("primary")}
            >
              Explore Educational Resources
            </Link>
          )}
          <Link href="/resources/retirement-income" className={hwLinkButtonClass("secondary")}>
            Retirement Income Education
          </Link>
        </div>
        <p className="mt-10 text-xs leading-relaxed text-[var(--hw-slate)]">
          {HIGHWATER_PUBLIC_DISCLAIMER}
        </p>
      </div>
    </HighwaterPublicShell>
  );
}
