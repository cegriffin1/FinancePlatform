import Link from "next/link";
import { HIGHWATER_BRAND } from "@/domain/brand/highwater";
import { ConsumerDiscoveryQuiz } from "@/components/highwater/ConsumerDiscoveryQuiz";
import { HighwaterHeroSlideshow } from "@/components/highwater/HighwaterHeroSlideshow";
import { HwCard } from "@/components/highwater/ui/HwCard";
import { HwIcon, type HwIconName } from "@/components/highwater/ui/HwIcon";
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

const BENEFITS: Array<{
  href: string;
  title: string;
  body: string;
  icon: HwIconName;
}> = [
  {
    href: "/retirement",
    title: "Retirement income options",
    body: "Understand how income sources can work together as you plan for longevity, healthcare, and lifestyle.",
    icon: "retirementIncome",
  },
  {
    href: "/annuities",
    title: "Annuities education",
    body: "Learn how fixed and fixed indexed annuities work — including benefits, limitations, and liquidity considerations.",
    icon: "principalProtection",
  },
  {
    href: "/life-insurance",
    title: "Life insurance consultations",
    body: "Request a Florida life insurance consultation with a licensed RHP Insurance agent when you are ready to talk.",
    icon: "lifeInsurance",
  },
];

export function HighwaterHomePage() {
  // Until founder enables retirement intake, do not send visitors into a
  // submission journey that will fail allowlist / legal gates.
  const retirementIntakeOpen = isRetirementAssessmentPubliclyEnabled();
  const primaryHref = retirementIntakeOpen
    ? "/assessment/retirement"
    : "#retirement-assessment";
  const primaryLabel = retirementIntakeOpen
    ? "Start My Free Retirement Assessment"
    : "Learn About the Retirement Assessment";

  return (
    <>
      <section className="relative min-h-[min(92vh,920px)] overflow-hidden">
        <HighwaterHeroSlideshow slides={[...HERO_SLIDES]} />
        <div className="relative mx-auto flex min-h-[min(92vh,920px)] max-w-[1180px] flex-col justify-end px-5 pb-24 pt-28 md:justify-center md:pb-28 md:pt-24">
          <p className="hw-label hw-animate-rise text-[var(--hw-champagne)]">
            {HIGHWATER_BRAND.name}
          </p>
          <h1 className="hw-animate-rise-delay mt-4 max-w-[15ch] text-4xl leading-[1.08] text-white md:text-6xl lg:text-[4.25rem]">
            Your Future. Your Retirement. Your Peace of Mind.
          </h1>
          <p className="hw-animate-rise-delay-2 mt-5 max-w-[38ch] text-base leading-relaxed text-white/90 md:text-lg">
            Explore retirement income, annuities and life insurance options for
            your next chapter.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href={primaryHref} className={hwLinkButtonClass("on-dark")}>
              {primaryLabel}
            </Link>
            <Link
              href="/retirement"
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/45 bg-white/10 px-5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Explore Retirement Options
            </Link>
          </div>
          <p className="mt-7 max-w-xl text-xs leading-relaxed text-white/72">
            Educational information only. Not individualized financial, tax, or
            investment advice. Licensed insurance services for authorized
            campaigns are provided by RHP Insurance. No ALTUS account is
            required to take the assessment when it is publicly available.
          </p>
        </div>
      </section>

      <section
        id="retirement-assessment"
        className="scroll-mt-24 border-y border-[var(--hw-border)]/80 bg-[color-mix(in_srgb,var(--hw-ivory)_55%,white)]"
        aria-labelledby="retirement-assessment-heading"
      >
        <div className="mx-auto max-w-[760px] px-5 py-14 md:py-20">
          <p className="hw-label">Primary retirement assessment</p>
          <h2
            id="retirement-assessment-heading"
            className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl"
          >
            Build your retirement opportunity profile
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[var(--hw-slate)] md:text-base">
            A guided 20-question educational assessment — one question at a
            time — covering your state, goals, assets, priorities, and
            consultation scheduling. No ALTUS account required.
          </p>
          <div className="mt-8">
            <HwCard variant="gold" as="div" className="md:p-8">
              <HwIcon name="retirementIncome" well />
              <h3 className="mt-5 text-xl text-[var(--hw-navy)]">
                Free retirement assessment
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--hw-slate)]">
                {retirementIntakeOpen
                  ? "Answer applicable questions at your pace. Your responses help a licensed professional prepare — this is educational information, not personalized financial advice."
                  : "The full assessment is engineered and ready. Public lead collection opens only after Highwater authorization (licensing, consent, legal documents, and campaign allowlist). Explore retirement education below while intake remains gated."}
              </p>
              {retirementIntakeOpen ? (
                <Link
                  href="/assessment/retirement"
                  className={`${hwLinkButtonClass("primary")} mt-6`}
                >
                  Start the assessment
                </Link>
              ) : (
                <Link
                  href="/retirement"
                  className={`${hwLinkButtonClass("primary")} mt-6`}
                >
                  Explore retirement education
                </Link>
              )}
            </HwCard>
          </div>
        </div>
      </section>

      <ConsumerDiscoveryQuiz />

      <section className="mx-auto max-w-[1180px] px-5 py-16 md:py-24">
        <p className="hw-label">Guidance</p>
        <h2 className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl">
          Clear guidance for your next chapter
        </h2>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--hw-slate)] md:text-lg">
          Whether you are approaching retirement or already there, Highwater
          Capital helps you explore options with plain language — then connect
          with a licensed professional when you are ready.
        </p>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {BENEFITS.map((item) => (
            <HwCard key={item.href} variant="gold" as="article">
              <HwIcon name={item.icon} well />
              <h3 className="mt-5 text-xl text-[var(--hw-navy)]">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--hw-slate)]">
                {item.body}
              </p>
              <Link
                href={item.href}
                className="mt-5 inline-flex text-sm font-semibold text-[var(--hw-gold-accessible)] underline-offset-2 hover:underline"
              >
                Learn more
              </Link>
            </HwCard>
          ))}
        </div>
      </section>

      <section className="border-y border-[var(--hw-border)]/70 bg-white">
        <div className="mx-auto max-w-[1180px] px-5 py-14 md:py-16">
          <HwCard variant="navy" className="md:p-10">
            <p className="hw-label text-[var(--hw-champagne)]">Licensed partner</p>
            <h2 className="mt-3 text-2xl text-[var(--hw-ivory)] md:text-3xl">
              Who provides insurance services?
            </h2>
            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-[color-mix(in_srgb,var(--hw-ivory)_84%,transparent)] md:text-base">
              <strong className="font-semibold text-white">RHP Insurance</strong>{" "}
              is the licensed insurance service provider for authorized
              campaigns. Highwater Capital operates this educational website and
              customer acquisition experience. ALTUS is the private CRM used by
              agents — customers never need an ALTUS login to take the quiz or
              request a consultation.
            </p>
          </HwCard>
        </div>
      </section>
    </>
  );
}
