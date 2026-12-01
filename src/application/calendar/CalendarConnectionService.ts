/**
 * Calendar provider connections — native + iCloud CalDAV.
 * Credentials sealed via PROVIDER_CREDENTIAL_ENCRYPTION_KEY; never returned to clients.
 */

import { randomUUID } from "crypto";
import {
  deleteCalDavEvent,
  fetchCalDavBusy,
  putCalDavEvent,
  testICloudConnection,
  type DiscoveredCalendar,
} from "@/infrastructure/calendar/caldavClient";
import {
  getCredentialVault,
  hasAesCredentialEncryption,
} from "@/infrastructure/security/credentialVault";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { getSimStore } from "@/application/growth/simulationStore";
import type { CalendarBusyBlock } from "@/domain/appointments/calendarBusyBlocks";

export type CalendarProviderId = "native" | "icloud" | "google" | "microsoft";

export type CalendarConnectionPublic = {
  id: string;
  organizationId: string;
  provider: CalendarProviderId;
  label: string;
  status: "disconnected" | "connecting" | "connected" | "error" | "stale";
  accountEmail: string | null;
  writeCalendarId: string | null;
  writeCalendarDisplayName: string | null;
  conflictCalendars: Array<{ id: string; displayName: string }>;
  discoveredCalendars: Array<{ id: string; displayName: string }>;
  lastSyncAt: string | null;
  lastSyncStatus: string | null;
  lastSyncError: string | null;
  lastHealthCheckAt: string | null;
  healthOk: boolean | null;
  /** Never includes credentials */
  hasCredentials: boolean;
};

type ConnectionRow = CalendarConnectionPublic & {
  credentialRef: string | null;
  caldavHomeUrl: string | null;
  principalUrl: string | null;
  writeCalendarUrl: string | null;
  conflictCalendarUrls: Array<{ id: string; url: string; displayName: string }>;
  discoveredFull: DiscoveredCalendar[];
};

type SimConnStore = { connections: ConnectionRow[]; busy: CalendarBusyBlock[] };

function simStore(): SimConnStore {
  const store = getSimStore() as ReturnType<typeof getSimStore> & {
    __calConn?: SimConnStore;
  };
  if (!store.__calConn) store.__calConn = { connections: [], busy: [] };
  return store.__calConn;
}

function toPublic(row: ConnectionRow): CalendarConnectionPublic {
  return {
    id: row.id,
    organizationId: row.organizationId,
    provider: row.provider,
    label: row.label,
    status: row.status,
    accountEmail: row.accountEmail,
    writeCalendarId: row.writeCalendarId,
    writeCalendarDisplayName: row.writeCalendarDisplayName,
    conflictCalendars: row.conflictCalendars,
    discoveredCalendars: row.discoveredCalendars,
    lastSyncAt: row.lastSyncAt,
    lastSyncStatus: row.lastSyncStatus,
    lastSyncError: row.lastSyncError,
    lastHealthCheckAt: row.lastHealthCheckAt,
    healthOk: row.healthOk,
    hasCredentials: Boolean(row.credentialRef),
  };
}

function mapDb(row: Record<string, unknown>): ConnectionRow {
  const discovered = Array.isArray(row.discovered_calendars)
    ? (row.discovered_calendars as DiscoveredCalendar[])
    : [];
  const conflict = Array.isArray(row.conflict_calendars)
    ? (row.conflict_calendars as Array<{
        id: string;
        url: string;
        displayName: string;
      }>)
    : [];
  return {
    id: String(row.id),
    organizationId: String(row.organization_id),
    provider: row.provider as CalendarProviderId,
    label: String(row.label ?? "Calendar"),
    status: row.status as ConnectionRow["status"],
    accountEmail: (row.account_email as string | null) ?? null,
    writeCalendarId: (row.write_calendar_id as string | null) ?? null,
    writeCalendarDisplayName:
      (row.write_calendar_display_name as string | null) ?? null,
    conflictCalendars: conflict.map((c) => ({
      id: c.id,
      displayName: c.displayName,
    })),
    discoveredCalendars: discovered.map((c) => ({
      id: c.id,
      displayName: c.displayName,
    })),
    lastSyncAt: (row.last_sync_at as string | null) ?? null,
    lastSyncStatus: (row.last_sync_status as string | null) ?? null,
    lastSyncError: (row.last_sync_error as string | null) ?? null,
    lastHealthCheckAt: (row.last_health_check_at as string | null) ?? null,
    healthOk: (row.health_ok as boolean | null) ?? null,
    hasCredentials: Boolean(row.credential_ref),
    credentialRef: (row.credential_ref as string | null) ?? null,
    caldavHomeUrl: (row.caldav_home_url as string | null) ?? null,
    principalUrl: (row.principal_url as string | null) ?? null,
    writeCalendarUrl: (row.write_calendar_url as string | null) ?? null,
    conflictCalendarUrls: conflict,
    discoveredFull: discovered,
  };
}

