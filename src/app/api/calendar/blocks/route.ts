import { NextResponse } from "next/server";
import {
  createAvailabilityBlock,
  deleteAvailabilityBlock,
  listAvailabilityBlocks,
} from "@/application/calendar/CalendarSettingsService";
import { requireOrgAuth } from "@/infrastructure/security/requireOrgAuth";

export async function GET(request: Request) {
  const auth = await requireOrgAuth({ permission: "calendar.view" });
  if (!auth.ok) return auth.response;
  if (!auth.ctx.organizationId) {
    return NextResponse.json({ error: "Organization required" }, { status: 400 });
  }
  const url = new URL(request.url);
  const fromIso =
    url.searchParams.get("from") ?? new Date().toISOString();
  const toIso =
    url.searchParams.get("to") ??
    new Date(Date.now() + 60 * 86_400_000).toISOString();
  const blocks = await listAvailabilityBlocks({
    organizationId: auth.ctx.organizationId,
    fromIso,
    toIso,
  });
  return NextResponse.json({ ok: true, blocks });
}

export async function POST(request: Request) {
  const auth = await requireOrgAuth({ permission: "calendar.manage" });
  if (!auth.ok) return auth.response;
  if (!auth.ctx.organizationId) {
    return NextResponse.json({ error: "Organization required" }, { status: 400 });
  }
  const body = (await request.json()) as Record<string, unknown>;
  const startsAt = String(body.startsAt ?? "");
  const endsAt = String(body.endsAt ?? "");
  const kind = String(body.kind ?? "manual") as "manual" | "vacation" | "holiday";
  if (!startsAt || !endsAt) {
    return NextResponse.json({ error: "startsAt and endsAt required" }, { status: 400 });
  }
  const block = await createAvailabilityBlock({
    organizationId: auth.ctx.organizationId,
    startsAt,
    endsAt,
    kind: ["manual", "vacation", "holiday"].includes(kind) ? kind : "manual",
    label: typeof body.label === "string" ? body.label : null,
    createdBy: auth.ctx.userId,
  });
  return NextResponse.json({ ok: true, block });
}

export async function DELETE(request: Request) {
  const auth = await requireOrgAuth({ permission: "calendar.manage" });
  if (!auth.ok) return auth.response;
  if (!auth.ctx.organizationId) {
    return NextResponse.json({ error: "Organization required" }, { status: 400 });
  }
  const url = new URL(request.url);
  const blockId = url.searchParams.get("id")?.trim();
  if (!blockId) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }
  await deleteAvailabilityBlock({
    organizationId: auth.ctx.organizationId,
    blockId,
  });
  return NextResponse.json({ ok: true });
}
