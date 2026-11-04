import Link from "next/link";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { Card } from "@/components/ui/Card";
import { hasSupabaseConfig } from "@/lib/env";

export const metadata = {
  title: "Forgot password | ALTUS",
  description: "Request a secure email link to reset your ALTUS password.",
};

export default function ForgotPasswordPage() {
  const configured = hasSupabaseConfig();

  return (
    <div className="mx-auto flex min-h-screen max-w-lg items-center px-6 py-16">
      <Card className="w-full">
        <p className="text-xs uppercase tracking-[0.18em] text-[var(--ink-muted)]">
          Authentication
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl">
          Forgot password
        </h1>
        <p className="mt-3 text-sm text-[var(--ink-muted)]">
          Enter the email for your ALTUS account. If it matches an account, we
          will send a secure reset link. For your security, the confirmation
          message is the same whether or not an account exists.
        </p>

        <div className="mt-6">
          <ForgotPasswordForm configured={configured} />
        </div>

        <p className="mt-6 text-sm text-[var(--ink-muted)]">
          <Link href="/login" className="underline">
            Back to sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
