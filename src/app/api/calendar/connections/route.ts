import { NextResponse } from "next/server";
import {
  connectICloudCalendar,
  connectICloudSimulation,
  disconnectCalendarConnection,
  ensureNativeCalendarConnection,
  listCalendarConnections,
  selectICloudCalendars,
  synchronizeCalendarBusy,
  testCalendarConnection,
} from "@/application/calendar/CalendarConnectionService";
import { requireOrgAuth } from "@/infrastructure/security/requireOrgAuth";
import { dispatchFounderAlert } from "@/infrastructure/ops/founderAlerts";
import { isICloudSimulationAllowed } from "@/lib/icloudSimulationGate";

export async function GET() {
  const auth = await requireOrgAuth({
    permission: "calendar.integrations.manage",
  });
  if (!auth.ok) return auth.response;
  if (!auth.ctx.organizationId) {
    return NextResponse.json({ error: "Organization required" }, { status: 400 });
  }
  await ensureNativeCalendarConnection(auth.ctx.organizationId);
  const connections = await listCalendarConnections(auth.ctx.organizationId);
  return NextResponse.json({
    ok: true,
    connections,
    native_independent: true,
    icloud_required_for_scheduling: false,
    icloud_simulation_available: isICloudSimulationAllowed(),
    providers: [
      { id: "native", label: "ALTUS Native Calendar", available: true },
      { id: "icloud", label: "Apple iCloud Calendar", available: true },
      { id: "google", label: "Google Calendar", available: false, status: "future" },
      {
        id: "microsoft",
        label: "Microsoft Outlook Calendar",
        available: false,
        status: "future",
      },
    ],
  });
}

export async function POST(request: Request) {
  const auth = await requireOrgAuth({
    permission: "calendar.integrations.manage",
  });
  if (!auth.ok) return auth.response;
  if (!auth.ctx.organizationId) {
    return NextResponse.json({ error: "Organization required" }, { status: 400 });
  }

  const body = (await request.json()) as Record<string, unknown>;
  const action = String(body.action ?? "");

  try {
    if (action === "connect_icloud_simulation") {
      const connection = await connectICloudSimulation(auth.ctx.organizationId);
      return NextResponse.json({
        ok: true,
        connection,
        simulation: true,
      });
    }

    if (action === "connect_icloud") {
      const connection = await connectICloudCalendar({
        organizationId: auth.ctx.organizationId,
        appleAccountEmail: String(body.appleAccountEmail ?? ""),
        appSpecificPassword: String(body.appSpecificPassword ?? ""),
      });
      return NextResponse.json({ ok: true, connection, simulation: false });
    }

    if (action === "select_calendars") {
      const connection = await selectICloudCalendars({
        organizationId: auth.ctx.organizationId,
        connectionId: String(body.connectionId ?? ""),
        writeCalendarId:
          typeof body.writeCalendarId === "string" ? body.writeCalendarId : null,
        conflictCalendarIds: Array.isArray(body.conflictCalendarIds)
          ? (body.conflictCalendarIds as string[])
          : [],
      });
      return NextResponse.json({ ok: true, connection });
    }

    if (action === "test") {
      const connection = await testCalendarConnection({
        organizationId: auth.ctx.organizationId,
        connectionId: String(body.connectionId ?? ""),
      });
      return NextResponse.json({ ok: true, connection });
    }

    if (action === "sync") {
      const result = await synchronizeCalendarBusy({
        organizationId: auth.ctx.organizationId,
        connectionId: String(body.connectionId ?? ""),
      });
      return NextResponse.json({ ok: true, ...result });
    }

    if (action === "disconnect") {
      await disconnectCalendarConnection({
        organizationId: auth.ctx.organizationId,
        connectionId: String(body.connectionId ?? ""),
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Calendar action failed";
    if (/SYNC|ICLOUD_AUTH|ICLOUD_SYNC/i.test(message)) {
      void dispatchFounderAlert({
        type: "calendar_sync_failure",
        severity: "warning",
        message: "Calendar connection or sync failed",
        meta: {
          organizationId: auth.ctx.organizationId,
          action,
          code: message.startsWith("ICLOUD_") ? message : "CALENDAR_ACTION_FAILED",
        },
      });
    }
    const status =
      message === "ICLOUD_AUTH_FAILED"
        ? 401
        : message.includes("ENCRYPTION")
          ? 503
          : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
