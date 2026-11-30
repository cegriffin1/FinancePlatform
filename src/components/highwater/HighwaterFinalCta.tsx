"use client";

import Link from "next/link";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import {
  isRetirementAssessmentLiveIntakeEnabled,
  isRetirementAssessmentVisible,
} from "@/lib/retirementIntakeConfig";

export function HighwaterFinalCta() {
  const liveIntake = isRetirementAssessmentLiveIntakeEnabled();
  const visible = isRetirementAssessmentVisible();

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
          <a href="#retirement-quiz" className={hwLinkButtonClass("on-dark")}>
            {liveIntake
              ? "Start Your Free Retirement Assessment"
              : visible
                ? "Explore the Free Assessment"
                : "Learn About the Free Assessment"}
          </a>
          <Link
            href="/resources"
            className={hwLinkButtonClass("on-dark-secondary")}
          >
            Explore Educational Resources
          </Link>
        </div>
      </div>
    </section>
  );
}
