/**
 * Durable Highwater agent email notifications.
 * Best-effort only — never throws into lead intake / booking paths.
 */

import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { hasSupabaseConfig } from "@/lib/env";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { isSyntheticOrTestLead } from "@/application/auth/campaignLeadAccess";
import {
  sendViaResend,
  fetchResendEmailStatus,
  resendConfigured,
} from "@/infrastructure/email/resendClient";
import { buildAgentEmailContent } from "./agentEmailTemplates";
import {
  AGENT_EMAIL_EVENT_PRIORITY,
  ALTUS_ORG_ID,
  ALTUS_ORG_SLUG,
  DEFAULT_AGENT_RECIPIENTS,
  HIGHWATER_RETIREMENT_CAMPAIGN_ID,
  HIGHWATER_RETIREMENT_CAMPAIGN_SLUG,
  agentEmailNotificationsEnabled,
  type AgentEmailEventType,
} from "./agentEmailConfig";

export type AgentNotificationEnqueueInput = {
  eventType: AgentEmailEventType;
  organizationId: string;
  campaignId?: string | null;
  campaignSlug?: string | null;
  campaignName?: string | null;
  leadId: string;
  appointmentId?: string | null;
  submittedAtIso?: string | null;
  appointmentStatus?: string | null;
  appointmentAtIso?: string | null;
  timeZone?: string | null;
  assignedAgentName?: string | null;
  assignedAgentEmail?: string | null;
  /** Shared key for same-submission coalescing (session id / intake id). */
  dedupeGroup?: string | null;
  isTest?: boolean;
  /** Force send even when AGENT_EMAIL_NOTIFICATIONS_ENABLED is false (ops test only). */
  forceSend?: boolean;
};

export type EnqueueResult = {
  queued: number;
  suppressed: number;
  reason?: string;
};

const BROADCAST_EVENTS = new Set<AgentEmailEventType>([
  "new_lead",
  "appointment_confirmed",
  "callback_requested",
  "delivery_test",
]);

const ASSIGNEE_EVENTS = new Set<AgentEmailEventType>([
  "lead_assigned",
  "appointment_rescheduled",
  "appointment_cancelled",
  "appointment_reminder_24h",
  "appointment_reminder_1h",
]);

