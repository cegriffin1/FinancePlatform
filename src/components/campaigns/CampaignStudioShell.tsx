"use client";

import Link from "next/link";
import { FloatingCapabilityBanner } from "@/components/beta/FloatingCapabilityBanner";
import { getFourPlatformCapabilityMatrix } from "@/lib/beta/fourPlatformCapabilityMatrix";
import { listProviderAdapterReadiness } from "@/infrastructure/providers/channels/providerAdapters";

/**
 * Premium chrome around the campaign wizard.
 * Keeps spend controls honest: draft + simulation only until founder approval.
 */
export function CampaignStudioShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const matrix = getFourPlatformCapabilityMatrix({ liveSocialOauthEnabled: false });
  const adapters = listProviderAdapterReadiness({ liveSocialOauthEnabled: false });

  return (
    <div className="space-y-6 pb-28">
      <div className="overflow-hidden rounded-[20px] border border-[var(--altus-border)] bg-[linear-gradient(145deg,#0b1f33,#12324f_40%,#0074C8)] px-5 py-7 text-white shadow-[var(--altus-shadow)] sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/70">
              Campaign Studio
            </p>
            <h1 className="mt-2 font-[family-name:var(--font-display)] text-3xl tracking-tight sm:text-4xl">
              Build, preview, approve
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-white/85">
              Platform selection, audience, budget, creative, and lead destination —
              with explicit approval before any publish attempt. Live ads stay off.
            </p>
          </div>
          <Link
            href="/app/marketing/connected-accounts"
            className="min-h-11 rounded-md bg-white px-4 py-2.5 text-sm font-bold text-[var(--altus-blue)]"
          >
            Social Connections
          </Link>
        </div>
      </div>

      <section
        aria-label="Publish readiness"
        className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"
      >
        {matrix.map((row) => (
          <div
            key={row.platform}
            className="rounded-[14px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]"
          >
            <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--altus-text-secondary)]">
              {row.platform}
            </p>
            <p className="mt-2 text-sm font-semibold text-[var(--altus-text)]">
              Publish: {row.campaignPublish.replaceAll("_", " ")}
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--altus-text-secondary)]">
              Connection {row.connection.replaceAll("_", " ").toLowerCase()}. Ad
              accounts {row.adAccounts.toLowerCase()}.
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-[14px] border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-950">
        <p className="font-bold">Approval before publishing</p>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>
            Private beta path: publish a controlled landing page (/c/ link) with
            zero ad spend.
          </li>
          <li>Draft saving is available; paid social publish stays blocked.</li>
          <li>
            Live spend requires founder approval of ad account, objective,
            audience, budget, schedule, creative, and destination.
          </li>
          <li>
            Provider adapters:{" "}
            {adapters
              .map((a) => `${a.provider}=${a.marketingApiAdapter}`)
              .join(" · ")}
          </li>
        </ul>
      </section>

      {children}

      <FloatingCapabilityBanner
        title="Landing-only publish"
        body="Publish a controlled /c/ test link. Campaign Studio will not create real Meta, LinkedIn, or TikTok ads from this beta build."
        href="/app/marketing/connected-accounts"
        hrefLabel="Review connections"
      />
    </div>
  );
}
