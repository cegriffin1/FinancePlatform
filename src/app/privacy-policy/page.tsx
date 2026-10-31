import type { Metadata } from "next";
import { HighwaterLegalDocumentPage } from "@/components/legal/HighwaterLegalDocumentPage";

export const metadata: Metadata = {
  title: "Privacy Policy | Highwater Capital",
  robots: { index: false, follow: false },
};

export default function PrivacyPolicyPage() {
  return <HighwaterLegalDocumentPage kind="privacy" />;
}
