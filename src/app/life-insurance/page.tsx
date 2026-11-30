import type { Metadata } from "next";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { RhpPartnerPage } from "@/components/highwater/RhpPartnerPage";
import { getPublicMarketingOrigin } from "@/lib/brand/siteMode";

export const metadata: Metadata = {
  title: "Life insurance consultation Florida",
  description:
    "Request a Florida life insurance consultation with a licensed RHP Insurance agent. Educational intake powered by Highwater Capital.",
  alternates: { canonical: `${getPublicMarketingOrigin()}/life-insurance` },
};

export default function LifeInsurancePage() {
  return (
    <HighwaterPublicShell>
      <RhpPartnerPage topic="life-insurance" />
    </HighwaterPublicShell>
  );
}
