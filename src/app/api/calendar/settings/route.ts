import { NextResponse } from "next/server";
import {
  getOrganizationCalendarSettings,
  upsertOrganizationCalendarSettings,
} from "@/application/calendar/CalendarSettingsService";
import { requireOrgAuth } from "@/infrastructure/security/requireOrgAuth";
import { parseWorkingHours } from "@/domain/appointments/schedulingSettings";

export async function GET() {
  const auth = await requireOrgAuth({ permission: "calendar.view" });
  if (!auth.ok) return auth.response;
  if (!auth.ctx.organizationId) {
    return NextResponse.json({ error: "Organization required" }, { status: 400 });
  }
  const settings = await getOrganizationCalendarSettings(auth.ctx.organizationId);
  return NextResponse.json({ ok: true, settings });
}

export async function PUT(request: Request) {
  const auth = await requireOrgAuth({ permission: "calendar.manage" });
  if (!auth.ok) return auth.response;
  if (!auth.ctx.organizationId) {
    return NextResponse.json({ error: "Organization required" }, { status: 400 });
  }
  const body = (await request.json()) as Record<string, unknown>;
  const settings = await upsertOrganizationCalendarSettings({
    organizationId: auth.ctx.organizationId,
    timeZone: typeof body.timeZone === "string" ? body.timeZone : undefined,
    workingHours: body.workingHours
      ? parseWorkingHours(body.workingHours)
      : undefined,
    defaultDurationMinutes:
      body.defaultDurationMinutes === 60
        ? 60
        : body.defaultDurationMinutes === 30
          ? 30
          : undefined,
    bufferMinutes:
      typeof body.bufferMinutes === "number" ? body.bufferMinutes : undefined,
    minNoticeMinutes:
      typeof body.minNoticeMinutes === "number"
        ? body.minNoticeMinutes
        : undefined,
    maxAdvanceDays:
      typeof body.maxAdvanceDays === "number" ? body.maxAdvanceDays : undefined,
    holidayDates: Array.isArray(body.holidayDates)
      ? (body.holidayDates as string[])
      : undefined,
    // Hard booking org flag is editable but still requires env gate.
    hardBookingEnabled:
      typeof body.hardBookingEnabled === "boolean"
        ? body.hardBookingEnabled
        : undefined,
    availabilityPublished:
      typeof body.availabilityPublished === "boolean"
        ? body.availabilityPublished
        : undefined,
    updatedBy: auth.ctx.userId,
  });
  return NextResponse.json({ ok: true, settings });
}
