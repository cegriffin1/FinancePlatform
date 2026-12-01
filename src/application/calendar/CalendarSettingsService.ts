import {
  defaultOrganizationCalendarSettings,
  parseHolidayDates,
  parseWorkingHours,
  type OrganizationCalendarSettings,
  type WorkingHoursByDay,
} from "@/domain/appointments/schedulingSettings";
import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { getSimStore } from "@/application/growth/simulationStore";

type SimCalendarStore = {
  calendarSettings: Map<string, OrganizationCalendarSettings>;
  availabilityBlocks: Array<{
    id: string;
    organizationId: string;
    startsAt: string;
    endsAt: string;
    kind: "manual" | "vacation" | "holiday";
    label?: string | null;
  }>;
};

function simCal(): SimCalendarStore {
  const store = getSimStore() as ReturnType<typeof getSimStore> & {
    __calendar?: SimCalendarStore;
  };
  if (!store.__calendar) {
    store.__calendar = {
      calendarSettings: new Map(),
      availabilityBlocks: [],
    };
  }
  return store.__calendar;
}

function mapRow(row: Record<string, unknown>): OrganizationCalendarSettings {
  return {
    organizationId: String(row.organization_id),
    timeZone: String(row.time_zone ?? "America/New_York"),
    workingHours: parseWorkingHours(row.working_hours),
    defaultDurationMinutes:
      row.default_duration_minutes === 60 ? 60 : 30,
    bufferMinutes: Number(row.buffer_minutes ?? 15),
    minNoticeMinutes: Number(row.min_notice_minutes ?? 1440),
    maxAdvanceDays: Number(row.max_advance_days ?? 30),
    holidayDates: parseHolidayDates(row.holiday_dates),
    hardBookingEnabled: Boolean(row.hard_booking_enabled),
    availabilityPublished: Boolean(row.availability_published),
  };
}

export async function getOrganizationCalendarSettings(
  organizationId: string,
): Promise<OrganizationCalendarSettings> {
  if (!isSupabaseDataMode()) {
    return (
      simCal().calendarSettings.get(organizationId) ??
      defaultOrganizationCalendarSettings(organizationId)
    );
  }
  try {
    const supabase = createSupabaseServiceClient();
    const { data } = await supabase
      .from("organization_calendar_settings")
      .select("*")
      .eq("organization_id", organizationId)
      .maybeSingle();
    if (!data) return defaultOrganizationCalendarSettings(organizationId);
    return mapRow(data as Record<string, unknown>);
  } catch {
    return defaultOrganizationCalendarSettings(organizationId);
  }
}

export async function upsertOrganizationCalendarSettings(input: {
  organizationId: string;
  timeZone?: string;
  workingHours?: WorkingHoursByDay;
  defaultDurationMinutes?: 30 | 60;
  bufferMinutes?: number;
  minNoticeMinutes?: number;
  maxAdvanceDays?: number;
  holidayDates?: string[];
  hardBookingEnabled?: boolean;
  availabilityPublished?: boolean;
  updatedBy?: string | null;
}): Promise<OrganizationCalendarSettings> {
  const current = await getOrganizationCalendarSettings(input.organizationId);
  const next: OrganizationCalendarSettings = {
    ...current,
    timeZone: input.timeZone?.trim() || current.timeZone,
    workingHours: input.workingHours ?? current.workingHours,
    defaultDurationMinutes:
      input.defaultDurationMinutes ?? current.defaultDurationMinutes,
    bufferMinutes:
      input.bufferMinutes != null
        ? Math.min(120, Math.max(0, input.bufferMinutes))
        : current.bufferMinutes,
    minNoticeMinutes:
      input.minNoticeMinutes != null
        ? Math.min(10080, Math.max(0, input.minNoticeMinutes))
        : current.minNoticeMinutes,
    maxAdvanceDays:
      input.maxAdvanceDays != null
        ? Math.min(90, Math.max(1, input.maxAdvanceDays))
        : current.maxAdvanceDays,
    holidayDates: input.holidayDates
      ? parseHolidayDates(input.holidayDates)
      : current.holidayDates,
    hardBookingEnabled:
      input.hardBookingEnabled != null
        ? Boolean(input.hardBookingEnabled)
        : current.hardBookingEnabled,
    availabilityPublished:
      input.availabilityPublished != null
        ? Boolean(input.availabilityPublished)
        : current.availabilityPublished,
  };

  if (!isSupabaseDataMode()) {
    simCal().calendarSettings.set(input.organizationId, next);
    return next;
  }

  const supabase = createSupabaseServiceClient();
  const { error } = await supabase.from("organization_calendar_settings").upsert(
    {
      organization_id: input.organizationId,
      time_zone: next.timeZone,
      working_hours: next.workingHours,
      default_duration_minutes: next.defaultDurationMinutes,
      buffer_minutes: next.bufferMinutes,
      min_notice_minutes: next.minNoticeMinutes,
      max_advance_days: next.maxAdvanceDays,
      holiday_dates: next.holidayDates,
      hard_booking_enabled: next.hardBookingEnabled,
      availability_published: next.availabilityPublished,
      updated_at: new Date().toISOString(),
      updated_by: input.updatedBy ?? null,
    },
    { onConflict: "organization_id" },
  );
  if (error) throw new Error("CALENDAR_SETTINGS_PERSIST_FAILED");
  return next;
}

