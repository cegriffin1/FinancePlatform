"use client";

import { useEffect, useState } from "react";
import {
  PRIVACY_REQUEST_STATUSES,
  privacyRequestTypeLabel,
  type PrivacyRequestStatus,
  type PrivacyRequestType,
} from "@/domain/privacy/privacyRequest";

type OperatorRequest = {
  id: string;
  publicReference: string;
  requestType: PrivacyRequestType;
  status: PrivacyRequestStatus;
  createdAt: string;
  updatedAt: string;
  requesterEmail: string;
  requesterName: string;
  requesterPhone: string | null;
  statusNote: string | null;
  assignedProfileId: string | null;
  details: string;
  audit: Array<{
    at: string;
    actor: string;
    from_status: PrivacyRequestStatus | null;
    to_status: PrivacyRequestStatus;
    note: string | null;
  }>;
};

const STATUS_FILTERS: Array<PrivacyRequestStatus | "all"> = [
  "all",
  ...PRIVACY_REQUEST_STATUSES,
];

export default function PrivacyRequestsOperatorPage() {
  const [requests, setRequests] = useState<OperatorRequest[]>([]);
  const [statusFilter, setStatusFilter] = useState<
    PrivacyRequestStatus | "all"
  >("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<OperatorRequest | null>(null);
  const [note, setNote] = useState("");
  const [nextStatus, setNextStatus] = useState<PrivacyRequestStatus>("in_review");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadQueue() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/privacy-requests");
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to load privacy requests");
        setRequests([]);
        return;
      }
      setRequests(json.requests ?? []);
    } catch {
      setError("Unable to load privacy requests");
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }

  async function loadDetail(id: string) {
    setSelectedId(id);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch(`/api/privacy-requests?id=${encodeURIComponent(id)}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to load request");
        setDetail(null);
        return;
      }
      setDetail(json.request ?? null);
      if (json.request?.status) {
        setNextStatus(json.request.status);
      }
    } catch {
      setError("Unable to load request");
      setDetail(null);
    }
  }

  useEffect(() => {
    void loadQueue();
  }, []);

  async function saveStatus(assignToSelf = false) {
    if (!detail) return;
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      const res = await fetch("/api/privacy-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: detail.id,
          status: nextStatus,
          note: note.trim() || null,
          assignToSelf,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Update failed");
        return;
      }
      setNotice(
        json.notice ??
          `Status updated to ${json.status}. Deletion completion never erases customer records automatically.`,
      );
      setNote("");
      await loadQueue();
      await loadDetail(detail.id);
    } catch {
      setError("Update failed");
    } finally {
      setSaving(false);
    }
  }

  const filtered =
    statusFilter === "all"
      ? requests
      : requests.filter((r) => r.status === statusFilter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Privacy Requests</h1>
        <p className="mt-1 max-w-2xl text-sm text-[var(--altus-text-secondary)]">
          Internal queue for Highwater privacy intake. Status changes are audited.
          Completing a deletion request records operational handling only — it does
          not erase production customer records or promise a legal SLA.
        </p>
      </div>

      {error ? (
        <p
          className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-[10px] border border-[var(--altus-border)] bg-white px-4 py-3 text-sm text-[var(--altus-text)]">
          {notice}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${
              statusFilter === status
                ? "border-[var(--altus-blue)] bg-[var(--altus-blue)] text-white"
                : "border-[var(--altus-border)] bg-white text-[var(--altus-text)]"
            }`}
          >
            {status === "all" ? "All" : status.replaceAll("_", " ")}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section className="space-y-3">
          <h2 className="text-sm font-bold tracking-[0.12em] text-[var(--altus-blue)]">
            QUEUE ({filtered.length})
          </h2>
          {loading ? (
            <p className="text-sm text-[var(--altus-text-secondary)]">Loading…</p>
          ) : filtered.length === 0 ? (
            <p className="rounded-[10px] border border-dashed border-[var(--altus-border)] bg-white p-4 text-sm text-[var(--altus-text-secondary)]">
              No privacy requests in this filter.
            </p>
          ) : (
            filtered.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() => void loadDetail(row.id)}
                className={`w-full rounded-[12px] border bg-white p-4 text-left shadow-[var(--altus-shadow)] ${
                  selectedId === row.id
                    ? "border-[var(--altus-blue)]"
                    : "border-[var(--altus-border)]"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wide text-[var(--altus-text-secondary)]">
                      {privacyRequestTypeLabel(row.requestType)} · {row.status}
                    </div>
                    <div className="mt-1 font-semibold text-[var(--altus-text)]">
                      {row.publicReference}
                    </div>
                    <p className="mt-1 text-xs text-[var(--altus-text-secondary)]">
                      {row.requesterName} · submitted{" "}
                      {new Date(row.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              </button>
            ))
          )}
        </section>

        <section className="space-y-4">
          <h2 className="text-sm font-bold tracking-[0.12em] text-[var(--altus-blue)]">
            DETAIL
          </h2>
          {!detail ? (
            <p className="rounded-[10px] border border-dashed border-[var(--altus-border)] bg-white p-4 text-sm text-[var(--altus-text-secondary)]">
              Select a request to review details, notes, and audit history.
            </p>
          ) : (
            <article className="space-y-4 rounded-[12px] border border-[var(--altus-border)] bg-white p-5 shadow-[var(--altus-shadow)]">
              <div>
                <div className="text-[10px] font-bold uppercase text-[var(--altus-text-secondary)]">
                  {privacyRequestTypeLabel(detail.requestType)}
                </div>
                <h3 className="text-xl font-bold">{detail.publicReference}</h3>
                <p className="mt-1 text-sm text-[var(--altus-text-secondary)]">
                  Status: {detail.status}
                  {detail.assignedProfileId
                    ? ` · assigned ${detail.assignedProfileId.slice(0, 8)}…`
                    : ""}
                </p>
              </div>

              <dl className="grid gap-2 text-sm">
                <div>
                  <dt className="text-xs font-semibold uppercase text-[var(--altus-text-secondary)]">
                    Requester
                  </dt>
                  <dd>
                    {detail.requesterName} · {detail.requesterEmail}
                    {detail.requesterPhone ? ` · ${detail.requesterPhone}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase text-[var(--altus-text-secondary)]">
                    Details
                  </dt>
                  <dd className="whitespace-pre-wrap">{detail.details}</dd>
                </div>
                {detail.statusNote ? (
                  <div>
                    <dt className="text-xs font-semibold uppercase text-[var(--altus-text-secondary)]">
                      Internal note
                    </dt>
                    <dd className="whitespace-pre-wrap">{detail.statusNote}</dd>
                  </div>
                ) : null}
              </dl>

              <div className="space-y-2 border-t border-[var(--altus-border)] pt-4">
                <label className="block text-xs font-semibold uppercase text-[var(--altus-text-secondary)]">
                  Status
                  <select
                    className="mt-1 w-full rounded-md border border-[var(--altus-border)] bg-white px-3 py-2 text-sm font-normal normal-case text-[var(--altus-text)]"
                    value={nextStatus}
                    onChange={(e) =>
                      setNextStatus(e.target.value as PrivacyRequestStatus)
                    }
                  >
                    {PRIVACY_REQUEST_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-semibold uppercase text-[var(--altus-text-secondary)]">
                  Internal note
                  <textarea
                    className="mt-1 min-h-[88px] w-full rounded-md border border-[var(--altus-border)] bg-white px-3 py-2 text-sm font-normal normal-case text-[var(--altus-text)]"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={2000}
                    placeholder="Verification steps, identity checks, or next actions (internal only)"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveStatus(false)}
                    className="rounded-md bg-[var(--altus-blue)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {saving ? "Saving…" : "Update status"}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void saveStatus(true)}
                    className="rounded-md border border-[var(--altus-border)] px-3 py-2 text-xs font-semibold disabled:opacity-60"
                  >
                    Assign to me + update
                  </button>
                </div>
                <p className="text-xs text-[var(--altus-text-secondary)]">
                  No automated fulfillment. Do not promise response SLAs beyond
                  approved legal policy.
                </p>
              </div>

              <div className="border-t border-[var(--altus-border)] pt-4">
                <h4 className="text-xs font-bold uppercase tracking-wide text-[var(--altus-text-secondary)]">
                  Audit history
                </h4>
                <ul className="mt-2 space-y-2">
                  {detail.audit.map((event, index) => (
                    <li
                      key={`${event.at}-${index}`}
                      className="rounded-md border border-[var(--altus-border)] px-3 py-2 text-xs"
                    >
                      <div className="font-semibold">
                        {event.from_status ?? "—"} → {event.to_status}
                      </div>
                      <div className="text-[var(--altus-text-secondary)]">
                        {new Date(event.at).toLocaleString()} · {event.actor}
                      </div>
                      {event.note ? (
                        <p className="mt-1 whitespace-pre-wrap">{event.note}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          )}
        </section>
      </div>
    </div>
  );
}
