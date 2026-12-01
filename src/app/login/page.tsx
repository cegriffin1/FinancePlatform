import { Card } from "@/components/ui/Card";
import { AltusLogo } from "@/components/brand/AltusLogo";
import { hasSupabaseConfig } from "@/lib/env";
import { LoginForm } from "@/app/login/LoginForm";
import { AuthLinkBridge } from "@/app/login/AuthLinkBridge";

export const metadata = {
  title: "Sign in",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ password_set?: string }>;
}) {
  const configured = hasSupabaseConfig();
  const params = await searchParams;
  const passwordSet = params.password_set === "1";

  return (
    <div className="mx-auto flex min-h-screen max-w-lg items-center px-6 py-16">
      <Card className="w-full">
        <AltusLogo showDescriptor />
        <p className="mt-6 text-xs uppercase tracking-[0.18em] text-[var(--ink-muted)]">
          Authentication
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl">
          Sign in
        </h1>
        <p className="mt-3 text-sm text-[var(--ink-muted)]">
          Sign in with your ALTUS organization credentials to access the
          workspace. ALTUS is operated by Highwater Capital.
        </p>
        {passwordSet ? (
          <p className="mt-4 rounded-2xl border border-[var(--line)] bg-white/70 p-4 text-sm">
            Password saved. Sign in with your email and new password.
          </p>
        ) : null}
        <div className="mt-4 rounded-2xl border border-[var(--line)] bg-white/70 p-4 text-sm">
          Status:{" "}
          <strong>
            {configured ? "Supabase configured" : "Env not configured"}
          </strong>
        </div>
        <div className="mt-6">
          <AuthLinkBridge configured={configured} />
          <LoginForm configured={configured} />
        </div>
      </Card>
    </div>
  );
}
