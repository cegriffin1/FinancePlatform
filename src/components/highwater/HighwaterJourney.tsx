import { BookOpen, Compass, MessageCircle } from "lucide-react";

const STEPS = [
  {
    n: "01",
    title: "Discover",
    body: "Complete your free retirement assessment and explore your priorities.",
    Icon: Compass,
  },
  {
    n: "02",
    title: "Explore",
    body: "Better understand retirement concepts, educational resources and available options.",
    Icon: BookOpen,
  },
  {
    n: "03",
    title: "Connect",
    body: "Choose a consultation, callback or educational resources, subject to availability.",
    Icon: MessageCircle,
  },
] as const;

export function HighwaterJourney() {
  return (
    <section
      className="border-y border-[var(--hw-border)]/70 bg-white"
      aria-labelledby="hw-journey-heading"
    >
      <div className="mx-auto max-w-[1180px] px-5 py-16 md:py-24">
        <p className="hw-label">How it works</p>
        <h2
          id="hw-journey-heading"
          className="mt-3 max-w-3xl text-3xl text-[var(--hw-navy)] md:text-4xl"
        >
          Your retirement journey, simplified.
        </h2>
        <ol className="mt-12 grid gap-6 md:grid-cols-3">
          {STEPS.map(({ n, title, body, Icon }) => (
            <li
              key={n}
              className="relative rounded-2xl border border-[var(--hw-border)] bg-[color-mix(in_srgb,var(--hw-ivory)_55%,white)] p-6 transition duration-300 hover:-translate-y-0.5 hover:border-[var(--hw-gold)]/40"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-hw-display text-3xl text-[var(--hw-gold)]">
                  {n}
                </span>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--hw-border)] bg-white">
                  <Icon
                    className="h-5 w-5 stroke-[1.75] text-[var(--hw-gold-accessible)]"
                    aria-hidden
                  />
                </span>
              </div>
              <h3 className="mt-6 text-xl text-[var(--hw-navy)]">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--hw-slate)]">
                {body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
