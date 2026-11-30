import Link from "next/link";
import { HIGHWATER_EDUCATIONAL_RESOURCES } from "@/domain/education/resourceContent";

const FEATURED_SLUGS = [
  "blending-retirement-income-sources",
  "annuity-basics-contracts-and-tradeoffs",
  "building-a-retirement-timeline",
  "understanding-surrender-periods-and-fees",
] as const;

function pickFeatured() {
  const bySlug = new Map(
    HIGHWATER_EDUCATIONAL_RESOURCES.map((r) => [r.slug, r]),
  );
  const picked = FEATURED_SLUGS.map((s) => bySlug.get(s)).filter(Boolean);
  if (picked.length >= 3) return picked.slice(0, 4);
  return HIGHWATER_EDUCATIONAL_RESOURCES.slice(0, 4);
}

export function HighwaterFeaturedResources() {
  const featured = pickFeatured();

  return (
    <section
      className="mx-auto max-w-[1180px] px-5 py-16 md:py-24"
      aria-labelledby="hw-resources-heading"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="hw-label">Learn</p>
          <h2
            id="hw-resources-heading"
            className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl"
          >
            Knowledge for your next chapter.
          </h2>
        </div>
        <Link
          href="/resources"
          className="text-sm font-semibold text-[var(--hw-gold-accessible)] underline-offset-2 hover:underline"
        >
          Browse all resources
        </Link>
      </div>
      <div className="mt-10 grid gap-5 md:grid-cols-2">
        {featured.map((r) =>
          r ? (
            <article
              key={r.id}
              className="rounded-2xl border border-[var(--hw-border)] bg-white/90 p-6 shadow-[var(--hw-shadow)] transition duration-300 hover:-translate-y-0.5 hover:border-[var(--hw-gold)]/40"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--hw-gold-accessible)]">
                {r.category.replace(/-/g, " ")} · {r.readingMinutes} min
              </p>
              <h3 className="mt-3 text-xl text-[var(--hw-navy)]">{r.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--hw-slate)]">
                {r.summary}
              </p>
              <Link
                href={`/resources/${r.category}/${r.slug}`}
                className="mt-5 inline-flex text-sm font-semibold text-[var(--hw-navy)] underline-offset-2 hover:underline"
              >
                Read article
              </Link>
            </article>
          ) : null,
        )}
      </div>
    </section>
  );
}
