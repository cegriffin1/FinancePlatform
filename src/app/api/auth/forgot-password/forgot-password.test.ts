import { beforeEach, describe, expect, it, vi } from "vitest";
import { FORGOT_PASSWORD_GENERIC_MESSAGE } from "@/lib/auth/password-setup";
import { resetRateLimitsForTests } from "@/lib/rateLimit";

const resetPasswordForEmail = vi.fn();

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      resetPasswordForEmail,
    },
  }),
}));

vi.mock("@/lib/observability", () => ({
  logAltusError: vi.fn(),
}));

describe("POST /api/auth/forgot-password", () => {
  beforeEach(() => {
    resetRateLimitsForTests();
    resetPasswordForEmail.mockReset();
    vi.unstubAllEnvs();
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://staging.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-test-key");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  });

  async function post(body: unknown, headers?: HeadersInit) {
    const { POST } = await import("./route");
    return POST(
      new Request("http://localhost:3000/api/auth/forgot-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(headers || {}),
        },
        body: JSON.stringify(body),
      }),
    );
  }

  it("accepts a valid recovery request with generic success", async () => {
    resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    const res = await post({ email: "admin@example.com" });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.message).toBe(FORGOT_PASSWORD_GENERIC_MESSAGE);
    expect(JSON.stringify(json).toLowerCase()).not.toContain("admin@example.com");
    expect(resetPasswordForEmail).toHaveBeenCalledTimes(1);
    const [, opts] = resetPasswordForEmail.mock.calls[0] as [
      string,
      { redirectTo: string },
    ];
    expect(opts.redirectTo).toContain("/auth/callback");
    expect(opts.redirectTo).toContain(encodeURIComponent("/reset-password"));
  });

  it("returns the same generic success when the email is unknown to Auth", async () => {
    resetPasswordForEmail.mockResolvedValue({
      data: {},
      error: { name: "AuthApiError", message: "User not found" },
    });
    const res = await post({ email: "nobody@example.com" });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.message).toBe(FORGOT_PASSWORD_GENERIC_MESSAGE);
    expect(JSON.stringify(json).toLowerCase()).not.toMatch(/not found|nobody/);
  });

  it("rejects invalid email without calling Supabase", async () => {
    const res = await post({ email: "not-an-email" });
    expect(res.status).toBe(400);
    expect(resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("rate limits recovery initiation per IP", async () => {
    resetPasswordForEmail.mockResolvedValue({ data: {}, error: null });
    const headers = { "x-forwarded-for": "203.0.113.50" };
    for (let i = 0; i < 5; i += 1) {
      const ok = await post({ email: `user${i}@example.com` }, headers);
      expect(ok.status).toBe(200);
    }
    const limited = await post({ email: "extra@example.com" }, headers);
    expect(limited.status).toBe(429);
  });
});
