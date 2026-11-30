/**
 * First-party acquisition attribution for public funnels.
 * Captures UTM + channel + referrer + ad click IDs for CRM only.
 * Never send gclid/gbraid/wbraid/email/phone/name to GA4/GTM.
 */

export type AcquisitionAttribution = {
  provider: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  channel: string | null;
  referrer: string | null;
  source_channel: string | null;
  landing_page: string | null;
  gclid: string | null;
  gbraid: string | null;
  wbraid: string | null;
  fbclid: string | null;
  li_fat_id: string | null;
  altus_campaign_id: string | null;
  altus_click_id: string | null;
  external_campaign_id: string | null;
  external_ad_set_id: string | null;
  external_ad_id: string | null;
  external_creative_id: string | null;
  ad_provider: string | null;
};

/** Canonical reporting keys for social + Google acquisition. */
export const ACQUISITION_CHANNEL_KEYS = [
  "facebook",
  "instagram",
  "tiktok",
  "linkedin",
  "youtube",
  "youtube_paid",
  "google_organic",
  "google_business",
  "google_ads",
  "google_display",
  "direct",
] as const;

export type AcquisitionChannelKey = (typeof ACQUISITION_CHANNEL_KEYS)[number];

function clean(value: string | null | undefined): string | null {
  const v = (value ?? "").trim();
  return v.length > 0 ? v : null;
}

