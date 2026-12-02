"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatAmPmFromIso } from "@/lib/datetime/formatAmPm";

const ET = "America/New_York";

function formatApptWhen(iso: string) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      hour12: true,
      timeZone: ET,
    }).format(new Date(iso));
  } catch {
    return formatAmPmFromIso(iso, ET);
  }
}

type Appointment = {
  id: string;
  leadId: string;
  leadName?: string | null;
  scheduledAt: string;
  status: string;
  agentName: string;
  isPreferenceOnly: boolean;
  syncStatus?: string | null;
  timeZone?: string | null;
  durationMinutes?: number | null;
};

type Settings = {
  timeZone: string;
  defaultDurationMinutes: number;
  bufferMinutes: number;
  minNoticeMinutes: number;
  maxAdvanceDays: number;
  holidayDates: string[];
  hardBookingEnabled: boolean;
  availabilityPublished: boolean;
  workingHours: Record<string, Array<{ start: string; end: string }>>;
};

type ViewMode = "month" | "week" | "day" | "list";

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

export function CalendarWorkspace() {
  const [view, setView] = useState<ViewMode>("week");
  const [cursor, setCursor] = useState(() => startOfDay(new Date()));
  const [statusFilter, setStatusFilter] = useState("all");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [blocks, setBlocks] = useState<
    Array<{ id: string; startsAt: string; endsAt: string; kind: string; label?: string | null }>
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [blockForm, setBlockForm] = useState({
    startsAt: "",
    endsAt: "",
    kind: "manual",
    label: "",
  });
  const [apptForm, setApptForm] = useState({
    leadId: "",
    startsAt: "",
    durationMinutes: 30 as 30 | 60,
    confirm: true,
  });
  const [rescheduleForm, setRescheduleForm] = useState({
    appointmentId: "",
    leadId: "",
    startsAt: "",
  });

  const range = useMemo(() => {
    if (view === "day") {
      return { from: cursor, to: addDays(cursor, 1) };
    }
    if (view === "week") {
      const day = cursor.getDay();
      const from = addDays(cursor, -((day + 6) % 7));
      return { from, to: addDays(from, 7) };
    }
    if (view === "month") {
      const from = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
      const to = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
      return { from, to };
    }
    return { from: addDays(cursor, -7), to: addDays(cursor, 60) };
  }, [view, cursor]);

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        from: range.from.toISOString(),
        to: range.to.toISOString(),
      });
      if (statusFilter !== "all") qs.set("status", statusFilter);
      const [apptRes, settingsRes, blocksRes] = await Promise.all([
        fetch(`/api/calendar/appointments?${qs}`),
        fetch("/api/calendar/settings"),
        fetch(
          `/api/calendar/blocks?from=${encodeURIComponent(range.from.toISOString())}&to=${encodeURIComponent(range.to.toISOString())}`,
        ),
      ]);
      const apptJson = await apptRes.json();
      const settingsJson = await settingsRes.json();
      const blocksJson = await blocksRes.json();
      if (!apptRes.ok) throw new Error(apptJson.error ?? "Unable to load appointments");
      if (!settingsRes.ok) throw new Error(settingsJson.error ?? "Unable to load settings");
      setAppointments(apptJson.appointments ?? []);
      setSettings(settingsJson.settings ?? null);
      setBlocks(blocksJson.blocks ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Load failed");
    } finally {
      setBusy(false);
    }
  }, [range.from, range.to, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveSettings(patch: Partial<Settings>) {
    if (!settings) return;
    setBusy(true);
    try {
      const res = await fetch("/api/calendar/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...settings, ...patch }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Save failed");
      setSettings(json.settings);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function addBlock() {
    if (!blockForm.startsAt || !blockForm.endsAt) return;
    setBusy(true);
    try {
      const res = await fetch("/api/calendar/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startsAt: new Date(blockForm.startsAt).toISOString(),
          endsAt: new Date(blockForm.endsAt).toISOString(),
          kind: blockForm.kind,
          label: blockForm.label || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Block create failed");
      setBlockForm({ startsAt: "", endsAt: "", kind: "manual", label: "" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Block create failed");
    } finally {
      setBusy(false);
    }
  }

  async function createAppointment() {
    if (!apptForm.leadId || !apptForm.startsAt) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/calendar/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          leadId: apptForm.leadId.trim(),
          startsAtIso: new Date(apptForm.startsAt).toISOString(),
          durationMinutes: apptForm.durationMinutes,
          confirm: apptForm.confirm,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Create failed");
      setApptForm({
        leadId: "",
        startsAt: "",
        durationMinutes: 30,
        confirm: true,
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  async function cancelAppointment(a: Appointment) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/calendar/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "cancel",
          appointmentId: a.id,
          leadId: a.leadId,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Cancel failed");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Cancel failed");
    } finally {
      setBusy(false);
    }
  }

  async function rescheduleAppointment() {
    if (
      !rescheduleForm.appointmentId ||
      !rescheduleForm.leadId ||
      !rescheduleForm.startsAt
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/calendar/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reschedule",
          appointmentId: rescheduleForm.appointmentId,
          leadId: rescheduleForm.leadId,
          startsAtIso: new Date(rescheduleForm.startsAt).toISOString(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Reschedule failed");
      setRescheduleForm({ appointmentId: "", leadId: "", startsAt: "" });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reschedule failed");
    } finally {
      setBusy(false);
    }
  }

  const upcoming = appointments
    .filter((a) => Date.parse(a.scheduledAt) >= Date.now() && a.status !== "cancelled")
    .slice(0, 8);

  const pending = appointments.filter((a) => a.status === "requested");
  const confirmed = appointments.filter((a) => a.status === "confirmed");
  const cancelled = appointments.filter((a) => a.status === "cancelled");

  const daysInView: Date[] = [];
  if (view === "month") {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const startPad = (first.getDay() + 6) % 7;
    const gridStart = addDays(first, -startPad);
    for (let i = 0; i < 42; i++) daysInView.push(addDays(gridStart, i));
  } else if (view === "week") {
    const day = cursor.getDay();
    const from = addDays(cursor, -((day + 6) % 7));
    for (let i = 0; i < 7; i++) daysInView.push(addDays(from, i));
  } else if (view === "day") {
    daysInView.push(cursor);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[var(--altus-text)]">
            Calendar
          </h1>
          <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
            Native ALTUS scheduling — appointments, availability, and pending
            requests. Times display in Eastern Time (ET). Highwater business
            hours default to 9:00 AM–5:00 PM ET.{" "}
            <Link
              href="/app/settings/integrations/calendar"
              className="font-semibold text-[var(--altus-blue)] underline"
            >
              Calendar integrations
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["month", "week", "day", "list"] as ViewMode[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={`rounded-[10px] px-3 py-1.5 text-sm font-semibold capitalize ${
                view === v
                  ? "bg-[var(--altus-blue)] text-white"
                  : "border border-[var(--altus-border)] bg-white text-[var(--altus-text)]"
              }`}
            >
              {v}
            </button>
          ))}
        </div>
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

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)] lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="rounded-[8px] border border-[var(--altus-border)] px-2 py-1 text-sm"
                onClick={() =>
                  setCursor(
                    view === "month"
                      ? new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1)
                      : addDays(cursor, view === "day" ? -1 : -7),
                  )
                }
              >
                ←
              </button>
              <button
                type="button"
                className="rounded-[8px] border border-[var(--altus-border)] px-2 py-1 text-sm"
                onClick={() => setCursor(startOfDay(new Date()))}
              >
                Today
              </button>
              <button
                type="button"
                className="rounded-[8px] border border-[var(--altus-border)] px-2 py-1 text-sm"
                onClick={() =>
                  setCursor(
                    view === "month"
                      ? new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
                      : addDays(cursor, view === "day" ? 1 : 7),
                  )
                }
              >
                →
              </button>
              <p className="ml-2 text-sm font-semibold text-[var(--altus-text)]">
                {cursor.toLocaleDateString(undefined, {
                  month: "long",
                  year: "numeric",
                  ...(view === "day" ? { day: "numeric" } : {}),
                })}
              </p>
            </div>
            <select
              className="rounded-[8px] border border-[var(--altus-border)] px-2 py-1 text-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="requested">Pending requests</option>
              <option value="confirmed">Confirmed</option>
              <option value="scheduled">Scheduled</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          {view === "list" ? (
            <ul className="divide-y divide-[var(--altus-border)]">
              {appointments.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--altus-text)]">
                      {a.leadName || "Lead"} · {a.status}
                      {a.isPreferenceOnly ? " (preference)" : ""}
                    </p>
                    <p className="text-xs text-[var(--altus-text-secondary)]">
                      {formatApptWhen(a.scheduledAt)} ET · {a.agentName}
                      {a.syncStatus ? ` · sync ${a.syncStatus}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      href={`/app/leads/${a.leadId}`}
                      className="text-sm font-semibold text-[var(--altus-blue)]"
                    >
                      Open lead
                    </Link>
                    {a.status !== "cancelled" ? (
                      <button
                        type="button"
                        className="text-sm font-semibold text-red-700"
                        onClick={() => void cancelAppointment(a)}
                      >
                        Cancel
                      </button>
                    ) : null}
                    {a.status !== "cancelled" ? (
                      <button
                        type="button"
                        className="text-sm font-semibold text-[var(--altus-text)]"
                        onClick={() =>
                          setRescheduleForm({
                            appointmentId: a.id,
                            leadId: a.leadId,
                            startsAt: "",
                          })
                        }
                      >
                        Reschedule
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
              {!appointments.length ? (
                <li className="py-8 text-center text-sm text-[var(--altus-text-secondary)]">
                  {busy ? "Loading…" : "No appointments in this range."}
                </li>
              ) : null}
            </ul>
          ) : view === "month" ? (
            <div className="grid grid-cols-7 gap-1">
              {daysInView.map((day) => {
                const key = ymd(day);
                const dayAppts = appointments.filter(
                  (a) => ymd(new Date(a.scheduledAt)) === key,
                );
                const inMonth = day.getMonth() === cursor.getMonth();
                return (
                  <div
                    key={key}
                    className={`min-h-[88px] rounded-[8px] border border-[var(--altus-border)] p-2 ${
                      inMonth ? "bg-white" : "bg-[var(--altus-soft)] opacity-60"
                    }`}
                  >
                    <p className="text-xs font-bold text-[var(--altus-text)]">
                      {day.getDate()}
                    </p>
                    <ul className="mt-1 space-y-1">
                      {dayAppts.slice(0, 3).map((a) => (
                        <li key={a.id}>
                          <Link
                            href={`/app/leads/${a.leadId}`}
                            className="block truncate rounded bg-[var(--altus-soft)] px-1 py-0.5 text-[10px] font-semibold text-[var(--altus-text)]"
                          >
                            {formatAmPmFromIso(a.scheduledAt, ET)}{" "}
                            {a.leadName || a.status}
                          </Link>
                        </li>
                      ))}
                      {dayAppts.length > 3 ? (
                        <li className="text-[10px] text-[var(--altus-text-secondary)]">
                          +{dayAppts.length - 3} more
                        </li>
                      ) : null}
                    </ul>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <p className="mb-2 text-xs text-[var(--altus-text-secondary)]">
                Showing 9:00 AM–5:00 PM ET. Appointments outside this window
                remain in List view.
              </p>
              <div
                className={`grid min-w-[640px] gap-1 ${
                  view === "week" ? "grid-cols-[72px_repeat(7,minmax(0,1fr))]" : "grid-cols-[72px_minmax(0,1fr)]"
                }`}
              >
                <div />
                {daysInView.map((day) => (
                  <div
                    key={`head-${ymd(day)}`}
                    className="rounded-[8px] bg-[var(--altus-soft)] px-2 py-1 text-center text-xs font-bold text-[var(--altus-text)]"
                  >
                    {day.toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </div>
                ))}
                {Array.from({ length: 9 }, (_, i) => 9 + i).map((hour) => (
                  <div key={`row-${hour}`} className="contents">
                    <div className="flex items-start justify-end pr-2 pt-1 text-[11px] font-semibold text-[var(--altus-text-secondary)]">
                      {formatAmPmFromIso(
                        // Fixed reference date; only hour label matters.
                        `2026-01-01T${String(hour).padStart(2, "0")}:00:00-05:00`,
                        ET,
                      )}
                    </div>
                    {daysInView.map((day) => {
                      const key = ymd(day);
                      const hourAppts = appointments.filter((a) => {
                        if (ymd(new Date(a.scheduledAt)) !== key) return false;
                        const etHour = Number(
                          new Intl.DateTimeFormat("en-US", {
                            hour: "numeric",
                            hour12: false,
                            timeZone: ET,
                          }).format(new Date(a.scheduledAt)),
                        );
                        return etHour === hour;
                      });
                      return (
                        <div
                          key={`${key}-${hour}`}
                          className="min-h-[44px] rounded-[8px] border border-[var(--altus-border)] bg-white p-1"
                        >
                          {hourAppts.map((a) => (
                            <Link
                              key={a.id}
                              href={`/app/leads/${a.leadId}`}
                              className="mb-1 block truncate rounded bg-[var(--altus-soft)] px-1 py-0.5 text-[10px] font-semibold text-[var(--altus-text)]"
                            >
                              {formatAmPmFromIso(a.scheduledAt, ET)}{" "}
                              {a.leadName || a.status}
                            </Link>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]">
            <h2 className="text-sm font-bold text-[var(--altus-text)]">Upcoming</h2>
            <ul className="mt-2 space-y-2">
              {upcoming.map((a) => (
                <li key={a.id} className="text-xs text-[var(--altus-text-secondary)]">
                  <Link href={`/app/leads/${a.leadId}`} className="font-semibold text-[var(--altus-blue)]">
                    {a.leadName || "Lead"}
                  </Link>{" "}
                  · {formatApptWhen(a.scheduledAt)} ET
                </li>
              ))}
              {!upcoming.length ? (
                <li className="text-xs text-[var(--altus-text-secondary)]">None upcoming</li>
              ) : null}
            </ul>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <p>Pending: <strong>{pending.length}</strong></p>
              <p>Confirmed: <strong>{confirmed.length}</strong></p>
              <p>Cancelled: <strong>{cancelled.length}</strong></p>
              <p>Blocks: <strong>{blocks.length}</strong></p>
            </div>
          </div>

          {settings ? (
            <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]">
              <h2 className="text-sm font-bold text-[var(--altus-text)]">
                Availability settings
              </h2>
              <div className="mt-3 space-y-2 text-sm">
                <label className="block">
                  Time zone
                  <input
                    className="mt-1 w-full rounded-[8px] border border-[var(--altus-border)] px-2 py-1"
                    value={settings.timeZone}
                    onChange={(e) =>
                      setSettings({ ...settings, timeZone: e.target.value })
                    }
                    onBlur={() => saveSettings({ timeZone: settings.timeZone })}
                  />
                </label>
                <label className="block">
                  Default duration (min)
                  <select
                    className="mt-1 w-full rounded-[8px] border border-[var(--altus-border)] px-2 py-1"
                    value={settings.defaultDurationMinutes}
                    onChange={(e) => {
                      const v = Number(e.target.value) === 60 ? 60 : 30;
                      setSettings({ ...settings, defaultDurationMinutes: v });
                      void saveSettings({ defaultDurationMinutes: v });
                    }}
                  >
                    <option value={30}>30</option>
                    <option value={60}>60</option>
                  </select>
                </label>
                <label className="block">
                  Buffer (min)
                  <input
                    type="number"
                    min={0}
                    max={120}
                    className="mt-1 w-full rounded-[8px] border border-[var(--altus-border)] px-2 py-1"
                    value={settings.bufferMinutes}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        bufferMinutes: Number(e.target.value),
                      })
                    }
                    onBlur={() =>
                      saveSettings({ bufferMinutes: settings.bufferMinutes })
                    }
                  />
                </label>
                <label className="block">
                  Min notice (min)
                  <input
                    type="number"
                    min={0}
                    className="mt-1 w-full rounded-[8px] border border-[var(--altus-border)] px-2 py-1"
                    value={settings.minNoticeMinutes}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        minNoticeMinutes: Number(e.target.value),
                      })
                    }
                    onBlur={() =>
                      saveSettings({
                        minNoticeMinutes: settings.minNoticeMinutes,
                      })
                    }
                  />
                </label>
                <label className="block">
                  Max advance (days)
                  <input
                    type="number"
                    min={1}
                    max={90}
                    className="mt-1 w-full rounded-[8px] border border-[var(--altus-border)] px-2 py-1"
                    value={settings.maxAdvanceDays}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        maxAdvanceDays: Number(e.target.value),
                      })
                    }
                    onBlur={() =>
                      saveSettings({ maxAdvanceDays: settings.maxAdvanceDays })
                    }
                  />
                </label>
                <p className="text-xs text-[var(--altus-text-secondary)]">
                  Defaults: Mon–Fri 9:00–17:00 ET · 30 min · 15 min buffer · 2h
                  notice · 30-day window. Public publish is separate.
                </p>
                <button
                  type="button"
                  className="rounded-[8px] border border-[var(--altus-border)] px-3 py-1.5 text-xs font-semibold"
                  onClick={() => {
                    void (async () => {
                      setError(null);
                      setMessage(null);
                      const res = await fetch("/api/calendar/consultation-agents", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "confirm_availability",
                          displayName: "Consultation agent",
                        }),
                      });
                      const json = await res.json().catch(() => ({}));
                      if (!res.ok) {
                        setError(
                          typeof json.error === "string"
                            ? json.error
                            : "Unable to confirm availability",
                        );
                        return;
                      }
                      setMessage(
                        "Your consultation availability is confirmed for Highwater appointment assignment.",
                      );
                    })();
                  }}
                >
                  Confirm I accept Highwater consultations
                </button>
                <p className="text-xs text-[var(--altus-text-secondary)]">
                  Public availability published:{" "}
                  <strong>
                    {settings.availabilityPublished ? "yes" : "no"}
                  </strong>
                  . Unpublished hours are editable here but not shown as genuine
                  public slots.
                </p>
                <button
                  type="button"
                  className="rounded-[8px] border border-[var(--altus-border)] px-3 py-1.5 text-xs font-semibold"
                  onClick={() =>
                    saveSettings({
                      availabilityPublished: !settings.availabilityPublished,
                    })
                  }
                >
                  {settings.availabilityPublished
                    ? "Unpublish public availability"
                    : "Publish public availability (founder confirm)"}
                </button>
                <p className="text-xs text-[var(--altus-text-secondary)]">
                  Org hard-booking flag:{" "}
                  <strong>{settings.hardBookingEnabled ? "on" : "off"}</strong>.
                  Also requires{" "}
                  <code>ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED</code> — keep off
                  until separately authorized.
                </p>
                <button
                  type="button"
                  className="rounded-[8px] border border-[var(--altus-border)] px-3 py-1.5 text-xs font-semibold"
                  onClick={() =>
                    saveSettings({
                      hardBookingEnabled: !settings.hardBookingEnabled,
                    })
                  }
                >
                  {settings.hardBookingEnabled
                    ? "Disable org hard booking"
                    : "Enable org hard booking (still needs env)"}
                </button>
              </div>
            </div>
          ) : null}

          <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]">
            <h2 className="text-sm font-bold text-[var(--altus-text)]">
              Create appointment (native)
            </h2>
            <p className="mt-1 text-xs text-[var(--altus-text-secondary)]">
              Works without iCloud. Optional external write only if a calendar is
              connected.
            </p>
            <div className="mt-2 space-y-2 text-sm">
              <input
                className="w-full rounded-[8px] border border-[var(--altus-border)] px-2 py-1"
                placeholder="Lead ID"
                value={apptForm.leadId}
                onChange={(e) =>
                  setApptForm({ ...apptForm, leadId: e.target.value })
                }
              />
              <input
                type="datetime-local"
                className="w-full rounded-[8px] border border-[var(--altus-border)] px-2 py-1"
                value={apptForm.startsAt}
                onChange={(e) =>
                  setApptForm({ ...apptForm, startsAt: e.target.value })
                }
              />
              <select
                className="w-full rounded-[8px] border border-[var(--altus-border)] px-2 py-1"
                value={apptForm.durationMinutes}
                onChange={(e) =>
                  setApptForm({
                    ...apptForm,
                    durationMinutes: Number(e.target.value) === 60 ? 60 : 30,
                  })
                }
              >
                <option value={30}>30 min</option>
                <option value={60}>60 min</option>
              </select>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={apptForm.confirm}
                  onChange={(e) =>
                    setApptForm({ ...apptForm, confirm: e.target.checked })
                  }
                />
                Confirm (otherwise preference/request)
              </label>
              <button
                type="button"
                onClick={() => void createAppointment()}
                className="rounded-[8px] bg-[var(--altus-blue)] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Create
              </button>
            </div>
          </div>

          {rescheduleForm.appointmentId ? (
            <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]">
              <h2 className="text-sm font-bold text-[var(--altus-text)]">
                Reschedule
              </h2>
              <p className="mt-1 text-xs text-[var(--altus-text-secondary)]">
                Appointment {rescheduleForm.appointmentId.slice(0, 8)}…
              </p>
              <div className="mt-2 space-y-2 text-sm">
                <input
                  type="datetime-local"
                  className="w-full rounded-[8px] border border-[var(--altus-border)] px-2 py-1"
                  value={rescheduleForm.startsAt}
                  onChange={(e) =>
                    setRescheduleForm({
                      ...rescheduleForm,
                      startsAt: e.target.value,
                    })
                  }
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void rescheduleAppointment()}
                    className="rounded-[8px] bg-[var(--altus-blue)] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Save new time
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRescheduleForm({
                        appointmentId: "",
                        leadId: "",
                        startsAt: "",
                      })
                    }
                    className="rounded-[8px] border border-[var(--altus-border)] px-3 py-1.5 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]">
            <h2 className="text-sm font-bold text-[var(--altus-text)]">
              Manual availability block
            </h2>
            <div className="mt-2 space-y-2 text-sm">
              <input
                type="datetime-local"
                className="w-full rounded-[8px] border border-[var(--altus-border)] px-2 py-1"
                value={blockForm.startsAt}
                onChange={(e) =>
                  setBlockForm({ ...blockForm, startsAt: e.target.value })
                }
              />
              <input
                type="datetime-local"
                className="w-full rounded-[8px] border border-[var(--altus-border)] px-2 py-1"
                value={blockForm.endsAt}
                onChange={(e) =>
                  setBlockForm({ ...blockForm, endsAt: e.target.value })
                }
              />
              <select
                className="w-full rounded-[8px] border border-[var(--altus-border)] px-2 py-1"
                value={blockForm.kind}
                onChange={(e) =>
                  setBlockForm({ ...blockForm, kind: e.target.value })
                }
              >
                <option value="manual">Manual block</option>
                <option value="vacation">Vacation</option>
                <option value="holiday">Holiday</option>
              </select>
              <input
                className="w-full rounded-[8px] border border-[var(--altus-border)] px-2 py-1"
                placeholder="Label (optional)"
                value={blockForm.label}
                onChange={(e) =>
                  setBlockForm({ ...blockForm, label: e.target.value })
                }
              />
              <button
                type="button"
                onClick={() => void addBlock()}
                className="rounded-[8px] bg-[var(--altus-blue)] px-3 py-1.5 text-xs font-semibold text-white"
              >
                Add block
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
