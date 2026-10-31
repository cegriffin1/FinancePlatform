import type { Metadata } from "next";
import { HighwaterLegalDocumentPage } from "@/components/legal/HighwaterLegalDocumentPage";

export const metadata: Metadata = {
  title: "Terms of Use | Highwater Capital",
  robots: { index: false, follow: false },
};

export default function TermsPage() {
  return <HighwaterLegalDocumentPage kind="terms" />;
}
