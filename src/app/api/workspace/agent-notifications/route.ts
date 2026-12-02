import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getOrgAuthContext,
  hasPermission,
} from "@/application/auth/getOrgAuthContext";
import {
  ALTUS_ORG_ID,
  HIGHWATER_RETIREMENT_CAMPAIGN_ID,
  agentEmailFromAddress,
  agentEmailNotificationsEnabled,
} from "@/application/notifications/agentEmailConfig";
import { ensureDefaultAgentNotificationPreferences } from "@/application/notifications/agentEmailNotifications";
import { resendConfigured } from "@/infrastructure/email/resendClient";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { isSupabaseDataMode } from "@/lib/dataMode";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function canManage(auth: Awaited<ReturnType<typeof getOrgAuthContext>>) {
  return (
    hasPermission(auth, "organization.update") ||
    auth.roleKeys.includes("owner") ||
    auth.roleKeys.includes("admin")
  );
}

export async function GET() {
  const auth = await getOrgAuthContext();
  if (!auth.userId) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!canManage(auth)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!isSupabaseDataMode()) {
    return NextResponse.json({
      preferences: [],
      outbox: [],
      provider: {
        name: "resend",
        configured: resendConfigured(),
        enabled: agentEmailNotificationsEnabled(),
        from: agentEmailFromAddress(),
      },
    });
  }

  await ensureDefaultAgentNotificationPreferences();
  // Best-effort delivery status refresh for founder monitoring.
  try {
    const { refreshAgentEmailDeliveryStatuses } = await import(
      "@/application/notifications/agentEmailNotifications"
    );
    await refreshAgentEmailDeliveryStatuses(30);
  } catch {
    /* ignore refresh errors */
  }
  const supabase = createSupabaseServiceClient();
  const orgId = auth.organizationId ?? ALTUS_ORG_ID;

  const [{ data: preferences }, { data: outbox }] = await Promise.all([
    supabase
      .from("agent_notification_preferences")
      .select("*")
      .eq("organization_id", orgId)
      .eq("campaign_id", HIGHWATER_RETIREMENT_CAMPAIGN_ID)
      .order("recipient_email"),
    supabase
      .from("agent_notification_outbox")
      .select(
        "id, event_type, recipient_email, status, provider_message_id, last_error, created_at, sent_at, delivered_at, subject, lead_id",
      )
      .eq("organization_id", orgId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return NextResponse.json({
    preferences: preferences ?? [],
    outbox: outbox ?? [],
    provider: {
      name: "resend",
      configured: resendConfigured(),
      enabled: agentEmailNotificationsEnabled(),
      from: agentEmailFromAddress(),
      freeTier: "3,000 emails/month · 100/day",
    },
  });
}

export async function PATCH(request: Request) {
  const auth = await getOrgAuthContext();
  if (!auth.userId) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (!canManage(auth)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!isSupabaseDataMode()) {
    return NextResponse.json({ error: "Supabase required" }, { status: 503 });
  }

  const body = z
    .object({
      id: z.string().uuid(),
      enabled: z.boolean().optional(),
      notify_new_lead: z.boolean().optional(),
      notify_appointment_confirmed: z.boolean().optional(),
      notify_callback_requested: z.boolean().optional(),
      notify_assignment: z.boolean().optional(),
      notify_appointment_rescheduled: z.boolean().optional(),
      notify_appointment_cancelled: z.boolean().optional(),
      notify_appointment_reminder: z.boolean().optional(),
      is_broadcast_recipient: z.boolean().optional(),
    })
    .safeParse(await request.json().catch(() => null));

  if (!body.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const supabase = createSupabaseServiceClient();
  const { id, ...patch } = body.data;
  const { data, error } = await supabase
    .from("agent_notification_preferences")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("organization_id", auth.organizationId ?? ALTUS_ORG_ID)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 503 });
  }
  return NextResponse.json({ ok: true, preference: data });
}
