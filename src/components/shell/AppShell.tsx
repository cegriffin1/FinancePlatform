"use client";

import type { PropsWithChildren } from "react";
import { AppSidebar, useMobileNav } from "@/components/shell/AppSidebar";
import type { WorkspaceOption } from "@/components/shell/WorkspaceSwitcher";
import { InAppNotifications } from "@/components/shell/InAppNotifications";

export function AppShell({
  children,
  orgName,
  userLabel,
  organizations = [],
  activeOrganizationId = null,
}: PropsWithChildren<{
  orgName?: string;
  userLabel?: string;
  organizations?: WorkspaceOption[];
  activeOrganizationId?: string | null;
}>) {
  const mobileNav = useMobileNav();

  return (
    <div className="flex min-h-screen">
      {mobileNav.open ? (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={mobileNav.close}
        />
      ) : null}
      <AppSidebar
        orgName={orgName}
        organizations={organizations}
        activeOrganizationId={activeOrganizationId}
        mobileOpen={mobileNav.open}
        onNavigate={mobileNav.close}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--bg)]/90 px-4 py-3 backdrop-blur md:px-8 md:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-[var(--line)] text-sm font-semibold text-[var(--ink)] md:hidden"
              aria-expanded={mobileNav.open}
              aria-controls="primary-nav"
              onClick={mobileNav.toggle}
            >
              Menu
            </button>
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-[0.16em] text-[var(--ink-muted)]">
                Workspace
              </p>
              <p className="truncate text-sm font-semibold text-[var(--ink)]">
                {orgName ?? "Your organization"}
              </p>
              <p className="truncate text-[11px] text-[var(--ink-muted)]">
                {userLabel ?? "Signed out · configure Supabase to authenticate"}
              </p>
            </div>
          </div>
          <InAppNotifications />
        </header>
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
