/**
 * Shared rate limit for serverless.
 * Uses Supabase RPC `consume_rate_limit_bucket` against `rate_limit_buckets`
 * when durable mode is on. Public/consumer paths fail closed on DB errors
 * (no silent process-local memory fallback). Simulation / missing config
 * may use process-local Map only.
 * No third-party paid services.
 */

import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { hasSupabaseConfig } from "@/lib/env";
import { rateLimit as localRateLimit } from "@/lib/rateLimit";
import { isSupabaseDataMode } from "@/lib/dataMode";

export type RateLimitResult = {
  allowed: boolean;
  backend: "supabase" | "memory";
  /** Present when denied or when backend failed closed. */
  reason?: "limit" | "backend_error";
};

export type DistributedRateLimitOptions = {
  /**
   * When true (default in durable Supabase mode), DB/RPC errors deny the
   * request instead of falling back to process-local memory.
   */
  failClosed?: boolean;
};

export async function distributedRateLimit(
  key: string,
  limit = 8,
  windowMs = 60_000,
  options: DistributedRateLimitOptions = {},
): Promise<RateLimitResult> {
  const durable = hasSupabaseConfig() && isSupabaseDataMode();
  const failClosed = options.failClosed ?? durable;

  if (!durable) {
    const allowed = localRateLimit(key, limit, windowMs);
    return {
      allowed,
      backend: "memory",
      reason: allowed ? undefined : "limit",
    };
  }

  try {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase.rpc("consume_rate_limit_bucket", {
      p_bucket_key: key,
      p_limit: limit,
      p_window_ms: windowMs,
    });

    if (error) {
      if (failClosed) {
        return { allowed: false, backend: "supabase", reason: "backend_error" };
      }
      const allowed = localRateLimit(key, limit, windowMs);
      return {
        allowed,
        backend: "memory",
        reason: allowed ? undefined : "limit",
      };
    }

    const payload = data as { allowed?: boolean } | null;
    if (payload == null || typeof payload.allowed !== "boolean") {
      if (failClosed) {
        return { allowed: false, backend: "supabase", reason: "backend_error" };
      }
      const allowed = localRateLimit(key, limit, windowMs);
      return {
        allowed,
        backend: "memory",
        reason: allowed ? undefined : "limit",
      };
    }

    return {
      allowed: payload.allowed,
      backend: "supabase",
      reason: payload.allowed ? undefined : "limit",
    };
  } catch {
    if (failClosed) {
      return { allowed: false, backend: "supabase", reason: "backend_error" };
    }
    const allowed = localRateLimit(key, limit, windowMs);
    return {
      allowed,
      backend: "memory",
      reason: allowed ? undefined : "limit",
    };
  }
}
