import { describe, expect, it, vi, beforeEach } from "vitest";
import { DurableCrmService } from "@/application/crm/DurableCrmService";
import { PHASE1_CALL_ATTEMPTED } from "@/domain/crm/phase1Calling";

function mockClient(handlers: {
  lead?: Record<string, unknown> | null;
  attempts?: unknown[];
  notes?: unknown[];
  followUps?: unknown[];
  insertErrors?: Record<string, { message: string } | null>;
}) {
  const from = vi.fn((table: string) => {
    const chain: Record<string, unknown> = {};
    const self = () => chain;
    chain.select = vi.fn(self);
    chain.eq = vi.fn(self);
    chain.order = vi.fn(self);
    chain.limit = vi.fn(self);
    chain.update = vi.fn(self);
    chain.maybeSingle = vi.fn(async () => {
      if (table === "leads") {
        return { data: handlers.lead ?? null, error: null };
      }
      return { data: { id: "ok" }, error: null };
    });
    chain.insert = vi.fn(async (payload: unknown) => {
      const err = handlers.insertErrors?.[table] ?? null;
      return { data: payload, error: err };
    });
    // terminal for list queries
    chain.then = undefined;
    // Make awaitable for Promise.all select chains: returning thenable
    Object.assign(chain, {
      then: (
        resolve: (v: { data: unknown; error: null }) => void,
      ) => {
        if (table === "crm_contact_attempts") {
          resolve({ data: handlers.attempts ?? [], error: null });
        } else if (table === "crm_notes") {
          resolve({ data: handlers.notes ?? [], error: null });
        } else if (table === "crm_follow_ups") {
          resolve({ data: handlers.followUps ?? [], error: null });
        } else if (table === "lead_events") {
          resolve({ data: null, error: null });
        } else {
          resolve({ data: handlers.lead ?? null, error: null });
        }
      },
    });
    return chain;
  });
  return { from } as never;
}

describe("DurableCrmService persistence", () => {
  const org = "c58a5c1b-53ef-4913-8948-2f9915006ee2";
  const leadId = "ee397c02-61a5-4785-a64d-097926a90bbe";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null for missing tenant lead (no sim fallback)", async () => {
    const svc = new DurableCrmService(
      mockClient({ lead: null }),
    );
    await expect(svc.getLeadForOrganization(leadId, org)).resolves.toBeNull();
  });

  it("hydrates CRM artifacts and records attempted vs confirmed calls", async () => {
    const leadRow = {
      id: leadId,
      organization_id: org,
      campaign_id: "0abadf33-85fa-42e6-9f44-36f620e9e49e",
      first_name: "Synth",
      last_name: "Prospect",
      phone: "5550100999",
      email: "synth@example.com",
      territory: "FL",
      crm_pipeline_stage: "NEW",
      assessment_answers: {},
      attribution: { utm_source: "meta" },
      created_at: new Date().toISOString(),
    };

    const inserts: Array<{ table: string; payload: unknown }> = [];
    const client = {
      from: vi.fn((table: string) => {
        const api: Record<string, unknown> = {};
        const self = () => api;
        api.select = vi.fn(self);
        api.eq = vi.fn(self);
        api.order = vi.fn(self);
        api.update = vi.fn(self);
        api.maybeSingle = vi.fn(async () => ({ data: leadRow, error: null }));
        api.insert = vi.fn(async (payload: unknown) => {
          inserts.push({ table, payload });
          return { data: payload, error: null };
        });
        // Awaitable query builder for hydrate lists
        api.then = (
          resolve: (v: { data: unknown; error: null }) => void,
        ) => {
          if (table === "leads") resolve({ data: leadRow, error: null });
          else resolve({ data: [], error: null });
        };
        return api;
      }),
    } as never;

    const svc = new DurableCrmService(client);
    const lead = await svc.getLeadForOrganization(leadId, org);
    expect(lead).not.toBeNull();
    expect(lead!.organization_id).toBe(org);
    expect(lead!.pipeline_stage).toBe("NEW");

    const afterAttempt = await svc.recordContactAttempt(lead!, {
      channel: "call",
      result: PHASE1_CALL_ATTEMPTED,
      confirmation: "attempted",
      createdBy: "not-a-uuid",
    });
    expect(
      inserts.some(
        (i) =>
          i.table === "crm_contact_attempts" &&
          (i.payload as { result: string }).result === PHASE1_CALL_ATTEMPTED,
      ),
    ).toBe(true);

    await svc.recordContactAttempt(afterAttempt, {
      channel: "call",
      result: "Answered",
      confirmation: "confirmed",
    });
    expect(
      inserts.some(
        (i) =>
          i.table === "crm_contact_attempts" &&
          (i.payload as { result: string }).result === "Answered",
      ),
    ).toBe(true);

    await svc.addNote(afterAttempt, "E2E synthetic note");
    expect(inserts.some((i) => i.table === "crm_notes")).toBe(true);
  });
});
