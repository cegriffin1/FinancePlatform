/**
 * Helpers for invite / recovery password-setup flows.
 * Keep token handling out of this module — callers never log secrets.
 */

export const PASSWORD_SETUP_COOKIE = "altus_pw_setup";

/** Canonical path for forgot-password recovery completion UI. */
export const RESET_PASSWORD_PATH = "/reset-password";

/** Canonical path for invite / first-time password setup UI. */
export const SET_PASSWORD_PATH = "/auth/set-password";

/** Auth email link types that must collect a new password before normal use. */
export const PASSWORD_SETUP_TYPES = new Set([
  "invite",
  "recovery",
  "signup",
  "magiclink",
  "email",
]);

export function isPasswordSetupType(type: string | null | undefined): boolean {
  if (!type) return false;
  return PASSWORD_SETUP_TYPES.has(type.toLowerCase());
}

export function isPasswordUpdatePath(path: string | null | undefined): boolean {
  return path === SET_PASSWORD_PATH || path === RESET_PASSWORD_PATH;
}

/**
 * Resolve post-callback destination.
 * Recovery → /reset-password; invite/signup → /auth/set-password.
 * Other successful auth links may honor a safe relative `next` path.
 */
export function resolveAuthCallbackNext(
  type: string | null | undefined,
  nextParam: string | null | undefined,
): string {
  const normalizedType = (type || "").toLowerCase();
  if (nextParam === RESET_PASSWORD_PATH || normalizedType === "recovery") {
    return RESET_PASSWORD_PATH;
  }
  if (isPasswordSetupType(type) || nextParam === SET_PASSWORD_PATH) {
    return SET_PASSWORD_PATH;
  }

  const next = (nextParam || "/app").trim();
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("://")) {
    return "/app";
  }
  if (next.startsWith("/auth/callback")) {
    return "/app";
  }
  return next;
}

export function shouldForcePasswordSetup(
  type: string | null | undefined,
  nextParam?: string | null,
): boolean {
  return (
    isPasswordSetupType(type) ||
    isPasswordUpdatePath(nextParam) ||
    false
  );
}

/**
 * Trusted recovery redirect for resetPasswordForEmail.
 * Built from NEXT_PUBLIC_APP_URL — never from request Host headers.
 */
export function buildPasswordRecoveryRedirectTo(appUrl: string): string {
  const base = appUrl.replace(/\/$/, "");
  return `${base}/auth/callback?next=${encodeURIComponent(RESET_PASSWORD_PATH)}`;
}

/**
 * Trusted invite / first-time password redirect.
 * Built from NEXT_PUBLIC_APP_URL — never from request Host headers.
 */
export function buildPasswordInviteRedirectTo(appUrl: string): string {
  const base = appUrl.replace(/\/$/, "");
  return `${base}/auth/callback?next=${encodeURIComponent(SET_PASSWORD_PATH)}`;
}

export function passwordMeetsPolicy(password: string): {
  ok: boolean;
  message?: string;
} {
  if (password.length < 10) {
    return {
      ok: false,
      message: "Password must be at least 10 characters.",
    };
  }
  if (password.length > 72) {
    return { ok: false, message: "Password must be at most 72 characters." };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return {
      ok: false,
      message: "Password must include at least one letter and one number.",
    };
  }
  return { ok: true };
}

/** Generic copy — never confirms whether an email exists. */
export const FORGOT_PASSWORD_GENERIC_MESSAGE =
  "If that email is associated with an ALTUS account, a password reset link is on the way. Check your inbox and spam folder.";

/**
 * Gate for /reset-password without a verified recovery session.
 * Returns a relative redirect path, or null when the form may render.
 */
export function resolveResetPasswordGate(input: {
  hasUser: boolean;
  setupPending: boolean;
}): string | null {
  if (input.hasUser) return null;
  if (input.setupPending) {
    return `/login?next=${encodeURIComponent(RESET_PASSWORD_PATH)}`;
  }
  return "/forgot-password";
}
