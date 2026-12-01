import { NextResponse } from "next/server";
import { listOrganizationAppointments } from "@/application/calendar/AppointmentQueryService";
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
