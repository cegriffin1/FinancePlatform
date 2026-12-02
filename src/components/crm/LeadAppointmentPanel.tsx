"use client";

import { useEffect, useState } from "react";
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

type Row = {
  id: string;
  scheduledAt: string;
  status: string;
  agentName: string;
  isPreferenceOnly: boolean;
  syncStatus?: string | null;
  timeZone?: string | null;
  durationMinutes?: number | null;
  notes?: string | null;
};

export function LeadAppointmentPanel(props: { leadId: string }) {
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/calendar/appointments?leadId=${encodeURIComponent(props.leadId)}`,
        );
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Unable to load");
        const all = (json.appointments ?? []) as Array<Row & { leadId: string }>;
        if (!cancelled) {
          setRows(all.filter((a) => a.leadId === props.leadId));
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Unable to load");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [props.leadId]);

  if (error) {
    return (
      <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4">
        <h2 className="text-sm font-bold">Appointments</h2>
        <p className="mt-2 text-sm text-red-700">{error}</p>
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4">
        <h2 className="text-sm font-bold">Appointments</h2>
        <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
          No appointment requests or confirmed consultations yet.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-[12px] border border-[var(--altus-border)] bg-white p-4 shadow-[var(--altus-shadow)]">
      <h2 className="text-sm font-bold text-[var(--altus-text)]">Appointments</h2>
      <ul className="mt-3 space-y-3">
        {rows.map((a) => (
          <li
            key={a.id}
            className="border-b border-[var(--altus-border)] pb-3 text-sm last:border-0"
          >
            <p className="font-semibold text-[var(--altus-text)]">
              {formatApptWhen(a.scheduledAt)} ET · {a.status}
              {a.isPreferenceOnly ? " (preference only)" : ""}
            </p>
            <p className="text-xs text-[var(--altus-text-secondary)]">
              {a.durationMinutes ? `${a.durationMinutes} min · ` : ""}
              Eastern Time (ET) · {a.agentName}
              {a.syncStatus ? ` · calendar sync: ${a.syncStatus}` : ""}
            </p>
            {a.notes ? (
              <p className="mt-1 text-xs text-[var(--altus-text-secondary)]">
                Notes: {a.notes}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
