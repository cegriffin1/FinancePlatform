"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { WorkspaceOption } from "@/components/shell/WorkspaceSwitcher";
import { cn } from "@/lib/cn";

export default function OrganizationsOverviewPage() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [organizations, setOrganizations] = useState<WorkspaceOption[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetch("/api/workspace/organizations", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        setOrganizations(json.organizations ?? []);
        setActiveId(json.activeOrganizationId ?? null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function switchTo(organizationId: string) {
    setError(null);
    const res = await fetch("/api/workspace/organizations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ organizationId }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(
        typeof json.error === "string"
          ? json.error
          : "Unable to switch workspace",
      );
      return;
    }
    setActiveId(organizationId);
    startTransition(() => {
      router.refresh();
      router.push("/app");
    });
  }

  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="h-10 w-72 animate-pulse rounded bg-[var(--altus-soft)]" />
        <div className="h-28 animate-pulse rounded-[12px] bg-[var(--altus-soft)]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-[var(--altus-text)]">
          Organizations
        </h1>
        <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
          Founder overview of authorized workspaces. Switching updates every
          organization-scoped page while preserving tenant isolation.
        </p>
      </div>

      {error ? (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">
          {error}
        </p>
      ) : null}

      <div className="grid gap-3">
        {organizations.map((org) => {
          const active = org.id === activeId;
          return (
            <article
              key={org.id}
              className={cn(
                "rounded-[12px] border bg-white p-5 shadow-[var(--altus-shadow)]",
                active
                  ? "border-[var(--altus-blue)] ring-2 ring-[var(--altus-soft)]"
                  : "border-[var(--altus-border)]",
              )}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--altus-text-secondary)]">
                    {org.slug}
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-[var(--altus-text)]">
                    {org.displayName}
                  </h2>
                  <p className="mt-1 text-sm text-[var(--altus-text-secondary)]">
                    {active
                      ? "Currently active workspace"
                      : "Authorized membership"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {active ? (
                    <Link
                      href="/app/leads"
                      className="inline-flex min-h-11 items-center rounded-md bg-[var(--altus-blue)] px-4 text-sm font-semibold text-white"
                    >
                      Open leads
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => void switchTo(org.id)}
                      className="inline-flex min-h-11 items-center rounded-md border border-[var(--altus-border)] px-4 text-sm font-semibold text-[var(--altus-text)]"
                    >
                      Switch to this workspace
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
