import type { Metadata } from "next";
import { PrivacyRequestForm } from "@/components/legal/PrivacyRequestForm";

export const metadata: Metadata = {
  title: "Privacy Request | Highwater Capital",
  robots: { index: false, follow: false },
};

export default function PrivacyRequestPage() {
  return <PrivacyRequestForm />;
}
