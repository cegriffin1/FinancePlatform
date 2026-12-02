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

  const body = await request.json().catch(() => ({} as Record<string, unknown>));
  const sweep = body?.sweep === true;

  const syntheticLeadId = randomUUID();
  const enqueueResults: Record<string, unknown> = {};

  if (sweep) {
    const dedupeGroup = `${ALTUS_ORG_ID}:${syntheticLeadId}`;
    // Lower-priority first, then confirmed — should suppress sibling new_lead.
    enqueueResults.new_lead = await enqueueAgentEmailNotification({
      eventType: "new_lead",
      organizationId: ALTUS_ORG_ID,
      campaignId: HIGHWATER_RETIREMENT_CAMPAIGN_ID,
      campaignSlug: HIGHWATER_RETIREMENT_CAMPAIGN_SLUG,
      campaignName: "Direct Retirement Assessment",
      leadId: syntheticLeadId,
      appointmentStatus: "none",
      submittedAtIso: new Date().toISOString(),
      assignedAgentName: "Delivery test",
      dedupeGroup,
      isTest: true,
      forceSend: true,
    });
    enqueueResults.appointment_confirmed = await enqueueAgentEmailNotification({
      eventType: "appointment_confirmed",
      organizationId: ALTUS_ORG_ID,
      campaignId: HIGHWATER_RETIREMENT_CAMPAIGN_ID,
      campaignSlug: HIGHWATER_RETIREMENT_CAMPAIGN_SLUG,
      campaignName: "Direct Retirement Assessment",
      leadId: syntheticLeadId,
      appointmentId: randomUUID(),
      appointmentStatus: "confirmed",
      appointmentAtIso: new Date(Date.now() + 86400000).toISOString(),
      timeZone: "America/New_York",
      submittedAtIso: new Date().toISOString(),
      assignedAgentName: "Alex",
      dedupeGroup,
      isTest: true,
      forceSend: true,
    });
    enqueueResults.callback_requested = await enqueueAgentEmailNotification({
      eventType: "callback_requested",
      organizationId: ALTUS_ORG_ID,
      campaignId: HIGHWATER_RETIREMENT_CAMPAIGN_ID,
      campaignSlug: HIGHWATER_RETIREMENT_CAMPAIGN_SLUG,
      campaignName: "Direct Retirement Assessment",
      leadId: randomUUID(),
      appointmentStatus: "callback_requested",
      submittedAtIso: new Date().toISOString(),
      assignedAgentName: "Norge",
      dedupeGroup: `callback-test:${randomUUID()}`,
      isTest: true,
      forceSend: true,
    });
  } else {
    enqueueResults.delivery_test = await enqueueAgentEmailNotification({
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
  }

  const enqueue = enqueueResults;
  const processed = await processAgentEmailOutbox({
    limit: 20,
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
  const sinceIso = new Date(Date.now() - 5 * 60_000).toISOString();
  const { data: rows } = await supabase
    .from("agent_notification_outbox")
    .select(
      "id, recipient_email, status, provider, provider_message_id, last_error, sent_at, subject, event_type, lead_id",
    )
    .gte("created_at", sinceIso)
    .in("event_type", sweep
      ? ["new_lead", "appointment_confirmed", "callback_requested"]
      : ["delivery_test"])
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
    sweep,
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
