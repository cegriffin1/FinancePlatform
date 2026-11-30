"use client";

import { useMemo, useState } from "react";
import {
  listRhpTrackedSocialUrls,
  type RhpTrackedSocialUrl,
} from "@/lib/social/rhpTrackedUrls";
import {
  listRhpGoogleTrackedUrls,
  type RhpGoogleTrackedUrl,
} from "@/lib/social/rhpGoogleTrackedUrls";
import type { SocialLaunchMetrics } from "@/application/marketing/socialLaunchMetrics";
import type { SearchConsoleSnapshot } from "@/application/marketing/searchConsoleSnapshot";

const CAPTIONS: Record<string, string> = {
  facebook:
    "Florida families — request a short life insurance consultation with a licensed Florida agent at RHP Insurance. A few questions online; no obligation.",
  instagram:
    "Florida families — request a short life insurance consultation with a licensed Florida agent at RHP Insurance. A few questions online; no obligation.",
  tiktok:
    "Thinking about life insurance in Florida? Start a quick consultation request with a licensed RHP Insurance agent. Educational only — not a quote.",
  linkedin:
    "RHP Insurance is accepting Florida life insurance consultation requests. Short intake → licensed agent follow-up. Educational consultation only.",
  youtube:
    "Request a Florida life insurance consultation with RHP Insurance. Licensed agent follow-up. Not an offer of coverage.",
};

const GOOGLE_NOTES: Record<string, string> = {
  google_organic:
    "Organic search attribution (channel=google_organic, utm_medium=organic). Domain property verified in Search Console — keep separate from Google Ads links.",
  google_business:
    "Paste as the primary website link on Google Business Profile. Do not invent reviews or unverified claims.",
  google_ads:
    "Prepared for future Google Ads search (channel=google_ads, utm_medium=cpc). Authorized spend remains $0 — do not enable paid campaigns without founder approval.",
  google_display:
    "Prepared for future Display. Authorized spend remains $0.",
  youtube:
    "YouTube organic description / end-screen link.",
  youtube_paid:
    "Prepared for future YouTube paid. Authorized spend remains $0.",
};

type Props = {
  origin: string;
  campaignStatus: string;
  launchOpen: boolean;
  metrics: SocialLaunchMetrics;
  /** Free Search Console snapshot (DNS-verified Domain property). */
  searchConsole?: SearchConsoleSnapshot;
  productLabel?: string;
};

function pct(rate: number | null): string {
  if (rate == null) return "n/a";
  return `${(rate * 100).toFixed(1)}%`;
}

