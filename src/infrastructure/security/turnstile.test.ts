import { beforeEach, describe, expect, it, vi } from "vitest";

describe("turnstile gates", () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    delete process.env.TURNSTILE_SECRET_KEY;
    delete process.env.ALTUS_TURNSTILE_MODE;
    delete process.env.HIGHWATER_PUBLIC_LAUNCH;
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
});
