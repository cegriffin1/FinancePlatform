import { describe, expect, it } from "vitest";
import {
  FORGOT_PASSWORD_GENERIC_MESSAGE,
  RESET_PASSWORD_PATH,
  SET_PASSWORD_PATH,
  buildPasswordInviteRedirectTo,
  buildPasswordRecoveryRedirectTo,
  isPasswordSetupType,
  passwordMeetsPolicy,
  resolveAuthCallbackNext,
  resolveResetPasswordGate,
  shouldForcePasswordSetup,
} from "./password-setup";

describe("password-setup helpers", () => {
  it("classifies invite and recovery as password-setup types", () => {
    expect(isPasswordSetupType("invite")).toBe(true);
    expect(isPasswordSetupType("recovery")).toBe(true);
    expect(isPasswordSetupType("signup")).toBe(true);
    expect(isPasswordSetupType("login")).toBe(false);
    expect(isPasswordSetupType(null)).toBe(false);
  });

  it("routes recovery to /reset-password and invite to set-password", () => {
    expect(resolveAuthCallbackNext("invite", "/app")).toBe(SET_PASSWORD_PATH);
    expect(resolveAuthCallbackNext("recovery", "/app")).toBe(RESET_PASSWORD_PATH);
    expect(resolveAuthCallbackNext(null, RESET_PASSWORD_PATH)).toBe(
      RESET_PASSWORD_PATH,
    );
    expect(resolveAuthCallbackNext(null, SET_PASSWORD_PATH)).toBe(
      SET_PASSWORD_PATH,
    );
  });

  it("rejects open redirects in next param", () => {
    expect(resolveAuthCallbackNext(null, "https://evil.example")).toBe("/app");
    expect(resolveAuthCallbackNext(null, "//evil.example")).toBe("/app");
    expect(resolveAuthCallbackNext(null, "/auth/callback")).toBe("/app");
    expect(resolveAuthCallbackNext(null, "/app/leads")).toBe("/app/leads");
  });

  it("flags password setup when type or next requires it", () => {
    expect(shouldForcePasswordSetup("invite")).toBe(true);
    expect(shouldForcePasswordSetup("recovery")).toBe(true);
    expect(shouldForcePasswordSetup(null, SET_PASSWORD_PATH)).toBe(true);
    expect(shouldForcePasswordSetup(null, RESET_PASSWORD_PATH)).toBe(true);
    expect(shouldForcePasswordSetup(null, "/app")).toBe(false);
  });

  it("enforces password policy (length + letter + number)", () => {
    expect(passwordMeetsPolicy("short").ok).toBe(false);
    expect(passwordMeetsPolicy("longenough").ok).toBe(false);
    expect(passwordMeetsPolicy("LongEnough1").ok).toBe(true);
    expect(passwordMeetsPolicy("1234567890").ok).toBe(false);
    expect(passwordMeetsPolicy("a".repeat(73)).ok).toBe(false);
  });

  it("builds recovery redirect from trusted app URL only", () => {
    const redirect = buildPasswordRecoveryRedirectTo(
      "https://staging.example.com/",
    );
    expect(redirect).toBe(
      `https://staging.example.com/auth/callback?next=${encodeURIComponent(RESET_PASSWORD_PATH)}`,
    );
    expect(redirect).not.toContain("evil");
  });

  it("builds invite redirect to set-password from trusted app URL only", () => {
    const redirect = buildPasswordInviteRedirectTo(
      "https://altus-staging.vercel.app/",
    );
    expect(redirect).toBe(
      `https://altus-staging.vercel.app/auth/callback?next=${encodeURIComponent(SET_PASSWORD_PATH)}`,
    );
    expect(redirect).toContain(encodeURIComponent("/auth/set-password"));
    expect(redirect).not.toContain("peach");
  });

  it("routes PKCE invite callbacks that only carry next=/auth/set-password", () => {
    expect(resolveAuthCallbackNext(null, SET_PASSWORD_PATH)).toBe(
      SET_PASSWORD_PATH,
    );
    expect(shouldForcePasswordSetup(null, SET_PASSWORD_PATH)).toBe(true);
  });

  it("protects unauthenticated reset-password access", () => {
    expect(
      resolveResetPasswordGate({ hasUser: false, setupPending: false }),
    ).toBe("/forgot-password");
    expect(
      resolveResetPasswordGate({ hasUser: false, setupPending: true }),
    ).toBe(`/login?next=${encodeURIComponent(RESET_PASSWORD_PATH)}`);
    expect(
      resolveResetPasswordGate({ hasUser: true, setupPending: true }),
    ).toBeNull();
  });

  it("uses non-enumerating recovery confirmation copy", () => {
    expect(FORGOT_PASSWORD_GENERIC_MESSAGE.toLowerCase()).toContain(
      "if that email is associated",
    );
    expect(FORGOT_PASSWORD_GENERIC_MESSAGE.toLowerCase()).not.toContain(
      "not found",
    );
  });
});
