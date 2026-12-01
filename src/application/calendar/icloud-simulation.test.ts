import { beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("ALTUS_DATA_MODE", "simulation");
vi.stubEnv("VERCEL_ENV", "development");

import { resetSimStore } from "@/application/growth/simulationStore";
import {
  connectICloudSimulation,
  createExternalConsultationEvent,
  ensureNativeCalendarConnection,
  listCalendarConnections,
  synchronizeCalendarBusy,
  testCalendarConnection,
} from "@/application/calendar/CalendarConnectionService";
import {
  createNativeAppointment,
  rescheduleAppointment,
  cancelHardBookedAppointment,
} from "@/application/calendar/AppointmentBookingService";
import { getOrganizationAvailability } from "@/application/calendar/AvailabilityService";
import { resetICloudSimulationEvents } from "@/infrastructure/calendar/icloudSimulation";
import { isICloudSimulationAllowed } from "@/lib/icloudSimulationGate";

describe("iCloud simulation + native independence", () => {
  beforeEach(() => {
    resetSimStore();
    resetICloudSimulationEvents();
    vi.stubEnv("ALTUS_DATA_MODE", "simulation");
    vi.stubEnv("VERCEL_ENV", "development");
  });

  it("allows simulation outside production", () => {
    expect(isICloudSimulationAllowed("development", "")).toBe(true);
    expect(isICloudSimulationAllowed("production", "")).toBe(false);
    expect(isICloudSimulationAllowed("production", "true")).toBe(true);
  });

  it("connects simulated iCloud without real credentials and never leaks secrets", async () => {
    const orgId = "20000000-0000-4000-8000-000000000001";
    await ensureNativeCalendarConnection(orgId);
    const conn = await connectICloudSimulation(orgId);
    expect(conn.simulation).toBe(true);
    expect(conn.status).toBe("connected");
    expect(conn.writeCalendarDisplayName).toMatch(/Highwater Capital Consultations/i);
    expect(JSON.stringify(conn)).not.toMatch(/password|aesgcm|app.specific/i);

    const tested = await testCalendarConnection({
      organizationId: orgId,
      connectionId: conn.id,
    });
    expect(tested.healthOk).toBe(true);

    const sync = await synchronizeCalendarBusy({
      organizationId: orgId,
      connectionId: conn.id,
    });
    expect(sync.busyCount).toBeGreaterThan(0);
    expect(sync.stale).toBe(false);

    const list = await listCalendarConnections(orgId);
    expect(list.some((c) => c.provider === "native")).toBe(true);
    expect(list.some((c) => c.provider === "icloud" && c.simulation)).toBe(true);
  });

  it("native availability works without any iCloud connection", async () => {
    const orgId = "20000000-0000-4000-8000-000000000001";
    await ensureNativeCalendarConnection(orgId);
    const unpublished = await getOrganizationAvailability({
      organizationId: orgId,
      durationMinutes: 30,
    });
    expect(unpublished.availability_published).toBe(false);
    expect(unpublished.slots.length).toBe(0);

    const availability = await getOrganizationAvailability({
      organizationId: orgId,
      durationMinutes: 30,
      includeUnpublishedPreview: true,
    });
    expect(availability.source).toBe("native_engine");
    expect(availability.icloud_sync).toBe(false);
    expect(availability.slots.length).toBeGreaterThan(0);
  });

  it("creates, reschedules, and cancels native appointments; optional sim write", async () => {
    const orgId = "20000000-0000-4000-8000-000000000001";
    await ensureNativeCalendarConnection(orgId);
    const icloud = await connectICloudSimulation(orgId);
    await synchronizeCalendarBusy({
      organizationId: orgId,
      connectionId: icloud.id,
    });

    const availability = await getOrganizationAvailability({
      organizationId: orgId,
      durationMinutes: 30,
      includeUnpublishedPreview: true,
    });
    const slot = availability.slots[0];
    expect(slot).toBeTruthy();

    const leadId = "30000000-0000-4000-8000-000000000088";
    const created = await createNativeAppointment({
      organizationId: orgId,
      leadId,
      startsAtIso: slot!.startsAtIso,
      durationMinutes: 30,
      timeZone: slot!.timeZone,
      confirm: true,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // External write via simulation should succeed when write calendar set
    const external = await createExternalConsultationEvent({
      organizationId: orgId,
      uid: `altus-extra-${created.appointmentId}@highwaterctl.com`,
      summary: "Highwater Capital Consultation",
      startsAtIso: slot!.startsAtIso,
      endsAtIso: new Date(
        Date.parse(slot!.startsAtIso) + 30 * 60_000,
      ).toISOString(),
    });
    expect(external.ok).toBe(true);

    const later = availability.slots[1] ?? availability.slots[0];
    const rescheduled = await rescheduleAppointment({
      organizationId: orgId,
      appointmentId: created.appointmentId,
      leadId,
      startsAtIso: later!.startsAtIso,
      durationMinutes: 30,
    });
    expect(rescheduled.ok).toBe(true);

    const cancelled = await cancelHardBookedAppointment({
      organizationId: orgId,
      appointmentId: rescheduled.appointmentId!,
      leadId,
    });
    expect(cancelled.ok).toBe(true);
  });
});
