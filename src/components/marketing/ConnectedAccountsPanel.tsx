"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ConnectedAccountCard,
  type ConnectedAccountCardModel,
} from "@/components/marketing/ConnectedAccountCard";
import { FloatingCapabilityBanner } from "@/components/beta/FloatingCapabilityBanner";
import {
  getFourPlatformCapabilityMatrix,
  type PlatformIntegrationClass,
} from "@/lib/beta/fourPlatformCapabilityMatrix";

type FoundationModule = {
  key: string;
  title: string;
  description: string;
  href: string;
  status: string;
};

function classTone(value: PlatformIntegrationClass) {
  if (value === "LIVE_VERIFIED") return "text-emerald-800";
  if (value === "IMPLEMENTED_UNVERIFIED") return "text-sky-900";
  if (value === "SIMULATED") return "text-amber-900";
  if (value === "BLOCKED") return "text-rose-800";
  return "text-[var(--altus-text-secondary)]";
}

export function ConnectedAccountsPanel() {
  const [cards, setCards] = useState<ConnectedAccountCardModel[]>([]);
  const [foundation, setFoundation] = useState<FoundationModule[]>([]);
  const [mode, setMode] = useState("SIMULATION");
  const [safetyNote, setSafetyNote] = useState("");
  const [liveOauth, setLiveOauth] = useState(false);
  const [busyPlatform, setBusyPlatform] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [oauthBanner, setOauthBanner] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/marketing/connected-accounts");
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to load connected accounts");
        return;
      }
      setError(null);
      setCards(json.platforms ?? []);
      setFoundation(json.foundation ?? []);
      setMode(json.mode ?? "SIMULATION");
      setSafetyNote(json.safety?.note ?? "");
      setLiveOauth(Boolean(json.safety?.live_social_oauth_enabled));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const oauth = params.get("oauth");
    if (oauth === "connected") {
      setOauthBanner(`Connected ${params.get("platform") ?? "account"} successfully.`);
    } else if (oauth === "error") {
      setOauthBanner(
        `OAuth did not complete (${params.get("code") ?? "error"}). Tokens were not stored.`,
      );
    }
  }, [refresh]);

  async function runAction(
    platform: string,
    action: "connect" | "disconnect" | "reconnect" | "retry_sync",
    connectionId?: string | null,
  ) {
    setBusyPlatform(platform);
    setError(null);
    try {
      const res = await fetch("/api/marketing/connected-accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, platform, connectionId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Action failed");
      } else if (json.redirect === "external" && typeof json.authorizeUrl === "string") {
        try {
          const target = new URL(json.authorizeUrl);
          const allowed =
            target.protocol === "https:" &&
            (target.hostname === "www.facebook.com" ||
              target.hostname === "facebook.com") &&
            target.pathname.includes("/dialog/oauth");
          if (!allowed) {
            setError("Refusing redirect to an unexpected authorization host.");
            return;
          }
          window.location.assign(target.toString());
        } catch {
          setError("Invalid authorization URL returned by the server.");
        }
        return;
      }
      await refresh();
    } finally {
      setBusyPlatform(null);
    }
  }

  const matrix = getFourPlatformCapabilityMatrix({
    liveSocialOauthEnabled: liveOauth,
  });

  return (
    <div className="space-y-8 pb-28">
      <div className="overflow-hidden rounded-[20px] border border-[var(--altus-border)] bg-[linear-gradient(135deg,#003d75_0%,#0074C8_55%,#4ea3e0_100%)] px-5 py-7 text-white shadow-[var(--altus-shadow)] sm:px-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-white/70">
          ALTUS Social Connections
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-3xl tracking-tight sm:text-4xl">
          Four-platform connection center
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-white/85 sm:text-base">
          Facebook, Instagram, LinkedIn, and TikTok — each with its own adapter
          readiness. Official OAuth only when approved; simulation connects are
          labeled and never presented as live.
        </p>
        <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-white/15 px-3 py-1.5">
            Provider mode: {mode}
          </span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">
            Live Meta OAuth: {liveOauth ? "enabled" : "off"}
          </span>
          <Link
            href="/app/campaigns/new"
            className="rounded-full bg-white px-3 py-1.5 text-[var(--altus-blue)]"
          >
            Open Campaign Studio →
          </Link>
        </div>
      </div>

      {oauthBanner ? (
        <p
          className="rounded-[12px] border border-[var(--altus-border)] bg-[var(--altus-soft)] px-4 py-3 text-sm text-[var(--altus-text)]"
          role="status"
        >
          {oauthBanner}
        </p>
      ) : null}

      <p className="rounded-[12px] border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-950">
        {liveOauth
          ? "Live Meta OAuth may redirect to Facebook Login. LinkedIn/TikTok remain simulation until their adapters ship. Ad spend stays founder-gated."
          : "SIMULATION ONLY — Connect creates tenant-scoped simulation records. No live Meta / LinkedIn / TikTok authorization, posting, or ad spend."}
      </p>

      {safetyNote ? (
        <p className="rounded-[12px] border border-[var(--altus-border)] bg-white px-4 py-3 text-sm text-[var(--altus-text)]">
          {safetyNote}
        </p>
      ) : null}

      <section aria-labelledby="capability-matrix-heading" className="space-y-3">
        <div>
          <h2
            id="capability-matrix-heading"
            className="text-xl font-bold text-[var(--altus-text)]"
          >
            Capability matrix
          </h2>
          <p className="mt-1 text-sm text-[var(--altus-text-secondary)]">
            Honest readiness by platform — not a claim of live advertising.
          </p>
        </div>
        <div className="overflow-x-auto rounded-[14px] border border-[var(--altus-border)] bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--altus-border)] bg-[var(--altus-section)] text-[10px] font-bold uppercase tracking-wide text-[var(--altus-text-secondary)]">
              <tr>
                <th className="px-4 py-3">Platform</th>
                <th className="px-4 py-3">Connection</th>
                <th className="px-4 py-3">Ad accounts</th>
                <th className="px-4 py-3">Publish</th>
                <th className="px-4 py-3">Leads</th>
              </tr>
            </thead>
            <tbody>
              {matrix.map((row) => (
                <tr
                  key={row.platform}
                  className="border-b border-[var(--altus-border)] last:border-0"
                >
                  <td className="px-4 py-3 font-semibold capitalize text-[var(--altus-text)]">
                    {row.platform}
                    <div className="text-xs font-normal text-[var(--altus-text-secondary)]">
                      via {row.oauthProvider}
                    </div>
                  </td>
                  <td className={cnClass(row.connection)}>{row.connection}</td>
                  <td className={cnClass(row.adAccounts)}>{row.adAccounts}</td>
                  <td className={cnClass(row.campaignPublish)}>
                    {row.campaignPublish}
                  </td>
                  <td className={cnClass(row.leadIngestion)}>{row.leadIngestion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {error ? (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2" aria-busy="true">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-64 animate-pulse rounded-[16px] bg-[var(--altus-soft)]"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {cards.map((card) => (
            <ConnectedAccountCard
              key={card.platform}
              card={card}
              busy={busyPlatform === card.platform}
              onConnect={() => void runAction(card.platform, "connect")}
              onDisconnect={() =>
                void runAction(card.platform, "disconnect", card.connectionId)
              }
              onReconnect={() => void runAction(card.platform, "reconnect")}
              onRetrySync={() =>
                void runAction(card.platform, "retry_sync", card.connectionId)
              }
            />
          ))}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-[var(--altus-text)]">
          Marketing foundation
        </h2>
        <p className="text-sm text-[var(--altus-text-secondary)]">
          Modules below are prepared for rollout. Status labels are explicit —
          nothing is claimed live until provider APIs are connected and tested.
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          {foundation.map((mod) => (
            <Link
              key={mod.key}
              href={mod.href}
              className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)] transition hover:-translate-y-0.5 motion-reduce:transform-none"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-semibold text-[var(--altus-text)]">{mod.title}</h3>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--altus-text-secondary)]">
                  {mod.status.replaceAll("_", " ")}
                </span>
              </div>
              <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
                {mod.description}
              </p>
            </Link>
          ))}
        </div>
      </section>

      <FloatingCapabilityBanner
        title="Social campaign studio"
        body="Simulation connects never spend. Live Meta OAuth, LinkedIn/TikTok LIVE adapters, and founder spend approval remain separate gates."
        href="/app/campaigns/new"
        hrefLabel="Open Campaign Studio"
      />
    </div>
  );
}

function cnClass(value: PlatformIntegrationClass) {
  return `px-4 py-3 text-xs font-bold uppercase tracking-wide ${classTone(value)}`;
}
