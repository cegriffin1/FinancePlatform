import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PasswordUpdateForm } from "@/components/auth/PasswordUpdateForm";
import { Card } from "@/components/ui/Card";
import {
  PASSWORD_SETUP_COOKIE,
  resolveResetPasswordGate,
} from "@/lib/auth/password-setup";
import { hasSupabaseConfig } from "@/lib/env";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";

export const metadata = {
  title: "Reset password | ALTUS",
  description: "Choose a new password for your ALTUS account.",
};

/**
 * Password reset completion page.
 * Requires a recovery session established via /auth/callback (PKCE / hash exchange).
 * Unauthenticated visitors without a setup cookie are sent to forgot-password.
 */
export default async function ResetPasswordPage() {
  const configured = hasSupabaseConfig();
  if (!configured) {
    return (
      <ResetPasswordShell>
        <p className="mt-3 text-sm text-red-700" role="alert">
          Authentication is not configured.
        </p>
      </ResetPasswordShell>
    );
  }

  const cookieStore = await cookies();
  const setupPending = cookieStore.get(PASSWORD_SETUP_COOKIE)?.value === "1";

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const gate = resolveResetPasswordGate({
    hasUser: Boolean(user),
    setupPending,
  });
  if (gate) {
    redirect(gate);
  }

  return (
    <ResetPasswordShell>
      <p className="mt-3 text-sm text-[var(--ink-muted)]">
        Choose a new password for your account. After saving, you will sign in
        with the new password.
      </p>
      <div className="mt-6">
        <PasswordUpdateForm
          configured={configured}
          submitLabel="Update password"
        />
      </div>
      <p className="mt-6 text-sm text-[var(--ink-muted)]">
        Link expired?{" "}
        <Link className="underline" href="/forgot-password">
          Request a new reset link
        </Link>
        .
      </p>
    </ResetPasswordShell>
  );
}

function ResetPasswordShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-lg items-center px-6 py-16">
      <Card className="w-full">
        <p className="text-xs uppercase tracking-[0.18em] text-[var(--ink-muted)]">
          Authentication
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl">
          Reset password
        </h1>
        {children}
      </Card>
    </div>
  );
}
