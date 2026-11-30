"use client";

import Link from "next/link";
import { RetirementAssessmentExperience } from "@/components/assessment/RetirementAssessmentExperience";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import {
  RETIREMENT_DIRECT_CAMPAIGN_SLUG,
  RETIREMENT_DIRECT_ORG_SLUG,
  isRetirementAssessmentPubliclyEnabled,
} from "@/lib/retirementIntakeConfig";

/**
 * Homepage-embedded retirement-opportunity-v2 assessment.
 * Same org/campaign/services as /assessment/retirement.
 * When public intake is gated, renders a polished educational alternative
 * (no broken submission path, no internal launch-gate language).
 */
export function HighwaterEmbeddedAssessment() {
  const intakeOpen = isRetirementAssessmentPubliclyEnabled();

  return (
    <section
      id="retirement-assessment"
      className="scroll-mt-24 border-y border-[var(--hw-border)]/80 bg-[color-mix(in_srgb,var(--hw-ivory)_70%,white)]"
      aria-labelledby="retirement-assessment-heading"
    >
      <div className="mx-auto max-w-[760px] px-5 py-14 md:py-20">
        <p className="hw-label">Free retirement assessment</p>
        <h2
          id="retirement-assessment-heading"
          className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl"
        >
          Your next chapter starts here.
        </h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--hw-slate)] md:text-base">
          Discover your retirement priorities, explore your financial goals, and
          better understand your options with our free retirement assessment.
        </p>
        <p className="mt-2 text-sm font-semibold text-[var(--hw-gold-accessible)]">
          Free. Educational. No obligation.
        </p>

        <div className="mt-8">
          {intakeOpen ? (
            <RetirementAssessmentExperience
              organizationSlug={RETIREMENT_DIRECT_ORG_SLUG}
              campaignSlug={RETIREMENT_DIRECT_CAMPAIGN_SLUG}
              thankYou="Thanks — your Highwater Capital educational summary is ready."
              brandingName="Highwater Capital"
              trafficSource="DIRECT_ASSESSMENT"
              embedded
              visualTheme="highwater"
            />
          ) : (
            <div className="rounded-[18px] border border-[var(--hw-border)] bg-[linear-gradient(145deg,var(--hw-navy),var(--hw-navy-deep))] p-8 text-white shadow-[var(--hw-shadow)] md:p-10">
              <p className="text-[11px] font-semibold tracking-[0.16em] text-[var(--hw-champagne)]">
                FREE RETIREMENT ASSESSMENT
              </p>
              <h3 className="mt-4 text-2xl font-semibold leading-tight md:text-3xl">
                Your next chapter starts here.
              </h3>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/90 md:text-base">
                Our guided educational assessment helps you explore priorities,
                goals, and options one question at a time. Public enrollment
                opens soon — meanwhile, explore retirement education at your own
                pace.
              </p>
              <p className="mt-3 text-sm font-semibold text-white/85">
                Free. Educational. No obligation.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  href="/resources"
                  className={hwLinkButtonClass("on-dark")}
                >
                  Explore Educational Resources
                </Link>
                <Link
                  href="/retirement"
                  className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/45 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15"
                >
                  Learn About Retirement Planning
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
