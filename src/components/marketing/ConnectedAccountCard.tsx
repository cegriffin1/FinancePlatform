"use client";

import { cn } from "@/lib/cn";

export type ConnectedAccountCardModel = {
  platform: string;
  label: string;
  subtitle: string;
  oauthProvider: string;
  status: string;
  displayStatus?: string;
  lifecycle?: string;
  lifecycleLabel?: string;
  isLiveConnection?: boolean;
  accountName: string | null;
  authorizedAssets: string[];
  permissions: string[];
  lastSuccessfulSync: string | null;
  connectionId: string | null;
  mode: string;
  lastError: string | null;
  liveOauthConfigured: boolean;
  missingEnv: string[];
  organicPublishing: string;
  advertising: string;
  analytics: string;
  leadAttribution: string;
  setupNotes: string[];
  canConnect: boolean;
  canDisconnect: boolean;
  canReconnect: boolean;
  connectLabel?: string;
};

function relativeTime(iso: string | null) {
  if (!iso) return "Never";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `${hrs} hr ago`;
  return new Date(iso).toLocaleString();
}

function statusTone(displayStatus: string, isLive: boolean) {
  if (isLive) return "bg-emerald-50 text-emerald-800";
  if (displayStatus.toLowerCase().includes("simulation"))
    return "bg-sky-50 text-sky-900";
  if (displayStatus.toLowerCase().includes("required"))
    return "bg-amber-50 text-amber-900";
  return "bg-[var(--altus-section)] text-[var(--altus-text-secondary)]";
}

function platformMark(label: string) {
  if (label === "Facebook") return "f";
  if (label === "Instagram") return "ig";
  if (label === "LinkedIn") return "in";
  if (label === "TikTok") return "tt";
  return label.slice(0, 2).toLowerCase();
}

type Props = {
  card: ConnectedAccountCardModel;
  busy: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onReconnect: () => void;
  onRetrySync: () => void;
};

export function ConnectedAccountCard({
  card,
  busy,
  onConnect,
  onDisconnect,
  onReconnect,
  onRetrySync,
}: Props) {
  const connected = card.status === "CONNECTED";
  const isLive = Boolean(card.isLiveConnection);
  const displayStatus =
    card.displayStatus ??
    (connected ? (isLive ? "Live connected" : "Simulation connected") : "Connection required");

  return (
    <article
      className={cn(
        "group rounded-[16px] border bg-white p-5 shadow-[var(--altus-shadow)] transition duration-200 motion-reduce:transition-none",
        isLive
          ? "border-emerald-200 hover:border-emerald-300"
          : "border-[var(--altus-border)] hover:border-[var(--altus-blue)]/40",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "flex h-11 w-11 items-center justify-center rounded-[12px] text-xs font-bold uppercase tracking-wide",
              isLive
                ? "bg-emerald-50 text-emerald-800"
                : "bg-[var(--altus-soft)] text-[var(--altus-blue)]",
            )}
            aria-hidden
          >
            {platformMark(card.label)}
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[var(--altus-text)]">
              {card.label}
            </h2>
            <p className="text-xs text-[var(--altus-text-secondary)]">{card.subtitle}</p>
          </div>
        </div>
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide",
            statusTone(displayStatus, isLive),
          )}
        >
          {displayStatus}
        </span>
      </div>

      {!isLive && connected ? (
        <p className="mt-3 rounded-[10px] border border-sky-100 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-950">
          Simulation record only — not a live provider authorization. No ads can
          spend from this connection.
        </p>
      ) : null}

      <dl className="mt-4 space-y-2.5 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-[var(--altus-text-secondary)]">Connected account</dt>
          <dd className="max-w-[220px] text-right font-medium text-[var(--altus-text)]">
            {card.accountName ?? "—"}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-[var(--altus-text-secondary)]">Business / ad assets</dt>
          <dd className="max-w-[220px] text-right text-xs font-medium text-[var(--altus-text)]">
            {card.authorizedAssets.length
              ? card.authorizedAssets.join(" · ")
              : "None selected"}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-[var(--altus-text-secondary)]">Permissions</dt>
          <dd className="max-w-[220px] text-right text-xs font-medium text-[var(--altus-text)]">
            {card.permissions.length ? card.permissions.join(" · ") : "—"}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-[var(--altus-text-secondary)]">Last successful sync</dt>
          <dd className="font-medium text-[var(--altus-text)]">
            {relativeTime(card.lastSuccessfulSync)}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-[var(--altus-text-secondary)]">Studio state</dt>
          <dd className="text-right text-xs font-semibold text-[var(--altus-text)]">
            {card.lifecycleLabel ?? displayStatus}
          </dd>
        </div>
      </dl>

      <div className="mt-4 grid grid-cols-2 gap-2 text-[10px] font-semibold uppercase tracking-wide text-[var(--altus-text-secondary)]">
        <div className="rounded-lg bg-[var(--altus-section)] px-2 py-1.5">
          Organic: {card.organicPublishing.replaceAll("_", " ")}
        </div>
        <div className="rounded-lg bg-[var(--altus-section)] px-2 py-1.5">
          Ads: {card.advertising.replaceAll("_", " ")}
        </div>
        <div className="rounded-lg bg-[var(--altus-section)] px-2 py-1.5">
          Analytics: {card.analytics.replaceAll("_", " ")}
        </div>
        <div className="rounded-lg bg-[var(--altus-section)] px-2 py-1.5">
          Leads: {card.leadAttribution.replaceAll("_", " ")}
        </div>
      </div>

      {card.setupNotes[0] ? (
        <p className="mt-3 text-xs leading-relaxed text-[var(--altus-text-secondary)]">
          {card.setupNotes[0]}
        </p>
      ) : null}

      {card.lastError ? (
        <p className="mt-3 text-xs text-red-600" role="alert">
          {card.lastError}
        </p>
      ) : null}

      {!card.liveOauthConfigured && card.oauthProvider === "meta" ? (
        <p className="mt-3 text-xs text-[var(--altus-text-secondary)]">
          Live Meta OAuth env incomplete
          {card.missingEnv.length ? ` (${card.missingEnv.join(", ")})` : ""}.
        </p>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-2">
        {connected ? (
          <>
            <button
              type="button"
              disabled={busy}
              className="min-h-10 rounded-md border border-[var(--altus-border)] px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
              onClick={onRetrySync}
            >
              Sync now
            </button>
            <button
              type="button"
              disabled={busy || !card.canReconnect}
              className="min-h-10 rounded-md border border-[var(--altus-border)] px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
              onClick={onReconnect}
            >
              Reconnect
            </button>
            <button
              type="button"
              disabled={busy || !card.canDisconnect}
              className="min-h-10 rounded-md border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-60"
              onClick={onDisconnect}
            >
              Disconnect
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={busy || !card.canConnect}
            className="min-h-10 rounded-md bg-[var(--altus-blue)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
            onClick={onConnect}
          >
            {busy ? "Working…" : card.connectLabel ?? "Connect"}
          </button>
        )}
      </div>
    </article>
  );
}
