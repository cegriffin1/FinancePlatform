import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { PASSWORD_SETUP_COOKIE } from "@/lib/auth/password-setup";
import { userIsAuthorizedHighwaterLaunchTester } from "@/infrastructure/security/highwaterLaunchTester";
import {
  organizationSlugFromConsumerPath,
  userHasStagingSystemRoleMembership,
  userIsAuthorizedStagingOrgMember,
} from "@/infrastructure/security/stagingOrgLandingAccess";
import { isStagingSupabaseTarget } from "@/lib/environmentIdentity";
import {
  isPublicConsumerApiPath,
  isPublicConsumerLaunchOpen,
  isPublicConsumerPath,
  LAUNCH_GATE_CLOSED_CODE,
} from "@/lib/launchGate";
import {
  parseConsumerCampaignPath,
  resolveSyntheticIntakeAuth,
} from "@/infrastructure/security/stagingSyntheticIntake";

/**
 * Founder-only UI walkthrough on non-production deployments.
 * Allows the assessment page + assessment-session API only.
 * Never opens /api/public/leads or other intake APIs.
 */
function isFounderAssessmentPreviewEnabled(): boolean {
  if (String(process.env.VERCEL_ENV ?? "").toLowerCase() === "production") {
    return false;
  }
  const flag = String(process.env.ALTUS_FOUNDER_ASSESSMENT_PREVIEW ?? "")
    .trim()
    .toLowerCase();
  return flag === "true" || flag === "1" || flag === "yes" || flag === "on";
}

function isFounderAssessmentPreviewPath(pathname: string): boolean {
  if (!isFounderAssessmentPreviewEnabled()) return false;
  if (
    pathname === "/assessment/retirement" ||
    pathname.startsWith("/assessment/retirement/")
  ) {
    return true;
  }
  // Session create/save only — required to walk questions with synthetic data.
  return pathname.startsWith("/api/public/assessment-session");
}

/**
 * Session refresh + internal route protection + Highwater launch gate.
 * Soft-no-op when Supabase env is absent (local UI without credentials),
 * except public consumer paths remain fail-closed unless explicitly open.
 */
