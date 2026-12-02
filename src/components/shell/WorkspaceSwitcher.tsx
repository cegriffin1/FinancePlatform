"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/cn";

export type WorkspaceOption = {
  id: string;
  slug: string;
  name: string;
  displayName: string;
  active: boolean;
};

export function WorkspaceSwitcher(props: {
  initialOrganizations?: WorkspaceOption[];
  initialActiveId?: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [organizations, setOrganizations] = useState<WorkspaceOption[]>(
    props.initialOrganizations ?? [],
  );
  const [activeId, setActiveId] = useState<string | null>(
    props.initialActiveId ?? null,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/workspace/organizations", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (cancelled) return;
        const rows = (json.organizations ?? []) as WorkspaceOption[];
        setOrganizations(rows);
        setActiveId(json.activeOrganizationId ?? null);
      })
      .catch(() => {
        /* keep SSR/initial props */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const active =
    organizations.find((o) => o.id === activeId) ??
    organizations.find((o) => o.active) ??
    null;

  async function switchTo(organizationId: string) {
    if (organizationId === activeId || pending) return;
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
    setOrganizations((prev) =>
      prev.map((o) => ({ ...o, active: o.id === organizationId })),
    );
    startTransition(() => {
      router.refresh();
      router.push("/app");
    });
  }

  if (organizations.length <= 1) {
    return (
      <div className="mt-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ink-muted)]">
          Workspace
        </p>
        <h1 className="mt-1 text-lg font-semibold leading-tight tracking-tight text-[var(--ink)]">
          {active?.displayName ?? "Your organization"}
        </h1>
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-2">
      <label
        htmlFor="workspace-org-switcher"
        className="block text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--ink-muted)]"
      >
        Workspace
      </label>
      <select
        id="workspace-org-switcher"
        className={cn(
          "min-h-11 w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2 text-sm font-semibold text-[var(--ink)]",
          pending ? "opacity-70" : "",
        )}
        value={activeId ?? ""}
        disabled={pending}
        onChange={(e) => {
          void switchTo(e.target.value);
        }}
        aria-label="Switch organization workspace"
      >
        {organizations.map((org) => (
          <option key={org.id} value={org.id}>
            {org.displayName}
          </option>
        ))}
      </select>
      <Link
        href="/app/organizations"
        className="inline-flex min-h-9 items-center text-xs font-semibold text-[var(--accent)]"
      >
        All organizations →
      </Link>
      {error ? (
        <p className="text-xs font-semibold text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      {pending ? (
        <p className="text-xs text-[var(--ink-muted)]">Switching workspace…</p>
      ) : null}
    </div>
  );
}
