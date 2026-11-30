"use client";

import { useEffect } from "react";
import {
  buildAuthCallbackHandoffUrl,
  shouldHandoffAuthRedirect,
} from "@/lib/auth/auth-redirect-handoff";

/**
 * Global handoff when Supabase redirects to the Site URL (`/`) with
 * invite/recovery tokens. Forwards to /auth/callback preserving query + hash.
 * Never logs URL secrets.
 */
export function AuthRedirectHandoff() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const { pathname, search, hash, origin } = window.location;
    if (!shouldHandoffAuthRedirect({ pathname, search, hash })) return;
    window.location.replace(
      buildAuthCallbackHandoffUrl({ origin, search, hash }),
    );
  }, []);

  return null;
}
