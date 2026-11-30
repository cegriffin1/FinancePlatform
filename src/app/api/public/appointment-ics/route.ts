import { NextResponse } from "next/server";
import { DurableProspectService } from "@/application/growth/DurableProspectService";
import { buildIcsCalendar } from "@/lib/calendar/ics";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { enforcePublicConsumerLaunchGate } from "@/infrastructure/security/publicConsumerLaunchGate";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { rateLimit } from "@/lib/rateLimit";
import { getSimStore } from "@/application/growth/simulationStore";

/**
 * Download Apple Calendar–compatible .ics for a linked appointment request.
 * Not an iCloud calendar sync.
 */
export async function GET(request: Request) {
  try {
    const gated = await enforcePublicConsumerLaunchGate();
    if (gated) return gated;

    const ip = request.headers.get("x-forwarded-for") ?? "local";
    if (!rateLimit(`public-appt-ics:${ip}`, 12, 60_000)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const url = new URL(request.url);
    const appointmentId = url.searchParams.get("appointmentId")?.trim();
    const sessionId = url.searchParams.get("sessionId")?.trim();
    const resumeToken = url.searchParams.get("resumeToken")?.trim();
    if (!appointmentId || !sessionId || !resumeToken) {
      return NextResponse.json({ error: "Missing appointment credentials" }, { status: 400 });
    }

    const durable = new DurableProspectService();
    const session = await durable.getAuthorized(sessionId, resumeToken);
    if (!session) {
      return NextResponse.json({ error: "Session invalid" }, { status: 401 });
    }

    let scheduledAt: string | null = null;
    let notes = "";
    let status = "requested";

    if (isSupabaseDataMode()) {
      const supabase = createSupabaseServiceClient();
      const { data, error } = await supabase
        .from("lead_appointments")
        .select("id,organization_id,lead_id,scheduled_at,notes,status,preferred_time_zone")
        .eq("id", appointmentId)
        .maybeSingle();
      if (error || !data) {
        return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
      }
      if (data.organization_id !== session.organization_id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      scheduledAt = data.scheduled_at as string;
      notes = String(data.notes ?? "");
      status = String(data.status ?? "requested");
      const durationMatch = /duration_minutes=(\d+)/.exec(notes);
      const durationMinutes =
        durationMatch?.[1] === "60" ? 60 : 30;
      const timeZone =
        (data.preferred_time_zone as string) ||
        /time_zone=([^;]+)/.exec(notes)?.[1] ||
        "America/New_York";

      const ics = buildIcsCalendar({
        uid: `${appointmentId}@altus.highwaterctl.com`,
        title: "RHP Insurance consultation",
        description:
          "Consultation appointment linked to your ALTUS request. This invite is downloadable for Apple Calendar — it is not synced to iCloud automatically.",
        startsAtIso: scheduledAt,
        durationMinutes,
        timeZone,
        status: status === "cancelled" ? "CANCELLED" : "TENTATIVE",
        method: status === "cancelled" ? "CANCEL" : "PUBLISH",
      });

      return new NextResponse(ics, {
        status: 200,
        headers: {
          "Content-Type": "text/calendar; charset=utf-8",
          "Content-Disposition": `attachment; filename="altus-consultation-${appointmentId.slice(0, 8)}.ics"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const sim = getSimStore().appointments.find((a) => a.id === appointmentId);
    if (!sim || sim.organization_id !== session.organization_id) {
      return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
    }
    scheduledAt = sim.scheduled_at;
    notes = String(sim.notes ?? "");
    status = sim.status;
    const durationMinutes = /duration_minutes=60/.test(notes) ? 60 : 30;
    const timeZone =
      /time_zone=([^;]+)/.exec(notes)?.[1] || "America/New_York";
    const ics = buildIcsCalendar({
      uid: `${appointmentId}@altus.highwaterctl.com`,
      title: "RHP Insurance consultation",
      description:
        "Consultation appointment linked to your ALTUS request. Apple Calendar–compatible download only — not iCloud sync.",
      startsAtIso: scheduledAt,
      durationMinutes,
      timeZone,
      status: status === "cancelled" ? "CANCELLED" : "TENTATIVE",
    });
    return new NextResponse(ics, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="altus-consultation.ics"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