export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const { pathname } = request.nextUrl;

  const isInternal =
    pathname.startsWith("/app") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/setter") ||
    pathname.startsWith("/marketplace") ||
    pathname.startsWith("/leads");

  const consumerPath = isPublicConsumerPath(pathname);
  const launchOpen = isPublicConsumerLaunchOpen();
  const founderAssessmentPreview = isFounderAssessmentPreviewPath(pathname);

  if (!url || !anon) {
    // Without Supabase config, keep local simulation workspace usable,
    // but never open anonymous consumer intake unless explicitly allowed.
    if (consumerPath && !launchOpen && !founderAssessmentPreview) {
      if (isPublicConsumerApiPath(pathname)) {
        return NextResponse.json(
          {
            error:
              "Consumer intake is not publicly available yet.",
            code: LAUNCH_GATE_CLOSED_CODE,
          },
          { status: 403 },
        );
      }
      const unavailable = request.nextUrl.clone();
      unavailable.pathname = "/assessment/unavailable";
      return NextResponse.rewrite(unavailable);
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: {
          name: string;
          value: string;
          options?: Record<string, unknown>;
        }[],
      ) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request: { headers: request.headers } });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Fail-closed Highwater / public consumer gate (server-side).
  // Production: only configured Highwater launch-tester org members.
  // Staging: also allow active members of the campaign's organization
  // (org-scoped — never a general public bypass).
  // Founder preview may open the assessment UI only — APIs stay closed.
  if (consumerPath && !launchOpen && !founderAssessmentPreview) {
    const highwaterOk = await userIsAuthorizedHighwaterLaunchTester(user);
    let stagingOk = false;
    if (!highwaterOk && isStagingSupabaseTarget()) {
      const orgSlug = organizationSlugFromConsumerPath(pathname);
      if (orgSlug) {
        stagingOk = await userIsAuthorizedStagingOrgMember(user, orgSlug);
      } else if (isPublicConsumerApiPath(pathname) || pathname.startsWith("/assessment")) {
        // Coarse auth for APIs/assessment; routes re-check org slug when known.
        stagingOk = await userHasStagingSystemRoleMembership(user);
      }
    }
    // Campaign-scoped synthetic cookie/header — never opens global launch.
    let syntheticOk = false;
    if (!highwaterOk && !stagingOk && isStagingSupabaseTarget()) {
      const campRef = parseConsumerCampaignPath(pathname);
      if (campRef) {
        syntheticOk = (await resolveSyntheticIntakeAuth(request, campRef)).ok;
      } else if (pathname.startsWith("/api/public/synthetic-intake/")) {
        syntheticOk = true;
      } else if (isPublicConsumerApiPath(pathname)) {
        syntheticOk = (await resolveSyntheticIntakeAuth(request)).ok;
      }
    }
    if (!highwaterOk && !stagingOk && !syntheticOk) {
      if (isPublicConsumerApiPath(pathname)) {
        return NextResponse.json(
          {
            error:
              "Consumer intake is not publicly available yet.",
            code: LAUNCH_GATE_CLOSED_CODE,
          },
          { status: 403 },
        );
      }
      const unavailable = request.nextUrl.clone();
      unavailable.pathname = "/assessment/unavailable";
      return NextResponse.rewrite(unavailable);
    }
  }

  const passwordSetupPending =
    request.cookies.get(PASSWORD_SETUP_COOKIE)?.value === "1";

  // Invite/recovery sessions must finish password setup before workspace access.
  const onPasswordUpdateSurface =
    pathname.startsWith("/auth/set-password") ||
    pathname.startsWith("/reset-password") ||
    pathname.startsWith("/auth/callback") ||
    pathname.startsWith("/auth/session-bridge") ||
    pathname.startsWith("/auth/password-setup") ||
    pathname.startsWith("/auth/error") ||
    pathname.startsWith("/forgot-password");

  if (user && passwordSetupPending && !onPasswordUpdateSurface) {
    return NextResponse.redirect(new URL("/auth/set-password", request.url));
  }

  if (isInternal && !user) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  if (pathname === "/login" && user) {
    if (passwordSetupPending) {
      return NextResponse.redirect(new URL("/auth/set-password", request.url));
    }
    return NextResponse.redirect(new URL("/app", request.url));
  }

  // Host-aware site mode for Highwater public vs ALTUS app.
  // Preview query/cookie overrides are disabled on Vercel production.
  const host = request.headers.get("host");
  const forwardedHost = request.headers.get("x-forwarded-host");
  const { allowSiteModePreviewOverrides, resolveSiteMode } = await import(
    "@/lib/brand/siteMode"
  );
  const previewOk = allowSiteModePreviewOverrides();
  const forcePublic =
    previewOk &&
    (request.nextUrl.searchParams.get("site") === "highwater" ||
      request.cookies.get("altus_site_mode")?.value === "public");
  const siteMode = resolveSiteMode({
    host,
    forwardedHost,
    forcePublic,
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-altus-site-mode", siteMode);
  if (forcePublic) requestHeaders.set("x-altus-force-public", "1");

  const nextResponse = NextResponse.next({
    request: { headers: requestHeaders },
  });
  // Preserve auth cookies set on the earlier response.
  for (const cookie of response.cookies.getAll()) {
    nextResponse.cookies.set(cookie);
  }

  // Keep private / staging surfaces out of search indexes.
  const noindex =
    isInternal ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/auth/") ||
    pathname === "/login" ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password") ||
    pathname.startsWith("/assessment/unavailable") ||
    pathname.startsWith("/privacy/request") ||
    process.env.ALTUS_FORCE_NOINDEX === "true" ||
    process.env.ALTUS_ENVIRONMENT === "staging" ||
    process.env.VERCEL_ENV === "preview" ||
    isStagingSupabaseTarget();

  if (noindex) {
    nextResponse.headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  return nextResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|__next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
