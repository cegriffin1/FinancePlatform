/**
 * Phase 1 calling — device click-to-call (tel:), manual outcomes, no softphone.
 * Phase 2 browser dialer must plug into TelephonyProviderPort without rewriting CRM UX.
 */

export const PHASE1_CALL_OUTCOMES = [
  "Answered",
  "No Answer",
  "Voicemail",
  "Interested",
  "Not Interested",
  "Follow-Up Required",
] as const;

export type Phase1CallOutcome = (typeof PHASE1_CALL_OUTCOMES)[number];

/** Recorded when the agent opens tel: — never a completed call. */
export const PHASE1_CALL_ATTEMPTED = "Attempted" as const;

export type CallConfirmationStatus = "attempted" | "confirmed";

export type NormalizedPhone = {
  raw: string;
  e164ish: string;
  display: string;
  telHref: string | null;
  valid: boolean;
};

/** Digits-only length rules for US-centric beta; keeps international E.164-ish numbers. */
export function normalizePhoneForTel(raw: string | null | undefined): NormalizedPhone {
  const input = String(raw ?? "").trim();
  const digits = input.replace(/\D/g, "");
  let e164ish = "";
  if (digits.length === 10) {
    e164ish = `+1${digits}`;
  } else if (digits.length === 11 && digits.startsWith("1")) {
    e164ish = `+${digits}`;
  } else if (digits.length >= 8 && digits.length <= 15) {
    e164ish = input.startsWith("+") ? `+${digits}` : `+${digits}`;
  }

  const valid = e164ish.length >= 9 && e164ish.length <= 16;
  const display = valid
    ? e164ish.replace(
        /^\+1(\d{3})(\d{3})(\d{4})$/,
        "+1 ($1) $2-$3",
      )
    : input || "No phone on file";

  return {
    raw: input,
    e164ish: valid ? e164ish : "",
    display,
    telHref: valid ? `tel:${e164ish}` : null,
    valid,
  };
}

export function isConfirmedCallOutcome(
  result: string | null | undefined,
): boolean {
  if (!result) return false;
  return (PHASE1_CALL_OUTCOMES as readonly string[]).includes(result);
}

export function isAttemptOnlyCallResult(
  result: string | null | undefined,
): boolean {
  if (!result) return true;
  return (
    result === PHASE1_CALL_ATTEMPTED ||
    result === "Call Attempt" ||
    result.toLowerCase() === "attempted"
  );
}

export function classifyCallActivity(result: string | null | undefined): {
  confirmation: CallConfirmationStatus;
  label: string;
} {
  if (isConfirmedCallOutcome(result)) {
    return { confirmation: "confirmed", label: result! };
  }
  if (isAttemptOnlyCallResult(result)) {
    return { confirmation: "attempted", label: "Attempted (not completed)" };
  }
  // Legacy free-text outcomes still count as agent-confirmed when present.
  return {
    confirmation: "confirmed",
    label: result ?? "Recorded",
  };
}

/** Outcomes that imply meaningful prospect interaction (temperature / SLA). */
export function isMeaningfulPhase1CallOutcome(
  result: string | null | undefined,
): boolean {
  return (
    result === "Answered" ||
    result === "Interested" ||
    result === "Follow-Up Required" ||
    result === "Connected" ||
    result === "Appointment Scheduled"
  );
}

export function suggestedPipelineStageForOutcome(
  outcome: Phase1CallOutcome,
): string | null {
  switch (outcome) {
    case "Answered":
    case "Voicemail":
    case "No Answer":
      return "CONTACTED";
    case "Interested":
      return "QUALIFIED";
    case "Follow-Up Required":
      return "CONTACTED";
    case "Not Interested":
      return "LOST";
    default:
      return null;
  }
}

/**
 * Future Phase 2 softphone / ACS / CCaaS adapter boundary.
 * Phase 1 never implements placeCall — UI uses tel: only.
 */
export type TelephonyProviderPort = {
  readonly id: string;
  readonly mode: "device_tel" | "browser_softphone";
  canPlaceBrowserCall(): boolean;
  /** Phase 2 only — must remain unimplemented/disabled in Phase 1. */
  placeCall?(input: {
    organizationId: string;
    leadId: string;
    toE164: string;
  }): Promise<{ providerCallId: string }>;
};

export const PHASE1_DEVICE_TEL_PORT: TelephonyProviderPort = {
  id: "phase1_device_tel",
  mode: "device_tel",
  canPlaceBrowserCall: () => false,
};
