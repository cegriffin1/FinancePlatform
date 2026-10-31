/**
 * In-memory privacy request store (simulation / unit tests).
 * Durable path: PrivacyRequestRepository.
 */
import { randomBytes, randomUUID } from "crypto";
import type {
  PrivacyRequestRecord,
  PrivacyRequestStatus,
  PrivacyRequestType,
} from "@/domain/privacy/privacyRequest";

type Store = {
  requests: PrivacyRequestRecord[];
};

const globalKey = "__altus_privacy_request_store__";

function store(): Store {
  const g = globalThis as typeof globalThis & { [globalKey]?: Store };
  if (!g[globalKey]) g[globalKey] = { requests: [] };
  return g[globalKey];
}

export function resetPrivacyRequestStore() {
  store().requests = [];
}

export function listPrivacyRequestsMemory(filter?: {
  organizationId?: string | null;
}): PrivacyRequestRecord[] {
  const rows = store().requests;
  if (!filter?.organizationId) return [...rows];
  // Exact org match only — never leak null-org or other-tenant rows to operators.
  return rows.filter((r) => r.organization_id === filter.organizationId);
}

export function getPrivacyRequestByReferenceMemory(
  publicReference: string,
): PrivacyRequestRecord | null {
  return (
    store().requests.find((r) => r.public_reference === publicReference) ?? null
  );
}

export function getPrivacyRequestByIdMemory(
  id: string,
): PrivacyRequestRecord | null {
  return store().requests.find((r) => r.id === id) ?? null;
}

export function newPrivacyPublicReference(): string {
  // 12 bytes hex → low predictability; not used as an auth capability.
  return `HW-PR-${randomBytes(12).toString("hex").toUpperCase()}`;
}

export function createPrivacyRequestMemory(input: {
  organizationId?: string | null;
  requestType: PrivacyRequestType;
  requesterName: string;
  requesterEmail: string;
  requesterPhone?: string | null;
  details: string;
  assignedProfileId?: string | null;
}): PrivacyRequestRecord {
  const now = new Date().toISOString();
  const row: PrivacyRequestRecord = {
    id: randomUUID(),
    organization_id: input.organizationId ?? null,
    request_type: input.requestType,
    status: "received",
    requester_name: input.requesterName.trim(),
    requester_email: input.requesterEmail.trim().toLowerCase(),
    requester_phone: input.requesterPhone?.trim() || null,
    details: input.details.trim(),
    public_reference: newPrivacyPublicReference(),
    created_at: now,
    updated_at: now,
    status_note: null,
    assigned_profile_id: input.assignedProfileId ?? null,
    audit: [
      {
        at: now,
        actor: "public_form",
        from_status: null,
        to_status: "received",
        note: "Request received via public privacy form. No automated deletion performed.",
      },
    ],
  };
  store().requests.unshift(row);
  return row;
}

export function updatePrivacyRequestStatusMemory(input: {
  id: string;
  status: PrivacyRequestStatus;
  actor: string;
  note?: string | null;
  organizationId?: string | null;
  assignedProfileId?: string | null;
}): PrivacyRequestRecord | null {
  const row = store().requests.find((r) => r.id === input.id);
  if (!row) return null;
  if (
    input.organizationId &&
    row.organization_id &&
    row.organization_id !== input.organizationId
  ) {
    return null;
  }

  const now = new Date().toISOString();
  const from = row.status;
  let note = input.note?.trim() || null;
  if (input.status === "completed" && row.request_type === "deletion") {
    note = `${note ?? ""} Completion records operational handling only — this API does not delete production customer records.`.trim();
  }

  row.status = input.status;
  row.status_note = note;
  row.updated_at = now;
  if (input.assignedProfileId !== undefined) {
    row.assigned_profile_id = input.assignedProfileId;
  }
  row.audit.push({
    at: now,
    actor: input.actor,
    from_status: from,
    to_status: input.status,
    note,
  });
  return row;
}

/** @deprecated Prefer PrivacyRequestRepository — kept for test imports during transition. */
export const listPrivacyRequests = listPrivacyRequestsMemory;
export const getPrivacyRequestByReference = getPrivacyRequestByReferenceMemory;
export const getPrivacyRequestById = getPrivacyRequestByIdMemory;
export const createPrivacyRequest = createPrivacyRequestMemory;
export const updatePrivacyRequestStatus = updatePrivacyRequestStatusMemory;
