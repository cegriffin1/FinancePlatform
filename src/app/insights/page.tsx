import type { Metadata } from "next";
import Link from "next/link";
import { HighwaterSimplePage } from "@/components/highwater/HighwaterSimplePage";

export const metadata: Metadata = {
  title: "Insights",
  description:
    "Educational insights from Highwater Capital on retirement planning, income, and annuities.",
};

export default function InsightsPage() {
  return (
    <HighwaterSimplePage title="Insights">
      <p>
        Explore educational articles on retirement planning, income concepts, and
        annuities. We do not fabricate search rankings, reviews, or performance
        claims.
      </p>
      <p>
        Start with{" "}
        <Link
          href="/resources"
          className="font-semibold underline underline-offset-2"
        >
          the resource center
        </Link>
        ,{" "}
        <Link
          href="/retirement"
          className="font-semibold underline underline-offset-2"
        >
          retirement planning
        </Link>
        , or{" "}
        <Link
          href="/annuities"
          className="font-semibold underline underline-offset-2"
        >
          annuities education
        </Link>
        .
      </p>
    </HighwaterSimplePage>
  );
}
