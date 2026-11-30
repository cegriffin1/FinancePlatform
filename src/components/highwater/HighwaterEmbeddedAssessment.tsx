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
 * Homepage quiz container — first section under the hero.
 * Visual chrome from the original discovery quiz; logic is retirement-opportunity-v2.
 * When intake is authorized, Question 1 auto-starts (no Start click required).
 */
export function HighwaterEmbeddedAssessment() {
  const intakeOpen = isRetirementAssessmentPubliclyEnabled();

  return (
    <section
      id="retirement-quiz"
      className="scroll-mt-28 border-b border-[var(--hw-border)]/80 bg-[color-mix(in_srgb,var(--hw-ivory)_55%,white)] md:scroll-mt-32"
      aria-labelledby="quiz-heading"
    >
      <div id="retirement-assessment" className="scroll-mt-28 md:scroll-mt-32" />
      <div className="mx-auto max-w-[760px] px-5 pb-14 pt-10 md:pb-16 md:pt-12">
        <p className="hw-label">Free retirement assessment</p>
        <h2
          id="quiz-heading"
          className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl"
        >
          Not sure where to start?
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-[var(--hw-slate)] md:text-base">
          Explore your retirement priorities, financial goals and future plans
          with our free educational retirement assessment.
        </p>
        <p className="mt-2 text-sm font-semibold text-[var(--hw-navy)]">
          Free. Educational. No obligation.
        </p>

        {intakeOpen ? (
          <div className="mt-6 hw-quiz-embed">
            <RetirementAssessmentExperience
              organizationSlug={RETIREMENT_DIRECT_ORG_SLUG}
              campaignSlug={RETIREMENT_DIRECT_CAMPAIGN_SLUG}
              thankYou="Thanks — your Highwater Capital educational summary is ready."
              brandingName="Highwater Capital"
              trafficSource="DIRECT_ASSESSMENT"
              embedded
              visualTheme="highwater"
              autoStart
            />
          </div>
        ) : (
          <>
            <div className="mt-6" aria-hidden>
              <div className="h-2.5 overflow-hidden rounded-full bg-white ring-1 ring-[var(--hw-border)]">
                <div
                  className="h-full rounded-full bg-[linear-gradient(90deg,var(--hw-navy),var(--hw-gold))]"
                  style={{ width: "8%" }}
                />
              </div>
              <p className="mt-2 text-xs font-medium text-[var(--hw-slate)]">
                Question 1 of your personalized path
              </p>
            </div>
            <HwCard variant="white" className="mt-6 md:p-8">
              <h3 className="text-xl text-[var(--hw-navy)] md:text-2xl">
                Free retirement assessment
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[var(--hw-slate)] md:text-base">
                The interactive assessment will appear here when enrollment is
                open. No personal or financial information is collected on this
                page right now. Explore educational resources anytime.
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
