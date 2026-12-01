"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createSupabaseBrowserClient } from "@/infrastructure/supabase/client";
import {
  RESET_PASSWORD_PATH,
  SET_PASSWORD_PATH,
  resolveAuthCallbackNext,
} from "@/lib/auth/password-setup";

/**
 * Client handoff for invite/recovery links that arrive with:
 * - URL hash tokens (`#access_token` / `#type=invite`), or
 * - query `code` / `token_hash` that the server route did not consume.
 *
 * Never logs URL secrets.
 */
export function SessionBridgeClient({
  configured,
  nextParam,
}: {
  configured: boolean;
  nextParam: string | null;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("Completing your invitation…");

  useEffect(() => {
    if (!configured || typeof window === "undefined") return;

    let cancelled = false;

    (async () => {
      try {
        const url = new URL(window.location.href);
        const code = url.searchParams.get("code");
        const tokenHash = url.searchParams.get("token_hash");
        const typeQ = url.searchParams.get("type");
        const hash = window.location.hash?.replace(/^#/, "") ?? "";
        const hashParams = hash ? new URLSearchParams(hash) : null;
        const typeHash = hashParams?.get("type") ?? null;
        const type = typeQ || typeHash;
        const accessToken = hashParams?.get("access_token");
        const refreshToken = hashParams?.get("refresh_token");

        const supabase = createSupabaseBrowserClient();

        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            if (!cancelled) {
              router.replace("/auth/error?reason=exchange_failed");
            }
            return;
          }
        } else if (tokenHash && type) {
          const { error } = await supabase.auth.verifyOtp({
            type: type as EmailOtpType,
            token_hash: tokenHash,
          });
          if (error) {
            if (!cancelled) {
              router.replace("/auth/error?reason=verify_failed");
            }
            return;
          }
        } else if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) {
            if (!cancelled) {
              router.replace("/auth/error?reason=verify_failed");
            }
            return;
          }
        } else {
          // createBrowserClient may still detect a session from the URL.
          const { data, error } = await supabase.auth.getSession();
          if (error || !data.session) {
            if (!cancelled) {
              router.replace("/auth/error?reason=missing_token");
            }
            return;
          }
        }

        if (cancelled) return;

        // Strip secrets from the address bar before navigating.
        window.history.replaceState({}, "", "/auth/session-bridge");

        const arm = await fetch("/auth/password-setup/arm", { method: "POST" });
        if (!arm.ok) {
          // Session may still be valid for password update; continue to form.
          setMessage("Opening password setup…");
        }

        const dest = resolveAuthCallbackNext(type, nextParam);
        router.replace(
          dest === "/app"
            ? type?.toLowerCase() === "recovery"
              ? RESET_PASSWORD_PATH
              : SET_PASSWORD_PATH
            : dest,
        );
      } catch {
        if (!cancelled) {
          router.replace("/auth/error?reason=unexpected");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [configured, nextParam, router]);

  return (
    <p className="text-sm text-[var(--ink-muted)]" role="status">
      {message}
    </p>
  );
}
