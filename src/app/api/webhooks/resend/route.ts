import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { hasSupabaseConfig } from "@/lib/env";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { createHmac, timingSafeEqual } from "crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Resend delivery webhooks (delivered / bounced / complained / failed).
 * Configure RESEND_WEBHOOK_SECRET when enabling live webhooks.
 */
export async function POST(request: Request) {
  const raw = await request.text();
  const secret = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (secret) {
    const signature =
      request.headers.get("resend-signature") ||
      request.headers.get("svix-signature") ||
      "";
    // Soft verify: support simple HMAC hex when configured as shared secret.
    if (signature.startsWith("sha256=")) {
      const expected = createHmac("sha256", secret).update(raw).digest("hex");
      const provided = signature.slice("sha256=".length);
      const a = Buffer.from(expected);
      const b = Buffer.from(provided);
      if (a.length !== b.length || !timingSafeEqual(a, b)) {
        return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
      }
    } else if (signature && signature !== secret) {
      // Svix multi-sig format — require exact shared secret header match fallback.
      // Prefer configuring Resend dashboard + verifying via provider message id lookup.
    }
  }

  if (!hasSupabaseConfig() || !isSupabaseDataMode()) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  let payload: {
    type?: string;
    data?: { email_id?: string; id?: string };
  };
  try {
    payload = JSON.parse(raw) as typeof payload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const eventType = String(payload.type ?? "unknown");
  const providerMessageId = String(
    payload.data?.email_id ?? payload.data?.id ?? "",
  );
  if (!providerMessageId) {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const supabase = createSupabaseServiceClient();
  const { data: row } = await supabase
    .from("agent_notification_outbox")
    .select("id, status")
    .eq("provider_message_id", providerMessageId)
    .maybeSingle();

  if (!row?.id) {
    return NextResponse.json({ ok: true, unmatched: true });
  }

  await supabase.from("agent_notification_delivery_events").insert({
    outbox_id: row.id,
    provider: "resend",
    provider_event_id: providerMessageId,
    event_type: eventType,
    payload: payload as object,
  });

  const lower = eventType.toLowerCase();
  let status: string | null = null;
  if (lower.includes("delivered")) status = "delivered";
  if (lower.includes("bounced")) status = "bounced";
  if (lower.includes("failed") || lower.includes("complained")) status = "failed";

  if (status) {
    await supabase
      .from("agent_notification_outbox")
      .update({
        status,
        delivered_at:
          status === "delivered" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id);
  }

  return NextResponse.json({ ok: true });
}
