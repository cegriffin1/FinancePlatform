/**
 * Environment identity helpers for ALTUS / Highwater isolation.
 * Never log secrets. Prefer project-ref matching over host aliases.
 */

export const STAGING_SUPABASE_PROJECT_REF = "xrxikvktrngmbiavhwlp";
export const PRODUCTION_SUPABASE_PROJECT_REF = "ljglwkijdwcawckltavz";

/** Known production app hostname from committed production env snapshot. */
export const PRODUCTION_APP_HOSTNAME = "altus-peach.vercel.app";

/** Recommended dedicated staging hostname (not provisioned yet). */
export const RECOMMENDED_STAGING_APP_HOSTNAME = "staging.altus.highwaterctl.com";

export type SupabaseTarget = "staging" | "production" | "unknown" | "unset";

export function supabaseProjectRefFromUrl(
  url = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string | null {
  if (!url?.trim()) return null;
  try {
    const host = new URL(url.trim()).hostname;
    const match = /^([a-z0-9]+)\.supabase\.co$/i.exec(host);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

export function resolveSupabaseTarget(
  url = process.env.NEXT_PUBLIC_SUPABASE_URL,
): SupabaseTarget {
  const ref = supabaseProjectRefFromUrl(url);
  if (!ref) return url?.trim() ? "unknown" : "unset";
  if (ref === STAGING_SUPABASE_PROJECT_REF) return "staging";
  if (ref === PRODUCTION_SUPABASE_PROJECT_REF) return "production";
  return "unknown";
}

export function isProductionSupabaseTarget(
  url = process.env.NEXT_PUBLIC_SUPABASE_URL,
): boolean {
  return resolveSupabaseTarget(url) === "production";
}

export function isStagingSupabaseTarget(
  url = process.env.NEXT_PUBLIC_SUPABASE_URL,
): boolean {
  return resolveSupabaseTarget(url) === "staging";
}

/**
 * True when the configured public app URL looks like the production deployment.
 * Does not prove hosted Vercel env — only URL identity from config.
 */
export function isProductionAppUrl(
  appUrl = process.env.NEXT_PUBLIC_APP_URL,
): boolean {
  if (!appUrl?.trim()) return false;
  try {
    const host = new URL(appUrl.trim()).hostname.toLowerCase();
    return host === PRODUCTION_APP_HOSTNAME;
  } catch {
    return false;
  }
}

/**
 * OAuth post-callback redirects must be built from trusted env, never Host headers.
 */
export function buildTrustedAppCallbackDestination(input: {
  appUrl: string;
  path?: string;
}): URL {
  const base = input.appUrl.replace(/\/$/, "");
  const path = input.path ?? "/app/marketing/connected-accounts";
  const dest = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
  return dest;
}

/**
 * META_REDIRECT_URI origin should match NEXT_PUBLIC_APP_URL when both are set.
 * Prevents authorize→callback origin drift across environments.
 */
export function metaRedirectMatchesAppUrl(input: {
  redirectUri: string;
  appUrl: string;
}): { ok: true } | { ok: false; code: string; message: string } {
  let redirect: URL;
  let app: URL;
  try {
    redirect = new URL(input.redirectUri);
    app = new URL(input.appUrl);
  } catch {
    return {
      ok: false,
      code: "META_REDIRECT_ORIGIN_INVALID",
      message: "Meta redirect URI or app URL is not a valid absolute URL.",
    };
  }
  if (redirect.origin !== app.origin) {
    return {
      ok: false,
      code: "META_REDIRECT_ORIGIN_MISMATCH",
      message:
        "META_REDIRECT_URI origin must match NEXT_PUBLIC_APP_URL for this environment.",
    };
  }
  return { ok: true };
}

/**
 * Soft guidance for local/staging operators — does not mutate env.
 * Local HIGHWATER_PUBLIC_LAUNCH=open against staging can write anonymous intake
 * into the staging database (not production), which is usually undesirable.
 */
export function assessLocalLaunchGateRisk(input?: {
  highwaterPublicLaunch?: string | null;
  supabaseUrl?: string | null;
  appUrl?: string | null;
  dataMode?: string | null;
}): {
  risk: "none" | "low" | "medium" | "high";
  summary: string;
  recommendations: string[];
} {
  const launch = (input?.highwaterPublicLaunch ??
    process.env.HIGHWATER_PUBLIC_LAUNCH ??
    "")
    .trim()
    .toLowerCase();
  const target = resolveSupabaseTarget(
    input?.supabaseUrl ?? process.env.NEXT_PUBLIC_SUPABASE_URL,
  );
  const dataMode = (
    input?.dataMode ??
    process.env.ALTUS_DATA_MODE ??
    "simulation"
  ).toLowerCase();
  const appUrl =
    input?.appUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  let isLocalhost = false;
  try {
    const host = new URL(appUrl).hostname;
    isLocalhost = host === "localhost" || host === "127.0.0.1";
  } catch {
    isLocalhost = false;
  }

  if (target === "production" && isLocalhost) {
    return {
      risk: "high",
      summary:
        "Localhost is configured against production Supabase — refuse consumer and Meta LIVE work.",
      recommendations: [
        "Point NEXT_PUBLIC_SUPABASE_URL at staging only for local work.",
        "Keep HIGHWATER_PUBLIC_LAUNCH closed (or unset) against production.",
        "Never use production service-role keys on developer machines for routine testing.",
      ],
    };
  }

  if (launch === "open" && target === "staging" && dataMode === "supabase") {
    return {
      risk: "medium",
      summary:
        "Local launch gate is open against staging Supabase — anonymous assessment traffic can write staging data.",
      recommendations: [
        "Set HIGHWATER_PUBLIC_LAUNCH=closed in local env when using staging Supabase.",
        "Use authenticated Highwater launch-tester membership for intake tests.",
        "Do not treat staging writes as production customer data.",
      ],
    };
  }

  if (launch === "open" && target === "production") {
    return {
      risk: "high",
      summary:
        "Launch gate open against production Supabase — public consumer intake may be live.",
      recommendations: [
        "Confirm this is an explicit customer-launch approval before continuing.",
        "Otherwise set HIGHWATER_PUBLIC_LAUNCH=closed immediately in that environment.",
      ],
    };
  }

  return {
    risk: "none",
    summary: "No elevated local/staging launch-gate isolation risk detected from config signals.",
    recommendations: [
      "Keep PROVIDER_MODE=SIMULATION and ALLOW_LIVE_AD_PUBLISH=false until Meta staging is approved.",
      "Keep LIVE_SOCIAL_OAUTH_ENABLED=false until dedicated staging hostname + Meta app are ready.",
    ],
  };
}
