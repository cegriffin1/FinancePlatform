import type { Metadata } from "next";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { getPublicMarketingOrigin } from "@/lib/brand/siteMode";

export const metadata: Metadata = {
  metadataBase: new URL(getPublicMarketingOrigin()),
  title: {
    default: "Partners · Highwater Capital",
    template: "%s · Highwater Capital",
  },
  robots: { index: true, follow: true },
};

export default function PartnersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <HighwaterPublicShell>{children}</HighwaterPublicShell>;
}
