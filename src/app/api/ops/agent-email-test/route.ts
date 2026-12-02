import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getOrgAuthContext, hasPermission } from "@/application/auth/getOrgAuthContext";
import {
  ALTUS_ORG_ID,
  HIGHWATER_RETIREMENT_CAMPAIGN_ID,
  HIGHWATER_RETIREMENT_CAMPAIGN_SLUG,
  agentEmailFromAddress,
  agentEmailNotificationsEnabled,
} from "@/application/notifications/agentEmailConfig";
import {
  enqueueAgentEmailNotification,
  processAgentEmailOutbox,
  refreshAgentEmailDeliveryStatuses,
  ensureDefaultAgentNotificationPreferences,
} from "@/application/notifications/agentEmailNotifications";
import { resendConfigured } from "@/infrastructure/email/resendClient";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { isSupabaseDataMode } from "@/lib/dataMode";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Founder-only labeled delivery test to Norge + Alex.
 * Does not create a genuine lead or touch conversion reporting.
 */
export async function POST(request: Request) {
  const auth = await getOrgAuthContext();
  if (!auth.userId) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (
    !hasPermission(auth, "organization.update") &&
    !auth.roleKeys.includes("owner") &&
    !auth.roleKeys.includes("admin")
  ) {
    const opsSecret = process.env.ALTUS_OPS_ALERT_TEST_SECRET?.trim();
    const header = request.headers.get("authorization")?.trim() ?? "";
    if (!opsSecret || header !== `Bearer ${opsSecret}`) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }

  if (!isSupabaseDataMode()) {
    return NextResponse.json(
      { error: "Supabase data mode required", code: "DATA_MODE" },
      { status: 503 },
    );
  }

  await ensureDefaultAgentNotificationPreferences();

  const syntheticLeadId = randomUUID();
  const enqueue = await enqueueAgentEmailNotification({
    eventType: "delivery_test",
    organizationId: ALTUS_ORG_ID,
    campaignId: HIGHWATER_RETIREMENT_CAMPAIGN_ID,
    campaignSlug: HIGHWATER_RETIREMENT_CAMPAIGN_SLUG,
    campaignName: "Direct Retirement Assessment",
    leadId: syntheticLeadId,
    appointmentStatus: "test_only",
    submittedAtIso: new Date().toISOString(),
    assignedAgentName: "Delivery test",
    dedupeGroup: `delivery_test:${syntheticLeadId}`,
    isTest: true,
    forceSend: true,
  });

  const processed = await processAgentEmailOutbox({
    limit: 10,
    forceSend: true,
  });

  // Best-effort status refresh (delivered may lag several seconds).
  let refreshed = 0;
  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 2500));
    refreshed += await refreshAgentEmailDeliveryStatuses(20);
    const supabasePoll = createSupabaseServiceClient();
    const { data: pollRows } = await supabasePoll
      .from("agent_notification_outbox")
      .select("status")
      .eq("lead_id", syntheticLeadId);
    const deliveredCount = (pollRows ?? []).filter(
      (row) => row.status === "delivered",
    ).length;
    if (deliveredCount >= 2) break;
  }

  const supabase = createSupabaseServiceClient();
  const { data: rows } = await supabase
    .from("agent_notification_outbox")
    .select(
      "id, recipient_email, status, provider, provider_message_id, last_error, sent_at, subject",
    )
    .eq("lead_id", syntheticLeadId)
    .order("created_at", { ascending: true });

  const statuses = (rows ?? []).map((row) => ({
    recipient: row.recipient_email,
    status: row.status,
    providerMessageId: row.provider_message_id,
    lastError: row.last_error,
    sentAt: row.sent_at,
  }));

  const accepted = statuses.filter((s) =>
    ["sent", "delivered"].includes(String(s.status)),
  );
  const delivered = statuses.filter((s) => s.status === "delivered");

  return NextResponse.json({
    ok: true,
    provider: "resend",
    sender: agentEmailFromAddress(),
    notificationsEnabled: agentEmailNotificationsEnabled(),
    resendConfigured: resendConfigured(),
    enqueue,
    processed,
    refreshed,
    syntheticLeadId,
    rows: statuses,
    providerAccepted: accepted.length > 0,
    deliveryVerified: delivered.length > 0,
    inboxConfirmationRequired: true,
    note:
      "Provider 'sent' means Resend accepted the API request. Do not treat notifications as operational until agents confirm inbox delivery and/or last_event=delivered.",
  });
}
