import type { MetadataRoute } from "next";
import {
  getAppOrigin,
  getPublicMarketingOrigin,
} from "@/lib/brand/siteMode";
import { listResources } from "@/domain/education/resourceContent";
import { resolveSupabaseTarget } from "@/lib/environmentIdentity";

/**
 * Public sitemap.
 * Marketing canonical domain: www.highwaterctl.com
 * Campaign intake may remain on app.highwaterctl.com until cutover.
 * Domain property highwaterctl.com verified in Google Search Console (2026-11-30).
 * Retirement/annuity campaign intake URLs stay excluded until separately authorized.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const target = resolveSupabaseTarget();
  const isProd =
    target === "production" ||
    process.env.VERCEL_ENV === "production" ||
    process.env.ALTUS_ENVIRONMENT === "production";

  if (!isProd || process.env.ALTUS_FORCE_NOINDEX === "true") {
    return [];
  }

  const marketing = getPublicMarketingOrigin();
  const app = getAppOrigin();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    { url: `${marketing}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${marketing}/retirement`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${marketing}/annuities`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${marketing}/life-insurance`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${marketing}/resources`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${marketing}/partners/rhp-insurance`, lastModified: now, changeFrequency: "weekly", priority: 0.75 },
    { url: `${marketing}/partners/rhp-insurance/retirement`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${marketing}/partners/rhp-insurance/annuities`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${marketing}/partners/rhp-insurance/annuities/fixed`, lastModified: now, changeFrequency: "weekly", priority: 0.75 },
    { url: `${marketing}/partners/rhp-insurance/annuities/fixed-indexed`, lastModified: now, changeFrequency: "weekly", priority: 0.75 },
    { url: `${marketing}/partners/rhp-insurance/life-insurance`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    // Live life intake remains on app until authorized migration.
    {
      url: `${app}/c/rhp-insurance/fl-life-consultations`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
  ];

  if (process.env.ALTUS_RHP_RETIREMENT_PUBLIC_INDEX === "true") {
    entries.push({
      url: `${app}/c/rhp-insurance/fl-retirement-annuity-consultations`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    });
  }

  // Reviewed educational resources (no confirmation/session URLs).
  for (const resource of listResources()) {
    entries.push({
      url: `${marketing}/resources/${resource.category}/${resource.slug}`,
      lastModified: new Date(resource.reviewedAt),
      changeFrequency: "monthly",
      priority: 0.65,
    });
  }
  for (const category of [
    "retirement-planning",
    "annuities",
    "retirement-income",
    "life-insurance",
    "legacy-planning",
    "videos",
    "guides",
  ] as const) {
    entries.push({
      url: `${marketing}/resources/${category}`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.6,
    });
  }

  return entries;
}
