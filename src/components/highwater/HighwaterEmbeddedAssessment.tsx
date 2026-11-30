"use client";

import Link from "next/link";
import { RetirementAssessmentExperience } from "@/components/assessment/RetirementAssessmentExperience";
import { HwCard } from "@/components/highwater/ui/HwCard";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import {
  RETIREMENT_DIRECT_CAMPAIGN_SLUG,
  RETIREMENT_DIRECT_ORG_SLUG,
  isRetirementAssessmentPubliclyEnabled,
} from "@/lib/retirementIntakeConfig";

/**
 * Original homepage quiz container (from 3be6e7d ConsumerDiscoveryQuiz chrome)
 * with retirement-opportunity-v2 embedded in place of the 6-question logic.
 */
export function HighwaterEmbeddedAssessment() {
  const intakeOpen = isRetirementAssessmentPubliclyEnabled();

  return (
    <section
      id="retirement-quiz"
      className="scroll-mt-24 border-y border-[var(--hw-border)]/80 bg-[color-mix(in_srgb,var(--hw-ivory)_55%,white)]"
      aria-labelledby="quiz-heading"
    >
      {/* Dual anchor for hero/footer CTAs that still target #retirement-assessment */}
      <div id="retirement-assessment" className="scroll-mt-24" />
      <div className="mx-auto max-w-[760px] px-5 py-14 md:py-20">
        <p className="hw-label">Free retirement assessment</p>
        <h2
          id="quiz-heading"
          className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl"
        >
          Not sure where to start?
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[var(--hw-slate)] md:text-base">
          Explore your retirement priorities, financial goals and future plans
          with our free retirement assessment.
        </p>
        <p className="mt-2 text-sm font-semibold text-[var(--hw-navy)]">
          Free. Educational. No obligation.
        </p>

        {intakeOpen ? (
          <div className="mt-7 hw-quiz-embed">
            <RetirementAssessmentExperience
              organizationSlug={RETIREMENT_DIRECT_ORG_SLUG}
              campaignSlug={RETIREMENT_DIRECT_CAMPAIGN_SLUG}
              thankYou="Thanks — your Highwater Capital educational summary is ready."
              brandingName="Highwater Capital"
              trafficSource="DIRECT_ASSESSMENT"
              embedded
              visualTheme="highwater"
            />
          </div>
        ) : (
          <>
            <div className="mt-7" aria-hidden>
              <div className="h-2.5 overflow-hidden rounded-full bg-white ring-1 ring-[var(--hw-border)]">
                <div
                  className="h-full rounded-full bg-[linear-gradient(90deg,var(--hw-navy),var(--hw-gold))]"
                  style={{ width: "8%" }}
                />
              </div>
              <p className="mt-2 text-xs font-medium text-[var(--hw-slate)]">
                Assessment opens soon
              </p>
            </div>
            <HwCard variant="white" className="mt-8 md:p-8">
              <h3 className="text-xl text-[var(--hw-navy)] md:text-2xl">
                Free retirement assessment
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--hw-slate)] md:text-base">
                Our guided educational assessment is not publicly available yet.
                No information is being collected here. Explore retirement
                education anytime while enrollment opens.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link href="/resources" className={hwLinkButtonClass("primary")}>
                  Explore Educational Resources
                </Link>
                <Link
                  href="/retirement"
                  className={hwLinkButtonClass("secondary")}
                >
                  Learn About Retirement Planning
                </Link>
              </div>
            </HwCard>
          </>
        )}
      </div>
    </section>
  );
}
