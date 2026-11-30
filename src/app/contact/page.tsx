import type { Metadata } from "next";
import Link from "next/link";
import { HighwaterSimplePage } from "@/components/highwater/HighwaterSimplePage";
import { CLIENT_LOGIN_URL } from "@/lib/brand/siteMode";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact Highwater Capital for educational resources and general inquiries.",
};

export default function ContactPage() {
  const loginUrl = CLIENT_LOGIN_URL();
  return (
    <HighwaterSimplePage title="Contact">
      <p>
        Explore our{" "}
        <Link
          href="/resources"
          className="font-semibold underline underline-offset-2"
        >
          educational resource center
        </Link>{" "}
        or start from the homepage assessment when enrollment is available. A
        public general inbox is not listed here until a verified contact channel
        is configured.
      </p>
      <p>
        Privacy requests: use the{" "}
        <Link
          href="/privacy/request"
          className="font-semibold underline underline-offset-2"
        >
          privacy request form
        </Link>
        .
      </p>
      <p>
        Authorized agents:{" "}
        <a className="font-semibold underline underline-offset-2" href={loginUrl}>
          Agent Login
        </a>
        .
      </p>
    </HighwaterSimplePage>
  );
}
