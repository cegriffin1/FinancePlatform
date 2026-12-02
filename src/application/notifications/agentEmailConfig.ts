/**
 * Highwater retirement agent email notification configuration.
 * Free-tier Resend only — never claims delivery without provider evidence.
 */

export const HIGHWATER_RETIREMENT_CAMPAIGN_ID =
  "2f3c71dc-0e03-417c-a9e6-661b446bf29c";
export const HIGHWATER_RETIREMENT_CAMPAIGN_SLUG = "retirement-opportunity";
export const ALTUS_ORG_SLUG = "altus";
export const ALTUS_ORG_ID = "8a052a6e-50f2-4392-b309-c774c92a1d9e";

export const DEFAULT_AGENT_RECIPIENTS = [
  {
    key: "norge",
    email: "norge@rhpinsurance.com",
    name: "Norge",
    isBroadcastRecipient: true,
  },
  {
    key: "alex",
    email: "amars.financial@gmail.com",
    name: "Alex",
    isBroadcastRecipient: true,
  },
] as const;

export type AgentEmailEventType =
  | "new_lead"
  | "appointment_confirmed"
  | "callback_requested"
  | "lead_assigned"
  | "appointment_rescheduled"
  | "appointment_cancelled"
  | "appointment_reminder_24h"
  | "appointment_reminder_1h"
  | "delivery_test";

/** Higher wins when coalescing the same customer submission. */
export const AGENT_EMAIL_EVENT_PRIORITY: Record<AgentEmailEventType, number> = {
  appointment_confirmed: 100,
  callback_requested: 80,
  new_lead: 50,
  lead_assigned: 40,
  appointment_rescheduled: 70,
  appointment_cancelled: 70,
  appointment_reminder_24h: 30,
  appointment_reminder_1h: 30,
  delivery_test: 0,
};

export const AGENT_EMAIL_SUBJECTS: Record<AgentEmailEventType, string> = {
  new_lead: "New Retirement Lead | Highwater Capital",
  appointment_confirmed:
    "New Retirement Consultation Scheduled | Highwater Capital",
  callback_requested: "New Retirement Callback Requested | Highwater Capital",
  lead_assigned: "Lead Assigned to You | Highwater Capital",
  appointment_rescheduled:
    "Retirement Consultation Rescheduled | Highwater Capital",
  appointment_cancelled:
    "Retirement Consultation Cancelled | Highwater Capital",
  appointment_reminder_24h:
    "Reminder: Consultation in 24 Hours | Highwater Capital",
  appointment_reminder_1h:
    "Reminder: Consultation in 1 Hour | Highwater Capital",
  delivery_test: "[TEST] Highwater Agent Email Notification | ALTUS",
};

type EnvLike = Record<string, string | undefined>;

export function agentEmailNotificationsEnabled(
  env: EnvLike = process.env,
): boolean {
  return String(env.AGENT_EMAIL_NOTIFICATIONS_ENABLED ?? "")
    .trim()
    .toLowerCase() === "true";
}

export function agentEmailFromAddress(env: EnvLike = process.env): string {
  return (
    env.AGENT_EMAIL_FROM?.trim() ||
    "notifications@highwaterctl.com"
  );
}

export function agentEmailFromDisplayName(env: EnvLike = process.env): string {
  return (
    env.AGENT_EMAIL_FROM_NAME?.trim() ||
    "Highwater Capital | ALTUS"
  );
}

export function resendApiKey(env: EnvLike = process.env): string | null {
  const raw = env.RESEND_API_KEY?.trim() ?? "";
  // Vercel/dashboard paste sometimes wraps secrets in quotes or includes a newline.
  const key = raw.replace(/^['"]+|['"]+$/g, "").replace(/\r?\n/g, "").trim();
  return key || null;
}

export function appBaseUrl(env: EnvLike = process.env): string {
  return (
    env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    "https://app.highwaterctl.com"
  );
}

export function secureLeadUrl(leadId: string): string {
  return `${appBaseUrl()}/app/leads?lead=${encodeURIComponent(leadId)}`;
}
