import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { getEnv, hasSupabaseConfig } from "@/lib/env";
import {
  PASSWORD_SETUP_COOKIE,
  RESET_PASSWORD_PATH,
  SET_PASSWORD_PATH,
  resolveAuthCallbackNext,
  shouldForcePasswordSetup,
} from "@/lib/auth/password-setup";

function passwordSetupCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60,
  };
}

/**
 * Supabase Auth callback for invite / recovery / magic-link flows.
 *
 * Supports:
 * - PKCE `?code=` (server exchange with cookies attached to the redirect)
 * - `?token_hash=&type=` / `?token=&type=` OTP verification
 * - Implicit hash tokens (invisible to the server) → HTML handoff preserving `#…`
 *
 * Never logs tokens.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const typeParam = url.searchParams.get("type");
  const nextParam = url.searchParams.get("next");

  const errorRedirect = (reason: string) => {
    const dest = new URL("/auth/error", request.url);
    dest.searchParams.set("reason", reason);
    return NextResponse.redirect(dest);
  };

  if (!hasSupabaseConfig()) {
    return errorRedirect("not_configured");
  }

  // Hash/implicit invite links: fragment never reaches the server.
  // Serve HTML on this URL so the browser keeps `#access_token=…`.
  if (!code && !tokenHash) {
    const nextForBridge = nextParam || SET_PASSWORD_PATH;
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>Completing sign-in…</title>
</head>
<body>
  <p>Completing your invitation…</p>
  <script>
    (function () {
      var next = ${JSON.stringify(nextForBridge)};
      var dest = "/auth/session-bridge?next=" + encodeURIComponent(next) + window.location.hash;
      window.location.replace(dest);
    })();
  </script>
</body>
</html>`;
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      },
    });
  }

  try {
    const env = getEnv();
    const nextPath = resolveAuthCallbackNext(typeParam, nextParam);
    const pendingCookies: {
      name: string;
      value: string;
      options?: Record<string, unknown>;
    }[] = [];

    const supabase = createServerClient(
      env.NEXT_PUBLIC_SUPABASE_URL!,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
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
            pendingCookies.splice(0, pendingCookies.length, ...cookiesToSet);
          },
        },
      },
    );

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) {
        return errorRedirect("exchange_failed");
      }
    } else if (tokenHash && typeParam) {
      const { error } = await supabase.auth.verifyOtp({
        type: typeParam as EmailOtpType,
        token_hash: tokenHash,
      });
      if (error) {
        return errorRedirect("verify_failed");
      }
    } else {
      return errorRedirect("missing_token");
    }

    const response = NextResponse.redirect(new URL(nextPath, request.url));
    for (const { name, value, options } of pendingCookies) {
      response.cookies.set(name, value, options);
    }

    if (
      shouldForcePasswordSetup(typeParam, nextParam) ||
      nextPath === SET_PASSWORD_PATH ||
      nextPath === RESET_PASSWORD_PATH
    ) {
      response.cookies.set(
        PASSWORD_SETUP_COOKIE,
        "1",
        passwordSetupCookieOptions(),
      );
    }

    return response;
  } catch {
    return errorRedirect("unexpected");
  }
}
