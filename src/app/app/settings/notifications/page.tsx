"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";

type Preference = {
  id: string;
  recipient_email: string;
  recipient_name: string | null;
  enabled: boolean;
  notify_new_lead: boolean;
  notify_appointment_confirmed: boolean;
  notify_callback_requested: boolean;
  notify_assignment: boolean;
  notify_appointment_rescheduled: boolean;
  notify_appointment_cancelled: boolean;
  notify_appointment_reminder: boolean;
  is_broadcast_recipient: boolean;
};

type OutboxRow = {
  id: string;
  event_type: string;
  recipient_email: string;
  status: string;
  provider_message_id: string | null;
  last_error: string | null;
  created_at: string;
  sent_at: string | null;
  subject: string;
  lead_id: string | null;
};

type ProviderInfo = {
  name: string;
  configured: boolean;
  enabled: boolean;
  from: string;
  freeTier?: string;
};

export default function AgentNotificationsSettingsPage() {
  const [preferences, setPreferences] = useState<Preference[]>([]);
  const [outbox, setOutbox] = useState<OutboxRow[]>([]);
  const [provider, setProvider] = useState<ProviderInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function load() {
    fetch("/api/workspace/agent-notifications", { cache: "no-store" })
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || "Unable to load");
        setPreferences(json.preferences ?? []);
        setOutbox(json.outbox ?? []);
        setProvider(json.provider ?? null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Load failed"));
  }

  useEffect(() => {
    load();
  }, []);

  function patchPref(id: string, patch: Partial<Preference>) {
    startTransition(() => {
      void fetch("/api/workspace/agent-notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      }).then(() => load());
    });
  }

  function sendTest() {
    setTestResult(null);
    startTransition(() => {
      void fetch("/api/ops/agent-email-test", { method: "POST" })
        .then(async (r) => {
          const json = await r.json();
          if (!r.ok) throw new Error(json.error || "Test failed");
          setTestResult(
            JSON.stringify(
              {
                providerAccepted: json.providerAccepted,
                deliveryVerified: json.deliveryVerified,
                rows: json.rows,
                note: json.note,
              },
              null,
              2,
            ),
          );
          load();
        })
        .catch((e) =>
          setTestResult(e instanceof Error ? e.message : "Test failed"),
        );
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm text-[var(--ink-muted)]">
          <Link href="/app/settings" className="font-semibold text-[var(--accent)]">
            Settings
          </Link>{" "}
          / Agent email notifications
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--ink)]">
          Agent email notifications
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--ink-muted)]">
          Highwater Retirement Opportunity alerts for authorized agents. Customer
          contact details stay inside ALTUS — emails include internal lead
          references only.
        </p>
      </div>

      {error ? (
        <p className="text-sm font-semibold text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <section className="rounded-[12px] border border-[var(--line)] bg-white p-5">
        <h2 className="text-lg font-bold text-[var(--ink)]">Provider</h2>
        <dl className="mt-3 grid gap-2 text-sm text-[var(--ink)] sm:grid-cols-2">
          <div>
            <dt className="text-[var(--ink-muted)]">Service</dt>
            <dd className="font-semibold">{provider?.name ?? "resend"}</dd>
          </div>
          <div>
            <dt className="text-[var(--ink-muted)]">Sender</dt>
            <dd className="font-semibold">
              Highwater Capital | ALTUS &lt;{provider?.from ?? "notifications@highwaterctl.com"}&gt;
            </dd>
          </div>
          <div>
            <dt className="text-[var(--ink-muted)]">API key configured</dt>
            <dd className="font-semibold">
              {provider?.configured ? "Yes" : "No — add RESEND_API_KEY"}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--ink-muted)]">Live sends enabled</dt>
            <dd className="font-semibold">
              {provider?.enabled
                ? "Yes (AGENT_EMAIL_NOTIFICATIONS_ENABLED)"
                : "No — gated until delivery verified"}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-[var(--ink-muted)]">Free tier</dt>
            <dd className="font-semibold">
              {provider?.freeTier ?? "3,000 emails/month · 100/day"}
            </dd>
          </div>
        </dl>
        <button
          type="button"
          disabled={pending}
          onClick={sendTest}
          className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[var(--accent)] px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          Send labeled test to Norge + Alex
        </button>
        {testResult ? (
          <pre className="mt-3 overflow-x-auto rounded-lg bg-[var(--bg)] p-3 text-xs text-[var(--ink)]">
            {testResult}
          </pre>
        ) : null}
      </section>

      <section className="rounded-[12px] border border-[var(--line)] bg-white p-5">
        <h2 className="text-lg font-bold text-[var(--ink)]">Recipients</h2>
        <div className="mt-4 space-y-4">
          {preferences.map((pref) => (
            <div
              key={pref.id}
              className="rounded-xl border border-[var(--line)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-[var(--ink)]">
                    {pref.recipient_name ?? "Agent"} · {pref.recipient_email}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Highwater Retirement Opportunity only
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={pref.enabled}
                    onChange={(e) =>
                      patchPref(pref.id, { enabled: e.target.checked })
                    }
                  />
                  Enabled
                </label>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {(
                  [
                    ["notify_new_lead", "New leads"],
                    ["notify_appointment_confirmed", "Confirmed appointments"],
                    ["notify_callback_requested", "Callbacks"],
                    ["notify_assignment", "Assignments"],
                    ["notify_appointment_rescheduled", "Reschedules"],
                    ["notify_appointment_cancelled", "Cancellations"],
                    ["notify_appointment_reminder", "Reminders"],
                    ["is_broadcast_recipient", "Broadcast recipient"],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="inline-flex items-center gap-2 text-sm text-[var(--ink)]"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(pref[key])}
                      onChange={(e) =>
                        patchPref(pref.id, { [key]: e.target.checked })
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>
          ))}
          {!preferences.length ? (
            <p className="text-sm text-[var(--ink-muted)]">
              No recipients loaded yet.
            </p>
          ) : null}
        </div>
      </section>

      <section className="rounded-[12px] border border-[var(--line)] bg-white p-5">
        <h2 className="text-lg font-bold text-[var(--ink)]">Delivery log</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--line)] text-[var(--ink-muted)]">
                <th className="py-2 pr-3 font-semibold">When</th>
                <th className="py-2 pr-3 font-semibold">Event</th>
                <th className="py-2 pr-3 font-semibold">Recipient</th>
                <th className="py-2 pr-3 font-semibold">Status</th>
                <th className="py-2 font-semibold">Provider id</th>
              </tr>
            </thead>
            <tbody>
              {outbox.map((row) => (
                <tr key={row.id} className="border-b border-[var(--line)]/70">
                  <td className="py-2 pr-3 whitespace-nowrap">
                    {new Date(row.created_at).toLocaleString()}
                  </td>
                  <td className="py-2 pr-3">{row.event_type}</td>
                  <td className="py-2 pr-3">{row.recipient_email}</td>
                  <td className="py-2 pr-3 font-semibold">{row.status}</td>
                  <td className="py-2 font-mono text-xs">
                    {row.provider_message_id ?? row.last_error ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!outbox.length ? (
            <p className="mt-3 text-sm text-[var(--ink-muted)]">
              No notification attempts yet.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
