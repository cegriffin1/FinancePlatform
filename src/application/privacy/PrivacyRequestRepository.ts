/**
 * Dual-mode privacy request persistence.
 * - simulation / unit tests → in-memory store
 * - ALTUS_DATA_MODE=supabase + service role → durable tables
 *
 * Public clients never query these tables directly (RLS + no grants).
 */
import { isSupabaseDataMode } from "@/lib/dataMode";
import { hasSupabaseConfig } from "@/lib/env";
import { logAltusError } from "@/lib/observability";
import type {
  PrivacyRequestRecord,
  PrivacyRequestStatus,
  PrivacyRequestType,
} from "@/domain/privacy/privacyRequest";
import {
  createPrivacyRequestMemory,
  getPrivacyRequestByIdMemory,
  getPrivacyRequestByReferenceMemory,
  listPrivacyRequestsMemory,
  newPrivacyPublicReference,
  updatePrivacyRequestStatusMemory,
} from "@/application/privacy/privacyRequestStore";

export function isDurablePrivacyRequestsEnabled(): boolean {
  return (
    isSupabaseDataMode() &&
    hasSupabaseConfig() &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY)
  );
}

type DbRequestRow = {
  id: string;
  organization_id: string | null;
  request_type: string;
  status: string;
  requester_name: string;
  requester_email: string;
  requester_phone: string | null;
  details: string;
  public_reference: string;
  status_note: string | null;
  assigned_profile_id: string | null;
  created_at: string;
  updated_at: string;
};

type DbEventRow = {
  created_at: string;
  actor: string;
  from_status: string | null;
  to_status: string;
  note: string | null;
};

function mapRow(
  row: DbRequestRow,
  events: DbEventRow[] = [],
): PrivacyRequestRecord {
  return {
    id: row.id,
    organization_id: row.organization_id,
    request_type: row.request_type as PrivacyRequestType,
    status: row.status as PrivacyRequestStatus,
    requester_name: row.requester_name,
    requester_email: row.requester_email,
    requester_phone: row.requester_phone,
    details: row.details,
    public_reference: row.public_reference,
    created_at: row.created_at,
    updated_at: row.updated_at,
    status_note: row.status_note,
    assigned_profile_id: row.assigned_profile_id,
    audit: events.map((e) => ({
      at: e.created_at,
      actor: e.actor,
      from_status: (e.from_status as PrivacyRequestStatus | null) ?? null,
      to_status: e.to_status as PrivacyRequestStatus,
      note: e.note,
    })),
  };
}

async function loadEvents(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  requestId: string,
): Promise<DbEventRow[]> {
  const { data, error } = await supabase
    .from("privacy_request_events")
    .select("created_at,actor,from_status,to_status,note")
    .eq("privacy_request_id", requestId)
    .order("created_at", { ascending: true });
  if (error) {
    logAltusError("DATABASE_ERROR", "Privacy request events load failed", {
      reason: error.message,
    });
    return [];
  }
  return (data ?? []) as DbEventRow[];
}

