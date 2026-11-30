import type { Metadata } from "next";
import { HighwaterSimplePage } from "@/components/highwater/HighwaterSimplePage";

export const metadata: Metadata = {
  title: "Industries",
  description:
    "Highwater Capital works with professional insurance and financial organizations that need disciplined acquisition technology.",
};

export default function IndustriesPage() {
  return (
    <HighwaterSimplePage title="Industries">
      <p>
        We focus on professional insurance and financial organizations that need
        compliant, attributable customer acquisition and operating systems.
      </p>
      <p>
        Industry pages emphasize education and licensed-provider clarity — not
        unverified claims or fabricated testimonials.
      </p>
    </HighwaterSimplePage>
  );
}
