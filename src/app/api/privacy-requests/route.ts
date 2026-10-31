import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createPrivacyRequest,
  getPrivacyRequestForOrg,
  isDurablePrivacyRequestsEnabled,
  listPrivacyRequests,
  updatePrivacyRequestStatus,
} from "@/application/privacy/PrivacyRequestRepository";
import {
  PRIVACY_REQUEST_STATUSES,
  isPrivacyRequestType,
  publicPrivacyRequestView,
} from "@/domain/privacy/privacyRequest";
import { rateLimit } from "@/lib/rateLimit";
import { requireOrgAuth } from "@/infrastructure/security/requireOrgAuth";
import { logAltusError } from "@/lib/observability";
import { isProductionSupabaseTarget } from "@/lib/environmentIdentity";

const createSchema = z.object({
  requestType: z.string().min(1),
  name: z.string().min(1).max(120),
  email: z.string().email().max(254),
  phone: z.string().max(40).nullable().optional(),
  details: z.string().min(1).max(4000),
  honeypot: z.string().optional().nullable(),
});

function defaultPrivacyOrganizationId(): string | null {
  const configured = process.env.HIGHWATER_PRIVACY_ORG_ID?.trim();
  if (configured && z.string().uuid().safeParse(configured).success) {
    return configured;
  }
  return null;
}

/**
 * Public create (no launch-gate — privacy requests must remain reachable).
 * Operator GET/PATCH require authenticated org membership + lead admin perms.
 */
export async function POST(request: Request) {
  try {
    // Defense in depth: refuse durable privacy intake against production DB
    // unless explicitly approved via env (never set for routine staging work).
    if (
      isDurablePrivacyRequestsEnabled() &&
      isProductionSupabaseTarget() &&
      process.env.HIGHWATER_ALLOW_PROD_PRIVACY_INTAKE !== "true"
    ) {
      return NextResponse.json(
        {
          error: "Privacy intake is not enabled for this environment",
          code: "PROD_TARGET_BLOCKED",
        },
        { status: 503 },
      );
    }

    const ip = request.headers.get("x-forwarded-for") ?? "local";
    if (!rateLimit(`privacy-requests:${ip}`, 5, 60_000)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const json = await request.json();
    const parsed = createSchema.parse(json);
    if (parsed.honeypot) {
      return NextResponse.json({
        ok: true,
        publicReference: "HW-PR-IGNORED",
      });
    }
    if (!isPrivacyRequestType(parsed.requestType)) {
      return NextResponse.json(
        { error: "Unknown request type", code: "REQUEST_TYPE_INVALID" },
        { status: 400 },
      );
    }

    const row = await createPrivacyRequest({
      organizationId: defaultPrivacyOrganizationId(),
      requestType: parsed.requestType,
      requesterName: parsed.name,
      requesterEmail: parsed.email,
      requesterPhone: parsed.phone ?? null,
      details: parsed.details,
    });

    return NextResponse.json({
      ok: true,
      durable: isDurablePrivacyRequestsEnabled(),
      ...publicPrivacyRequestView(row),
      message:
        "Request received. This system does not send email from an unverified inbox and does not automatically delete records.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid request";
    if (message.includes("Unable to save")) {
      return NextResponse.json(
        { error: "Unable to save privacy request", code: "PERSISTENCE_ERROR" },
        { status: 503 },
      );
    }
    return NextResponse.json(
      { error: message.includes("email") ? "Invalid email" : "Invalid request" },
      { status: 400 },
    );
  }
}

export async function GET(request: Request) {
  const auth = await requireOrgAuth({ permission: "privacy.requests.view" });
  if (!auth.ok) return auth.response;
  const orgId = auth.ctx.organizationId;
  if (!orgId) {
    return NextResponse.json(
      { error: "Organization required", code: "ORG_REQUIRED" },
      { status: 403 },
    );
  }

  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (id) {
    const row = await getPrivacyRequestForOrg({ id, organizationId: orgId });
    if (!row) {
      return NextResponse.json(
        { error: "Request not found", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    return NextResponse.json({
      ok: true,
      durable: isDurablePrivacyRequestsEnabled(),
      request: operatorView(row),
    });
  }

  const rows = await listPrivacyRequests({ organizationId: orgId });
  return NextResponse.json({
    ok: true,
    durable: isDurablePrivacyRequestsEnabled(),
    requests: rows.map(operatorView),
  });
}

const patchSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(PRIVACY_REQUEST_STATUSES),
  note: z.string().max(2000).optional().nullable(),
  assignToSelf: z.boolean().optional().default(false),
});

export async function PATCH(request: Request) {
  const auth = await requireOrgAuth({ permission: "privacy.requests.manage" });
  if (!auth.ok) return auth.response;
  const orgId = auth.ctx.organizationId;
  if (!orgId) {
    return NextResponse.json(
      { error: "Organization required", code: "ORG_REQUIRED" },
      { status: 403 },
    );
  }

  try {
    const parsed = patchSchema.parse(await request.json());
    const actor = auth.ctx.profileId ?? auth.ctx.userId ?? "org_operator";
    const updated = await updatePrivacyRequestStatus({
      id: parsed.id,
      status: parsed.status,
      note: parsed.note ?? null,
      actor,
      actorProfileId: auth.ctx.profileId,
      organizationId: orgId,
      assignedProfileId: parsed.assignToSelf
        ? auth.ctx.profileId
        : undefined,
    });
    if (!updated) {
      return NextResponse.json(
        { error: "Request not found", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    return NextResponse.json({
      ok: true,
      id: updated.id,
      status: updated.status,
      statusNote: updated.status_note,
      assignedProfileId: updated.assigned_profile_id,
      audit: updated.audit,
      notice:
        updated.request_type === "deletion" && updated.status === "completed"
          ? "Deletion completion is operational acknowledgment only — this API does not erase production customer records."
          : null,
    });
  } catch (error) {
    logAltusError("AUTHORIZATION_ERROR", "Privacy request patch failed", {
      reason: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

function operatorView(r: Awaited<ReturnType<typeof createPrivacyRequest>>) {
  return {
    id: r.id,
    publicReference: r.public_reference,
    requestType: r.request_type,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    requesterEmail: r.requester_email,
    requesterName: r.requester_name,
    requesterPhone: r.requester_phone,
    statusNote: r.status_note,
    assignedProfileId: r.assigned_profile_id,
    details: r.details,
    audit: r.audit,
  };
}
