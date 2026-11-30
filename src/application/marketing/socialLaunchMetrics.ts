/**
 * First-party RHP social acquisition metrics for /app/marketing/social-launch.
 * Excludes test inquiries. Does not invent traffic — visitors may be null until
 * funnel events are available.
 */

import { platformKeyFromAttribution } from "@/lib/acquisition/attribution";

export type SocialLaunchLeadRow = {
  id: string;
  score?: number | null;
  created_at?: string | null;
  attribution?: {
    utm_source?: string | null;
    utm_medium?: string | null;
    utm_content?: string | null;
    source?: string | null;
    source_channel?: string | null;
    channel?: string | null;
    gclid?: string | null;
    gbraid?: string | null;
    wbraid?: string | null;
    referrer?: string | null;
    test_inquiry?: boolean;
    exclude_from_conversion_reporting?: boolean;
  } | null;
  compliance?: {
    test_inquiry?: boolean;
    exclude_from_conversion_reporting?: boolean;
    test_label?: string | null;
  } | null;
  email?: string | null;
  last_name?: string | null;
  crm_pipeline_stage?: string | null;
};

export type SocialLaunchAppointmentRow = {
  id: string;
  lead_id: string;
  status?: string | null;
  created_at?: string | null;
};

export type PlatformMetrics = {
  platform: string;
  leads: number;
  qualified: number;
  appointments: number;
  converted: number;
  conversion_rate: number;
};

export type SocialLaunchMetrics = {
  landing_visitors: number | null;
  leads_received: number;
  qualified_leads: number;
  appointments_booked: number;
  converted_leads: number;
  visitor_to_lead_rate: number | null;
  lead_to_appointment_rate: number;
  advertising_spend_usd: number;
  test_records_excluded: number;
  by_platform: PlatformMetrics[];
  daily: Array<{ day: string; leads: number; appointments: number }>;
  weekly: Array<{ week: string; leads: number; appointments: number }>;
  monthly: Array<{ month: string; leads: number; appointments: number }>;
};

const PLATFORMS = [
  "facebook",
  "instagram",
  "tiktok",
  "linkedin",
  "youtube",
  "youtube_paid",
  "google_organic",
  "google_business",
  "google_ads",
  "google_display",
] as const;

export function isTestLeadRow(lead: SocialLaunchLeadRow): boolean {
  const c = lead.compliance ?? {};
  const a = lead.attribution ?? {};
  if (c.test_inquiry || c.exclude_from_conversion_reporting) return true;
  if (a.test_inquiry || a.exclude_from_conversion_reporting) return true;
  if ((lead.last_name ?? "").toUpperCase().endsWith("TEST")) return true;
  const email = (lead.email ?? "").toLowerCase();
  if (email.includes("approvalc.test") || email.endsWith("@example.invalid")) {
    return true;
  }
  return false;
}

function platformOf(lead: SocialLaunchLeadRow): string {
  return platformKeyFromAttribution(lead.attribution ?? null);
}

function dayKey(iso?: string | null): string {
  if (!iso) return "unknown";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "unknown";
  return d.toISOString().slice(0, 10);
}

