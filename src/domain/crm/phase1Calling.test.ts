import { describe, expect, it } from "vitest";
import {
  PHASE1_CALL_ATTEMPTED,
  PHASE1_CALL_OUTCOMES,
  PHASE1_DEVICE_TEL_PORT,
  classifyCallActivity,
  isAttemptOnlyCallResult,
  isConfirmedCallOutcome,
  isMeaningfulPhase1CallOutcome,
  normalizePhoneForTel,
  suggestedPipelineStageForOutcome,
} from "@/domain/crm/phase1Calling";

describe("phase1Calling", () => {
  it("builds validated tel: hrefs and rejects empty phones", () => {
    const ok = normalizePhoneForTel("(305) 555-0100");
    expect(ok.valid).toBe(true);
    expect(ok.telHref).toBe("tel:+13055550100");

    const bad = normalizePhoneForTel("n/a");
    expect(bad.valid).toBe(false);
    expect(bad.telHref).toBeNull();
  });

  it("never treats dial click as a confirmed call", () => {
    expect(isAttemptOnlyCallResult(PHASE1_CALL_ATTEMPTED)).toBe(true);
    expect(classifyCallActivity(PHASE1_CALL_ATTEMPTED).confirmation).toBe(
      "attempted",
    );
    expect(isConfirmedCallOutcome(PHASE1_CALL_ATTEMPTED)).toBe(false);
  });

  it("requires the six Phase 1 outcomes for confirmation", () => {
    expect(PHASE1_CALL_OUTCOMES).toEqual([
      "Answered",
      "No Answer",
      "Voicemail",
      "Interested",
      "Not Interested",
      "Follow-Up Required",
    ]);
    for (const o of PHASE1_CALL_OUTCOMES) {
      expect(isConfirmedCallOutcome(o)).toBe(true);
      expect(classifyCallActivity(o).confirmation).toBe("confirmed");
    }
  });

  it("marks meaningful outcomes without treating attempts as answered", () => {
    expect(isMeaningfulPhase1CallOutcome("Answered")).toBe(true);
    expect(isMeaningfulPhase1CallOutcome("Interested")).toBe(true);
    expect(isMeaningfulPhase1CallOutcome(PHASE1_CALL_ATTEMPTED)).toBe(false);
    expect(isMeaningfulPhase1CallOutcome("No Answer")).toBe(false);
  });

  it("suggests pipeline stages and keeps Phase 2 softphone disabled", () => {
    expect(suggestedPipelineStageForOutcome("Interested")).toBe("QUALIFIED");
    expect(suggestedPipelineStageForOutcome("Not Interested")).toBe("LOST");
    expect(PHASE1_DEVICE_TEL_PORT.canPlaceBrowserCall()).toBe(false);
    expect(PHASE1_DEVICE_TEL_PORT.placeCall).toBeUndefined();
  });
});
