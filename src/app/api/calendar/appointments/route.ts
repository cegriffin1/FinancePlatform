import { NextResponse } from "next/server";
import { listOrganizationAppointments } from "@/application/calendar/AppointmentQueryService";
import {
  cancelHardBookedAppointment,
  createNativeAppointment,
  rescheduleAppointment,
} from "@/application/calendar/AppointmentBookingService";
import { requireOrgAuth } from "@/infrastructure/security/requireOrgAuth";

export async function GET(request: Request) {
  const auth = await requireOrgAuth({ permission: "calendar.view" });
  if (!auth.ok) return auth.response;
  if (!auth.ctx.organizationId) {
    return NextResponse.json({ error: "Organization required" }, { status: 400 });
  }
  const url = new URL(request.url);
  const leadId = url.searchParams.get("leadId")?.trim() || null;
  let appointments = await listOrganizationAppointments({
    organizationId: auth.ctx.organizationId,
    fromIso: url.searchParams.get("from") ?? undefined,
    toIso: url.searchParams.get("to") ?? undefined,
    status: url.searchParams.get("status"),
    limit: Number(url.searchParams.get("limit") ?? "200"),
  });
  if (leadId) {
    appointments = appointments.filter((a) => a.leadId === leadId);
  }
  return NextResponse.json({ ok: true, appointments });
}

export async function POST(request: Request) {
  const auth = await requireOrgAuth({ permission: "calendar.manage" });
  if (!auth.ok) return auth.response;
  if (!auth.ctx.organizationId) {
    return NextResponse.json({ error: "Organization required" }, { status: 400 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const action = String(body.action ?? "create");

  if (action === "create") {
    const duration =
      body.durationMinutes === 60 ? 60 : body.durationMinutes === 30 ? 30 : 30;
    const result = await createNativeAppointment({
      organizationId: auth.ctx.organizationId,
      leadId: String(body.leadId ?? ""),
      startsAtIso: String(body.startsAtIso ?? ""),
      durationMinutes: duration,
      timeZone:
        typeof body.timeZone === "string" ? body.timeZone : "America/New_York",
      agentName: typeof body.agentName === "string" ? body.agentName : undefined,
      preferredContactMethod:
        typeof body.preferredContactMethod === "string"
          ? body.preferredContactMethod
          : undefined,
      notes: typeof body.notes === "string" ? body.notes : undefined,
      confirm: body.confirm !== false,
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, code: result.code },
        { status: 400 },
      );
    }
    return NextResponse.json({
      ok: true,
      appointmentId: result.appointmentId,
      status: result.status,
      syncStatus: result.syncStatus,
      confirmed: result.confirmed,
    });
  }

  if (action === "cancel") {
    const result = await cancelHardBookedAppointment({
      organizationId: auth.ctx.organizationId,
      appointmentId: String(body.appointmentId ?? ""),
      leadId: String(body.leadId ?? ""),
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === "reschedule") {
    const duration =
      body.durationMinutes === 60
        ? 60
        : body.durationMinutes === 30
          ? 30
          : undefined;
    const result = await rescheduleAppointment({
      organizationId: auth.ctx.organizationId,
      appointmentId: String(body.appointmentId ?? ""),
      leadId: String(body.leadId ?? ""),
      startsAtIso: String(body.startsAtIso ?? ""),
      durationMinutes: duration,
      timeZone: typeof body.timeZone === "string" ? body.timeZone : undefined,
    });
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json({ ok: true, appointmentId: result.appointmentId });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
