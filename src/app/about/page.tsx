import type { Metadata } from "next";
import { HighwaterSimplePage } from "@/components/highwater/HighwaterSimplePage";
import { HIGHWATER_BRAND } from "@/domain/brand/highwater";

export const metadata: Metadata = {
  title: `About ${HIGHWATER_BRAND.name}`,
  description:
    "Highwater Capital builds acquisition technology and operating infrastructure for professional financial organizations. ALTUS is our technology product.",
};

export default function AboutPage() {
  return (
    <HighwaterSimplePage title={`About ${HIGHWATER_BRAND.name}`}>
      <p>
        {HIGHWATER_BRAND.name} is the corporate brand for technology-enabled
        business development serving professional organizations.
      </p>
      <p>
        ALTUS is a Highwater Capital technology product that provides secure
        multi-tenant lead intake, CRM, attribution, and campaign operations. ALTUS
        does not replace licensed professional firms.
      </p>
      <p>
        We do not present Highwater Capital or ALTUS as a licensed insurance
        agency, insurance carrier, or investment adviser unless independently
        verified for a specific offering.
      </p>
    </HighwaterSimplePage>
  );
}