export async function listAvailabilityBlocks(input: {
  organizationId: string;
  fromIso: string;
  toIso: string;
}) {
  if (!isSupabaseDataMode()) {
    return simCal().availabilityBlocks.filter(
      (b) =>
        b.organizationId === input.organizationId &&
        b.endsAt > input.fromIso &&
        b.startsAt < input.toIso,
    );
  }
  const supabase = createSupabaseServiceClient();
  const { data } = await supabase
    .from("organization_availability_blocks")
    .select("*")
    .eq("organization_id", input.organizationId)
    .lt("starts_at", input.toIso)
    .gt("ends_at", input.fromIso)
    .limit(500);
  return (data ?? []).map((row) => ({
    id: String(row.id),
    organizationId: String(row.organization_id),
    startsAt: String(row.starts_at),
    endsAt: String(row.ends_at),
    kind: row.kind as "manual" | "vacation" | "holiday",
    label: (row.label as string | null) ?? null,
  }));
}

export async function createAvailabilityBlock(input: {
  organizationId: string;
  startsAt: string;
  endsAt: string;
  kind: "manual" | "vacation" | "holiday";
  label?: string | null;
  createdBy?: string | null;
}) {
  if (Date.parse(input.endsAt) <= Date.parse(input.startsAt)) {
    throw new Error("INVALID_BLOCK_RANGE");
  }
  if (!isSupabaseDataMode()) {
    const id = crypto.randomUUID();
    const row = {
      id,
      organizationId: input.organizationId,
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      kind: input.kind,
      label: input.label ?? null,
    };
    simCal().availabilityBlocks.push(row);
    return row;
  }
  const supabase = createSupabaseServiceClient();
  const { data, error } = await supabase
    .from("organization_availability_blocks")
    .insert({
      organization_id: input.organizationId,
      starts_at: input.startsAt,
      ends_at: input.endsAt,
      kind: input.kind,
      label: input.label ?? null,
      created_by: input.createdBy ?? null,
    })
    .select("*")
    .single();
  if (error || !data) throw new Error("BLOCK_CREATE_FAILED");
  return {
    id: String(data.id),
    organizationId: String(data.organization_id),
    startsAt: String(data.starts_at),
    endsAt: String(data.ends_at),
    kind: data.kind as "manual" | "vacation" | "holiday",
    label: (data.label as string | null) ?? null,
  };
}

export async function deleteAvailabilityBlock(input: {
  organizationId: string;
  blockId: string;
}) {
  if (!isSupabaseDataMode()) {
    const store = simCal();
    store.availabilityBlocks = store.availabilityBlocks.filter(
      (b) =>
        !(b.id === input.blockId && b.organizationId === input.organizationId),
    );
    return;
  }
  const supabase = createSupabaseServiceClient();
  const { error } = await supabase
    .from("organization_availability_blocks")
    .delete()
    .eq("id", input.blockId)
    .eq("organization_id", input.organizationId);
  if (error) throw new Error("BLOCK_DELETE_FAILED");
}