export function SocialLaunchDashboard({
  origin,
  campaignStatus,
  launchOpen,
  metrics,
  searchConsole,
  productLabel = "Life insurance",
}: Props) {
  const gsc = searchConsole;
  const organicLeads =
    metrics.by_platform.find((p) => p.platform === "google_organic")?.leads ??
    0;
  const adsLeads =
    metrics.by_platform.find((p) => p.platform === "google_ads")?.leads ?? 0;
  const [utmContent, setUtmContent] = useState("organic_post");
  const [copied, setCopied] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      listRhpTrackedSocialUrls({
        origin,
        utmContent: utmContent.trim() || "organic_post",
      }),
    [origin, utmContent],
  );

  const googleRows = useMemo(
    () =>
      listRhpGoogleTrackedUrls({
        origin,
      }),
    [origin],
  );

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--altus-text-secondary)]">
          RHP · fl-life-consultations
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[var(--altus-text)]">
          Acquisition center
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--altus-text-secondary)]">
          ALTUS first-party reporting for {productLabel}. Tracked social + Google
          links. Test inquiries excluded. Advertising spend remains $0. Google
          organic and Google Ads attribution stay separate.
        </p>
        <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold">
          <span className="rounded-md bg-[var(--altus-section)] px-2.5 py-1">
            Campaign: {campaignStatus}
          </span>
          <span className="rounded-md bg-[var(--altus-section)] px-2.5 py-1">
            Public intake: {launchOpen ? "open" : "closed"}
          </span>
          <span className="rounded-md bg-[var(--altus-section)] px-2.5 py-1">
            Paid ads: disabled · spend ${metrics.advertising_spend_usd}
          </span>
          <span className="rounded-md bg-[var(--altus-section)] px-2.5 py-1">
            Tests excluded: {metrics.test_records_excluded}
          </span>
          <span className="rounded-md bg-[var(--altus-section)] px-2.5 py-1">
            GSC:{" "}
            {gsc?.verified
              ? `verified · ${gsc.property}`
              : "awaiting Domain verification"}
          </span>
        </div>
      </div>

      <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--altus-text-secondary)]">
          Organic search performance (free)
        </p>
        <h2 className="mt-2 text-lg font-bold text-[var(--altus-text)]">
          Google Search Console + first-party organic leads
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-[var(--altus-text-secondary)]">
          Search Console Domain property uses existing DNS TXT verification — no
          redundant HTML tokens. Update snapshot counts from Search Console when
          traffic appears (env: HIGHWATER_GSC_IMPRESSIONS / CLICKS). Ads spend
          stays $0 and is reported separately.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["GSC status", gsc?.verified ? "Verified" : "Unverified"],
            ["Sitemap", gsc?.sitemapStatus === "success" ? "Success" : "Unknown"],
            ["Discovered pages", gsc?.discoveredPages ?? "n/a"],
            ["As of", gsc?.asOf ?? "n/a"],
            ["Impressions", gsc?.impressions ?? "n/a"],
            ["Clicks", gsc?.clicks ?? "n/a"],
            ["CTR", gsc?.ctr == null ? "n/a" : pct(gsc.ctr)],
            [
              "Avg position",
              gsc?.average_position == null
                ? "n/a"
                : gsc.average_position.toFixed(1),
            ],
            ["Organic leads (ALTUS)", organicLeads],
            ["Google Ads leads (ALTUS)", adsLeads],
          ].map(([label, value]) => (
            <div
              key={String(label)}
              className="rounded-[12px] border border-[var(--altus-border)] bg-[var(--altus-section)]/40 p-4"
            >
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--altus-text-secondary)]">
                {label}
              </p>
              <p className="mt-2 text-xl font-bold text-[var(--altus-text)]">
                {value}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Landing visitors", metrics.landing_visitors ?? "n/a (funnel events)"],
          ["Leads received", metrics.leads_received],
          ["Qualified leads", metrics.qualified_leads],
          ["Appointments booked", metrics.appointments_booked],
          ["Converted leads", metrics.converted_leads],
          ["Visitor → lead", pct(metrics.visitor_to_lead_rate)],
          ["Lead → appointment", pct(metrics.lead_to_appointment_rate)],
          ["Ad spend", `$${metrics.advertising_spend_usd}`],
        ].map(([label, value]) => (
          <div
            key={String(label)}
            className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--altus-text-secondary)]">
              {label}
            </p>
            <p className="mt-2 text-2xl font-bold text-[var(--altus-text)]">
              {value}
            </p>
          </div>
        ))}
      </div>

      <label className="block max-w-md space-y-1 text-sm font-semibold text-[var(--altus-text)]">
        utm_content
        <input
          value={utmContent}
          onChange={(e) => setUtmContent(e.target.value)}
          className="min-h-11 w-full rounded-[8px] border border-[var(--altus-border)] px-3 py-2 text-sm font-normal"
        />
      </label>

      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--altus-text-secondary)]">
          Organic social
        </p>
        {rows.map((row: RhpTrackedSocialUrl) => {
          const platformMetrics = metrics.by_platform.find(
            (p) => p.platform === row.platform,
          );
          const caption = CAPTIONS[row.platform] ?? "";
          return (
            <TrackedLinkCard
              key={row.platform}
              id={row.platform}
              label={row.label}
              url={row.url}
              note={caption}
              metrics={platformMetrics}
              copied={copied}
              onCopyUrl={() => void copyText(`${row.platform}-url`, row.url)}
              onCopyNote={
                caption
                  ? () => void copyText(`${row.platform}-caption`, caption)
                  : undefined
              }
              noteActionLabel="Copy caption"
            />
          );
        })}
      </div>

      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--altus-text-secondary)]">
          Google organic (free)
        </p>
        <p className="text-sm text-[var(--altus-text-secondary)]">
          Organic and Ads use different <code>channel</code> +{" "}
          <code>utm_medium</code> values so reporting never merges them.
        </p>
        {googleRows
          .filter((row) => !row.paid)
          .map((row: RhpGoogleTrackedUrl) => {
            const platformMetrics = metrics.by_platform.find(
              (p) => p.platform === row.platform,
            );
            const note = GOOGLE_NOTES[row.platform] ?? "";
            return (
              <TrackedLinkCard
                key={row.platform}
                id={row.platform}
                label={row.label}
                url={row.url}
                note={note}
                metrics={platformMetrics}
                copied={copied}
                onCopyUrl={() => void copyText(`${row.platform}-url`, row.url)}
              />
            );
          })}
      </div>

      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--altus-text-secondary)]">
          Google Ads / paid (prepared · $0)
        </p>
        <p className="text-sm text-[var(--altus-text-secondary)]">
          Paid Google/YouTube links are prepared only. Do not spend without
          founder authorization (current budget $0).
        </p>
        {googleRows
          .filter((row) => row.paid)
          .map((row: RhpGoogleTrackedUrl) => {
            const platformMetrics = metrics.by_platform.find(
              (p) => p.platform === row.platform,
            );
            const note = GOOGLE_NOTES[row.platform] ?? "";
            return (
              <TrackedLinkCard
                key={row.platform}
                id={row.platform}
                label={`${row.label} · paid ready ($0)`}
                url={row.url}
                note={note}
                metrics={platformMetrics}
                copied={copied}
                onCopyUrl={() => void copyText(`${row.platform}-url`, row.url)}
              />
            );
          })}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <PeriodTable
          title="Daily"
          rows={metrics.daily.map((r) => [r.day, r.leads, r.appointments])}
        />
        <PeriodTable
          title="Weekly"
          rows={metrics.weekly.map((r) => [r.week, r.leads, r.appointments])}
        />
        <PeriodTable
          title="Monthly"
          rows={metrics.monthly.map((r) => [r.month, r.leads, r.appointments])}
        />
      </div>

      {!launchOpen ? (
        <p className="text-sm text-amber-800">
          Public intake is closed. Links will show Coming soon until launch is open
          and the RHP campaign is published.
        </p>
      ) : null}
    </div>
  );
}

