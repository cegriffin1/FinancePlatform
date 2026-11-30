import Link from "next/link";
import { notFound } from "next/navigation";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import { HIGHWATER_PUBLIC_DISCLAIMER } from "@/domain/brand/highwater";
import {
  getResourceBySlug,
  listResources,
  type ResourceCategory,
} from "@/domain/education/resourceContent";
import { isRetirementAssessmentPubliclyEnabled } from "@/lib/retirementIntakeConfig";

type Params = Promise<{ category: string; slug: string }>;

export function generateStaticParams() {
  return listResources().map((r) => ({
    category: r.category,
    slug: r.slug,
  }));
}

export async function generateMetadata({ params }: { params: Params }) {
  const { slug } = await params;
  const resource = getResourceBySlug(slug);
  if (!resource) return { title: "Resource" };
  return {
    title: `${resource.title} | Highwater Capital`,
    description: resource.summary,
  };
}

function renderMarkdown(md: string) {
  // Minimal safe rendering: split paragraphs; no raw HTML.
  return md.split(/\n{2,}/).map((block, i) => {
    const trimmed = block.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("## ")) {
      return (
        <h2 key={i} className="mt-8 text-2xl text-[var(--hw-navy)]">
          {trimmed.replace(/^##\s+/, "")}
        </h2>
      );
    }
    if (trimmed.startsWith("---")) {
      return <hr key={i} className="my-8 border-[var(--hw-border)]" />;
    }
    if (trimmed.startsWith("1. ") || trimmed.startsWith("- ")) {
      const lines = trimmed.split("\n");
      return (
        <ul key={i} className="mt-4 list-disc space-y-2 pl-5 text-[var(--hw-slate)]">
          {lines.map((line, j) => (
            <li key={j}>{line.replace(/^(\d+\.|-)\s+/, "").replace(/\*\*/g, "")}</li>
          ))}
        </ul>
      );
    }
    return (
      <p key={i} className="mt-4 text-base leading-relaxed text-[var(--hw-slate)]">
        {trimmed.replace(/\*\*/g, "")}
      </p>
    );
  });
}

export default async function ResourceArticlePage({
  params,
}: {
  params: Params;
}) {
  const { category, slug } = await params;
  const resource = getResourceBySlug(slug);
  if (!resource || resource.category !== category) notFound();
  const related = listResources(resource.category as ResourceCategory)
    .filter((r) => r.id !== resource.id)
    .slice(0, 3);
  const assessmentOpen = isRetirementAssessmentPubliclyEnabled();

  return (
    <HighwaterPublicShell>
      <article className="mx-auto max-w-[760px] px-5 py-14 md:py-20">
        <p className="text-sm text-[var(--hw-slate)]">
          <Link href="/resources" className="hover:underline">
            Resources
          </Link>{" "}
          /{" "}
          <Link href={`/resources/${resource.category}`} className="hover:underline">
            {resource.category.replace(/-/g, " ")}
          </Link>
        </p>
        <h1 className="mt-3 text-4xl text-[var(--hw-navy)]">{resource.title}</h1>
        <p className="mt-3 text-sm text-[var(--hw-slate)]">
          {resource.readingMinutes} min read · Published{" "}
          {new Date(resource.publishedAt).toLocaleDateString("en-US")} · Reviewed{" "}
          {new Date(resource.reviewedAt).toLocaleDateString("en-US")}
        </p>
        <p className="mt-6 text-lg leading-relaxed text-[var(--hw-slate)]">
          {resource.summary}
        </p>
        {resource.videoStub ? (
          <div className="mt-6 rounded-2xl border border-[var(--hw-border)] bg-[color-mix(in_srgb,var(--hw-ivory)_70%,white)] p-6">
            <p className="text-sm font-semibold text-[var(--hw-navy)]">
              Educational video outline ({resource.videoStub.durationLabel})
            </p>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-[var(--hw-slate)]">
              {resource.videoStub.topics.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-[var(--hw-slate)]">
              No third-party video is embedded. Outline is original educational
              material only.
            </p>
          </div>
        ) : null}
        <div className="mt-2">{renderMarkdown(resource.bodyMarkdown)}</div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href={assessmentOpen ? "/assessment/retirement" : "/#retirement-assessment"}
            className={hwLinkButtonClass("primary")}
          >
            {assessmentOpen ? "Take the retirement assessment" : "Learn about the assessment"}
          </Link>
          <Link href="/resources" className={hwLinkButtonClass("ghost")}>
            Back to resources
          </Link>
        </div>

        {related.length > 0 ? (
          <section className="mt-14">
            <h2 className="text-2xl text-[var(--hw-navy)]">Related resources</h2>
            <ul className="mt-4 space-y-3">
              {related.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/resources/${r.category}/${r.slug}`}
                    className="font-semibold text-[var(--hw-gold-accessible)] hover:underline"
                  >
                    {r.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <p className="mt-10 text-xs leading-relaxed text-[var(--hw-slate)]">
          {HIGHWATER_PUBLIC_DISCLAIMER}
        </p>
      </article>
    </HighwaterPublicShell>
  );
}
