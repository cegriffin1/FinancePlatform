import { NextResponse } from "next/server";
import {
  enqueueAppointmentReminders,
  processAgentEmailOutbox,
  refreshAgentEmailDeliveryStatuses,
} from "@/application/notifications/agentEmailNotifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim() || process.env.ALTUS_OPS_ALERT_TEST_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization")?.trim() ?? "";
  if (header === `Bearer ${secret}`) return true;
  const url = new URL(request.url);
  return url.searchParams.get("secret") === secret;
}

/**
 * Process outbox + appointment reminders.
 * Secure with CRON_SECRET (Vercel Cron Authorization bearer).
 */
export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const reminders = await enqueueAppointmentReminders();
  const processed = await processAgentEmailOutbox({ limit: 40 });
  const refreshed = await refreshAgentEmailDeliveryStatuses(30);

  return NextResponse.json({
    ok: true,
    reminders,
    processed,
    refreshed,
    notificationsEnabled:
      String(process.env.AGENT_EMAIL_NOTIFICATIONS_ENABLED ?? "")
        .toLowerCase() === "true",
    resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
  });
}

export async function POST(request: Request) {
  return GET(request);
}
