import Link from "next/link";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import { HIGHWATER_PUBLIC_DISCLAIMER } from "@/domain/brand/highwater";
import { listResources } from "@/domain/education/resourceContent";

export default function ResourcesConfirmationPage() {
  const featured = listResources().slice(0, 3);

  return (
    <HighwaterPublicShell>
      <div className="mx-auto max-w-[860px] px-5 py-16 md:py-24">
        <p className="hw-label">Retirement assessment</p>
        <h1 className="mt-3 text-3xl text-[var(--hw-navy)] md:text-4xl">
          Educational resources for your next chapter
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[var(--hw-slate)]">
          Thank you for completing your retirement quiz! We’ve put together
          educational resources to help you better understand your retirement
          options. Explore the resources below and continue learning at your own
          pace.
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {featured.map((item) => (
            <Link
              key={item.id}
              href={`/resources/${item.category}/${item.slug}`}
              className="rounded-2xl border border-[var(--hw-border)] bg-white p-5 transition hover:border-[var(--hw-gold)]"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--hw-gold-accessible)]">
                {item.category.replace(/-/g, " ")}
              </p>
              <h2 className="mt-2 text-lg text-[var(--hw-navy)]">{item.title}</h2>
              <p className="mt-2 text-sm text-[var(--hw-slate)]">{item.summary}</p>
              <p className="mt-3 text-xs text-[var(--hw-slate)]">
                {item.readingMinutes} min read
              </p>
            </Link>
          ))}
        </div>

        <div className="mt-8">
          <Link href="/resources" className={hwLinkButtonClass("primary")}>
            Browse the full resource center
          </Link>
        </div>

        <p className="mt-10 text-xs leading-relaxed text-[var(--hw-slate)]">
          {HIGHWATER_PUBLIC_DISCLAIMER}
        </p>
      </div>
    </HighwaterPublicShell>
  );
}
