import type { Metadata } from "next";
import { HighwaterSimplePage } from "@/components/highwater/HighwaterSimplePage";

export const metadata: Metadata = {
  title: "Solutions",
  description:
    "Highwater Capital solutions: public acquisition experiences, ALTUS CRM and intake, partner marketing, and organic search infrastructure.",
};

export default function SolutionsPage() {
  return (
    <HighwaterSimplePage title="Solutions">
      <p>
        Public acquisition experiences, secure consultation intake, CRM
        operations, attribution reporting, and partner marketing infrastructure.
      </p>
      <p>
        Powered by ALTUS — By Highwater Capital — without requiring public
        customers to create an application account to request a consultation.
      </p>
    </HighwaterSimplePage>
  );
}
