"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Connection = {
  id: string;
  provider: string;
  label: string;
  status: string;
  accountEmail: string | null;
  writeCalendarId: string | null;
  writeCalendarDisplayName: string | null;
  conflictCalendars: Array<{ id: string; displayName: string }>;
  discoveredCalendars: Array<{ id: string; displayName: string }>;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
  lastSyncError: string | null;
  lastHealthCheckAt: string | null;
  healthOk: boolean | null;
  hasCredentials: boolean;
};

type ProviderMeta = {
  id: string;
  label: string;
  available: boolean;
  status?: string;
};

export function CalendarIntegrationsPanel() {
  const [connections, setConnections] = useState<Connection[]>([]);
  const [providers, setProviders] = useState<ProviderMeta[]>([]);
  const [email, setEmail] = useState("");
  const [appPassword, setAppPassword] = useState("");
  const [writeId, setWriteId] = useState("");
  const [conflictIds, setConflictIds] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const icloud = connections.find((c) => c.provider === "icloud");
  const native = connections.find((c) => c.provider === "native");

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/calendar/connections");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Unable to load connections");
      setConnections(json.connections ?? []);
      setProviders(json.providers ?? []);
      const ic = (json.connections as Connection[] | undefined)?.find(
        (c) => c.provider === "icloud",
      );
      if (ic) {
        setWriteId(ic.writeCalendarId ?? "");
        setConflictIds(ic.conflictCalendars.map((c) => c.id));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function post(action: string, body: Record<string, unknown> = {}) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/calendar/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...body }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Action failed");
      setMessage(
        action === "connect_icloud"
          ? "iCloud connected. Select calendars below."
          : action === "sync"
            ? `Sync complete · ${json.busyCount ?? 0} busy blocks`
            : "Saved",
      );
      setAppPassword("");
      await load();
      return json;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/app/settings"
          className="text-sm font-semibold text-[var(--altus-blue)]"
        >
          ← Settings
        </Link>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[var(--altus-text)]">
          Calendar integrations
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[var(--altus-text-secondary)]">
          Connect calendars for conflict detection and consultation writes.
          Credentials are sealed server-side and never shown in the browser after
          submit. Google and Microsoft remain future integrations.
        </p>
      </div>

      {error ? (
        <p className="rounded-[10px] border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="rounded-[10px] border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          {message}
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {providers.map((p) => (
          <div
            key={p.id}
            className="rounded-[12px] border border-[var(--altus-border)] bg-white p-5 shadow-[var(--altus-shadow)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[var(--altus-text)]">
                {p.label}
              </h2>
              <span className="rounded-full bg-[var(--altus-soft)] px-2 py-0.5 text-xs font-semibold">
                {p.available
                  ? p.id === "native"
                    ? native?.status ?? "connected"
                    : p.id === "icloud"
                      ? icloud?.status ?? "disconnected"
                      : "available"
                  : "Coming later"}
              </span>
            </div>
            {!p.available ? (
              <p className="mt-3 text-sm text-[var(--altus-text-secondary)]">
                Not implemented in this release. Do not treat as connected.
              </p>
            ) : null}
            {p.id === "native" ? (
              <p className="mt-3 text-sm text-[var(--altus-text-secondary)]">
                Always available for ALTUS appointments and availability settings.
                No external credentials required.
              </p>
            ) : null}
          </div>
        ))}
      </div>

      <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-5 shadow-[var(--altus-shadow)]">
        <h2 className="text-lg font-bold text-[var(--altus-text)]">
          Apple iCloud Calendar
        </h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[var(--altus-text-secondary)]">
          <li>
            On appleid.apple.com → Sign-In and Security → App-Specific Passwords,
            generate a password for “ALTUS Calendar”.
          </li>
          <li>
            Use your Apple Account email and the app-specific password below —
            never your primary Apple Account password.
          </li>
          <li>
            After connect, select <strong>Highwater Capital Consultations</strong>{" "}
            as the write calendar (auto-selected when discovered), and choose
            calendars for conflict detection.
          </li>
          <li>Run Test connection, then Synchronize.</li>
        </ol>

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          <label className="block text-sm">
            Apple Account email
            <input
              type="email"
              autoComplete="username"
              className="mt-1 w-full rounded-[8px] border border-[var(--altus-border)] px-3 py-2"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={icloud?.accountEmail ?? "name@icloud.com"}
            />
          </label>
          <label className="block text-sm">
            App-specific password
            <input
              type="password"
              autoComplete="new-password"
              className="mt-1 w-full rounded-[8px] border border-[var(--altus-border)] px-3 py-2"
              value={appPassword}
              onChange={(e) => setAppPassword(e.target.value)}
              placeholder="xxxx-xxxx-xxxx-xxxx"
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || !email || !appPassword}
            onClick={() =>
              void post("connect_icloud", {
                appleAccountEmail: email,
                appSpecificPassword: appPassword,
              })
            }
            className="rounded-[10px] bg-[var(--altus-blue)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {icloud?.hasCredentials ? "Reconnect iCloud" : "Connect iCloud"}
          </button>
          {icloud ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void post("test", { connectionId: icloud.id })
                }
                className="rounded-[10px] border border-[var(--altus-border)] px-4 py-2 text-sm font-semibold"
              >
                Test connection
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void post("sync", { connectionId: icloud.id })}
                className="rounded-[10px] border border-[var(--altus-border)] px-4 py-2 text-sm font-semibold"
              >
                Synchronize
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void post("disconnect", { connectionId: icloud.id })
                }
                className="rounded-[10px] border border-red-200 px-4 py-2 text-sm font-semibold text-red-700"
              >
                Disconnect
              </button>
            </>
          ) : null}
        </div>

        {icloud ? (
          <div className="mt-6 space-y-3 border-t border-[var(--altus-border)] pt-4 text-sm">
            <p>
              Status: <strong>{icloud.status}</strong>
              {icloud.healthOk == null
                ? ""
                : icloud.healthOk
                  ? " · healthy"
                  : " · unhealthy"}
            </p>
            <p>
              Last sync: {icloud.lastSyncAt ? new Date(icloud.lastSyncAt).toLocaleString() : "—"}{" "}
              {icloud.lastSyncStatus ? `(${icloud.lastSyncStatus})` : ""}
            </p>
            {icloud.lastSyncError ? (
              <p className="text-red-700">Last error code: {icloud.lastSyncError}</p>
            ) : null}

            <label className="block">
              Write calendar (consultations)
              <select
                className="mt-1 w-full rounded-[8px] border border-[var(--altus-border)] px-3 py-2"
                value={writeId}
                onChange={(e) => setWriteId(e.target.value)}
              >
                <option value="">Select…</option>
                {icloud.discoveredCalendars.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.displayName}
                  </option>
                ))}
              </select>
            </label>

            <fieldset>
              <legend className="font-semibold">Conflict calendars</legend>
              <div className="mt-2 max-h-48 space-y-1 overflow-auto">
                {icloud.discoveredCalendars.map((c) => (
                  <label key={c.id} className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={conflictIds.includes(c.id)}
                      onChange={(e) => {
                        setConflictIds((prev) =>
                          e.target.checked
                            ? [...prev, c.id]
                            : prev.filter((id) => id !== c.id),
                        );
                      }}
                    />
                    {c.displayName}
                  </label>
                ))}
              </div>
            </fieldset>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void post("select_calendars", {
                  connectionId: icloud.id,
                  writeCalendarId: writeId || null,
                  conflictCalendarIds: conflictIds,
                })
              }
              className="rounded-[10px] bg-[var(--altus-blue)] px-4 py-2 text-sm font-semibold text-white"
            >
              Save calendar selection
            </button>
          </div>
        ) : null}
      </div>

      <p className="text-xs text-[var(--altus-text-secondary)]">
        Required env: <code>PROVIDER_CREDENTIAL_ENCRYPTION_KEY</code> (≥16 chars)
        for sealing iCloud app-specific passwords. Hard booking also requires{" "}
        <code>ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED</code> and org setting —
        both remain off by default.
      </p>
    </div>
  );
}
