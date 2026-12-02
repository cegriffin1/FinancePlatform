/**
 * Communication provider adapters for nurture / transactional sends.
 * Default is synthetic — logs only; never claims external delivery.
 */

export type CommunicationMessage = {
  to: string;
  templateKey: string;
  channel: "email" | "sms";
  orgSlug: string;
  leadId?: string;
  metadata?: Record<string, unknown>;
};

export type CommunicationSendResult = {
  ok: boolean;
  provider: string;
  /** Synthetic adapters never report delivered to an external network. */
  status: "simulated" | "queued" | "failed";
  detail: string;
  at: string;
};

export interface EmailAdapter {
  readonly provider: string;
  sendEmail(message: CommunicationMessage): Promise<CommunicationSendResult>;
}

export interface SmsAdapter {
  readonly provider: string;
  sendSms(message: CommunicationMessage): Promise<CommunicationSendResult>;
}

export type CommunicationAdapter = EmailAdapter & SmsAdapter;

export class SyntheticCommunicationAdapter implements CommunicationAdapter {
  readonly provider = "synthetic";
  readonly logs: CommunicationSendResult[] = [];

  async sendEmail(
    message: CommunicationMessage,
  ): Promise<CommunicationSendResult> {
    const result: CommunicationSendResult = {
      ok: true,
      provider: this.provider,
      status: "simulated",
      detail: `Synthetic email log only (template=${message.templateKey}, org=${message.orgSlug}). Not delivered.`,
      at: new Date().toISOString(),
    };
    this.logs.push(result);
    return result;
  }

  async sendSms(
    message: CommunicationMessage,
  ): Promise<CommunicationSendResult> {
    const result: CommunicationSendResult = {
      ok: true,
      provider: this.provider,
      status: "simulated",
      detail: `Synthetic SMS log only (template=${message.templateKey}, org=${message.orgSlug}). Not delivered.`,
      at: new Date().toISOString(),
    };
    this.logs.push(result);
    return result;
  }
}

let cached: CommunicationAdapter | null = null;

/**
 * Resolve adapter from COMMUNICATION_PROVIDER env (default: synthetic).
 * Unknown providers fall back to synthetic so production never silently
 * claims a live send path that is not wired.
 */
export function resolveCommunicationAdapter(
  env: NodeJS.ProcessEnv = process.env,
): CommunicationAdapter {
  const raw = String(env.COMMUNICATION_PROVIDER ?? "synthetic")
    .trim()
    .toLowerCase();
  if (raw === "synthetic" || raw === "" || raw === "none") {
    if (!cached || cached.provider !== "synthetic") {
      cached = new SyntheticCommunicationAdapter();
    }
    return cached;
  }
  // Transactional agent alerts use the dedicated Resend outbox
  // (`agentEmailNotifications`) rather than this nurture adapter.
  // Unknown providers fall back to synthetic so production never silently
  // claims a live nurture send path that is not wired.
  if (!cached || cached.provider !== "synthetic") {
    cached = new SyntheticCommunicationAdapter();
  }
  return cached;
}

/** Test helper — clears cached singleton. */
export function resetCommunicationAdapterCache(): void {
  cached = null;
}
