"use client";

/**
 * Phase 1 post-dial outcome capture.
 * tel: opens the device dialer — ALTUS never claims a completed softphone call.
 */

import { useEffect, useState } from "react";
import {
  PHASE1_CALL_OUTCOMES,
  suggestedPipelineStageForOutcome,
  type Phase1CallOutcome,
  normalizePhoneForTel,
} from "@/domain/crm/phase1Calling";

type Props = {
  open: boolean;
  busy?: boolean;
  phone: string;
  onClose: () => void;
  onSave: (input: {
    result: Phase1CallOutcome;
    note: string;
    callbackAt: string;
    pipelineStage?: string;
  }) => Promise<void>;
};

export function CallOutcomePanel({
  open,
  busy,
  phone,
  onClose,
  onSave,
}: Props) {
  const [result, setResult] = useState<Phase1CallOutcome>("Answered");
  const [note, setNote] = useState("");
  const [callbackAt, setCallbackAt] = useState("");
  const [pipelineStage, setPipelineStage] = useState("");
  const normalized = normalizePhoneForTel(phone);

  useEffect(() => {
    if (!open) return;
    const suggested = suggestedPipelineStageForOutcome(result);
    setPipelineStage(suggested ?? "");
  }, [open, result]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Record call outcome"
    >
      <div className="w-full max-w-md rounded-t-[16px] bg-white p-5 shadow-xl sm:rounded-[16px]">
        <p className="text-[11px] font-bold uppercase tracking-wide text-[var(--altus-text-secondary)]">
          Call outcome · Phase 1 click-to-call
        </p>
        <h2 className="mt-1 text-lg font-bold text-[var(--altus-text)]">
          Confirm what happened
        </h2>
        <p className="mt-2 text-sm text-[var(--altus-text-secondary)]">
          Dialed via your phone{normalized.valid ? ` (${normalized.display})` : ""}
          . Saving below marks a <strong>confirmed</strong> outcome. Opening the
          dialer alone is only an attempt.
        </p>

        <fieldset className="mt-4">
          <legend className="text-sm font-semibold">Outcome</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {PHASE1_CALL_OUTCOMES.map((o) => {
              const selected = result === o;
              return (
                <button
                  key={o}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setResult(o)}
                  className={`min-h-11 rounded-md border px-2 text-sm font-semibold ${
                    selected
                      ? "border-[var(--altus-blue)] bg-[var(--altus-soft)] text-[var(--altus-blue)]"
                      : "border-[var(--altus-border)] bg-white text-[var(--altus-text)]"
                  }`}
                >
                  {o}
                </button>
              );
            })}
          </div>
        </fieldset>

        <label className="mt-4 block text-sm font-semibold">
          Notes
          <textarea
            className="mt-1 w-full rounded-md border border-[var(--altus-border)] px-3 py-2 text-sm font-normal"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What did you learn?"
          />
        </label>

        <label className="mt-3 block text-sm font-semibold">
          Schedule follow-up
          <input
            type="datetime-local"
            className="mt-1 min-h-11 w-full rounded-md border border-[var(--altus-border)] px-3 text-sm font-normal"
            value={callbackAt}
            onChange={(e) => setCallbackAt(e.target.value)}
          />
        </label>

        <label className="mt-3 block text-sm font-semibold">
          Pipeline stage
          <select
            className="mt-1 min-h-11 w-full rounded-md border border-[var(--altus-border)] px-3 text-sm font-normal"
            value={pipelineStage}
            onChange={(e) => setPipelineStage(e.target.value)}
          >
            <option value="">Keep current stage</option>
            <option value="CONTACTED">CONTACTED</option>
            <option value="QUALIFIED">QUALIFIED</option>
            <option value="OPPORTUNITY">OPPORTUNITY</option>
            <option value="APPOINTMENT_SET">APPOINTMENT_SET</option>
            <option value="NURTURE">NURTURE</option>
            <option value="LOST">LOST</option>
          </select>
        </label>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            className="min-h-11 flex-1 rounded-md bg-[var(--altus-blue)] px-4 text-sm font-semibold text-white disabled:opacity-50"
            onClick={() =>
              void onSave({
                result,
                note,
                callbackAt,
                pipelineStage: pipelineStage || undefined,
              })
            }
          >
            Save confirmed outcome
          </button>
          <button
            type="button"
            disabled={busy}
            className="min-h-11 rounded-md border border-[var(--altus-border)] px-4 text-sm font-semibold"
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
