import Link from "next/link";
import {
  HIGHWATER_BRAND,
  HIGHWATER_PUBLIC_DISCLAIMER,
} from "@/domain/brand/highwater";
import { HighwaterEmbeddedAssessment } from "@/components/highwater/HighwaterEmbeddedAssessment";
import { HighwaterFaq } from "@/components/highwater/HighwaterFaq";
import { HighwaterFeaturedResources } from "@/components/highwater/HighwaterFeaturedResources";
import { HighwaterFinalCta } from "@/components/highwater/HighwaterFinalCta";
import { HighwaterHeroSlideshow } from "@/components/highwater/HighwaterHeroSlideshow";
import { HighwaterJourney } from "@/components/highwater/HighwaterJourney";
import { HighwaterMobileStickyCta } from "@/components/highwater/HighwaterMobileStickyCta";
import { HighwaterPriorities } from "@/components/highwater/HighwaterPriorities";
import { HighwaterRetirementCalculator } from "@/components/highwater/HighwaterRetirementCalculator";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import { isRetirementAssessmentPubliclyEnabled } from "@/lib/retirementIntakeConfig";

const HERO_SLIDES = [
  {
    src: "/brand/highwater/hero/retirement-coastal.webp",
    alt: "A retired couple walking along a beautiful beach during sunset",
  },
  {
    src: "/brand/highwater/hero/family-legacy.webp",
    alt: "Grandparents enjoying time with children and grandchildren at home",
  },
  {
    src: "/brand/highwater/hero/retirement-planning.webp",
    alt: "A mature couple reviewing retirement plans in a comfortable home",
  },
  {
    src: "/brand/highwater/hero/retirement-lifestyle.webp",
    alt: "A retired couple relaxing on a coastal terrace overlooking the ocean",
  },
] as const;

export function HighwaterHomePage() {
  const retirementIntakeOpen = isRetirementAssessmentPubliclyEnabled();
  const primaryHref = retirementIntakeOpen
    ? "#retirement-assessment"
    : "/resources";
  const primaryLabel = retirementIntakeOpen
    ? "Start Your Free Retirement Assessment"
    : "Explore Retirement Resources";

  return (
    <>
      <section className="relative min-h-[min(92vh,920px)] overflow-hidden">
        <HighwaterHeroSlideshow slides={[...HERO_SLIDES]} />
        <div className="relative mx-auto flex min-h-[min(92vh,920px)] max-w-[1180px] flex-col justify-end px-5 pb-24 pt-28 md:justify-center md:pb-28 md:pt-24">
          <p className="hw-label hw-animate-rise text-[var(--hw-champagne)]">
            Your future. Your next chapter.
          </p>
          <h1 className="hw-animate-rise-delay mt-4 max-w-[18ch] text-4xl leading-[1.08] text-white md:text-6xl lg:text-[4.1rem]">
            Retirement begins with a better understanding of your options.
          </h1>
          <p className="hw-animate-rise-delay-2 mt-5 max-w-[40ch] text-base leading-relaxed text-white/90 md:text-lg">
            Explore your retirement priorities, discover educational resources,
            and take the next step toward an informed financial future.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            {retirementIntakeOpen ? (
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
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/45 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Explore Retirement Resources
            </Link>
          </div>
          <p className="mt-7 max-w-xl text-xs leading-relaxed text-white/72">
            {HIGHWATER_PUBLIC_DISCLAIMER}
          </p>
        </div>
      </section>

      <HighwaterPriorities />

      <HighwaterEmbeddedAssessment />

      <HighwaterJourney />

      <HighwaterRetirementCalculator />

      <HighwaterFeaturedResources />

      <HighwaterFaq />

      <HighwaterFinalCta />

      <HighwaterMobileStickyCta />

      <p className="sr-only">{HIGHWATER_BRAND.name}</p>
    </>
  );
}
