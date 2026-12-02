"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AltusMark } from "@/components/brand/AltusLogo";
import {
  WorkspaceSwitcher,
  type WorkspaceOption,
} from "@/components/shell/WorkspaceSwitcher";
import { APP_NAV } from "@/lib/navigation";
import { cn } from "@/lib/cn";

export function AppSidebar({
  orgName,
  organizations = [],
  activeOrganizationId = null,
  mobileOpen = false,
  onNavigate,
}: {
  orgName?: string;
  organizations?: WorkspaceOption[];
  activeOrganizationId?: string | null;
  mobileOpen?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <aside
      id="primary-nav"
      className={cn(
        "flex w-64 shrink-0 flex-col border-r border-[var(--line)] bg-[var(--bg-elevated)]/95 px-4 py-6 backdrop-blur",
        "max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:shadow-xl max-md:transition-transform max-md:duration-200",
        mobileOpen ? "max-md:translate-x-0" : "max-md:-translate-x-full",
        "md:static md:translate-x-0",
      )}
    >
      <div className="mb-8 px-2">
        <div className="flex items-center gap-2.5">
          <AltusMark className="h-7 w-7" />
          <div>
            <p className="text-sm font-semibold tracking-[0.08em] text-[var(--ink)]">
              ALTUS
            </p>
            <p className="text-[10px] font-medium text-[var(--ink-muted)]">
              By Highwater Capital
            </p>
          </div>
        </div>
        <WorkspaceSwitcher
          initialOrganizations={organizations}
          initialActiveId={activeOrganizationId}
        />
        {organizations.length <= 1 ? (
          <p className="sr-only">{orgName ?? "Your organization"}</p>
        ) : null}
      </div>
      <nav className="flex flex-1 flex-col gap-1" aria-label="Primary">
        {APP_NAV.map((item) => {
          const active =
            item.href === "/app"
              ? pathname === "/app"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "rounded-xl px-3 py-2.5 text-sm transition",
                active
                  ? "bg-[var(--accent-soft)] font-medium text-[var(--accent)]"
                  : "text-[var(--ink-muted)] hover:bg-black/3 hover:text-[var(--ink)]",
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
      <p className="px-2 text-xs text-[var(--ink-muted)]">
        Multi-tenant foundation · permission-aware
      </p>
    </aside>
  );
}

/** Mobile menu control + overlay for AppShell. */
export function useMobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return {
    open,
    setOpen,
    toggle: () => setOpen((v) => !v),
    close: () => setOpen(false),
  };
}
