import { NextResponse } from "next/server";
import {
  CONSULTATION_DEFAULT_TIME_ZONE,
  isConsultationDuration,
  listConsultationSlots,
} from "@/domain/appointments/consultationBooking";
import { getOrganizationAvailability } from "@/application/calendar/AvailabilityService";
import { findOrgBySlug, getSimStore } from "@/application/growth/simulationStore";
import { enforcePublicConsumerLaunchGate } from "@/infrastructure/security/publicConsumerLaunchGate";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { rateLimit } from "@/lib/rateLimit";
import { APPOINTMENT_REQUEST_STATUS } from "@/domain/appointments/preferredRequest";

async function resolveOrganizationId(input: {
  organizationId: string | null;
  organizationSlug: string | null;
}): Promise<string | null> {
  if (input.organizationId) return input.organizationId;
  if (!input.organizationSlug) return null;
  if (!isSupabaseDataMode()) {
    return findOrgBySlug(input.organizationSlug)?.id ?? null;
  }
  try {
    const supabase = createSupabaseServiceClient();
    const { data } = await supabase
      .from("organizations")
      .select("id")
      .eq("slug", input.organizationSlug)
      .maybeSingle();
    return data?.id ? String(data.id) : null;
  } catch {
    return null;
  }
}

/**
 * Public consultation slot list.
 * When organizationId is provided, uses native availability engine
 * (working hours − ALTUS appointments − busy/manual blocks).
 * Hard booking remains separately gated; this endpoint only lists times.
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
    const organizationIdParam =
      url.searchParams.get("organizationId")?.trim() || null;
    const organizationSlug =
      url.searchParams.get("organizationSlug")?.trim() || null;
    const organizationId = await resolveOrganizationId({
      organizationId: organizationIdParam,
      organizationSlug,
    });

    if (organizationId) {
      const availability = await getOrganizationAvailability({
        organizationId,
        durationMinutes,
        consumerTimeZone: timeZone,
      });
      return NextResponse.json({
        ok: true,
        timeZone: availability.timeZone,
        durationMinutes: availability.durationMinutes,
        slots: availability.slots.slice(0, 40),
        hard_booking_authorized: availability.hardBookingAuthorized,
        preference_fallback_recommended:
          availability.preference_fallback_recommended,
        availability_published: availability.availability_published,
        note: !availability.availability_published
          ? "Organization availability is configured but not published as genuine public slots yet. Preference/callback recommended."
          : availability.preference_fallback_recommended
            ? "External calendar availability is stale. Preference/callback recommended."
            : "Slots from ALTUS availability engine. Private calendar details are never exposed.",
        icloud_sync: availability.icloud_sync,
        source: availability.source,
      });
    }

    // Legacy fallback without org context — generator only (no fabricated confirmation).
    const taken: string[] = [];
    for (const a of getSimStore().appointments) {
      if (
        a.status === APPOINTMENT_REQUEST_STATUS ||
        a.status === "confirmed"
      ) {
        taken.push(a.scheduled_at);
      }
    }
    const slots = listConsultationSlots({
      timeZone,
      durationMinutes,
      takenStartsAtIso: taken,
    });

    return NextResponse.json({
      ok: true,
      timeZone,
      durationMinutes,
      slots: slots.slice(0, 40),
      hard_booking_authorized: false,
      preference_fallback_recommended: false,
      note: "Slots exclude taken appointments when org context is available. ICS is Apple Calendar–compatible.",
      icloud_sync: false,
      source: "legacy_generator",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