function hostOf(referrer: string | null): string | null {
  if (!referrer) return null;
  try {
    return new URL(referrer).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Infer a reporting channel from explicit channel/UTM/medium/click IDs/referrer.
 * Prefer explicit params; fall back to referrer heuristics for organic Google/GBP.
 */
export function inferAcquisitionChannel(input: {
  channel?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_content?: string | null;
  gclid?: string | null;
  gbraid?: string | null;
  wbraid?: string | null;
  referrer?: string | null;
}): string {
  const channel = clean(input.channel)?.toLowerCase();
  const source = clean(input.utm_source)?.toLowerCase();
  const medium = clean(input.utm_medium)?.toLowerCase();
  const content = clean(input.utm_content)?.toLowerCase() ?? "";
  const hasGoogleClickId = Boolean(
    clean(input.gclid) || clean(input.gbraid) || clean(input.wbraid),
  );

  const explicit = channel || source;
  if (explicit) {
    if (
      explicit === "google_ads" ||
      explicit === "googleads" ||
      (explicit === "google" &&
        (medium === "cpc" ||
          medium === "ppc" ||
          medium === "paid" ||
          medium === "paidsearch" ||
          medium === "paid_search"))
    ) {
      return "google_ads";
    }
    if (
      explicit === "google_display" ||
      (explicit === "google" &&
        (medium === "display" || medium === "banner" || medium === "cpm"))
    ) {
      return "google_display";
    }
    if (
      explicit === "google_business" ||
      explicit === "gbp" ||
      explicit === "google_my_business" ||
      (explicit === "google" &&
        (medium === "local" || medium === "gbp" || content.includes("gbp")))
    ) {
      return "google_business";
    }
    if (
      explicit === "google_organic" ||
      (explicit === "google" &&
        (medium === "organic" || medium === "seo" || medium === "search"))
    ) {
      return "google_organic";
    }
    if (explicit === "google" && hasGoogleClickId) return "google_ads";
    if (explicit === "google") return "google_organic";

    if (
      explicit === "youtube_paid" ||
      (explicit === "youtube" &&
        (medium === "cpc" ||
          medium === "paid" ||
          medium === "paid_social" ||
          medium === "video_paid" ||
          content.includes("paid")))
    ) {
      return "youtube_paid";
    }
    if (explicit === "youtube") return "youtube";

    if (
      [
        "facebook",
        "instagram",
        "tiktok",
        "linkedin",
        "meta",
      ].includes(explicit)
    ) {
      return explicit === "meta" ? "facebook" : explicit;
    }

    return explicit;
  }

  if (hasGoogleClickId) return "google_ads";

  const host = hostOf(clean(input.referrer));
  if (host) {
    if (
      host.includes("google.com") ||
      host.endsWith(".google") ||
      host === "google.com" ||
      /^www\.google\./.test(host)
    ) {
      if (
        host.includes("maps.google") ||
        host.includes("g.page") ||
        medium === "local"
      ) {
        return "google_business";
      }
      return "google_organic";
    }
    if (host.includes("g.page")) {
      return "google_business";
    }
    if (host.includes("youtube.com") || host === "youtu.be") {
      return "youtube";
    }
  }

  return "direct";
}

export function readAcquisitionAttribution(input?: {
  search?: string;
  referrer?: string | null;
  pathname?: string;
  trafficSource?: string;
}): AcquisitionAttribution {
  const params = new URLSearchParams(
    input?.search ??
      (typeof window !== "undefined" ? window.location.search : ""),
  );
  const referrer =
    input?.referrer !== undefined
      ? input.referrer
      : typeof document !== "undefined"
        ? document.referrer || null
        : null;
  const pathname =
    input?.pathname ??
    (typeof window !== "undefined" ? window.location.pathname : null);

  const utm_source = clean(params.get("utm_source"));
  const utm_medium = clean(params.get("utm_medium"));
  const utm_campaign = clean(params.get("utm_campaign"));
  const utm_content = clean(params.get("utm_content"));
  const utm_term = clean(params.get("utm_term"));
  const channelParam = clean(params.get("channel"));
  const gclid = clean(params.get("gclid"));
  const gbraid = clean(params.get("gbraid"));
  const wbraid = clean(params.get("wbraid"));
  const fbclid = clean(params.get("fbclid"));
  const li_fat_id = clean(params.get("li_fat_id"));
  const altus_campaign_id = clean(params.get("altus_campaign_id"));
  const altus_click_id_param = clean(params.get("altus_click_id"));

  const hasPaidOrTrackedSignals = Boolean(
    utm_source ||
      utm_medium ||
      utm_campaign ||
      utm_content ||
      utm_term ||
      channelParam ||
      altus_campaign_id ||
      altus_click_id_param ||
      gclid ||
      gbraid ||
      wbraid ||
      fbclid ||
      li_fat_id,
  );

  const useDirectDefaults =
    input?.trafficSource === "DIRECT_ASSESSMENT" && !hasPaidOrTrackedSignals;

  const inferredChannel = useDirectDefaults
    ? "DIRECT_ASSESSMENT"
    : inferAcquisitionChannel({
        channel: channelParam,
        utm_source,
        utm_medium,
        utm_content,
        gclid,
        gbraid,
        wbraid,
        referrer,
      });

  const provider = useDirectDefaults
    ? "direct"
    : clean(params.get("provider")) || utm_source || channelParam || inferredChannel;

  const altus_click_id =
    altus_click_id_param || gclid || gbraid || wbraid || fbclid || li_fat_id;

  return {
    provider,
    utm_source: useDirectDefaults ? "DIRECT_ASSESSMENT" : utm_source,
    utm_medium: useDirectDefaults ? "direct" : utm_medium,
    utm_campaign: useDirectDefaults ? "direct_assessment" : utm_campaign,
    utm_content,
    utm_term,
    channel: useDirectDefaults ? "DIRECT_ASSESSMENT" : channelParam || inferredChannel,
    referrer: clean(referrer),
    source_channel: useDirectDefaults
      ? "DIRECT_ASSESSMENT"
      : channelParam || inferredChannel,
    landing_page: pathname,
    gclid,
    gbraid,
    wbraid,
    fbclid,
    li_fat_id,
    altus_campaign_id,
    altus_click_id,
    external_campaign_id:
      clean(params.get("campaign_id")) ||
      clean(params.get("external_campaign_id")),
    external_ad_set_id:
      clean(params.get("adset_id")) || clean(params.get("ad_set_id")),
    external_ad_id: clean(params.get("ad_id")),
    external_creative_id:
      clean(params.get("creative_id")) ||
      clean(params.get("ad_creative_id")),
    ad_provider: useDirectDefaults
      ? "direct"
      : clean(params.get("provider")) || utm_source || inferredChannel,
  };
}

/** Normalize stored lead attribution into a reporting platform key. */
export function platformKeyFromAttribution(attribution: {
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_content?: string | null;
  channel?: string | null;
  source?: string | null;
  source_channel?: string | null;
  gclid?: string | null;
  gbraid?: string | null;
  wbraid?: string | null;
  referrer?: string | null;
} | null | undefined): string {
  const a = attribution ?? {};
  return inferAcquisitionChannel({
    channel: a.channel || a.source_channel || a.source,
    utm_source: a.utm_source,
    utm_medium: a.utm_medium,
    utm_content: a.utm_content,
    gclid: a.gclid,
    gbraid: a.gbraid,
    wbraid: a.wbraid,
    referrer: a.referrer,
  });
}
