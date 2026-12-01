import { NextResponse } from "next/server";
import { getOrganizationAvailability } from "@/application/calendar/AvailabilityService";
import { isConsultationDuration } from "@/domain/appointments/consultationBooking";
import { requireOrgAuth } from "@/infrastructure/security/requireOrgAuth";

/** Authenticated founder/agent preview of native availability (works unpublished). */
export async function GET(request: Request) {
  const auth = await requireOrgAuth({ permission: "calendar.view" });
  if (!auth.ok) return auth.response;
  if (!auth.ctx.organizationId) {
    return NextResponse.json({ error: "Organization required" }, { status: 400 });
  }
  const url = new URL(request.url);
  const durationRaw = Number(url.searchParams.get("durationMinutes") ?? "30");
  const durationMinutes = isConsultationDuration(durationRaw) ? durationRaw : 30;
  const availability = await getOrganizationAvailability({
    organizationId: auth.ctx.organizationId,
    durationMinutes,
    consumerTimeZone: url.searchParams.get("timeZone") ?? undefined,
    includeUnpublishedPreview: true,
  });
  return NextResponse.json({ ok: true, availability });
}
