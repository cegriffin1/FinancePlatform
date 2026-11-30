import { NextResponse } from "next/server";
import {
  CONSULTATION_DEFAULT_TIME_ZONE,
  isConsultationDuration,
  listConsultationSlots,
} from "@/domain/appointments/consultationBooking";
import {
  fetchAgentBusyBlocksStub,
  filterSlotsAgainstBusyBlocks,
} from "@/domain/appointments/calendarBusyBlocks";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { enforcePublicConsumerLaunchGate } from "@/infrastructure/security/publicConsumerLaunchGate";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { rateLimit } from "@/lib/rateLimit";
import { getSimStore } from "@/application/growth/simulationStore";
import { APPOINTMENT_REQUEST_STATUS } from "@/domain/appointments/preferredRequest";

/**
 * Public consultation slot list (America/New_York by default).
 * Does not open launch — still gated when closed.
 */
export async function GET(request: Request) {
  try {
    const gated = await enforcePublicConsumerLaunchGate();
    if (gated) return gated;

    const ip = request.headers.get("x-forwarded-for") ?? "local";
    if (!rateLimit(`public-appt-slots:${ip}`, 20, 60_000)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const url = new URL(request.url);
    const durationRaw = Number(url.searchParams.get("durationMinutes") ?? "30");
    const durationMinutes = isConsultationDuration(durationRaw) ? durationRaw : 30;
    const timeZone =
      url.searchParams.get("timeZone")?.trim() || CONSULTATION_DEFAULT_TIME_ZONE;
    const organizationId = url.searchParams.get("organizationId")?.trim() || null;

    const taken: string[] = [];
    if (isSupabaseDataMode() && organizationId) {
      try {
        const supabase = createSupabaseServiceClient();
        const { data } = await supabase
          .from("lead_appointments")
          .select("scheduled_at,status")
          .eq("organization_id", organizationId)
          .in("status", [APPOINTMENT_REQUEST_STATUS, "confirmed"])
          .limit(500);
        for (const row of data ?? []) {
          if (row.scheduled_at) taken.push(String(row.scheduled_at));
        }
      } catch {
        /* best-effort */
      }
    } else {
      for (const a of getSimStore().appointments) {
        if (
          a.status === APPOINTMENT_REQUEST_STATUS ||
          a.status === "confirmed"
        ) {
          taken.push(a.scheduled_at);
        }
      }
    }

    const baseSlots = listConsultationSlots({
      timeZone,
      durationMinutes,
      takenStartsAtIso: taken,
    });

    // Future iCloud free/busy: stub returns [] until calendar sync is authorized.
    const busy = organizationId
      ? await fetchAgentBusyBlocksStub({
          organizationId,
          fromIso: new Date().toISOString(),
          toIso: new Date(Date.now() + 21 * 86_400_000).toISOString(),
        })
      : [];
    const slots = filterSlotsAgainstBusyBlocks(baseSlots, busy);

    return NextResponse.json({
      ok: true,
      timeZone,
      durationMinutes,
      slots: slots.slice(0, 40),
      note: "Slots exclude taken appointments. ICS is Apple Calendar–compatible. iCloud free/busy sync is not live yet.",
      icloud_sync: false,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