export async function createPrivacyRequest(input: {
  organizationId?: string | null;
  requestType: PrivacyRequestType;
  requesterName: string;
  requesterEmail: string;
  requesterPhone?: string | null;
  details: string;
}): Promise<PrivacyRequestRecord> {
  if (!isDurablePrivacyRequestsEnabled()) {
    return createPrivacyRequestMemory(input);
  }

  try {
    const { createSupabaseServiceClient } = await import(
      "@/infrastructure/supabase/admin"
    );
    const supabase = createSupabaseServiceClient();
    const publicReference = newPrivacyPublicReference();
    const payload = {
      organization_id: input.organizationId ?? null,
      request_type: input.requestType,
      status: "received",
      requester_name: input.requesterName.trim(),
      requester_email: input.requesterEmail.trim().toLowerCase(),
      requester_phone: input.requesterPhone?.trim() || null,
      details: input.details.trim(),
      public_reference: publicReference,
      status_note: null,
      assigned_profile_id: null,
    };

    const { data, error } = await supabase
      .from("privacy_requests")
      .insert(payload)
      .select("*")
      .single();

    if (error || !data) {
      logAltusError("DATABASE_ERROR", "Privacy request insert failed", {
        reason: error?.message ?? "no row",
      });
      throw new Error("Unable to save privacy request");
    }

    const row = data as DbRequestRow;
    const note =
      "Request received via public privacy form. No automated deletion performed.";
    await supabase.from("privacy_request_events").insert({
      privacy_request_id: row.id,
      organization_id: row.organization_id,
      actor: "public_form",
      actor_profile_id: null,
      from_status: null,
      to_status: "received",
      note,
      payload: {},
    });

    // Coarse platform audit (best-effort)
    try {
      await supabase.from("audit_logs").insert({
        organization_id: row.organization_id,
        actor_profile_id: null,
        action: "privacy_request_received",
        entity_type: "privacy_request",
        entity_id: row.id,
        metadata: {
          request_type: row.request_type,
          public_reference: row.public_reference,
        },
      });
    } catch {
      /* non-fatal */
    }

    const events = await loadEvents(supabase, row.id);
    return mapRow(row, events);
  } catch (e) {
    logAltusError("DATABASE_ERROR", "Privacy request create unavailable", {
      reason: e instanceof Error ? e.message : "unknown",
    });
    // Fail closed in durable mode — do not silently fall back to memory.
    throw e instanceof Error ? e : new Error("Unable to save privacy request");
  }
}

export async function listPrivacyRequests(input: {
  organizationId: string | null;
}): Promise<PrivacyRequestRecord[]> {
  if (!input.organizationId) return [];

  if (!isDurablePrivacyRequestsEnabled()) {
    return listPrivacyRequestsMemory({
      organizationId: input.organizationId,
    }).filter((r) => r.organization_id === input.organizationId);
  }

  try {
    const { createSupabaseServiceClient } = await import(
      "@/infrastructure/supabase/admin"
    );
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("privacy_requests")
      .select("*")
      .eq("organization_id", input.organizationId)
      .order("created_at", { ascending: false })
      .limit(200);

    if (error) {
      logAltusError("DATABASE_ERROR", "Privacy request list failed", {
        reason: error.message,
      });
      return [];
    }

    const rows = (data ?? []) as DbRequestRow[];
    const mapped: PrivacyRequestRecord[] = [];
    for (const row of rows) {
      const events = await loadEvents(supabase, row.id);
      mapped.push(mapRow(row, events));
    }
    return mapped;
  } catch (e) {
    logAltusError("DATABASE_ERROR", "Privacy request list unavailable", {
      reason: e instanceof Error ? e.message : "unknown",
    });
    return [];
  }
}

export async function getPrivacyRequestForOrg(input: {
  id: string;
  organizationId: string;
}): Promise<PrivacyRequestRecord | null> {
  if (!isDurablePrivacyRequestsEnabled()) {
    const row = getPrivacyRequestByIdMemory(input.id);
    if (!row) return null;
    if (row.organization_id && row.organization_id !== input.organizationId) {
      return null;
    }
    return row;
  }

  try {
    const { createSupabaseServiceClient } = await import(
      "@/infrastructure/supabase/admin"
    );
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("privacy_requests")
      .select("*")
      .eq("id", input.id)
      .eq("organization_id", input.organizationId)
      .maybeSingle();
    if (error) {
      logAltusError("DATABASE_ERROR", "Privacy request get failed", {
        reason: error.message,
      });
      return null;
    }
    if (!data) return null;
    const row = data as DbRequestRow;
    const events = await loadEvents(supabase, row.id);
    return mapRow(row, events);
  } catch (e) {
    logAltusError("DATABASE_ERROR", "Privacy request get unavailable", {
      reason: e instanceof Error ? e.message : "unknown",
    });
    return null;
  }
}

