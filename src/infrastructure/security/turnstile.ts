/**
 * Cloudflare Turnstile — free server-verified anti-bot control.
 * Client widget alone is insufficient; Siteverify is mandatory.
 *
 * Env:
 *   NEXT_PUBLIC_TURNSTILE_SITE_KEY — widget site key
 *   TURNSTILE_SECRET_KEY — server secret (never expose)
 *   ALTUS_TURNSTILE_MODE — required | optional | off
 *     Default: required when HIGHWATER_PUBLIC_LAUNCH is open, else optional.
 *     IMPORTANT: mode=off does NOT disable verification while public launch is
 *     open — isTurnstileRequiredForRequest() fail-closes to required. "off"
 *     is only meaningful for isolated local/sim testing with launch closed.
 */

import { isPublicConsumerLaunchOpen } from "@/lib/launchGate";

export const BOT_CHECK_FAILED_CODE = "BOT_CHECK_FAILED" as const;
export const BOT_PROTECTION_UNAVAILABLE_CODE =
  "BOT_PROTECTION_UNAVAILABLE" as const;

export type TurnstileMode = "required" | "optional" | "off";

export function getTurnstileSiteKey(): string | null {
  const key = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  return key || null;
}

export function getTurnstileSecretKey(): string | null {
  const key = process.env.TURNSTILE_SECRET_KEY?.trim();
  return key || null;
}

export function getTurnstileMode(
  raw = process.env.ALTUS_TURNSTILE_MODE,
): TurnstileMode {
  const v = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (v === "off" || v === "optional" || v === "required") return v;
  // Default: required when public launch is open; optional otherwise.
  return isPublicConsumerLaunchOpen() ? "required" : "optional";
}

/** Cloudflare's documented dummy/test keys — never valid for live intake. */
const CLOUDFLARE_TURNSTILE_TEST_KEY_PREFIXES = [
  "1x00000000000000000000",
  "2x00000000000000000000",
  "3x00000000000000000000",
] as const;

export function isCloudflareTurnstileTestKey(value: string | null | undefined): boolean {
  const v = String(value ?? "").trim();
  if (!v) return false;
  return CLOUDFLARE_TURNSTILE_TEST_KEY_PREFIXES.some((p) => v.startsWith(p));
}

/**
 * True when configured with non-test keys.
 * Test keys are allowed only for non-production staging verification.
 */
export function isTurnstileConfigured(): boolean {
  const site = getTurnstileSiteKey();
  const secret = getTurnstileSecretKey();
  if (!site || !secret) return false;
  if (isCloudflareTurnstileTestKey(site) || isCloudflareTurnstileTestKey(secret)) {
    // Production / public launch must never treat test keys as configured.
    const env = String(process.env.ALTUS_ENVIRONMENT ?? "")
      .trim()
      .toLowerCase();
    if (env === "production" || isPublicConsumerLaunchOpen()) {
      return false;
    }
  }
  return true;
}

/**
 * Whether this request must present a verified Turnstile token.
 * Staging synthetic HMAC intake is exempt (already server-authenticated).
 */
export function isTurnstileRequiredForRequest(input?: {
  syntheticOk?: boolean;
}): boolean {
  if (input?.syntheticOk) return false;
  const mode = getTurnstileMode();
  if (mode === "off") {
    // Ambiguity resolved: "off" never skips Siteverify during public launch.
    // Returns true (required) when launch is open; false only when launch closed.
    return isPublicConsumerLaunchOpen();
  }
  if (mode === "required") return true;
  // optional: enforce only when keys are present
  return isTurnstileConfigured();
}

export type TurnstileVerifyResult =
  | { ok: true; hostname?: string }
  | {
      ok: false;
      code: typeof BOT_CHECK_FAILED_CODE | typeof BOT_PROTECTION_UNAVAILABLE_CODE;
      reason: string;
    };

