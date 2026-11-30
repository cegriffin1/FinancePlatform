import type { Metadata } from "next";
import { HighwaterSimplePage } from "@/components/highwater/HighwaterSimplePage";
import {
  HIGHWATER_BRAND,
  HIGHWATER_PUBLIC_DISCLAIMER,
} from "@/domain/brand/highwater";

export const metadata: Metadata = {
  title: `About ${HIGHWATER_BRAND.name}`,
  description:
    "Highwater Capital is an independent educational and marketing platform helping people explore retirement priorities and options.",
};

export default function AboutPage() {
  return (
    <HighwaterSimplePage title={`About ${HIGHWATER_BRAND.name}`}>
      <p>
        {HIGHWATER_BRAND.name} is an independent educational and marketing
        platform. We help people explore retirement priorities, better understand
        common financial concepts, and take informed next steps — at their own
        pace.
      </p>
      <p>
        Our free retirement assessment and resource center are designed for
        education. They are not individualized advice and do not create an
        advisor–client relationship.
      </p>
      <p>
        Where regulated services are available, they are provided independently
        by appropriately licensed and authorized professionals. Highwater Capital
        does not provide insurance products or act as a licensed insurance agency
        or investment adviser.
      </p>
      <p className="text-sm">{HIGHWATER_PUBLIC_DISCLAIMER}</p>
    </HighwaterSimplePage>
  );
}
