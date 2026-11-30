import type { Metadata } from "next";
import {
  RhpPartnerPage,
  rhpPartnerMetadata,
} from "@/components/highwater/RhpPartnerPage";

export const metadata: Metadata = rhpPartnerMetadata("annuities");

export default function Page() {
  return <RhpPartnerPage topic="annuities" />;
}
