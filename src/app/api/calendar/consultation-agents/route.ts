import { NextResponse } from "next/server";
import {
  confirmAgentAvailability,
  listConsultationAgents,
  upsertConsultationAgent,
} from "@/application/calendar/ConsultationAgentService";
import { requireOrgAuth } from "@/infrastructure/security/requireOrgAuth";

export async function GET() {
  const auth = await requireOrgAuth({ permission: "calendar.view" });
  if (!auth.ok) return auth.response;
  if (!auth.ctx.organizationId || !auth.ctx.memberId) {
    return NextResponse.json({ error: "Organization required" }, { status: 400 });
  }
  const agents = await listConsultationAgents(auth.ctx.organizationId);
  return NextResponse.json({
    ok: true,
    agents,
    selfMemberId: auth.ctx.memberId,
  });
}

/** Agent confirms they accept appointments on the published org schedule. */
export async function POST(request: Request) {
  const auth = await requireOrgAuth({ permission: "calendar.manage" });
  if (!auth.ok) return auth.response;
  if (!auth.ctx.organizationId || !auth.ctx.memberId || !auth.ctx.userId) {
    return NextResponse.json({ error: "Organization required" }, { status: 400 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: string;
    displayName?: string;
    campaignId?: string | null;
  };

  if (body.action === "confirm_availability") {
    let agent = await confirmAgentAvailability({
      organizationId: auth.ctx.organizationId,
      memberId: auth.ctx.memberId,
    });
    if (!agent) {
      agent = await upsertConsultationAgent({
        organizationId: auth.ctx.organizationId,
        memberId: auth.ctx.memberId,
        profileId: auth.ctx.userId,
        displayName:
          typeof body.displayName === "string" && body.displayName.trim()
            ? body.displayName.trim()
            : "Consultation agent",
        campaignId: body.campaignId ?? "2f3c71dc-0e03-417c-a9e6-661b446bf29c",
        acceptingAppointments: true,
        confirmAvailability: true,
      });
    }
    return NextResponse.json({ ok: true, agent });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