/**
 * Verify a Turnstile token with Cloudflare Siteverify.
 * Fail closed on network/API errors when verification is required.
 */
export async function verifyTurnstileToken(input: {
  token: string | null | undefined;
  remoteIp?: string | null;
  expectedAction?: string;
  required: boolean;
}): Promise<TurnstileVerifyResult> {
  if (!input.required) {
    return { ok: true };
  }

  const secret = getTurnstileSecretKey();
  const siteKey = getTurnstileSiteKey();
  if (!secret || !siteKey) {
    return {
      ok: false,
      code: BOT_PROTECTION_UNAVAILABLE_CODE,
      reason: "Turnstile is required but not configured",
    };
  }

  // Hard reject Cloudflare dummy/test keys for production or public launch.
  const env = String(process.env.ALTUS_ENVIRONMENT ?? "")
    .trim()
    .toLowerCase();
  if (
    (env === "production" || isPublicConsumerLaunchOpen()) &&
    (isCloudflareTurnstileTestKey(siteKey) || isCloudflareTurnstileTestKey(secret))
  ) {
    return {
      ok: false,
      code: BOT_PROTECTION_UNAVAILABLE_CODE,
      reason: "Cloudflare Turnstile test keys are not allowed for live intake",
    };
  }

  const token = String(input.token ?? "").trim();
  if (!token || token.length > 2048) {
    return {
      ok: false,
      code: BOT_CHECK_FAILED_CODE,
      reason: "Missing or invalid bot verification token",
    };
  }

  // Soft replay guard (Cloudflare tokens are single-use; this catches same-process reuse).
  if (wasTurnstileTokenConsumed(token)) {
    return {
      ok: false,
      code: BOT_CHECK_FAILED_CODE,
      reason: "Bot verification token already used",
    };
  }

  try {
    const body = new URLSearchParams();
    body.set("secret", secret);
    body.set("response", token);
    if (input.remoteIp) body.set("remoteip", input.remoteIp);

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
        signal: AbortSignal.timeout(8_000),
      },
    );
    const json = (await res.json()) as {
      success?: boolean;
      hostname?: string;
      action?: string;
      "error-codes"?: string[];
    };

    if (!res.ok || json.success !== true) {
      const codes = json["error-codes"] ?? [];
      const expired =
        codes.includes("timeout-or-duplicate") ||
        codes.includes("invalid-input-response");
      return {
        ok: false,
        code: BOT_CHECK_FAILED_CODE,
        reason: expired
          ? "Bot verification token invalid, expired, or already used"
          : "Bot verification failed",
      };
    }

    if (
      input.expectedAction &&
      json.action &&
      json.action !== input.expectedAction
    ) {
      return {
        ok: false,
        code: BOT_CHECK_FAILED_CODE,
        reason: "Bot verification action mismatch",
      };
    }

    markTurnstileTokenConsumed(token);
    return { ok: true, hostname: json.hostname };
  } catch {
    return {
      ok: false,
      code: BOT_CHECK_FAILED_CODE,
      reason: "Bot verification unavailable",
    };
  }
}

/** Process-local consumed-token set (TTL ~10 minutes). */
const CONSUMED_TOKENS = new Map<string, number>();
const CONSUMED_TTL_MS = 10 * 60_000;

function pruneConsumedTokens(now = Date.now()) {
  for (const [k, exp] of CONSUMED_TOKENS) {
    if (exp <= now) CONSUMED_TOKENS.delete(k);
  }
}

export function wasTurnstileTokenConsumed(token: string): boolean {
  pruneConsumedTokens();
  return CONSUMED_TOKENS.has(token);
}

export function markTurnstileTokenConsumed(token: string) {
  pruneConsumedTokens();
  CONSUMED_TOKENS.set(token, Date.now() + CONSUMED_TTL_MS);
}

/** Test helper — clears replay cache between cases. */
export function resetTurnstileTokenReplayCacheForTests() {
  CONSUMED_TOKENS.clear();
}
