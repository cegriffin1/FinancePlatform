import type { Metadata } from "next";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { RhpPartnerPage } from "@/components/highwater/RhpPartnerPage";
import { getPublicMarketingOrigin } from "@/lib/brand/siteMode";

export const metadata: Metadata = {
  title: "Retirement income options Florida",
  description:
    "Explore retirement income options for Florida residents. Educational guidance from Highwater Capital with licensed consultations by RHP Insurance.",
  alternates: { canonical: `${getPublicMarketingOrigin()}/retirement` },
};

export default function RetirementPage() {
  return (
    <HighwaterPublicShell>
      <RhpPartnerPage topic="retirement" />
    </HighwaterPublicShell>
  );
}
