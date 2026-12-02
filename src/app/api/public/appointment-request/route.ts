import { NextResponse } from "next/server";
import { z } from "zod";
import { DurableProspectService } from "@/application/growth/DurableProspectService";
import {
  cancelPreferredAppointmentRequest,
  persistPreferredAppointmentRequest,
} from "@/application/growth/appointmentRequestService";
import { getSimStore } from "@/application/growth/simulationStore";
import { validateAppointmentPreference } from "@/domain/appointments/preferredRequest";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { distributedRateLimit } from "@/lib/distributedRateLimit";
import {
  STRICT_PUBLIC_JSON_BODY_LIMIT_BYTES,
  jsonBodyErrorResponse,
  readJsonBodyWithLimit,
} from "@/lib/safeJsonBody";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { enforcePublicConsumerLaunchGate } from "@/infrastructure/security/publicConsumerLaunchGate";
import {
  cancelHardBookedAppointment,
  hardBookConsultation,
} from "@/application/calendar/AppointmentBookingService";
import { getOrganizationAvailability } from "@/application/calendar/AvailabilityService";
import { countConfirmedAgents } from "@/application/calendar/ConsultationAgentService";

const bodySchema = z.object({
  organizationSlug: z.string().min(1).max(64),
  campaignSlug: z.string().min(1).max(96),
  sessionId: z.string().uuid(),
  resumeToken: z.string().min(16).max(256),
  leadId: z.string().uuid(),
  preferredDate: z.string().min(8).max(10),
  preferredTime: z.string().min(4).max(5),
  timeZone: z.string().min(3).max(64),
  durationMinutes: z.union([z.literal(30), z.literal(60)]).optional().default(30),
  preferredContact: z.string().min(1).max(32).optional(),
  /** cancel | reschedule — default create/request */
  action: z.enum(["request", "cancel", "reschedule"]).optional().default("request"),
});

