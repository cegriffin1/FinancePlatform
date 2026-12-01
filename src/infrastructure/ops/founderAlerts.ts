/**
 * Founder / on-call alert dispatch — free sinks only.
 *
 * Delivery channels (any configured):
 * 1. ALTUS_FOUNDER_ALERT_WEBHOOK_URL — Discord/Slack/generic HTTPS webhook
 * 2. Durable Supabase table `ops_alert_events` (service role) when present
 *
 * Always structured-logs. Never includes PII, tokens, or secrets.
 */

import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { hasSupabaseConfig } from "@/lib/env";
import { isSupabaseDataMode } from "@/lib/dataMode";

export const FOUNDER_ALERT_TYPES = [
  "lead_submission_failure",
  "new_lead_received",
  "rate_limit_backend_failure",
  "elevated_429",
  "elevated_5xx",
  "crm_persistence_failure",
  "campaign_intake_unavailable",
  "bot_protection_failure",
  "compliance_block",
  "alert_delivery_test",
  "appointment_request",
  "appointment_confirmed",
  "appointment_rescheduled",
  "appointment_cancelled",
  "appointment_upcoming",
  "calendar_sync_failure",
] as const;

export type FounderAlertType = (typeof FOUNDER_ALERT_TYPES)[number];

export type FounderAlert = {
  type: FounderAlertType;
  severity: "info" | "warning" | "critical";
  message: string;
  meta?: Record<string, unknown>;
};

export type FounderAlertDeliveryResult = {
  logged: boolean;
  webhook: "sent" | "skipped" | "failed";
  durable: "inserted" | "skipped" | "failed";
  id?: string;
};

function sanitizeMeta(
  meta?: Record<string, unknown>,
): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  return Object.fromEntries(
    Object.entries(meta).filter(
      ([k]) => !/password|token|secret|key|authorization|cookie|email|phone/i.test(k),
    ),
  );
}

function webhookUrl(): string | null {
  const raw = process.env.ALTUS_FOUNDER_ALERT_WEBHOOK_URL?.trim();
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

async function deliverWebhook(
  alert: FounderAlert,
  safeMeta?: Record<string, unknown>,
): Promise<"sent" | "skipped" | "failed"> {
  const url = webhookUrl();
  if (!url) return "skipped";
  try {
    // `text` for Slack-style sinks; `content` required for Discord incoming webhooks.
    const summary = `[ALTUS ${alert.severity.toUpperCase()}] ${alert.type}: ${alert.message}`;
    const payload = {
      content: summary,
      text: summary,
      type: alert.type,
      severity: alert.severity,
      message: alert.message,
      meta: safeMeta ?? {},
      at: new Date().toISOString(),
      environment: process.env.ALTUS_ENVIRONMENT ?? process.env.NODE_ENV ?? "unknown",
    };
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "User-Agent": "ALTUS-FounderAlerts/1.0",
    };
    // Optional bearer for authenticated sinks (Discord/Slack ignore unknown headers).
    const auth =
      process.env.ALTUS_FOUNDER_ALERT_WEBHOOK_AUTH?.trim() ||
      process.env.ALTUS_OPS_ALERT_TEST_SECRET?.trim() ||
      "";
    if (auth) headers.Authorization = `Bearer ${auth}`;

    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8_000),
    });
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

async function deliverDurable(
  alert: FounderAlert,
  safeMeta?: Record<string, unknown>,
): Promise<{ status: "inserted" | "skipped" | "failed"; id?: string }> {
  if (!hasSupabaseConfig() || !isSupabaseDataMode()) {
    return { status: "skipped" };
  }
  try {
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("ops_alert_events")
      .insert({
        alert_type: alert.type,
        severity: alert.severity,
        message: alert.message,
        meta: safeMeta ?? {},
        environment: process.env.ALTUS_ENVIRONMENT ?? process.env.NODE_ENV ?? "unknown",
      })
      .select("id")
      .maybeSingle();
    if (error) return { status: "failed" };
    return { status: "inserted", id: data?.id as string | undefined };
  } catch {
    return { status: "failed" };
  }
}

/** Dispatch a founder alert to all configured free sinks. */
export async function dispatchFounderAlert(
  alert: FounderAlert,
): Promise<FounderAlertDeliveryResult> {
  const safeMeta = sanitizeMeta(alert.meta);
  console.error(
    JSON.stringify({
      level: "alert",
      type: alert.type,
      severity: alert.severity,
      message: alert.message,
      meta: safeMeta,
      at: new Date().toISOString(),
    }),
  );

  const [webhook, durable] = await Promise.all([
    deliverWebhook(alert, safeMeta),
    deliverDurable(alert, safeMeta),
  ]);

  return {
    logged: true,
    webhook,
    durable: durable.status,
    id: durable.id,
  };
}

/** True when at least one push/durable sink beyond console is configured. */
export function founderAlertSinksConfigured(): {
  webhook: boolean;
  durableMode: boolean;
} {
  return {
    webhook: Boolean(webhookUrl()),
    durableMode: hasSupabaseConfig() && isSupabaseDataMode(),
  };
}
