import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { hasSupabaseConfig } from "@/lib/env";
import { SessionBridgeClient } from "./SessionBridgeClient";

export default async function SessionBridgePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const configured = hasSupabaseConfig();

  return (
    <div className="mx-auto flex min-h-screen max-w-lg items-center px-6 py-16">
      <Card className="w-full">
        <p className="text-xs uppercase tracking-[0.18em] text-[var(--ink-muted)]">
          Authentication
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl">
          Completing sign-in
        </h1>
        <div className="mt-4">
          {configured ? (
            <SessionBridgeClient
              configured={configured}
              nextParam={params.next ?? null}
            />
          ) : (
            <p className="text-sm text-[var(--ink-muted)]">
              Authentication is not configured.{" "}
              <Link className="underline" href="/login">
                Return to sign in
              </Link>
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}
