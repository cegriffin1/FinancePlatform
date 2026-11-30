import type { Metadata } from "next";
import { HighwaterSimplePage } from "@/components/highwater/HighwaterSimplePage";

export const metadata: Metadata = {
  title: "Insights",
  description:
    "Educational insights from Highwater Capital on acquisition technology, partner marketing, and retirement/annuity education frameworks.",
};

export default function InsightsPage() {
  return (
    <HighwaterSimplePage title="Insights">
      <p>
        Insights will feature educational articles and operating notes. We do not
        fabricate search rankings, reviews, or performance claims.
      </p>
      <p>
        Start with partner education: retirement income, annuities, and life
        insurance consultation pathways under Partners → RHP Insurance.
      </p>
    </HighwaterSimplePage>
  );
}
