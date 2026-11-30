import Link from "next/link";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import { HIGHWATER_PUBLIC_DISCLAIMER } from "@/domain/brand/highwater";
import {
  listCategories,
  listResources,
  type ResourceCategory,
} from "@/domain/education/resourceContent";
import { isRetirementAssessmentPubliclyEnabled } from "@/lib/retirementIntakeConfig";

const CATEGORY_LABELS: Record<ResourceCategory, string> = {
  "retirement-planning": "Retirement planning",
  annuities: "Annuities",
  "retirement-income": "Retirement income",
  "life-insurance": "Life insurance",
  "legacy-planning": "Legacy planning",
  videos: "Videos",
  guides: "Guides",
};

export const metadata = {
  title: "Educational resources | Highwater Capital",
  description:
    "Educational articles and guides on retirement planning, annuities, retirement income, life insurance, and legacy planning.",
};

export default function ResourcesPage() {
  const categories = listCategories();
  const featured = listResources().slice(0, 6);
  const assessmentOpen = isRetirementAssessmentPubliclyEnabled();

  return (
    <HighwaterPublicShell>
      <div className="mx-auto max-w-[1100px] px-5 py-14 md:py-20">
        <p className="hw-label">Resource center</p>
        <h1 className="mt-3 max-w-[18ch] text-4xl text-[var(--hw-navy)] md:text-5xl">
          Learn at your own pace
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[var(--hw-slate)]">
          Original educational materials on retirement planning, income options,
          annuities, life insurance fundamentals, and legacy considerations —
          including balanced discussion of fees, liquidity, and limitations.
        </p>

        <nav
          aria-label="Resource categories"
          className="mt-8 flex flex-wrap gap-2"
        >
          {categories.map((cat) => (
            <Link
              key={cat}
              href={`/resources/${cat}`}
              className="rounded-full border border-[var(--hw-border)] bg-white px-4 py-2 text-sm font-semibold text-[var(--hw-navy)] hover:border-[var(--hw-gold)]"
            >
              {CATEGORY_LABELS[cat]}
            </Link>
          ))}
        </nav>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {featured.map((item) => (
            <Link
              key={item.id}
              href={`/resources/${item.category}/${item.slug}`}
              className="rounded-2xl border border-[var(--hw-border)] bg-white p-6 transition hover:border-[var(--hw-gold)]"
            >
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--hw-gold-accessible)]">
                {CATEGORY_LABELS[item.category]}
              </p>
              <h2 className="mt-2 text-xl text-[var(--hw-navy)]">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--hw-slate)]">
                {item.summary}
              </p>
              <p className="mt-4 text-xs text-[var(--hw-slate)]">
                {item.readingMinutes} min · Reviewed{" "}
                {new Date(item.reviewedAt).toLocaleDateString("en-US")}
              </p>
            </Link>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap gap-3">
          <Link
            href={assessmentOpen ? "/assessment/retirement" : "/#retirement-assessment"}
            className={hwLinkButtonClass("primary")}
          >
            {assessmentOpen
              ? "Start the retirement assessment"
              : "Learn about the assessment"}
          </Link>
        </div>

        <p className="mt-10 text-xs leading-relaxed text-[var(--hw-slate)]">
          {HIGHWATER_PUBLIC_DISCLAIMER}
        </p>
      </div>
    </HighwaterPublicShell>
  );
}