function TrackedLinkCard({
  id,
  label,
  url,
  note,
  metrics,
  copied,
  onCopyUrl,
  onCopyNote,
  noteActionLabel = "Copy note",
}: {
  id: string;
  label: string;
  url: string;
  note: string;
  metrics?: {
    leads: number;
    qualified: number;
    appointments: number;
    converted: number;
    conversion_rate: number;
  };
  copied: string | null;
  onCopyUrl: () => void;
  onCopyNote?: () => void;
  noteActionLabel?: string;
}) {
  return (
    <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-[var(--altus-text)]">{label}</p>
          <p className="mt-1 break-all font-mono text-xs text-[var(--altus-text-secondary)]">
            {url}
          </p>
          {note ? (
            <p className="mt-3 text-sm text-[var(--altus-text)]">{note}</p>
          ) : null}
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-[var(--altus-text-secondary)]">
            <span>Leads {metrics?.leads ?? 0}</span>
            <span>Qualified {metrics?.qualified ?? 0}</span>
            <span>Appts {metrics?.appointments ?? 0}</span>
            <span>Converted {metrics?.converted ?? 0}</span>
            <span>Conv {pct(metrics?.conversion_rate ?? 0)}</span>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onCopyUrl}
            className="min-h-11 rounded-md bg-[var(--altus-primary,#0B3D2E)] px-4 py-2 text-sm font-semibold text-white"
          >
            {copied === `${id}-url` ? "Copied" : "Copy URL"}
          </button>
          {onCopyNote ? (
            <button
              type="button"
              onClick={onCopyNote}
              className="min-h-11 rounded-md border border-[var(--altus-border)] px-4 py-2 text-sm font-semibold text-[var(--altus-text)]"
            >
              {copied === `${id}-caption` ? "Copied" : noteActionLabel}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function PeriodTable({
  title,
  rows,
}: {
  title: string;
  rows: Array<[string, number, number]>;
}) {
  return (
    <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4">
      <p className="text-sm font-bold text-[var(--altus-text)]">{title}</p>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
          No genuine leads yet.
        </p>
      ) : (
        <ul className="mt-3 space-y-1 text-sm text-[var(--altus-text-secondary)]">
          {rows.slice(0, 8).map(([k, leads, appts]) => (
            <li key={k} className="flex justify-between gap-3">
              <span>{k}</span>
              <span>
                {leads} leads · {appts} appts
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
