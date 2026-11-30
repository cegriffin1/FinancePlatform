import Link from "next/link";
import { notFound } from "next/navigation";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { HIGHWATER_PUBLIC_DISCLAIMER } from "@/domain/brand/highwater";
import {
  listCategories,
  listResources,
  type ResourceCategory,
} from "@/domain/education/resourceContent";

const LABELS: Record<ResourceCategory, string> = {
  "retirement-planning": "Retirement planning",
  annuities: "Annuities",
  "retirement-income": "Retirement income",
  "life-insurance": "Life insurance",
  "legacy-planning": "Legacy planning",
  videos: "Videos",
  guides: "Guides",
};

type Params = Promise<{ category: string }>;

export function generateStaticParams() {
  return listCategories().map((category) => ({ category }));
}

export async function generateMetadata({ params }: { params: Params }) {
  const { category } = await params;
  if (!listCategories().includes(category as ResourceCategory)) {
    return { title: "Resources" };
  }
  const label = LABELS[category as ResourceCategory];
  return {
    title: `${label} | Highwater Capital resources`,
    description: `Educational ${label.toLowerCase()} articles and guides from Highwater Capital.`,
  };
}

export default async function ResourceCategoryPage({
  params,
}: {
  params: Params;
}) {
  const { category } = await params;
  if (!listCategories().includes(category as ResourceCategory)) notFound();
  const items = listResources(category as ResourceCategory);

  return (
    <HighwaterPublicShell>
      <div className="mx-auto max-w-[960px] px-5 py-14 md:py-20">
        <p className="text-sm text-[var(--hw-slate)]">
          <Link href="/resources" className="hover:underline">
            Resources
          </Link>{" "}
          / {LABELS[category as ResourceCategory]}
        </p>
        <h1 className="mt-3 text-4xl text-[var(--hw-navy)]">
          {LABELS[category as ResourceCategory]}
        </h1>
        <div className="mt-8 grid gap-4">
          {items.map((item) => (
            <Link
              key={item.id}
              href={`/resources/${item.category}/${item.slug}`}
              className="rounded-2xl border border-[var(--hw-border)] bg-white p-6 hover:border-[var(--hw-gold)]"
            >
              <h2 className="text-xl text-[var(--hw-navy)]">{item.title}</h2>
              <p className="mt-2 text-sm text-[var(--hw-slate)]">{item.summary}</p>
              <p className="mt-3 text-xs text-[var(--hw-slate)]">
                {item.readingMinutes} min read
              </p>
            </Link>
          ))}
        </div>
        <p className="mt-10 text-xs leading-relaxed text-[var(--hw-slate)]">
          {HIGHWATER_PUBLIC_DISCLAIMER}
        </p>
      </div>
    </HighwaterPublicShell>
  );
}
