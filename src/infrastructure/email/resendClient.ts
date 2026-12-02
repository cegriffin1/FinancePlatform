/**
 * Minimal Resend HTTP client (no paid SDK dependency).
 * Free tier: 3,000 emails/month, 100/day. Never claims inbox delivery from accept alone.
 */

import {
  agentEmailFromAddress,
  agentEmailFromDisplayName,
  resendApiKey,
} from "@/application/notifications/agentEmailConfig";

export type ResendSendInput = {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
  tags?: Array<{ name: string; value: string }>;
};

export type ResendSendResult =
  | {
      ok: true;
      status: "accepted";
      providerMessageId: string;
      raw: unknown;
    }
  | {
      ok: false;
      status: "failed" | "not_configured";
      error: string;
      httpStatus?: number;
      raw?: unknown;
    };

export function resendConfigured(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return Boolean(resendApiKey(env));
}

export async function sendViaResend(
  input: ResendSendInput,
  env: NodeJS.ProcessEnv = process.env,
): Promise<ResendSendResult> {
  const apiKey = resendApiKey(env);
  if (!apiKey) {
    return {
      ok: false,
      status: "not_configured",
      error: "RESEND_API_KEY is not configured",
    };
  }

  const fromEmail = agentEmailFromAddress(env);
  const fromName = agentEmailFromDisplayName(env);
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
  if (input.idempotencyKey) {
    headers["Idempotency-Key"] = input.idempotencyKey.slice(0, 256);
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers,
      body: JSON.stringify({
        from: `${fromName} <${fromEmail}>`,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
        tags: input.tags,
      }),
      signal: AbortSignal.timeout(12_000),
    });
    const raw = await res.json().catch(() => ({}));
    if (!res.ok) {
      const message =
        typeof (raw as { message?: string })?.message === "string"
          ? (raw as { message: string }).message
          : `Resend HTTP ${res.status}`;
      return {
        ok: false,
        status: "failed",
        error: message,
        httpStatus: res.status,
        raw,
      };
    }
    const id = String((raw as { id?: string })?.id ?? "");
    if (!id) {
      return {
        ok: false,
        status: "failed",
        error: "Resend accepted request without message id",
        httpStatus: res.status,
        raw,
      };
    }
    return {
      ok: true,
      status: "accepted",
      providerMessageId: id,
      raw,
    };
  } catch (e) {
    return {
      ok: false,
      status: "failed",
      error: e instanceof Error ? e.message : "Resend request failed",
    };
  }
}

export async function fetchResendEmailStatus(
  providerMessageId: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<{ ok: boolean; lastEvent?: string; raw?: unknown; error?: string }> {
  const apiKey = resendApiKey(env);
  if (!apiKey) return { ok: false, error: "RESEND_API_KEY is not configured" };
  try {
    const res = await fetch(
      `https://api.resend.com/emails/${encodeURIComponent(providerMessageId)}`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(10_000),
      },
    );
    const raw = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error:
          typeof (raw as { message?: string })?.message === "string"
            ? (raw as { message: string }).message
            : `Resend HTTP ${res.status}`,
        raw,
      };
    }
    const lastEvent =
      typeof (raw as { last_event?: string })?.last_event === "string"
        ? (raw as { last_event: string }).last_event
        : undefined;
    return { ok: true, lastEvent, raw };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Resend status lookup failed",
    };
  }
}
