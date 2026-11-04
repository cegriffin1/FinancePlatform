import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  FORGOT_PASSWORD_GENERIC_MESSAGE,
  buildPasswordRecoveryRedirectTo,
} from "@/lib/auth/password-setup";
import { getEnv, hasSupabaseConfig } from "@/lib/env";
import { rateLimit } from "@/lib/rateLimit";
import { logAltusError } from "@/lib/observability";

const bodySchema = z.object({
  email: z.string().trim().email().max(254),
});

/**
 * Initiate password recovery via Supabase Auth.
 * Always returns a generic success body (no account enumeration).
 * Never logs the email address or any recovery secrets.
 */
export async function POST(request: Request) {
  // Process-local limiter (shared helper). Production should also enforce
  // edge/WAF or Redis limits — this alone is not multi-instance protection.
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`auth-forgot-password:${ip}`, 5, 60_000)) {
    return NextResponse.json(
      { error: "Too many requests. Please try again in a minute." },
      { status: 429 },
    );
  }

  if (!hasSupabaseConfig()) {
    return NextResponse.json(
      { error: "Authentication is not configured." },
      { status: 503 },
    );
  }

  let email: string;
  try {
    const json = await request.json();
    email = bodySchema.parse(json).email.toLowerCase();
  } catch {
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );
  }

  try {
    const env = getEnv();
    const redirectTo = buildPasswordRecoveryRedirectTo(env.NEXT_PUBLIC_APP_URL);
    // Anon client only — never service role in this path.
    const supabase = createClient(
      env.NEXT_PUBLIC_SUPABASE_URL!,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );

    // Email is passed only to Supabase Auth; never logged.
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });

    if (error) {
      // Do not reveal whether the address exists. Log only a coarse reason code.
      logAltusError("AUTH_ERROR", "Password recovery request failed", {
        code: error.name || "reset_failed",
      });
    }
  } catch {
    logAltusError("AUTH_ERROR", "Password recovery request unavailable", {
      code: "unexpected",
    });
  }

  // Always generic — including after provider errors — to avoid enumeration.
  return NextResponse.json({
    ok: true,
    message: FORGOT_PASSWORD_GENERIC_MESSAGE,
  });
}
