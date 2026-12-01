"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createSupabaseBrowserClient } from "@/infrastructure/supabase/client";
import { passwordMeetsPolicy } from "@/lib/auth/password-setup";
import { Button } from "@/components/ui/Button";

/**
 * Shared password update UI for invite setup and recovery reset.
 * Requires an authenticated recovery/invite session (never accepts tokens in the form).
 * Signs out after success so the operator signs in with the new password.
 */
export function PasswordUpdateForm({
  configured,
  submitLabel = "Save password",
  forgotPasswordHref = "/forgot-password",
}: {
  configured: boolean;
  submitLabel?: string;
  forgotPasswordHref?: string;
}) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!configured) {
      setError("Supabase is not configured.");
      return;
    }
    setError(null);

    const policy = passwordMeetsPolicy(password);
    if (!policy.ok) {
      setError(policy.message ?? "Invalid password.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError || !userData.user) {
        setError(
          "This password link has expired or was already used. Request a new reset link to continue.",
        );
        setLoading(false);
        return;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });
      if (updateError) {
        setError(
          "Unable to save password. Try a different password or request a new link.",
        );
        setLoading(false);
        return;
      }

      await fetch("/auth/password-setup/complete", { method: "POST" });
      await supabase.auth.signOut();
      // After invite password setup, send agents to Highwater lead dashboard.
      router.replace(
        `/login?password_set=1&next=${encodeURIComponent("/app/leads")}`,
      );
      router.refresh();
    } catch {
      setError("Unable to save password. Please try again.");
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <div className="space-y-1">
        <label
          htmlFor="new-password"
          className="block text-sm font-semibold text-[var(--ink)]"
        >
          New password
        </label>
        <div className="relative">
          <input
            id="new-password"
            required
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            minLength={10}
            maxLength={72}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="min-h-12 w-full rounded-[10px] border border-[var(--altus-border)] px-3 py-2.5 pr-20 text-sm font-normal"
            aria-describedby="password-policy-hint"
          />
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
            onClick={() => setShowPassword((v) => !v)}
            aria-pressed={showPassword}
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>
        <p id="password-policy-hint" className="text-xs text-[var(--ink-muted)]">
          At least 10 characters, including a letter and a number.
        </p>
      </div>

      <div className="space-y-1">
        <label
          htmlFor="confirm-password"
          className="block text-sm font-semibold text-[var(--ink)]"
        >
          Confirm password
        </label>
        <div className="relative">
          <input
            id="confirm-password"
            required
            type={showConfirm ? "text" : "password"}
            autoComplete="new-password"
            minLength={10}
            maxLength={72}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="min-h-12 w-full rounded-[10px] border border-[var(--altus-border)] px-3 py-2.5 pr-20 text-sm font-normal"
          />
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
            onClick={() => setShowConfirm((v) => !v)}
            aria-pressed={showConfirm}
          >
            {showConfirm ? "Hide" : "Show"}
          </button>
        </div>
      </div>

      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}{" "}
          {error.toLowerCase().includes("expired") ||
          error.toLowerCase().includes("already used") ? (
            <Link className="underline" href={forgotPasswordHref}>
              Request a new link
            </Link>
          ) : null}
        </p>
      ) : null}

      <Button type="submit" disabled={loading || !configured} className="w-full">
        {loading ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
