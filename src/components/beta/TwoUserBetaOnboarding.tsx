"use client";

import Link from "next/link";
import {
  betaStatusLabel,
  getTwoUserBetaCapabilities,
  type BetaCapabilityStatus,
} from "@/lib/beta/twoUserBetaReadiness";
import { cn } from "@/lib/cn";

function tone(status: BetaCapabilityStatus) {
  if (status === "ready") return "border-emerald-200 bg-emerald-50 text-emerald-900";
  if (status === "simulation") return "border-sky-200 bg-sky-50 text-sky-950";
  if (status === "blocked" || status === "missing")
    return "border-amber-200 bg-amber-50 text-amber-950";
  return "border-[var(--altus-border)] bg-[var(--altus-soft)] text-[var(--altus-text)]";
}

/**
 * Honest onboarding progress for invitation-only two-user beta.
 * Never presents simulated provider actions as live.
 */
export function TwoUserBetaOnboarding({
  liveSocialOauthEnabled = false,
  allowLiveAdPublish = false,
  founderLiveAdApproval = false,
  providerMode = "SIMULATION",
}: {
  liveSocialOauthEnabled?: boolean;
  allowLiveAdPublish?: boolean;
  founderLiveAdApproval?: boolean;
  providerMode?: string;
}) {
  const capabilities = getTwoUserBetaCapabilities({
    liveSocialOauthEnabled,
    allowLiveAdPublish,
    founderLiveAdApproval,
    providerMode,
  });

  const readyCount = capabilities.filter((c) => c.status === "ready").length;

  return (
    <section
      aria-labelledby="beta-onboarding-heading"
      className="rounded-[16px] border border-[var(--altus-border)] bg-white p-5 shadow-[var(--altus-shadow)]"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--altus-text-secondary)]">
            Two-user beta
          </p>
          <h2
            id="beta-onboarding-heading"
            className="mt-1 text-xl font-bold tracking-tight text-[var(--altus-text)]"
          >
            Your journey checklist
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[var(--altus-text-secondary)]">
            {readyCount} of {capabilities.length} areas ready for operator use.
            Live Meta OAuth, ad spend, and Lead Ads remain unavailable until
            separately authorized and verified.
          </p>
        </div>
        <Link
          href="/app/campaigns/new"
          className="min-h-11 rounded-md bg-[var(--altus-blue)] px-4 py-2.5 text-sm font-bold text-white"
        >
          Open campaign studio
        </Link>
      </div>

      <ol className="mt-5 grid gap-3 md:grid-cols-2">
        {capabilities.map((cap, index) => (
          <li key={cap.id}>
            <Link
              href={cap.href ?? "/app"}
              className={cn(
                "block h-full rounded-[12px] border p-4 transition hover:-translate-y-0.5 motion-reduce:transform-none",
                tone(cap.status),
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wide opacity-70">
                  Step {index + 1}
                </span>
                <span className="rounded-full bg-white/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide">
                  {betaStatusLabel(cap.status)}
                </span>
              </div>
              <h3 className="mt-2 font-semibold">{cap.title}</h3>
              <p className="mt-1 text-sm leading-snug opacity-90">{cap.summary}</p>
              {cap.disableLiveAction ? (
                <p className="mt-2 text-xs font-semibold uppercase tracking-wide">
                  Live action disabled
                </p>
              ) : null}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
