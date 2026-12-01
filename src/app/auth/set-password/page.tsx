import Link from "next/link";
import { cookies } from "next/headers";
import { Card } from "@/components/ui/Card";
import { hasSupabaseConfig } from "@/lib/env";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { PASSWORD_SETUP_COOKIE } from "@/lib/auth/password-setup";
import { SetPasswordForm } from "@/app/auth/set-password/SetPasswordForm";

export default async function SetPasswordPage() {
  const configured = hasSupabaseConfig();
  let hasSession = false;
  if (configured) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data } = await supabase.auth.getUser();
      hasSession = Boolean(data.user);
    } catch {
      hasSession = false;
    }
  }
  const cookieStore = await cookies();
  const setupPending =
    cookieStore.get(PASSWORD_SETUP_COOKIE)?.value === "1";

  return (
    <div className="mx-auto flex min-h-screen max-w-lg items-center px-6 py-16">
      <Card className="w-full">
        <p className="text-xs uppercase tracking-[0.18em] text-[var(--ink-muted)]">
          Account setup
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl">
          Create your password
        </h1>
        <p className="mt-3 text-sm text-[var(--ink-muted)]">
          Choose a strong unique password for your ALTUS account. You will sign
          in with email and this password afterward.
        </p>
        {!hasSession ? (
          <div className="mt-6 space-y-3 rounded-[10px] border border-[var(--altus-border)] bg-[var(--surface-muted,#f7f7f5)] p-4 text-sm">
            <p className="font-semibold text-[var(--ink)]">
              This setup link is missing a valid session
            </p>
            <p className="text-[var(--ink-muted)]">
              The invitation may have expired, already been used, or the sign-in
              session was not saved in this browser. Request a fresh setup link
              to continue — do not reuse an old email link.
            </p>
            <p>
              <Link className="underline" href="/forgot-password">
                Request a new password setup link
              </Link>
              {" · "}
              <Link className="underline" href="/login">
                Return to sign in
              </Link>
            </p>
            {setupPending ? (
              <p className="text-xs text-[var(--ink-muted)]">
                If you just opened an invite in another tab, finish setup there
                or open the newest email link in this browser.
              </p>
            ) : null}
          </div>
        ) : (
          <div className="mt-6">
            <SetPasswordForm configured={configured} />
          </div>
        )}
        <p className="mt-6 text-sm text-[var(--ink-muted)]">
          Link expired?{" "}
          <Link className="underline" href="/forgot-password">
            Request a new password setup link
          </Link>
          .
        </p>
      </Card>
    </div>
  );
}