export async function POST(request: Request) {
  try {
    const gated = await enforcePublicConsumerLaunchGate();
    if (gated) return gated;

    const ip = request.headers.get("x-forwarded-for") ?? "local";
    const rl = await distributedRateLimit(`public-appt-req:${ip}`, 6, 60_000, {
      failClosed: true,
    });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const parsed = bodySchema.parse(
      await readJsonBodyWithLimit(request, STRICT_PUBLIC_JSON_BODY_LIMIT_BYTES),
    );
    const durable = new DurableProspectService();
    const session = await durable.getAuthorized(
      parsed.sessionId,
      parsed.resumeToken,
    );
    if (!session) {
      return NextResponse.json(
        { error: "Assessment session not found or expired.", code: "SESSION_INVALID" },
        { status: 401 },
      );
    }
    if (
      session.organization_slug !== parsed.organizationSlug ||
      session.campaign_slug !== parsed.campaignSlug
    ) {
      return NextResponse.json(
        { error: "Session does not match this assessment.", code: "SESSION_MISMATCH" },
        { status: 403 },
      );
    }

    if (parsed.action === "cancel") {
      // Confirmed hard-booked appointments first, then preference-only requests.
      if (isSupabaseDataMode()) {
        const supabase = createSupabaseServiceClient();
        const { data: confirmed } = await supabase
          .from("lead_appointments")
          .select("id")
          .eq("lead_id", parsed.leadId)
          .eq("organization_id", session.organization_id)
          .eq("status", "confirmed")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (confirmed?.id) {
          const hardCancel = await cancelHardBookedAppointment({
            organizationId: session.organization_id,
            appointmentId: String(confirmed.id),
            leadId: parsed.leadId,
          });
          if (!hardCancel.ok) {
            return NextResponse.json(
              {
                error: hardCancel.error ?? "Unable to cancel appointment.",
                code: "PERSISTENCE_ERROR",
              },
              { status: 503 },
            );
          }
          return NextResponse.json({
            ok: true,
            status: "cancelled",
            appointmentRequestId: confirmed.id,
            appointmentId: confirmed.id,
            confirmed: false,
            message: "Confirmed appointment cancelled. The time slot is available again.",
          });
        }
      } else {
        const store = getSimStore();
        const confirmed = store.appointments.find(
          (a) =>
            a.lead_id === parsed.leadId &&
            a.organization_id === session.organization_id &&
            a.status === "confirmed",
        );
        if (confirmed) {
          const hardCancel = await cancelHardBookedAppointment({
            organizationId: session.organization_id,
            appointmentId: confirmed.id,
            leadId: parsed.leadId,
          });
          if (!hardCancel.ok) {
            return NextResponse.json(
              {
                error: hardCancel.error ?? "Unable to cancel appointment.",
                code: "PERSISTENCE_ERROR",
              },
              { status: 503 },
            );
          }
          return NextResponse.json({
            ok: true,
            status: "cancelled",
            appointmentRequestId: confirmed.id,
            appointmentId: confirmed.id,
            confirmed: false,
            message: "Confirmed appointment cancelled. The time slot is available again.",
          });
        }
      }

      const cancelled = await cancelPreferredAppointmentRequest({
        leadId: parsed.leadId,
        organizationId: session.organization_id,
      });
      if (!cancelled.ok) {
        return NextResponse.json(
          { error: cancelled.error, code: cancelled.code },
          { status: cancelled.code === "NOT_FOUND" ? 404 : 503 },
        );
      }
      return NextResponse.json({
        ok: true,
        status: "cancelled",
        appointmentRequestId: cancelled.appointmentId,
        confirmed: false,
        message: "Appointment request cancelled.",
      });
    }

    const validated = validateAppointmentPreference({
      preferredDate: parsed.preferredDate,
      preferredTime: parsed.preferredTime,
      timeZone: parsed.timeZone,
      durationMinutes: parsed.durationMinutes,
    });
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    // Resolve lead — must belong to this session/org
    let lead = getSimStore().leads.find((l) => l.id === parsed.leadId) ?? null;

    if (isSupabaseDataMode()) {
      const supabase = createSupabaseServiceClient();
      // leads.territory stores consumer state/region (no leads.state column)
      const { data: row, error: leadLookupError } = await supabase
        .from("leads")
        .select(
          "id,organization_id,campaign_id,assessment_session_id,preferred_contact,first_name,last_name,email,phone,territory",
        )
        .eq("id", parsed.leadId)
        .maybeSingle();
      if (leadLookupError) {
        return NextResponse.json(
          { error: "Unable to resolve lead.", code: "PERSISTENCE_ERROR" },
          { status: 503 },
        );
      }
      if (!row?.id) {
        return NextResponse.json(
          { error: "Lead not found.", code: "NOT_FOUND" },
          { status: 404 },
        );
      }
      if (
        row.assessment_session_id &&
        row.assessment_session_id !== session.id
      ) {
        return NextResponse.json(
          { error: "Lead does not belong to this session.", code: "FORBIDDEN" },
          { status: 403 },
        );
      }
      if (row.organization_id !== session.organization_id) {
        return NextResponse.json(
          { error: "Cross-organization request denied.", code: "FORBIDDEN" },
          { status: 403 },
        );
      }
      lead = {
        id: row.id as string,
        organization_id: row.organization_id as string,
        assigned_organization_id: row.organization_id as string,
        campaign_id: (row.campaign_id as string) ?? session.campaign_id,
        preferred_contact:
          parsed.preferredContact ||
          (row.preferred_contact as string) ||
          "Phone",
        first_name: (row.first_name as string) ?? "",
        last_name: (row.last_name as string) ?? "",
        email: (row.email as string) ?? "",
        phone: (row.phone as string) ?? "",
        state: (row.territory as string) ?? "",
        appointments: [],
      } as unknown as NonNullable<typeof lead>;
    }

    if (!lead) {
      return NextResponse.json(
        { error: "Lead not found.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }

    if (parsed.action === "reschedule") {
      await cancelPreferredAppointmentRequest({
        leadId: parsed.leadId,
        organizationId: session.organization_id,
      });
    }

    // Hard booking when org availability is published, env+org gates open,
    // and at least one consultation agent has confirmed availability.
    const availability = await getOrganizationAvailability({
      organizationId: session.organization_id,
      durationMinutes: validated.value.durationMinutes,
      consumerTimeZone: validated.value.timeZone,
    });
    const confirmedAgents = await countConfirmedAgents(session.organization_id);
    if (
      availability.hardBookingAuthorized &&
      confirmedAgents > 0 &&
      !availability.preference_fallback_recommended
    ) {
      const booked = await hardBookConsultation({
        organizationId: session.organization_id,
        leadId: parsed.leadId,
        startsAtIso: validated.value.preferredAtIso,
        durationMinutes: validated.value.durationMinutes,
        timeZone: validated.value.timeZone,
        date: validated.value.preferredDate,
        time: validated.value.preferredTime,
        preferredContactMethod:
          parsed.preferredContact || lead.preferred_contact || "Phone",
        campaignId: session.campaign_id,
      });
      if (booked.ok) {
        return NextResponse.json({
          ok: true,
          duplicate: false,
          appointmentId: booked.appointmentId,
          appointmentRequestId: booked.appointmentId,
          status: booked.status,
          confirmed: true,
          durationMinutes: validated.value.durationMinutes,
          startsAtIso: validated.value.preferredAtIso,
          timeZone: validated.value.timeZone,
          icsPath: `/api/public/appointment-ics?appointmentId=${encodeURIComponent(booked.appointmentId)}&sessionId=${encodeURIComponent(parsed.sessionId)}&resumeToken=${encodeURIComponent(parsed.resumeToken)}`,
          message:
            "Your consultation is confirmed. Download the calendar invitation for your records.",
        });
      }
      if (booked.code === "CONFLICT" || booked.code === "SLOT_UNAVAILABLE") {
        return NextResponse.json(
          {
            error: booked.error,
            code: booked.code,
            confirmed: false,
          },
          { status: 409 },
        );
      }
      // HARD_BOOKING_DISABLED / PERSISTENCE → fall through to preference request
    }

    const result = await persistPreferredAppointmentRequest({
      lead,
      preference: validated.value,
      preferredContactMethod:
        parsed.preferredContact || lead.preferred_contact || "Phone",
      sourceAttribution: {
        utm_source: session.attribution?.utm_source ?? null,
        utm_medium: session.attribution?.utm_medium ?? null,
        utm_campaign: session.attribution?.utm_campaign ?? null,
        utm_content: session.attribution?.utm_content ?? null,
        source_channel: session.attribution?.source_channel ?? null,
      },
    });

    if (!result.ok) {
      const status =
        result.code === "DUPLICATE" || result.code === "SLOT_TAKEN" ? 409 : 503;
      return NextResponse.json(
        { error: result.error, code: result.code },
        { status },
      );
    }

    return NextResponse.json({
      ok: true,
      duplicate: result.duplicate,
      appointmentRequestId: result.appointmentId,
      status: "requested",
      confirmed: false,
      durationMinutes: validated.value.durationMinutes,
      startsAtIso: validated.value.preferredAtIso,
      timeZone: validated.value.timeZone,
      icsPath: `/api/public/appointment-ics?appointmentId=${encodeURIComponent(result.appointmentId)}&sessionId=${encodeURIComponent(parsed.sessionId)}&resumeToken=${encodeURIComponent(parsed.resumeToken)}`,
      message:
        "Preference received. Download the .ics invite for Apple Calendar — this is not an iCloud sync. Confirmed booking opens when live availability is published.",
    });
  } catch (error) {
    const limited = jsonBodyErrorResponse(error);
    if (limited) return limited as NextResponse;
    const message = error instanceof Error ? error.message : "Invalid request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
