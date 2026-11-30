"use client";

import Link from "next/link";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import { isRetirementAssessmentPubliclyEnabled } from "@/lib/retirementIntakeConfig";

export function HighwaterFinalCta() {
  const intakeOpen = isRetirementAssessmentPubliclyEnabled();
  const primaryHref = intakeOpen ? "#retirement-assessment" : "/resources";
  const primaryLabel = intakeOpen
    ? "Start Your Free Retirement Assessment"
    : "Explore Educational Resources";

  return (
    <section
      className="mx-auto max-w-[1180px] px-5 pb-16 md:pb-24"
      aria-labelledby="hw-final-cta-heading"
    >
      <div className="rounded-[22px] bg-[linear-gradient(135deg,var(--hw-navy)_0%,var(--hw-navy-deep)_55%,#1a334f_100%)] px-6 py-12 text-center shadow-[var(--hw-shadow-lg)] md:px-12 md:py-16">
        <p className="hw-label text-[var(--hw-champagne)]">Next step</p>
        <h2
          id="hw-final-cta-heading"
          className="mx-auto mt-3 max-w-3xl text-3xl text-[var(--hw-ivory)] md:text-4xl"
        >
          Your next chapter deserves thoughtful preparation.
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-white/85">
          Take the first step toward better understanding your retirement
          priorities.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {intakeOpen ? (
            <a href={primaryHref} className={hwLinkButtonClass("on-dark")}>
              {primaryLabel}
            </a>
          ) : (
            <Link href={primaryHref} className={hwLinkButtonClass("on-dark")}>
              {primaryLabel}
            </Link>
          )}
          <Link
            href="/resources"
            className="inline-flex min-h-12 items-center justify-center rounded-full border border-[var(--hw-champagne)]/50 bg-transparent px-5 text-sm font-semibold text-[var(--hw-champagne)] transition hover:bg-white/10"
          >
            Explore Educational Resources
          </Link>
        </div>
      </div>
    </section>
  );
}
