"use client";

import Link from "next/link";
import { RetirementAssessmentExperience } from "@/components/assessment/RetirementAssessmentExperience";
import { HwCard } from "@/components/highwater/ui/HwCard";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import {
  RETIREMENT_DIRECT_CAMPAIGN_SLUG,
  RETIREMENT_DIRECT_ORG_SLUG,
  RETIREMENT_EDUCATIONAL_DEMO_BANNER,
  isRetirementAssessmentEducationalDemo,
  isRetirementAssessmentLiveIntakeEnabled,
  isRetirementAssessmentVisible,
} from "@/lib/retirementIntakeConfig";

/**
 * Homepage quiz container — first section under the hero.
 * Always renders retirement-opportunity-v3 when visible.
 * Live intake vs educational demo are separate gates.
 */
export function HighwaterEmbeddedAssessment() {
  const visible = isRetirementAssessmentVisible();
  const liveIntake = isRetirementAssessmentLiveIntakeEnabled();
  const educationalDemo = isRetirementAssessmentEducationalDemo();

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

        {!visible ? (
          <HwCard variant="white" className="mt-6 md:p-8">
            <h3 className="text-xl text-[var(--hw-navy)] md:text-2xl">
              Assessment temporarily unavailable
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[var(--hw-slate)] md:text-base">
              Explore educational resources anytime while this section is offline.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/resources" className={hwLinkButtonClass("primary")}>
                Explore Educational Resources
              </Link>
            </div>
          </HwCard>
        ) : (
          <div className="mt-6 hw-quiz-embed">
            {educationalDemo ? (
              <p
                className="mb-4 rounded-[12px] border border-[var(--hw-border)] bg-white/90 px-4 py-3 text-sm leading-relaxed text-[var(--hw-navy)]"
                role="status"
              >
                {RETIREMENT_EDUCATIONAL_DEMO_BANNER} Use illustrative answers to
                explore how the assessment works.
              </p>
            ) : null}
            <RetirementAssessmentExperience
              organizationSlug={RETIREMENT_DIRECT_ORG_SLUG}
              campaignSlug={RETIREMENT_DIRECT_CAMPAIGN_SLUG}
              thankYou="Thanks — your Highwater Capital educational summary is ready."
              brandingName="Highwater Capital"
              trafficSource="DIRECT_ASSESSMENT"
              embedded
              visualTheme="highwater"
              autoStart
              interactionMode={liveIntake ? "live" : "educational_demo"}
            />
          </div>
        )}
      </div>
    </section>
  );
}