function sealICloudCreds(email: string, appPassword: string): string {
  if (isSupabaseDataMode() && !hasAesCredentialEncryption()) {
    throw new Error(
      "PROVIDER_CREDENTIAL_ENCRYPTION_KEY required to store iCloud credentials",
    );
  }
  return getCredentialVault().seal(
    JSON.stringify({ username: email, password: appPassword }),
  );
}

function openICloudCreds(ref: string): { username: string; password: string } {
  const raw = getCredentialVault().open(ref);
  const parsed = JSON.parse(raw) as { username?: string; password?: string };
  if (!parsed.username || !parsed.password) throw new Error("ICLOUD_CRED_INVALID");
  return { username: parsed.username, password: parsed.password };
}

export async function listCalendarConnections(
  organizationId: string,
): Promise<CalendarConnectionPublic[]> {
  if (!isSupabaseDataMode()) {
    return simStore()
      .connections.filter((c) => c.organizationId === organizationId)
      .map(toPublic);
  }
  const supabase = createSupabaseServiceClient();
  const { data } = await supabase
    .from("organization_calendar_connections")
    .select("*")
    .eq("organization_id", organizationId);
  return (data ?? []).map((r) => toPublic(mapDb(r as Record<string, unknown>)));
}

export async function ensureNativeCalendarConnection(
  organizationId: string,
): Promise<CalendarConnectionPublic> {
  const existing = (await listCalendarConnections(organizationId)).find(
    (c) => c.provider === "native",
  );
  if (existing) return existing;

  if (!isSupabaseDataMode()) {
    const row: ConnectionRow = {
      id: randomUUID(),
      organizationId,
      provider: "native",
      label: "ALTUS Native Calendar",
      status: "connected",
      accountEmail: null,
      writeCalendarId: "native",
      writeCalendarDisplayName: "ALTUS Native",
      conflictCalendars: [],
      discoveredCalendars: [{ id: "native", displayName: "ALTUS Native" }],
      lastSyncAt: new Date().toISOString(),
      lastSyncStatus: "ok",
      lastSyncError: null,
      lastHealthCheckAt: new Date().toISOString(),
      healthOk: true,
      hasCredentials: false,
      credentialRef: null,
      caldavHomeUrl: null,
      principalUrl: null,
      writeCalendarUrl: null,
      conflictCalendarUrls: [],
      discoveredFull: [{ id: "native", url: "native://", displayName: "ALTUS Native" }],
    };
    simStore().connections.push(row);
    return toPublic(row);
  }

  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase
    .from("organization_calendar_connections")
    .upsert(
      {
        organization_id: organizationId,
        provider: "native",
        label: "ALTUS Native Calendar",
        status: "connected",
        write_calendar_id: "native",
        write_calendar_display_name: "ALTUS Native",
        discovered_calendars: [
          { id: "native", url: "native://", displayName: "ALTUS Native" },
        ],
        health_ok: true,
        last_health_check_at: new Date().toISOString(),
        last_sync_at: new Date().toISOString(),
        last_sync_status: "ok",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id,provider" },
    )
    .select("*")
    .single();
  if (error || !data) throw new Error("NATIVE_CALENDAR_UPSERT_FAILED");
  return toPublic(mapDb(data as Record<string, unknown>));
}

export async function connectICloudCalendar(input: {
  organizationId: string;
  appleAccountEmail: string;
  appSpecificPassword: string;
}): Promise<CalendarConnectionPublic> {
  const email = input.appleAccountEmail.trim().toLowerCase();
  const password = input.appSpecificPassword.trim();
  if (!email || !password) throw new Error("ICLOUD_CREDENTIALS_REQUIRED");
  // Never accept what looks like a primary password length heuristic alone —
  // Apple app-specific passwords are typically xxxx-xxxx-xxxx-xxxx.
  if (password.length < 8) throw new Error("ICLOUD_APP_PASSWORD_INVALID");

  const test = await testICloudConnection({ username: email, password });
  const sealed = sealICloudCreds(email, password);

  const highwater = test.calendars.find((c) =>
    /highwater\s*capital\s*consultations/i.test(c.displayName),
  );

  if (!isSupabaseDataMode()) {
    const existing = simStore().connections.find(
      (c) => c.organizationId === input.organizationId && c.provider === "icloud",
    );
    const row: ConnectionRow = {
      id: existing?.id ?? randomUUID(),
      organizationId: input.organizationId,
      provider: "icloud",
      label: "Apple iCloud",
      status: "connected",
      accountEmail: email,
      writeCalendarId: highwater?.id ?? null,
      writeCalendarDisplayName: highwater?.displayName ?? null,
      conflictCalendars: test.calendars.map((c) => ({
        id: c.id,
        displayName: c.displayName,
      })),
      discoveredCalendars: test.calendars.map((c) => ({
        id: c.id,
        displayName: c.displayName,
      })),
      lastSyncAt: null,
      lastSyncStatus: null,
      lastSyncError: null,
      lastHealthCheckAt: new Date().toISOString(),
      healthOk: true,
      hasCredentials: true,
      credentialRef: sealed,
      caldavHomeUrl: test.calendarHomeUrl,
      principalUrl: test.principalUrl,
      writeCalendarUrl: highwater?.url ?? null,
      conflictCalendarUrls: test.calendars.map((c) => ({
        id: c.id,
        url: c.url,
        displayName: c.displayName,
      })),
      discoveredFull: test.calendars,
    };
    if (existing) {
      Object.assign(existing, row);
    } else {
      simStore().connections.push(row);
    }
    return toPublic(row);
  }

  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase
    .from("organization_calendar_connections")
    .upsert(
      {
        organization_id: input.organizationId,
        provider: "icloud",
        label: "Apple iCloud",
        status: "connected",
        account_email: email,
        credential_ref: sealed,
        caldav_home_url: test.calendarHomeUrl,
        principal_url: test.principalUrl,
        write_calendar_id: highwater?.id ?? null,
        write_calendar_url: highwater?.url ?? null,
        write_calendar_display_name: highwater?.displayName ?? null,
        conflict_calendars: test.calendars.map((c) => ({
          id: c.id,
          url: c.url,
          displayName: c.displayName,
        })),
        discovered_calendars: test.calendars,
        health_ok: true,
        last_health_check_at: new Date().toISOString(),
        last_sync_error: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id,provider" },
    )
    .select("*")
    .single();
  if (error || !data) throw new Error("ICLOUD_CONNECT_PERSIST_FAILED");
  return toPublic(mapDb(data as Record<string, unknown>));
}

async function loadConnection(
  organizationId: string,
  connectionId: string,
): Promise<ConnectionRow | null> {
  if (!isSupabaseDataMode()) {
    return (
      simStore().connections.find(
        (c) => c.id === connectionId && c.organizationId === organizationId,
      ) ?? null
    );
  }
  const supabase = createSupabaseServiceClient();
  const { data } = await supabase
    .from("organization_calendar_connections")
    .select("*")
    .eq("id", connectionId)
    .eq("organization_id", organizationId)
    .maybeSingle();
  return data ? mapDb(data as Record<string, unknown>) : null;
}

export async function selectICloudCalendars(input: {
  organizationId: string;
  connectionId: string;
  writeCalendarId: string | null;
  conflictCalendarIds: string[];
}): Promise<CalendarConnectionPublic> {
  const conn = await loadConnection(input.organizationId, input.connectionId);
  if (!conn || conn.provider !== "icloud") throw new Error("CONNECTION_NOT_FOUND");
  const write = conn.discoveredFull.find((c) => c.id === input.writeCalendarId);
  const conflicts = conn.discoveredFull.filter((c) =>
    input.conflictCalendarIds.includes(c.id),
  );

  if (!isSupabaseDataMode()) {
    conn.writeCalendarId = write?.id ?? null;
    conn.writeCalendarDisplayName = write?.displayName ?? null;
    conn.writeCalendarUrl = write?.url ?? null;
    conn.conflictCalendarUrls = conflicts.map((c) => ({
      id: c.id,
      url: c.url,
      displayName: c.displayName,
    }));
    conn.conflictCalendars = conflicts.map((c) => ({
      id: c.id,
      displayName: c.displayName,
    }));
    return toPublic(conn);
  }

  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase
    .from("organization_calendar_connections")
    .update({
      write_calendar_id: write?.id ?? null,
      write_calendar_url: write?.url ?? null,
      write_calendar_display_name: write?.displayName ?? null,
      conflict_calendars: conflicts.map((c) => ({
        id: c.id,
        url: c.url,
        displayName: c.displayName,
      })),
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.connectionId)
    .eq("organization_id", input.organizationId)
    .select("*")
    .single();
  if (error || !data) throw new Error("CALENDAR_SELECT_FAILED");
  return toPublic(mapDb(data as Record<string, unknown>));
}

export async function testCalendarConnection(input: {
  organizationId: string;
  connectionId: string;
}): Promise<CalendarConnectionPublic> {
  const conn = await loadConnection(input.organizationId, input.connectionId);
  if (!conn) throw new Error("CONNECTION_NOT_FOUND");
  if (conn.provider === "native") {
    conn.healthOk = true;
    conn.lastHealthCheckAt = new Date().toISOString();
    conn.status = "connected";
    return toPublic(conn);
  }
  if (conn.provider !== "icloud" || !conn.credentialRef) {
    throw new Error("PROVIDER_NOT_TESTABLE");
  }
  try {
    const creds = openICloudCreds(conn.credentialRef);
    const test = await testICloudConnection(creds);
    conn.discoveredFull = test.calendars;
    conn.discoveredCalendars = test.calendars.map((c) => ({
      id: c.id,
      displayName: c.displayName,
    }));
    conn.caldavHomeUrl = test.calendarHomeUrl;
    conn.principalUrl = test.principalUrl;
    conn.healthOk = true;
    conn.status = "connected";
    conn.lastHealthCheckAt = new Date().toISOString();
    conn.lastSyncError = null;

    if (isSupabaseDataMode()) {
      const supabase = createSupabaseServiceClient();
      await supabase
        .from("organization_calendar_connections")
        .update({
          discovered_calendars: test.calendars,
          caldav_home_url: test.calendarHomeUrl,
          principal_url: test.principalUrl,
          health_ok: true,
          status: "connected",
          last_health_check_at: conn.lastHealthCheckAt,
          last_sync_error: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", conn.id);
    }
    return toPublic(conn);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "TEST_FAILED";
    conn.healthOk = false;
    conn.status = "error";
    conn.lastHealthCheckAt = new Date().toISOString();
    conn.lastSyncError = msg.startsWith("ICLOUD_") ? msg : "ICLOUD_TEST_FAILED";
    if (isSupabaseDataMode()) {
      const supabase = createSupabaseServiceClient();
      await supabase
        .from("organization_calendar_connections")
        .update({
          health_ok: false,
          status: "error",
          last_health_check_at: conn.lastHealthCheckAt,
          last_sync_error: conn.lastSyncError,
          updated_at: new Date().toISOString(),
        })
        .eq("id", conn.id);
    }
    throw e;
  }
}

export async function disconnectCalendarConnection(input: {
  organizationId: string;
  connectionId: string;
}): Promise<void> {
  if (!isSupabaseDataMode()) {
    simStore().connections = simStore().connections.filter(
      (c) =>
        !(c.id === input.connectionId && c.organizationId === input.organizationId),
    );
    return;
  }
  const supabase = createSupabaseServiceClient();
  // Clear sealed credentials
  await supabase
    .from("organization_calendar_connections")
    .update({
      status: "disconnected",
      credential_ref: null,
      health_ok: false,
      last_sync_error: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", input.connectionId)
    .eq("organization_id", input.organizationId);
}

/**
 * Sync opaque busy blocks from conflict calendars. Never stores titles.
 */
export async function synchronizeCalendarBusy(input: {
  organizationId: string;
  connectionId: string;
  fromIso?: string;
  toIso?: string;
}): Promise<{
  busyCount: number;
  lastSyncAt: string;
  stale: boolean;
}> {
  const conn = await loadConnection(input.organizationId, input.connectionId);
  if (!conn) throw new Error("CONNECTION_NOT_FOUND");
  const fromIso = input.fromIso ?? new Date().toISOString();
  const toIso =
    input.toIso ?? new Date(Date.now() + 30 * 86_400_000).toISOString();
  const now = new Date().toISOString();

  if (conn.provider === "native") {
    if (isSupabaseDataMode()) {
      const supabase = createSupabaseServiceClient();
      await supabase
        .from("organization_calendar_connections")
        .update({
          last_sync_at: now,
          last_sync_status: "ok",
          status: "connected",
          health_ok: true,
          updated_at: now,
        })
        .eq("id", conn.id);
    }
    return { busyCount: 0, lastSyncAt: now, stale: false };
  }

  if (conn.provider !== "icloud" || !conn.credentialRef) {
    throw new Error("SYNC_UNSUPPORTED");
  }

  try {
    const creds = openICloudCreds(conn.credentialRef);
    const calendars =
      conn.conflictCalendarUrls.length > 0
        ? conn.conflictCalendarUrls
        : conn.discoveredFull.map((c) => ({
            id: c.id,
            url: c.url,
            displayName: c.displayName,
          }));
    const busy: CalendarBusyBlock[] = [];
    for (const cal of calendars) {
      const intervals = await fetchCalDavBusy({
        creds,
        calendarUrl: cal.url,
        fromIso,
        toIso,
      });
      for (const iv of intervals) {
        busy.push({
          startsAtIso: iv.startsAtIso,
          endsAtIso: iv.endsAtIso,
          source: "icloud_freebusy",
          calendarId: cal.id,
        });
      }
    }

    if (!isSupabaseDataMode()) {
      simStore().busy = busy;
      conn.lastSyncAt = now;
      conn.lastSyncStatus = "ok";
      conn.healthOk = true;
      conn.status = "connected";
      return { busyCount: busy.length, lastSyncAt: now, stale: false };
    }

    const supabase = createSupabaseServiceClient();
    await supabase
      .from("organization_calendar_busy_blocks")
      .delete()
      .eq("organization_id", input.organizationId)
      .eq("connection_id", input.connectionId)
      .eq("source", "icloud_freebusy");

    if (busy.length) {
      await supabase.from("organization_calendar_busy_blocks").insert(
        busy.map((b) => ({
          organization_id: input.organizationId,
          connection_id: input.connectionId,
          starts_at: b.startsAtIso,
          ends_at: b.endsAtIso,
          source: "icloud_freebusy",
          external_uid: null,
          synced_at: now,
        })),
      );
    }

    await supabase
      .from("organization_calendar_connections")
      .update({
        last_sync_at: now,
        last_sync_status: "ok",
        last_sync_error: null,
        health_ok: true,
        status: "connected",
        updated_at: now,
      })
      .eq("id", conn.id);

    return { busyCount: busy.length, lastSyncAt: now, stale: false };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "SYNC_FAILED";
    if (isSupabaseDataMode()) {
      const supabase = createSupabaseServiceClient();
      await supabase
        .from("organization_calendar_connections")
        .update({
          last_sync_status: "failed",
          last_sync_error: msg.startsWith("ICLOUD_") ? msg : "ICLOUD_SYNC_FAILED",
          health_ok: false,
          status: msg === "ICLOUD_AUTH_FAILED" ? "error" : "stale",
          updated_at: now,
        })
        .eq("id", conn.id);
    }
    throw e;
  }
}

export async function loadCachedBusyBlocks(input: {
  organizationId: string;
  fromIso: string;
  toIso: string;
}): Promise<{ blocks: CalendarBusyBlock[]; stale: boolean }> {
  if (!isSupabaseDataMode()) {
    return {
      blocks: simStore().busy.filter(
        (b) => b.endsAtIso > input.fromIso && b.startsAtIso < input.toIso,
      ),
      stale: false,
    };
  }
  const supabase = createSupabaseServiceClient();
  const { data: conn } = await supabase
    .from("organization_calendar_connections")
    .select("last_sync_at,status,provider")
    .eq("organization_id", input.organizationId)
    .eq("provider", "icloud")
    .maybeSingle();

  const { data } = await supabase
    .from("organization_calendar_busy_blocks")
    .select("starts_at,ends_at,source,connection_id")
    .eq("organization_id", input.organizationId)
    .lt("starts_at", input.toIso)
    .gt("ends_at", input.fromIso)
    .limit(2000);

  const blocks: CalendarBusyBlock[] = (data ?? []).map((r) => ({
    startsAtIso: String(r.starts_at),
    endsAtIso: String(r.ends_at),
    source: (r.source as CalendarBusyBlock["source"]) || "icloud_freebusy",
  }));

  let stale = false;
  if (conn?.status === "stale" || conn?.status === "error") stale = true;
  if (conn?.last_sync_at) {
    const age = Date.now() - Date.parse(String(conn.last_sync_at));
    if (age > 6 * 60 * 60_000) stale = true;
  }

  return { blocks, stale };
}

export async function createExternalConsultationEvent(input: {
  organizationId: string;
  uid: string;
  summary: string;
  startsAtIso: string;
  endsAtIso: string;
}): Promise<
  | { ok: true; provider: "icloud"; eventUrl: string }
  | { ok: false; reason: string }
> {
  if (!isSupabaseDataMode()) {
    const conn = simStore().connections.find(
      (c) =>
        c.organizationId === input.organizationId &&
        c.provider === "icloud" &&
        c.status === "connected",
    );
    if (!conn?.credentialRef || !conn.writeCalendarUrl) {
      return { ok: false, reason: "no_write_calendar" };
    }
    try {
      const creds = openICloudCreds(conn.credentialRef);
      const put = await putCalDavEvent({
        creds,
        calendarUrl: conn.writeCalendarUrl,
        event: {
          uid: input.uid,
          summary: input.summary,
          startsAtIso: input.startsAtIso,
          endsAtIso: input.endsAtIso,
        },
      });
      return { ok: true, provider: "icloud", eventUrl: put.eventUrl };
    } catch (e) {
      return {
        ok: false,
        reason: e instanceof Error ? e.message : "put_failed",
      };
    }
  }

  const supabase = createSupabaseServiceClient();
  const { data } = await supabase
    .from("organization_calendar_connections")
    .select("*")
    .eq("organization_id", input.organizationId)
    .eq("provider", "icloud")
    .eq("status", "connected")
    .maybeSingle();
  if (!data) return { ok: false, reason: "no_connection" };
  const conn = mapDb(data as Record<string, unknown>);
  if (!conn.credentialRef || !conn.writeCalendarUrl) {
    return { ok: false, reason: "no_write_calendar" };
  }
  try {
    const creds = openICloudCreds(conn.credentialRef);
    const put = await putCalDavEvent({
      creds,
      calendarUrl: conn.writeCalendarUrl,
      event: {
        uid: input.uid,
        summary: input.summary,
        startsAtIso: input.startsAtIso,
        endsAtIso: input.endsAtIso,
      },
    });
    return { ok: true, provider: "icloud", eventUrl: put.eventUrl };
  } catch (e) {
    return {
      ok: false,
      reason: e instanceof Error ? e.message : "put_failed",
    };
  }
}

export async function deleteExternalConsultationEvent(input: {
  organizationId: string;
  eventUrl: string;
}): Promise<{ ok: boolean; reason?: string }> {
  if (!isSupabaseDataMode()) {
    const conn = simStore().connections.find(
      (c) =>
        c.organizationId === input.organizationId &&
        c.provider === "icloud" &&
        c.credentialRef,
    );
    if (!conn?.credentialRef) return { ok: false, reason: "no_connection" };
    try {
      await deleteCalDavEvent({
        creds: openICloudCreds(conn.credentialRef),
        eventUrl: input.eventUrl,
      });
      return { ok: true };
    } catch (e) {
      return { ok: false, reason: e instanceof Error ? e.message : "delete_failed" };
    }
  }
  const supabase = createSupabaseServiceClient();
  const { data } = await supabase
    .from("organization_calendar_connections")
    .select("*")
    .eq("organization_id", input.organizationId)
    .eq("provider", "icloud")
    .maybeSingle();
  if (!data?.credential_ref) return { ok: false, reason: "no_connection" };
  try {
    await deleteCalDavEvent({
      creds: openICloudCreds(String(data.credential_ref)),
      eventUrl: input.eventUrl,
    });
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : "delete_failed" };
  }
}
