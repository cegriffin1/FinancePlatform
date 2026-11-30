/**
 * Persist retirement assessment next-step selection on the simulation store.
 * External lead distribution remains disabled (held / unassigned).
 */

import { createId } from "@/lib/safeId";
import {
  getSimStore,
  type SimLead,
} from "@/application/growth/simulationStore";
import type { RetirementNextStepId } from "@/domain/brand/highwater";

export type ApplyRetirementNextStepInput = {
  leadId: string;
  nextStep: RetirementNextStepId;
  tags: string[];
  preferredCallbackContact?: string;
  preferredCallbackWindow?: string;
};

export type ApplyRetirementNextStepResult =
  | {
      ok: true;
      lead: SimLead;
      nextStep: RetirementNextStepId;
      tags: string[];
      confirmationPath: string;
    }
  | { ok: false; code: "NOT_FOUND"; error: string };

function nowIso() {
  return new Date().toISOString();
}

function confirmationPathFor(nextStep: RetirementNextStepId): string {
  switch (nextStep) {
    case "consultation":
      return "/assessment/retirement/confirmation/consultation";
    case "callback":
      return "/assessment/retirement/confirmation/callback";
    case "resources":
      return "/assessment/retirement/confirmation/resources";
    default:
      return "/assessment/retirement/confirmation/resources";
  }
}

function mergeTags(existing: string[] | undefined, incoming: string[]): string[] {
  const set = new Set<string>();
  for (const t of existing ?? []) {
    const v = t.trim();
    if (v) set.add(v);
  }
  for (const t of incoming) {
    const v = t.trim();
    if (v) set.add(v);
  }
  return [...set];
}

function readExistingTags(lead: SimLead): string[] {
  const soft = (lead as SimLead & { tags?: string[] }).tags;
  if (Array.isArray(soft)) return soft.filter((t) => typeof t === "string");
  const raw = lead.assessment_answers.tags;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((t): t is string => typeof t === "string");
    }
  } catch {
    /* comma-separated fallback */
  }
  return raw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

function appendEvent(
  lead: SimLead,
  eventType: string,
  payload: Record<string, unknown>,
) {
  const store = getSimStore();
  store.events.push({
    id: createId(),
    organization_id:
      lead.organization_id ??
      lead.assigned_organization_id ??
      store.organizations[0]!.id,
    lead_id: lead.id,
    event_type: eventType,
    occurred_at: nowIso(),
    actor_profile_id: null,
    payload,
    created_at: nowIso(),
  });
}

/**
 * Apply next-step selection: answers + tags, keep distribution held/unassigned,
 * append audit events. Does not activate external distribution.
 */
export function applyRetirementNextStep(
  input: ApplyRetirementNextStepInput,
): ApplyRetirementNextStepResult {
  const store = getSimStore();
  const lead = store.leads.find((l) => l.id === input.leadId);
  if (!lead) {
    return { ok: false, code: "NOT_FOUND", error: "Lead not found." };
  }

  const tags = mergeTags(readExistingTags(lead), input.tags);

  lead.assessment_answers = {
    ...lead.assessment_answers,
    next_step: input.nextStep,
    tags: JSON.stringify(tags),
  };

  if (input.preferredCallbackContact) {
    lead.assessment_answers.preferred_callback_contact =
      input.preferredCallbackContact;
    lead.preferred_contact = input.preferredCallbackContact;
  }
  if (input.preferredCallbackWindow) {
    lead.assessment_answers.preferred_callback_window =
      input.preferredCallbackWindow;
  }

  (lead as SimLead & { tags?: string[] }).tags = tags;

  // External distribution disabled for Highwater independent acquisition foundation.
  lead.distribution_status = "held";
  if (input.nextStep === "resources" || input.nextStep === "callback") {
    lead.status = lead.status === "converted" ? lead.status : "nurture";
  }
  lead.assigned_organization_id = null;
  lead.updated_at = nowIso();

  appendEvent(lead, "next_step_selected", {
    next_step: input.nextStep,
    tags,
  });

  if (input.nextStep === "callback") {
    appendEvent(lead, "callback_requested", {
      preferred_callback_contact:
        input.preferredCallbackContact ?? lead.preferred_contact ?? null,
      preferred_callback_window: input.preferredCallbackWindow ?? null,
    });
  }
  if (input.nextStep === "resources") {
    appendEvent(lead, "resources_requested", { tags });
  }
  if (input.nextStep === "consultation") {
    appendEvent(lead, "consultation_requested", { tags });
  }

  return {
    ok: true,
    lead,
    nextStep: input.nextStep,
    tags,
    confirmationPath: confirmationPathFor(input.nextStep),
  };
}
