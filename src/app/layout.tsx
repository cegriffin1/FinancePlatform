import type { Metadata } from "next";
import { headers } from "next/headers";
import { Geist, Inter, Playfair_Display } from "next/font/google";
import { AuthRedirectHandoff } from "@/components/auth/AuthRedirectHandoff";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { GoogleTagManager } from "@/components/analytics/GoogleTagManager";
import {
  getAppOrigin,
  getPublicMarketingOrigin,
  resolveSiteMode,
} from "@/lib/brand/siteMode";
import "./globals.css";

const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist-sans",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const h = await headers();
  const mode = resolveSiteMode({
    host: h.get("host"),
    forwardedHost: h.get("x-forwarded-host"),
    siteModeHeader: h.get("x-altus-site-mode"),
    forcePublic: h.get("x-altus-force-public") === "1",
  });
  const siteVerification =
    process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();

  if (mode === "public") {
    const origin = getPublicMarketingOrigin();
    return {
      metadataBase: new URL(origin),
      title: {
        default: "Highwater Capital",
        template: "%s · Highwater Capital",
      },
      description:
        "Explore retirement income, annuities, and life insurance options. Take the free Highwater Capital retirement quiz — licensed consultations by RHP Insurance.",
      icons: {
        icon: [
          { url: "/brand/highwater/favicon-32.png", sizes: "32x32", type: "image/png" },
          { url: "/brand/highwater/favicon-48.png", sizes: "48x48", type: "image/png" },
        ],
        apple: [{ url: "/brand/highwater/favicon-180.png", sizes: "180x180" }],
      },
      alternates: { canonical: origin },
      openGraph: {
        title: "Highwater Capital",
        description:
          "Explore retirement income, annuities, and life insurance options for your next chapter.",
        url: origin,
        siteName: "Highwater Capital",
        images: [
          {
            url: "/brand/highwater/logo-og.png",
            width: 1200,
            height: 621,
            alt: "Highwater Capital",
          },
        ],
        type: "website",
      },
      twitter: {
        card: "summary_large_image",
        title: "Highwater Capital",
        description:
          "Explore retirement income, annuities, and life insurance options for your next chapter.",
        images: ["/brand/highwater/logo-og.png"],
      },
      // Domain property already verified via DNS TXT — HTML meta token is optional.
      ...(siteVerification
        ? { verification: { google: siteVerification } }
        : {}),
    };
  }

  const origin = getAppOrigin();
  return {
    metadataBase: new URL(origin),
    title: {
      default: "ALTUS | By Highwater Capital",
      template: "%s · ALTUS | By Highwater Capital",
    },
    description:
      "ALTUS — By Highwater Capital. Secure multi-tenant lead intake, CRM, campaigns, and acquisition operations.",
    ...(siteVerification
      ? { verification: { google: siteVerification } }
      : {}),
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body
        className={`${geist.variable} ${inter.variable} ${playfair.variable} antialiased`}
      >
        <GoogleTagManager />
        <GoogleAnalytics />
        <AuthRedirectHandoff />
        {children}
      </body>
    </html>
  );
}
