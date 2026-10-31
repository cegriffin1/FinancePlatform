import { redirect } from "next/navigation";

/** Canonical privacy policy lives at /privacy-policy. */
export default function PrivacyAliasPage() {
  redirect("/privacy-policy");
}
