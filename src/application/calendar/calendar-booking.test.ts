import { beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("ALTUS_DATA_MODE", "simulation");
vi.stubEnv("ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED", "true");

import { resetSimStore, getSimStore } from "@/application/growth/simulationStore";
import {
  ensureNativeCalendarConnection,
  listCalendarConnections,
} from "@/application/calendar/CalendarConnectionService";
import {
  getOrganizationCalendarSettings,
  upsertOrganizationCalendarSettings,
  createAvailabilityBlock,
} from "@/application/calendar/CalendarSettingsService";
import { getOrganizationAvailability } from "@/application/calendar/AvailabilityService";
import {
  hardBookConsultation,
  cancelHardBookedAppointment,
} from "@/application/calendar/AppointmentBookingService";
import { canHardBookAppointments } from "@/lib/appointmentBookingGate";

describe("native calendar booking (simulation)", () => {
  beforeEach(() => {
    resetSimStore();
    vi.stubEnv("ALTUS_DATA_MODE", "simulation");
    vi.stubEnv("ALTUS_APPOINTMENT_HARD_BOOKING_ENABLED", "true");
  });

  it("enables native connection and availability settings", async () => {
    const orgId = "20000000-0000-4000-8000-000000000001";
    const native = await ensureNativeCalendarConnection(orgId);
    expect(native.provider).toBe("native");
    expect(native.status).toBe("connected");

    const settings = await upsertOrganizationCalendarSettings({
      organizationId: orgId,
      bufferMinutes: 15,
      hardBookingEnabled: true,
    });
    expect(settings.bufferMinutes).toBe(15);
    expect(settings.minNoticeMinutes).toBe(2 * 60);
    expect(settings.maxAdvanceDays).toBe(30);
    expect(settings.availabilityPublished).toBe(false);
    expect(canHardBookAppointments(settings.hardBookingEnabled)).toBe(true);

    await createAvailabilityBlock({
      organizationId: orgId,
      startsAt: "2099-01-05T14:00:00.000Z",
      endsAt: "2099-01-05T18:00:00.000Z",
      kind: "vacation",
      label: "Founder offline",
    });

    const availability = await getOrganizationAvailability({
      organizationId: orgId,
      durationMinutes: 30,
      includeUnpublishedPreview: true,
    });
    expect(availability.source).toBe("native_engine");
    // Hard booking still requires published + env; preview does not authorize public hard book.
    expect(availability.hardBookingAuthorized).toBe(false);
  });

  it("hard-books with conflict prevention and cancel", async () => {
    const orgId = "20000000-0000-4000-8000-000000000001";
    await upsertOrganizationCalendarSettings({
      organizationId: orgId,
      hardBookingEnabled: true,
      availabilityPublished: true,
    });
    const settings = await getOrganizationCalendarSettings(orgId);
    expect(settings.hardBookingEnabled).toBe(true);
    expect(settings.availabilityPublished).toBe(true);

    const availability = await getOrganizationAvailability({
      organizationId: orgId,
      durationMinutes: 30,
    });
    expect(availability.hardBookingAuthorized).toBe(true);
    const slot = availability.slots[0];
    expect(slot).toBeTruthy();

    const leadId = "30000000-0000-4000-8000-000000000099";
    const conflictLeadId = "30000000-0000-4000-8000-000000000098";
    const store = getSimStore();
    store.leads.push(
      {
        id: leadId,
        organization_id: orgId,
        campaign_id: "2f3c71dc-0e03-417c-a9e6-661b446bf29c",
        first_name: "Book",
        last_name: "Test",
        email: "book.test@example.invalid",
        phone: "5550100",
        status: "new",
        created_at: new Date().toISOString(),
      } as never,
      {
        id: conflictLeadId,
        organization_id: orgId,
        campaign_id: "2f3c71dc-0e03-417c-a9e6-661b446bf29c",
        first_name: "Conflict",
        last_name: "Test",
        email: "conflict.test@example.invalid",
        phone: "5550101",
        status: "new",
        created_at: new Date().toISOString(),
      } as never,
    );
    const booked = await hardBookConsultation({
      organizationId: orgId,
      leadId,
      startsAtIso: slot!.startsAtIso,
      durationMinutes: 30,
      timeZone: slot!.timeZone,
      date: slot!.date,
      time: slot!.time,
    });
    expect(booked.ok).toBe(true);
    if (!booked.ok) return;
    expect(booked.confirmed).toBe(true);
    const bookedLead = getSimStore().leads.find((l) => l.id === leadId);
    expect(bookedLead?.pipeline_stage).toBe("APPOINTMENT_SET");
    expect(bookedLead?.status).toBe("working");

    const conflict = await hardBookConsultation({
      organizationId: orgId,
      leadId: conflictLeadId,
      startsAtIso: slot!.startsAtIso,
      durationMinutes: 30,
      timeZone: slot!.timeZone,
      date: slot!.date,
      time: slot!.time,
    });
    expect(conflict.ok).toBe(false);

    const cancelled = await cancelHardBookedAppointment({
      organizationId: orgId,
      appointmentId: booked.appointmentId,
      leadId,
    });
    expect(cancelled.ok).toBe(true);
    const row = getSimStore().appointments.find((a) => a.id === booked.appointmentId);
    expect(row?.status).toBe("cancelled");
  });

  it("lists connections without leaking credentials", async () => {
    const orgId = "20000000-0000-4000-8000-000000000001";
    await ensureNativeCalendarConnection(orgId);
    const list = await listCalendarConnections(orgId);
    expect(list.some((c) => c.provider === "native")).toBe(true);
    expect(JSON.stringify(list)).not.toMatch(/password|credential_ref|aesgcm/i);
  });
});
