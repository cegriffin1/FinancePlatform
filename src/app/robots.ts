import type { MetadataRoute } from "next";
import { getPublicMarketingOrigin } from "@/lib/brand/siteMode";
import { resolveSupabaseTarget } from "@/lib/environmentIdentity";

/**
 * Crawl rules for the shared Next.js deploy.
 * Private CRM / auth / APIs stay disallowed. robots.txt is not a security control.
 */
export default function robots(): MetadataRoute.Robots {
  const marketing = getPublicMarketingOrigin();
  const target = resolveSupabaseTarget();
  const isProd =
    target === "production" ||
    process.env.VERCEL_ENV === "production" ||
    process.env.ALTUS_ENVIRONMENT === "production";

  if (!isProd || process.env.ALTUS_FORCE_NOINDEX === "true") {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/retirement",
        "/annuities",
        "/life-insurance",
        "/resources",
        "/partners",
        "/c/",
      ],
      disallow: [
        "/app/",
        "/admin/",
        "/setter/",
        "/marketplace/",
        "/leads/",
        "/api/",
        "/auth/",
        "/login",
        "/forgot-password",
        "/reset-password",
        "/assessment/unavailable",
        "/privacy/request",
      ],
    },
    sitemap: `${marketing}/sitemap.xml`,
    host: marketing.replace(/^https?:\/\//, ""),
  };
}
