/**
 * Detect invite/recovery/magic-link landings on non-callback paths.
 * Supabase Site URL redirects often collapse to `/` when deeper redirect
 * URLs are not allowlisted — the browser still receives `?code=` or `#access_token`.
 */

const AUTH_SURFACES = new Set([
  "/auth/callback",
  "/auth/session-bridge",
  "/auth/error",
  "/auth/set-password",
  "/reset-password",
  "/auth/password-setup/arm",
  "/auth/password-setup/complete",
]);

export function isAuthSurfacePath(pathname: string): boolean {
  if (AUTH_SURFACES.has(pathname)) return true;
  return (
    pathname.startsWith("/auth/callback") ||
    pathname.startsWith("/auth/session-bridge") ||
    pathname.startsWith("/auth/error")
  );
}

export function hasAuthRedirectPayload(input: {
  search: string;
  hash: string;
}): boolean {
  const search = input.search.startsWith("?")
    ? input.search.slice(1)
    : input.search;
  const hash = input.hash.startsWith("#") ? input.hash.slice(1) : input.hash;

  const query = new URLSearchParams(search);
  if (query.get("code")) return true;
  if (query.get("token_hash") && query.get("type")) return true;

  if (!hash) return false;
  const hashParams = new URLSearchParams(hash);
  if (hashParams.get("access_token")) return true;
  const type = (hashParams.get("type") || "").toLowerCase();
  return (
    type === "invite" ||
    type === "recovery" ||
    type === "signup" ||
    type === "magiclink" ||
    type === "email"
  );
}

export function shouldHandoffAuthRedirect(input: {
  pathname: string;
  search: string;
  hash: string;
}): boolean {
  if (isAuthSurfacePath(input.pathname)) return false;
  // /login already has AuthLinkBridge — avoid double navigation.
  if (input.pathname === "/login") return false;
  return hasAuthRedirectPayload(input);
}

export function buildAuthCallbackHandoffUrl(input: {
  origin: string;
  search: string;
  hash: string;
}): string {
  const search = input.search.startsWith("?")
    ? input.search
    : input.search
      ? `?${input.search}`
      : "";
  const hash = input.hash
    ? input.hash.startsWith("#")
      ? input.hash
      : `#${input.hash}`
    : "";
  return `${input.origin}/auth/callback${search}${hash}`;
}
