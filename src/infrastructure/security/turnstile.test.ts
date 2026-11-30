import { beforeEach, describe, expect, it, vi } from "vitest";

describe("turnstile gates", () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    delete process.env.TURNSTILE_SECRET_KEY;
    delete process.env.ALTUS_TURNSTILE_MODE;
    delete process.env.HIGHWATER_PUBLIC_LAUNCH;
    delete process.env.ALTUS_ENVIRONMENT;
  });

  it("does not require turnstile for synthetic requests", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    process.env.ALTUS_TURNSTILE_MODE = "required";
    const { isTurnstileRequiredForRequest } = await import("./turnstile");
    expect(isTurnstileRequiredForRequest({ syntheticOk: true })).toBe(false);
  });

  it("requires turnstile when launch is open and mode defaults", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    const { isTurnstileRequiredForRequest, getTurnstileMode } = await import(
      "./turnstile"
    );
    expect(getTurnstileMode()).toBe("required");
    expect(isTurnstileRequiredForRequest()).toBe(true);
  });

  it("fail-closes verify when required but unconfigured", async () => {
    const { verifyTurnstileToken } = await import("./turnstile");
    const result = await verifyTurnstileToken({
      token: "tok",
      required: true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("BOT_PROTECTION_UNAVAILABLE");
    }
  });

  it("accepts missing token when not required", async () => {
    const { verifyTurnstileToken } = await import("./turnstile");
    const result = await verifyTurnstileToken({
      token: null,
      required: false,
    });
    expect(result).toEqual({ ok: true });
  });

  it("rejects Cloudflare test keys when public launch is open", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "1x00000000000000000000AA";
    process.env.TURNSTILE_SECRET_KEY = "1x0000000000000000000000000000000AA";
    const { isTurnstileConfigured, verifyTurnstileToken } = await import(
      "./turnstile"
    );
    expect(isTurnstileConfigured()).toBe(false);
    const result = await verifyTurnstileToken({
      token: "anything",
      required: true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("BOT_PROTECTION_UNAVAILABLE");
      expect(result.reason).toMatch(/test keys/i);
    }
  });

  it("rejects missing token when required", async () => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "0x4AAAAAAG_test_site";
    process.env.TURNSTILE_SECRET_KEY = "0x4AAAAAAG_test_secret_value";
    const { verifyTurnstileToken } = await import("./turnstile");
    const result = await verifyTurnstileToken({
      token: null,
      required: true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toMatch(/Missing or invalid/i);
  });

  it("rejects invalid / expired Cloudflare responses", async () => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "0x4AAAAAAG_test_site";
    process.env.TURNSTILE_SECRET_KEY = "0x4AAAAAAG_test_secret_value";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: false,
        "error-codes": ["timeout-or-duplicate"],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const { verifyTurnstileToken, resetTurnstileTokenReplayCacheForTests } =
      await import("./turnstile");
    resetTurnstileTokenReplayCacheForTests();
    const result = await verifyTurnstileToken({
      token: "expired-or-bad-token",
      required: true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toMatch(/invalid, expired, or already used/i);
    }
  });

  it("rejects replayed tokens in the same process after success", async () => {
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY = "0x4AAAAAAG_test_site";
    process.env.TURNSTILE_SECRET_KEY = "0x4AAAAAAG_test_secret_value";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, action: "public_lead_submit" }),
    });
    vi.stubGlobal("fetch", fetchMock);
    const { verifyTurnstileToken, resetTurnstileTokenReplayCacheForTests } =
      await import("./turnstile");
    resetTurnstileTokenReplayCacheForTests();
    const first = await verifyTurnstileToken({
      token: "one-time-token-abc",
      required: true,
      expectedAction: "public_lead_submit",
    });
    expect(first.ok).toBe(true);
    const replay = await verifyTurnstileToken({
      token: "one-time-token-abc",
      required: true,
      expectedAction: "public_lead_submit",
    });
    expect(replay.ok).toBe(false);
    if (!replay.ok) expect(replay.reason).toMatch(/already used/i);
  });

  it("never treats mode=off as skip while public launch is open", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    process.env.ALTUS_TURNSTILE_MODE = "off";
    const { isTurnstileRequiredForRequest } = await import("./turnstile");
    expect(isTurnstileRequiredForRequest()).toBe(true);
  });
});
