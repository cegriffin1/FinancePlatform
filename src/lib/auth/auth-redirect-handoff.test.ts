import { describe, expect, it } from "vitest";
import {
  buildAuthCallbackHandoffUrl,
  hasAuthRedirectPayload,
  shouldHandoffAuthRedirect,
} from "@/lib/auth/auth-redirect-handoff";

describe("auth redirect handoff", () => {
  it("detects hash invite tokens on site root", () => {
    expect(
      hasAuthRedirectPayload({
        search: "",
        hash: "#access_token=x&type=invite",
      }),
    ).toBe(true);
  });

  it("detects PKCE code on site root", () => {
    expect(
      hasAuthRedirectPayload({
        search: "?code=abc",
        hash: "",
      }),
    ).toBe(true);
  });

  it("hands off from / but not from /auth/callback or /login", () => {
    expect(
      shouldHandoffAuthRedirect({
        pathname: "/",
        search: "",
        hash: "#access_token=x&type=recovery",
      }),
    ).toBe(true);
    expect(
      shouldHandoffAuthRedirect({
        pathname: "/auth/callback",
        search: "",
        hash: "#access_token=x&type=recovery",
      }),
    ).toBe(false);
    expect(
      shouldHandoffAuthRedirect({
        pathname: "/login",
        search: "?code=abc",
        hash: "",
      }),
    ).toBe(false);
  });

  it("builds callback URL preserving hash without exposing it in helpers", () => {
    const url = buildAuthCallbackHandoffUrl({
      origin: "https://altus-staging.vercel.app",
      search: "",
      hash: "#type=invite",
    });
    expect(url.startsWith("https://altus-staging.vercel.app/auth/callback#")).toBe(
      true,
    );
    expect(url.includes("type=invite")).toBe(true);
  });
});