function weekKey(iso?: string | null): string {
  const day = dayKey(iso);
  if (day === "unknown") return "unknown";
  const d = new Date(`${day}T00:00:00.000Z`);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function monthKey(iso?: string | null): string {
  const day = dayKey(iso);
  return day === "unknown" ? "unknown" : day.slice(0, 7);
}

function rate(num: number, den: number): number {
  if (den <= 0) return 0;
  return Number((num / den).toFixed(4));
}

export function computeSocialLaunchMetrics(input: {
  leads: SocialLaunchLeadRow[];
  appointments: SocialLaunchAppointmentRow[];
  landingVisitors?: number | null;
  advertisingSpendUsd?: number;
}): SocialLaunchMetrics {
  const testExcluded = input.leads.filter(isTestLeadRow);
  const genuine = input.leads.filter((l) => !isTestLeadRow(l));
  const genuineIds = new Set(genuine.map((l) => l.id));
  const appts = input.appointments.filter(
    (a) =>
      genuineIds.has(a.lead_id) &&
      !["cancelled", "canceled"].includes(String(a.status ?? "").toLowerCase()),
  );
  const apptLeadIds = new Set(appts.map((a) => a.lead_id));

  const qualified = genuine.filter((l) => (l.score ?? 0) >= 60);
  const converted = genuine.filter((l) =>
    ["WON", "CONVERTED"].includes(
      String(l.crm_pipeline_stage ?? "").toUpperCase(),
    ),
  );

  const by_platform: PlatformMetrics[] = PLATFORMS.map((platform) => {
    const rows = genuine.filter((l) => platformOf(l) === platform);
    const ids = new Set(rows.map((r) => r.id));
    const appointments = appts.filter((a) => ids.has(a.lead_id)).length;
    const convertedCount = rows.filter((l) =>
      ["WON", "CONVERTED"].includes(
        String(l.crm_pipeline_stage ?? "").toUpperCase(),
      ),
    ).length;
    return {
      platform,
      leads: rows.length,
      qualified: rows.filter((l) => (l.score ?? 0) >= 60).length,
      appointments,
      converted: convertedCount,
      conversion_rate: rate(convertedCount, rows.length),
    };
  });

  const dailyMap = new Map<string, { leads: number; appointments: number }>();
  const weeklyMap = new Map<string, { leads: number; appointments: number }>();
  const monthlyMap = new Map<string, { leads: number; appointments: number }>();

  for (const lead of genuine) {
    const d = dayKey(lead.created_at);
    const w = weekKey(lead.created_at);
    const m = monthKey(lead.created_at);
    dailyMap.set(d, {
      leads: (dailyMap.get(d)?.leads ?? 0) + 1,
      appointments: dailyMap.get(d)?.appointments ?? 0,
    });
    weeklyMap.set(w, {
      leads: (weeklyMap.get(w)?.leads ?? 0) + 1,
      appointments: weeklyMap.get(w)?.appointments ?? 0,
    });
    monthlyMap.set(m, {
      leads: (monthlyMap.get(m)?.leads ?? 0) + 1,
      appointments: monthlyMap.get(m)?.appointments ?? 0,
    });
  }
  for (const appt of appts) {
    const d = dayKey(appt.created_at);
    const w = weekKey(appt.created_at);
    const m = monthKey(appt.created_at);
    dailyMap.set(d, {
      leads: dailyMap.get(d)?.leads ?? 0,
      appointments: (dailyMap.get(d)?.appointments ?? 0) + 1,
    });
    weeklyMap.set(w, {
      leads: weeklyMap.get(w)?.leads ?? 0,
      appointments: (weeklyMap.get(w)?.appointments ?? 0) + 1,
    });
    monthlyMap.set(m, {
      leads: monthlyMap.get(m)?.leads ?? 0,
      appointments: (monthlyMap.get(m)?.appointments ?? 0) + 1,
    });
  }

  const visitors = input.landingVisitors ?? null;

  return {
    landing_visitors: visitors,
    leads_received: genuine.length,
    qualified_leads: qualified.length,
    appointments_booked: apptLeadIds.size,
    converted_leads: converted.length,
    visitor_to_lead_rate:
      visitors == null ? null : rate(genuine.length, visitors),
    lead_to_appointment_rate: rate(apptLeadIds.size, genuine.length),
    advertising_spend_usd: input.advertisingSpendUsd ?? 0,
    test_records_excluded: testExcluded.length,
    by_platform,
    daily: [...dailyMap.entries()]
      .filter(([k]) => k !== "unknown")
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([day, v]) => ({ day, ...v })),
    weekly: [...weeklyMap.entries()]
      .filter(([k]) => k !== "unknown")
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([week, v]) => ({ week, ...v })),
    monthly: [...monthlyMap.entries()]
      .filter(([k]) => k !== "unknown")
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([month, v]) => ({ month, ...v })),
  };
}
