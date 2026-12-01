import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/infrastructure/supabase/admin", () => ({
  createSupabaseServiceClient: vi.fn(),
}));

vi.mock("@/lib/env", () => ({
  hasSupabaseConfig: vi.fn(() => false),
}));

vi.mock("@/lib/dataMode", () => ({
  isSupabaseDataMode: vi.fn(() => false),
}));

import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { hasSupabaseConfig } from "@/lib/env";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { resetRateLimitsForTests } from "@/lib/rateLimit";
import { distributedRateLimit } from "@/lib/distributedRateLimit";

describe("distributedRateLimit", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    resetRateLimitsForTests();
    vi.mocked(hasSupabaseConfig).mockReturnValue(false);
    vi.mocked(isSupabaseDataMode).mockReturnValue(false);
  });

  it("uses process-local memory when durable mode is off", async () => {
    const first = await distributedRateLimit("test:mem", 2, 60_000);
    const second = await distributedRateLimit("test:mem", 2, 60_000);
    const third = await distributedRateLimit("test:mem", 2, 60_000);

    expect(first).toEqual({ allowed: true, backend: "memory" });
    expect(second).toEqual({ allowed: true, backend: "memory" });
    expect(third).toEqual({
      allowed: false,
      backend: "memory",
      reason: "limit",
    });
    expect(createSupabaseServiceClient).not.toHaveBeenCalled();
  });

  it("consumes a Supabase rate-limit bucket in durable mode", async () => {
    vi.mocked(hasSupabaseConfig).mockReturnValue(true);
    vi.mocked(isSupabaseDataMode).mockReturnValue(true);
    const rpc = vi.fn().mockResolvedValue({
      data: { allowed: true, count: 1 },
      error: null,
    });
    vi.mocked(createSupabaseServiceClient).mockReturnValue({ rpc } as never);

    const result = await distributedRateLimit("test:rpc", 8, 60_000);

    expect(result).toEqual({ allowed: true, backend: "supabase" });
    expect(rpc).toHaveBeenCalledWith("consume_rate_limit_bucket", {
      p_bucket_key: "test:rpc",
      p_limit: 8,
      p_window_ms: 60_000,
    });
  });

  it("fails closed on RPC errors in durable mode by default", async () => {
    vi.mocked(hasSupabaseConfig).mockReturnValue(true);
    vi.mocked(isSupabaseDataMode).mockReturnValue(true);
    vi.mocked(createSupabaseServiceClient).mockReturnValue({
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { message: "rpc unavailable" },
      }),
    } as never);

    const result = await distributedRateLimit("test:fail-closed", 8, 60_000);

    expect(result).toEqual({
      allowed: false,
      backend: "supabase",
      reason: "backend_error",
    });
  });

  it("can fall back to memory when failClosed is false", async () => {
    vi.mocked(hasSupabaseConfig).mockReturnValue(true);
    vi.mocked(isSupabaseDataMode).mockReturnValue(true);
    vi.mocked(createSupabaseServiceClient).mockReturnValue({
      rpc: vi.fn().mockResolvedValue({
        data: null,
        error: { message: "rpc unavailable" },
      }),
    } as never);

    const result = await distributedRateLimit("test:fallback", 1, 60_000, {
      failClosed: false,
    });

    expect(result).toEqual({ allowed: true, backend: "memory" });
  });
});
