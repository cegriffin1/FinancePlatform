"use client";

/**
 * Phase 1 Call Lead — validated tel: link + manual dial fallback.
 * Never implies browser softphone or a completed call.
 */

import { useState } from "react";
import {
  normalizePhoneForTel,
  PHASE1_DEVICE_TEL_PORT,
} from "@/domain/crm/phase1Calling";

type Props = {
  phone: string | null | undefined;
  disabled?: boolean;
  onDialAttempt: () => void;
  onRecordOutcome: () => void;
};

export function CallLeadAction({
  phone,
  disabled,
  onDialAttempt,
  onRecordOutcome,
}: Props) {
  const normalized = normalizePhoneForTel(phone);
  const [copied, setCopied] = useState(false);
  const softphoneOff = !PHASE1_DEVICE_TEL_PORT.canPlaceBrowserCall();

  async function copyNumber() {
    if (!normalized.e164ish && !normalized.raw) return;
    try {
      await navigator.clipboard.writeText(
        normalized.e164ish || normalized.raw,
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      aria-label="Call lead"
      className="overflow-hidden rounded-[16px] border border-[var(--altus-border)] bg-[linear-gradient(145deg,#0b1f33,#12324f_45%,#0074C8)] p-5 text-white shadow-[var(--altus-shadow)]"
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/70">
        Phase 1 · your phone
      </p>
      <h2 className="mt-2 font-[family-name:var(--font-display)] text-2xl tracking-tight">
        Call Lead
      </h2>
      <p className="mt-2 text-sm text-white/85">
        ALTUS opens your device dialer. Clicking Call is an{" "}
        <strong className="font-semibold text-white">attempt</strong> only —
        confirm the outcome after you hang up.
      </p>
      <p className="mt-3 font-mono text-lg tracking-wide">{normalized.display}</p>

      <div className="mt-5 flex flex-wrap gap-2">
        {normalized.telHref ? (
          <a
            href={normalized.telHref}
            aria-disabled={disabled || undefined}
            className={`inline-flex min-h-12 items-center justify-center rounded-md bg-white px-5 text-sm font-bold text-[var(--altus-blue)] ${disabled ? "pointer-events-none opacity-50" : ""}`}
            onClick={() => {
              if (disabled) return;
              onDialAttempt();
              onRecordOutcome();
            }}
          >
            Call Lead
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex min-h-12 items-center justify-center rounded-md bg-white/30 px-5 text-sm font-bold text-white"
          >
            Call unavailable
          </button>
        )}
        <button
          type="button"
          disabled={disabled || (!normalized.e164ish && !normalized.raw)}
          onClick={() => void copyNumber()}
          className="inline-flex min-h-12 items-center justify-center rounded-md border border-white/40 px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          {copied ? "Copied" : "Copy number"}
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={onRecordOutcome}
          className="inline-flex min-h-12 items-center justify-center rounded-md border border-white/40 px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          Record outcome
        </button>
      </div>

      {!normalized.valid ? (
        <p className="mt-3 text-xs text-amber-100" role="status">
          Phone number is missing or invalid. Copy is unavailable for dialing —
          update the lead contact details before calling.
        </p>
      ) : (
        <p className="mt-3 text-xs text-white/75">
          Mobile: native dialer. Desktop: your OS calling app if installed.
          Manual fallback: copy the number and dial outside ALTUS.
          {softphoneOff
            ? " Browser dialer is Phase 2 — not enabled for this beta."
            : null}
        </p>
      )}
    </section>
  );
}