/** Public confirmation lookup by opaque reference — returns non-sensitive status only. */
export async function getPublicPrivacyRequestStatus(
  publicReference: string,
): Promise<{
  publicReference: string;
  status: PrivacyRequestStatus;
  requestType: PrivacyRequestType;
  createdAt: string;
  updatedAt: string;
} | null> {
  if (!isDurablePrivacyRequestsEnabled()) {
    const row = getPrivacyRequestByReferenceMemory(publicReference);
    if (!row) return null;
    return {
      publicReference: row.public_reference,
      status: row.status,
      requestType: row.request_type,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  try {
    const { createSupabaseServiceClient } = await import(
      "@/infrastructure/supabase/admin"
    );
    const supabase = createSupabaseServiceClient();
    const { data, error } = await supabase
      .from("privacy_requests")
      .select(
        "public_reference,status,request_type,created_at,updated_at",
      )
      .eq("public_reference", publicReference)
      .maybeSingle();
    if (error || !data) return null;
    return {
      publicReference: data.public_reference as string,
      status: data.status as PrivacyRequestStatus,
      requestType: data.request_type as PrivacyRequestType,
      createdAt: data.created_at as string,
      updatedAt: data.updated_at as string,
    };
  } catch {
    return null;
  }
}

export async function updatePrivacyRequestStatus(input: {
  id: string;
  status: PrivacyRequestStatus;
  actor: string;
  actorProfileId?: string | null;
  note?: string | null;
  organizationId: string;
  assignedProfileId?: string | null;
}): Promise<PrivacyRequestRecord | null> {
  if (!isDurablePrivacyRequestsEnabled()) {
    return updatePrivacyRequestStatusMemory({
      id: input.id,
      status: input.status,
      actor: input.actor,
      note: input.note,
      organizationId: input.organizationId,
      assignedProfileId: input.assignedProfileId,
    });
  }

  try {
    const { createSupabaseServiceClient } = await import(
      "@/infrastructure/supabase/admin"
    );
    const supabase = createSupabaseServiceClient();
    const existing = await getPrivacyRequestForOrg({
      id: input.id,
      organizationId: input.organizationId,
    });
    if (!existing) return null;

    let note = input.note?.trim() || null;
    if (input.status === "completed" && existing.request_type === "deletion") {
      note = `${note ?? ""} Completion records operational handling only — this API does not delete production customer records.`.trim();
    }

    const patch: Record<string, unknown> = {
      status: input.status,
      status_note: note,
      updated_at: new Date().toISOString(),
    };
    if (input.assignedProfileId !== undefined) {
      patch.assigned_profile_id = input.assignedProfileId;
    }

    const { data, error } = await supabase
      .from("privacy_requests")
      .update(patch)
      .eq("id", input.id)
      .eq("organization_id", input.organizationId)
      .select("*")
      .maybeSingle();

    if (error || !data) {
      logAltusError("DATABASE_ERROR", "Privacy request update failed", {
        reason: error?.message ?? "no row",
      });
      return null;
    }

    await supabase.from("privacy_request_events").insert({
      privacy_request_id: input.id,
      organization_id: input.organizationId,
      actor: input.actor,
      actor_profile_id: input.actorProfileId ?? null,
      from_status: existing.status,
      to_status: input.status,
      note,
      payload: {},
    });

    try {
      await supabase.from("audit_logs").insert({
        organization_id: input.organizationId,
        actor_profile_id: input.actorProfileId ?? null,
        action: "privacy_request_status_changed",
        entity_type: "privacy_request",
        entity_id: input.id,
        metadata: {
          from_status: existing.status,
          to_status: input.status,
          request_type: existing.request_type,
        },
      });
    } catch {
      /* non-fatal */
    }

    const row = data as DbRequestRow;
    const events = await loadEvents(supabase, row.id);
    return mapRow(row, events);
  } catch (e) {
    logAltusError("DATABASE_ERROR", "Privacy request update unavailable", {
      reason: e instanceof Error ? e.message : "unknown",
    });
    return null;
  }
}
