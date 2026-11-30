import type { Metadata } from "next";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { RhpPartnerPage } from "@/components/highwater/RhpPartnerPage";
import { getPublicMarketingOrigin } from "@/lib/brand/siteMode";

export const metadata: Metadata = {
  title: "Annuity consultation Florida",
  description:
    "Learn about fixed and fixed indexed annuities for Florida residents. Educational content from Highwater Capital. Licensed provider: RHP Insurance.",
  alternates: { canonical: `${getPublicMarketingOrigin()}/annuities` },
};

export default function AnnuitiesPage() {
  return (
    <HighwaterPublicShell>
      <RhpPartnerPage topic="annuities" />
    </HighwaterPublicShell>
  );
}
