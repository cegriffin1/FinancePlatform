/**
 * Free Google Search Console snapshot for ALTUS organic reporting.
 *
 * Domain ownership is verified via DNS TXT (no HTML meta token required).
 * Metrics are founder-reported from Search Console — no paid API / no budget.
 * Do not invent traffic; zeros are valid early-index values.
 */

export type SearchConsoleSnapshot = {
  verified: boolean;
  property: string;
  homepageIndexed: boolean;
  sitemapUrl: string;
  sitemapStatus: "success" | "unknown";
  discoveredPages: number | null;
  impressions: number | null;
  clicks: number | null;
  ctr: number | null;
  average_position: number | null;
  asOf: string | null;
  notes: string[];
};

type EnvLike = Record<string, string | undefined>;

function readFlag(env: EnvLike, name: string): string {
  return String(env[name] ?? "").trim().toLowerCase();
}

function readNumber(
  env: EnvLike,
  name: string,
  fallback: number | null,
): number | null {
  const raw = String(env[name] ?? "").trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

/**
 * Build a Search Console snapshot for the Acquisition center.
 * Defaults encode the founder-verified 2026-11-30 Domain property state.
 *
 * Set HIGHWATER_GSC_DOMAIN_VERIFIED=false only to force "unverified" in tests.
 */
export function getSearchConsoleSnapshot(
  env: EnvLike = process.env,
): SearchConsoleSnapshot {
  const flag = readFlag(env, "HIGHWATER_GSC_DOMAIN_VERIFIED");
  const verified = flag !== "false" && flag !== "0" && flag !== "no";

  const impressions = readNumber(env, "HIGHWATER_GSC_IMPRESSIONS", 0) ?? 0;
  const clicks = readNumber(env, "HIGHWATER_GSC_CLICKS", 0) ?? 0;
  const discoveredPages = readNumber(env, "HIGHWATER_GSC_DISCOVERED_PAGES", 12);
  const average_position = readNumber(env, "HIGHWATER_GSC_AVG_POSITION", null);
  const asOf = String(env.HIGHWATER_GSC_AS_OF ?? "2026-11-30").trim() || "2026-11-30";

  const ctr =
    impressions > 0
      ? clicks / impressions
      : impressions === 0 && clicks === 0
        ? 0
        : null;

  return {
    verified,
    property: "highwaterctl.com",
    homepageIndexed: verified,
    sitemapUrl: "https://www.highwaterctl.com/sitemap.xml",
    sitemapStatus: verified ? "success" : "unknown",
    discoveredPages,
    impressions,
    clicks,
    ctr,
    average_position,
    asOf,
    notes: [
      "Domain property verified via DNS TXT — do not add redundant HTML verification tokens.",
      "Organic Search Console metrics are separate from Google Ads (utm_medium=cpc / channel=google_ads).",
      "First-party ALTUS leads use channel=google_organic for organic attribution.",
      "Instagram Search Console property connected (founder).",
    ],
  };
}
