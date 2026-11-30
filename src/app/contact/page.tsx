import type { Metadata } from "next";
import { HighwaterSimplePage } from "@/components/highwater/HighwaterSimplePage";
import { CLIENT_LOGIN_URL } from "@/lib/brand/siteMode";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "Contact Highwater Capital for partnership and platform inquiries. Client organizations sign in to ALTUS separately.",
};

export default function ContactPage() {
  const loginUrl = CLIENT_LOGIN_URL();
  return (
    <HighwaterSimplePage title="Contact">
      <p>
        For partnership and platform inquiries, use your existing Highwater /
        founder contact channel. A public generic inbox is not advertised here
        until a verified mailbox is configured.
      </p>
      <p>
        Existing clients:{" "}
        <a className="font-semibold underline underline-offset-2" href={loginUrl}>
          Client Login to ALTUS
        </a>
        .
      </p>
      <p>
        Consumers seeking an insurance consultation should use the relevant RHP
        Insurance partner page — no ALTUS account required.
      </p>
    </HighwaterSimplePage>
  );
}