function prefColumnForEvent(eventType: AgentEmailEventType): string | null {
  switch (eventType) {
    case "new_lead":
    case "delivery_test":
      return "notify_new_lead";
    case "appointment_confirmed":
      return "notify_appointment_confirmed";
    case "callback_requested":
      return "notify_callback_requested";
    case "lead_assigned":
      return "notify_assignment";
    case "appointment_rescheduled":
      return "notify_appointment_rescheduled";
    case "appointment_cancelled":
      return "notify_appointment_cancelled";
    case "appointment_reminder_24h":
    case "appointment_reminder_1h":
      return "notify_appointment_reminder";
    default:
      return null;
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isHighwaterRetirementCampaign(input: {
  organizationId: string;
  campaignId?: string | null;
  campaignSlug?: string | null;
}): boolean {
  if (input.organizationId !== ALTUS_ORG_ID) return false;
  if (input.campaignId === HIGHWATER_RETIREMENT_CAMPAIGN_ID) return true;
  if (
    (input.campaignSlug ?? "").toLowerCase() ===
    HIGHWATER_RETIREMENT_CAMPAIGN_SLUG
  ) {
    return true;
  }
  return false;
}

export async function ensureDefaultAgentNotificationPreferences(): Promise<void> {
  if (!hasSupabaseConfig() || !isSupabaseDataMode()) return;
  const supabase = createSupabaseServiceClient();
  for (const agent of DEFAULT_AGENT_RECIPIENTS) {
    const { data: existing } = await supabase
      .from("agent_notification_preferences")
      .select("id")
      .eq("organization_id", ALTUS_ORG_ID)
      .eq("recipient_email", agent.email)
      .eq("campaign_id", HIGHWATER_RETIREMENT_CAMPAIGN_ID)
      .maybeSingle();
    if (existing?.id) continue;

    let profileId: string | null = null;
    const { data: profile } = await supabase
      .from("profiles")
      .select("id")
      .ilike("email", agent.email)
      .maybeSingle();
    profileId = profile?.id ?? null;

    await supabase.from("agent_notification_preferences").insert({
      organization_id: ALTUS_ORG_ID,
      profile_id: profileId,
      recipient_email: agent.email,
      recipient_name: agent.name,
      campaign_id: HIGHWATER_RETIREMENT_CAMPAIGN_ID,
      enabled: true,
      notify_new_lead: true,
      notify_appointment_confirmed: true,
      notify_callback_requested: true,
      notify_assignment: true,
      notify_appointment_rescheduled: true,
      notify_appointment_cancelled: true,
      notify_appointment_reminder: true,
      is_broadcast_recipient: agent.isBroadcastRecipient,
      updated_at: new Date().toISOString(),
    });
  }
}

async function resolveRecipients(
  input: AgentNotificationEnqueueInput,
): Promise<Array<{ email: string; name: string | null }>> {
  const supabase = createSupabaseServiceClient();
  await ensureDefaultAgentNotificationPreferences();

  const { data: prefs } = await supabase
    .from("agent_notification_preferences")
    .select("*")
    .eq("organization_id", ALTUS_ORG_ID)
    .eq("campaign_id", HIGHWATER_RETIREMENT_CAMPAIGN_ID)
    .eq("enabled", true);

  const col = prefColumnForEvent(input.eventType);
  const enabledPrefs = (prefs ?? []).filter((row) => {
    if (!col) return false;
    return row[col] === true;
  });

  const byEmail = new Map<string, { email: string; name: string | null }>();

  if (BROADCAST_EVENTS.has(input.eventType)) {
    for (const row of enabledPrefs) {
      if (row.is_broadcast_recipient === false) continue;
      const email = normalizeEmail(String(row.recipient_email));
      byEmail.set(email, {
        email,
        name: row.recipient_name ? String(row.recipient_name) : null,
      });
    }
  }

  if (ASSIGNEE_EVENTS.has(input.eventType) && input.assignedAgentEmail) {
    const email = normalizeEmail(input.assignedAgentEmail);
    const pref = enabledPrefs.find(
      (row) => normalizeEmail(String(row.recipient_email)) === email,
    );
    if (pref || DEFAULT_AGENT_RECIPIENTS.some((a) => a.email === email)) {
      byEmail.set(email, {
        email,
        name:
          input.assignedAgentName ??
          (pref?.recipient_name ? String(pref.recipient_name) : null),
      });
    }
  }

  // Assignment/reminder to unknown external emails are intentionally dropped.
  return [...byEmail.values()];
}

async function shouldSuppressForDedupe(input: {
  dedupeGroup: string;
  eventType: AgentEmailEventType;
  recipientEmail: string;
}): Promise<boolean> {
  // Reminders / assignment / cancel / reschedule / tests are independent.
  if (
    input.eventType === "lead_assigned" ||
    input.eventType === "appointment_rescheduled" ||
    input.eventType === "appointment_cancelled" ||
    input.eventType.startsWith("appointment_reminder") ||
    input.eventType === "delivery_test"
  ) {
    return false;
  }

  const supabase = createSupabaseServiceClient();
  const since = new Date(Date.now() - 15 * 60_000).toISOString();
  const { data } = await supabase
    .from("agent_notification_outbox")
    .select("id, event_type, status")
    .eq("dedupe_group", input.dedupeGroup)
    .eq("recipient_email", input.recipientEmail)
    .gte("created_at", since)
    .in("status", ["queued", "sending", "sent", "delivered", "retrying"]);

  const priority = AGENT_EMAIL_EVENT_PRIORITY[input.eventType] ?? 0;
  for (const row of data ?? []) {
    const other = String(row.event_type) as AgentEmailEventType;
    const otherPriority = AGENT_EMAIL_EVENT_PRIORITY[other] ?? 0;
    if (otherPriority >= priority) return true;
  }

  // Higher-priority event wins: suppress still-queued lower siblings.
  const lowerIds = (data ?? [])
    .filter((row) => {
      const other = String(row.event_type) as AgentEmailEventType;
      const otherPriority = AGENT_EMAIL_EVENT_PRIORITY[other] ?? 0;
      return row.status === "queued" && otherPriority < priority;
    })
    .map((row) => row.id);
  if (lowerIds.length) {
    await supabase
      .from("agent_notification_outbox")
      .update({
        status: "suppressed",
        last_error: `Superseded by ${input.eventType}`,
        updated_at: new Date().toISOString(),
      })
      .in("id", lowerIds);
  }
  return false;
}

/**
 * Enqueue notifications. Never throws — swallows errors for intake safety.
 */
export async function enqueueAgentEmailNotification(
  input: AgentNotificationEnqueueInput,
): Promise<EnqueueResult> {
  try {
    if (!hasSupabaseConfig() || !isSupabaseDataMode()) {
      return { queued: 0, suppressed: 0, reason: "supabase_disabled" };
    }
    const supabase = createSupabaseServiceClient();
    const { data: lead } = await supabase
      .from("leads")
      .select(
        "id, email, last_name, compliance, assessment_answers, organization_id, campaign_id",
      )
      .eq("id", input.leadId)
      .maybeSingle();

    const campaignId = input.campaignId ?? lead?.campaign_id ?? null;
    if (
      !input.isTest &&
      !isHighwaterRetirementCampaign({
        organizationId: input.organizationId,
        campaignId,
        campaignSlug: input.campaignSlug,
      })
    ) {
      return { queued: 0, suppressed: 0, reason: "not_highwater_retirement" };
    }

    if (!input.isTest && lead && isSyntheticOrTestLead(lead)) {
      return { queued: 0, suppressed: 1, reason: "synthetic_or_test_lead" };
    }

    const recipients = await resolveRecipients(input);
    if (!recipients.length) {
      return { queued: 0, suppressed: 0, reason: "no_recipients" };
    }

    const dedupeGroup =
      input.dedupeGroup?.trim() ||
      `${input.organizationId}:${input.leadId}:${input.eventType}`;

    const content = buildAgentEmailContent({
      eventType: input.eventType,
      leadId: input.leadId,
      campaignName:
        input.campaignName?.trim() ||
        "Direct Retirement Assessment",
      submittedAtIso: input.submittedAtIso || new Date().toISOString(),
      appointmentStatus: input.appointmentStatus || "none",
      appointmentAtIso: input.appointmentAtIso,
      timeZone: input.timeZone || "America/New_York",
      assignedAgentName: input.assignedAgentName,
      isTest: Boolean(input.isTest),
    });

    let queued = 0;
    let suppressed = 0;

    for (const recipient of recipients) {
      const idempotencyKey = [
        input.eventType,
        input.leadId,
        input.appointmentId ?? "none",
        recipient.email,
        input.isTest ? "test" : "live",
      ].join(":");

      if (
        await shouldSuppressForDedupe({
          dedupeGroup,
          eventType: input.eventType,
          recipientEmail: recipient.email,
        })
      ) {
        suppressed += 1;
        continue;
      }

      const { error } = await supabase.from("agent_notification_outbox").insert({
        organization_id: input.organizationId,
        campaign_id: campaignId ?? HIGHWATER_RETIREMENT_CAMPAIGN_ID,
        lead_id: input.leadId,
        appointment_id: input.appointmentId ?? null,
        event_type: input.eventType,
        dedupe_group: dedupeGroup,
        idempotency_key: idempotencyKey,
        recipient_email: recipient.email,
        recipient_name: recipient.name,
        subject: content.subject,
        html_body: content.html,
        text_body: content.text,
        meta: {
          campaign_slug: input.campaignSlug ?? HIGHWATER_RETIREMENT_CAMPAIGN_SLUG,
          org_slug: ALTUS_ORG_SLUG,
          force_send: Boolean(input.forceSend),
          is_test: Boolean(input.isTest),
        },
        status: "queued",
        next_attempt_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      if (error) {
        // Unique violation = already queued/sent for this idempotency key
        if (/duplicate|unique/i.test(error.message)) {
          suppressed += 1;
          continue;
        }
        throw error;
      }
      queued += 1;
    }

    // Opportunistic flush (best-effort). Hobby Vercel only allows daily cron,
    // so near-real-time delivery depends on enqueue-time processing.
    void processAgentEmailOutbox({ limit: 20, forceSend: input.forceSend });

    return { queued, suppressed };
  } catch (e) {
    console.error(
      JSON.stringify({
        level: "error",
        type: "agent_email_enqueue_failed",
        message: e instanceof Error ? e.message : "unknown",
        leadId: input.leadId,
        eventType: input.eventType,
      }),
    );
    return { queued: 0, suppressed: 0, reason: "enqueue_error" };
  }
}

function backoffMinutes(attempt: number): number {
  return Math.min(60, 2 ** Math.max(0, attempt - 1));
}

export async function processAgentEmailOutbox(options?: {
  limit?: number;
  forceSend?: boolean;
}): Promise<{ processed: number; sent: number; failed: number; skipped: number }> {
  const result = { processed: 0, sent: 0, failed: 0, skipped: 0 };
  try {
    if (!hasSupabaseConfig() || !isSupabaseDataMode()) return result;
    if (!agentEmailNotificationsEnabled() && !options?.forceSend) {
      return { ...result, skipped: 0, processed: 0 };
    }
    if (!resendConfigured()) {
      return result;
    }

    const supabase = createSupabaseServiceClient();
    // Never replay known-invalid historical failures into a send storm.
    await supabase
      .from("agent_notification_outbox")
      .update({
        status: "suppressed",
        last_error: "suppressed_invalid_key_backlog",
        updated_at: new Date().toISOString(),
      })
      .in("status", ["queued", "retrying"])
      .ilike("last_error", "%API key is invalid%");

    const now = new Date().toISOString();
    const { data: rows } = await supabase
      .from("agent_notification_outbox")
      .select("*")
      .in("status", ["queued", "retrying"])
      .lte("next_attempt_at", now)
      .order("created_at", { ascending: true })
      .limit(options?.limit ?? 25);

    for (const row of rows ?? []) {
      result.processed += 1;
      const force =
        options?.forceSend ||
        (row.meta as { force_send?: boolean } | null)?.force_send === true;
      if (!agentEmailNotificationsEnabled() && !force) {
        result.skipped += 1;
        continue;
      }

      await supabase
        .from("agent_notification_outbox")
        .update({
          status: "sending",
          attempt_count: Number(row.attempt_count ?? 0) + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("id", row.id)
        .in("status", ["queued", "retrying"]);

      const send = await sendViaResend({
        to: String(row.recipient_email),
        subject: String(row.subject),
        html: String(row.html_body),
        text: String(row.text_body),
        idempotencyKey: String(row.idempotency_key),
        tags: [
          { name: "event_type", value: String(row.event_type).slice(0, 50) },
          { name: "org", value: ALTUS_ORG_SLUG },
        ],
      });

      if (send.ok) {
        await supabase
          .from("agent_notification_outbox")
          .update({
            status: "sent",
            provider: "resend",
            provider_message_id: send.providerMessageId,
            sent_at: new Date().toISOString(),
            last_error: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", row.id)
          .eq("status", "sending");
        result.sent += 1;
        continue;
      }

      // Concurrent flush can hit Resend idempotency; if a sibling already stored
      // a provider id, treat this as accepted rather than a hard failure.
      if (/idempotency/i.test(send.error || "")) {
        const { data: existing } = await supabase
          .from("agent_notification_outbox")
          .select("provider_message_id, status")
          .eq("id", row.id)
          .maybeSingle();
        if (existing?.provider_message_id) {
          await supabase
            .from("agent_notification_outbox")
            .update({
              status: "sent",
              last_error: null,
              updated_at: new Date().toISOString(),
            })
            .eq("id", row.id);
          result.sent += 1;
          continue;
        }
      }

      const attempts = Number(row.attempt_count ?? 0) + 1;
      const maxAttempts = Number(row.max_attempts ?? 5);
      const retrying = attempts < maxAttempts;
      await supabase
        .from("agent_notification_outbox")
        .update({
          status: retrying ? "retrying" : "failed",
          provider: "resend",
          last_error: send.error,
          next_attempt_at: new Date(
            Date.now() + backoffMinutes(attempts) * 60_000,
          ).toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq("id", row.id)
        .eq("status", "sending");
      result.failed += 1;
    }
  } catch (e) {
    console.error(
      JSON.stringify({
        level: "error",
        type: "agent_email_outbox_process_failed",
        message: e instanceof Error ? e.message : "unknown",
      }),
    );
  }
  return result;
}

export async function refreshAgentEmailDeliveryStatuses(limit = 20): Promise<number> {
  if (!hasSupabaseConfig() || !isSupabaseDataMode() || !resendConfigured()) {
    return 0;
  }
  const supabase = createSupabaseServiceClient();
  const { data: rows } = await supabase
    .from("agent_notification_outbox")
    .select("id, provider_message_id, status")
    .eq("provider", "resend")
    .eq("status", "sent")
    .not("provider_message_id", "is", null)
    .order("sent_at", { ascending: false })
    .limit(limit);

  let updated = 0;
  for (const row of rows ?? []) {
    const id = String(row.provider_message_id);
    const status = await fetchResendEmailStatus(id);
    if (!status.ok || !status.lastEvent) continue;
    const event = status.lastEvent.toLowerCase();
    let next: string | null = null;
    if (event === "delivered" || event === "opened" || event === "clicked") {
      next = "delivered";
    }
    if (event === "bounced" || event === "failed" || event === "complained") {
      next = event === "bounced" ? "bounced" : "failed";
    }
    await supabase.from("agent_notification_delivery_events").insert({
      outbox_id: row.id,
      provider: "resend",
      provider_event_id: id,
      event_type: event,
      payload: status.raw ?? {},
    });
    if (!next) continue;
    await supabase
      .from("agent_notification_outbox")
      .update({
        status: next,
        delivered_at:
          next === "delivered" ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id);
    updated += 1;
  }
  return updated;
}

export async function enqueueAppointmentReminders(): Promise<{
  queued24h: number;
  queued1h: number;
}> {
  const out = { queued24h: 0, queued1h: 0 };
  if (!hasSupabaseConfig() || !isSupabaseDataMode()) return out;
  if (!agentEmailNotificationsEnabled()) return out;

  const supabase = createSupabaseServiceClient();
  const now = Date.now();
  const window = async (hours: number, eventType: AgentEmailEventType) => {
    const center = now + hours * 3600_000;
    const from = new Date(center - 15 * 60_000).toISOString();
    const to = new Date(center + 15 * 60_000).toISOString();
    const { data } = await supabase
      .from("lead_appointments")
      .select(
        "id, lead_id, organization_id, scheduled_at, preferred_time_zone, agent_name, agent_id, status",
      )
      .eq("organization_id", ALTUS_ORG_ID)
      .eq("status", "confirmed")
      .gte("scheduled_at", from)
      .lte("scheduled_at", to);

    let queued = 0;
    for (const appt of data ?? []) {
      const { data: lead } = await supabase
        .from("leads")
        .select(
          "id, campaign_id, email, last_name, compliance, assessment_answers, assigned_to",
        )
        .eq("id", appt.lead_id)
        .maybeSingle();
      if (!lead || lead.campaign_id !== HIGHWATER_RETIREMENT_CAMPAIGN_ID) {
        continue;
      }
      if (isSyntheticOrTestLead(lead)) continue;

      let agentEmail: string | null = null;
      if (appt.agent_id) {
        const { data: member } = await supabase
          .from("organization_members")
          .select("profile_id, profiles(email, full_name)")
          .eq("id", appt.agent_id)
          .maybeSingle();
        const profile = member?.profiles as
          | { email?: string; full_name?: string }
          | { email?: string; full_name?: string }[]
          | null;
        const row = Array.isArray(profile) ? profile[0] : profile;
        agentEmail = row?.email ? normalizeEmail(row.email) : null;
      }

      const result = await enqueueAgentEmailNotification({
        eventType,
        organizationId: ALTUS_ORG_ID,
        campaignId: HIGHWATER_RETIREMENT_CAMPAIGN_ID,
        campaignSlug: HIGHWATER_RETIREMENT_CAMPAIGN_SLUG,
        leadId: String(appt.lead_id),
        appointmentId: String(appt.id),
        appointmentStatus: "confirmed",
        appointmentAtIso: String(appt.scheduled_at),
        timeZone: (appt.preferred_time_zone as string) || "America/New_York",
        assignedAgentName: appt.agent_name
          ? String(appt.agent_name)
          : null,
        assignedAgentEmail: agentEmail,
        dedupeGroup: `reminder:${appt.id}:${eventType}`,
      });
      queued += result.queued;
    }
    return queued;
  };

  out.queued24h = await window(24, "appointment_reminder_24h");
  out.queued1h = await window(1, "appointment_reminder_1h");
  return out;
}

/** Safe fire-and-forget wrapper for intake/booking paths. */
export function notifyAgentsBestEffort(
  input: AgentNotificationEnqueueInput,
): void {
  void enqueueAgentEmailNotification(input);
}
