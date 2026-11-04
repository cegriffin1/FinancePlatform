"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/Button";
import { FORGOT_PASSWORD_GENERIC_MESSAGE } from "@/lib/auth/password-setup";

export function ForgotPasswordForm({ configured }: { configured: boolean }) {
  const emailId = useId();
  const statusId = useId();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError("Enter a valid email address.");
      return;
    }
    if (!configured) {
      setError("Authentication is not configured.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };

      if (res.status === 429) {
        setError(data.error || "Too many requests. Please try again shortly.");
        return;
      }
      if (res.status === 400) {
        setError(data.error || "Enter a valid email address.");
        return;
      }
      if (!res.ok && res.status !== 200) {
        // Still prefer generic messaging for unexpected failures.
        setSuccess(FORGOT_PASSWORD_GENERIC_MESSAGE);
        return;
      }

      setSuccess(data.message || FORGOT_PASSWORD_GENERIC_MESSAGE);
      setEmail("");
    } catch {
      setSuccess(FORGOT_PASSWORD_GENERIC_MESSAGE);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={(e) => void onSubmit(e)} noValidate>
      <div className="space-y-1">
        <label
          htmlFor={emailId}
          className="block text-sm font-semibold text-[var(--ink)]"
        >
          Email
        </label>
        <input
          id={emailId}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          required
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={loading || Boolean(success)}
          className="min-h-12 w-full rounded-[10px] border border-[var(--altus-border)] px-3 py-2.5 text-sm"
          aria-invalid={Boolean(error)}
          aria-describedby={error || success ? statusId : undefined}
        />
      </div>

      <div id={statusId} aria-live="polite" className="min-h-[1.25rem]">
        {error ? (
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}
        {success ? (
          <p className="text-sm text-emerald-800">{success}</p>
        ) : null}
      </div>

      <Button
        type="submit"
        disabled={loading || !configured || Boolean(success)}
        className="w-full"
      >
        {loading ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}
