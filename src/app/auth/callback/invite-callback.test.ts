import { describe, expect, it } from "vitest";
import {
  SET_PASSWORD_PATH,
  RESET_PASSWORD_PATH,
  buildPasswordInviteRedirectTo,
  resolveAuthCallbackNext,
  shouldForcePasswordSetup,
} from "@/lib/auth/password-setup";

/**
 * Contracts for invite onboarding — no tokens, no network.
 */
describe("invite callback contracts", () => {
  it("keeps invite users on set-password when only next is present (PKCE)", () => {
    expect(resolveAuthCallbackNext(undefined, SET_PASSWORD_PATH)).toBe(
      SET_PASSWORD_PATH,
    );
    expect(shouldForcePasswordSetup(undefined, SET_PASSWORD_PATH)).toBe(true);
  });

  it("keeps recovery on reset-password", () => {
    expect(resolveAuthCallbackNext("recovery", SET_PASSWORD_PATH)).toBe(
      RESET_PASSWORD_PATH,
    );
  });

  it("builds staging invite redirect without production hosts", () => {
    const redirect = buildPasswordInviteRedirectTo(
      "https://altus-staging.vercel.app",
    );
    expect(redirect.startsWith("https://altus-staging.vercel.app/auth/callback")).toBe(
      true,
    );
    expect(redirect).toContain(encodeURIComponent(SET_PASSWORD_PATH));
    expect(redirect).not.toMatch(/altus-peach|highwaterctl|ljglwk/i);
  });
});
