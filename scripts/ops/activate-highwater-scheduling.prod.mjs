/**
 * Production: configure native Highwater consultation scheduling.
 *
 * SAFETY:
 * - Defaults to dry-run
 * - Refuses staging Supabase ref
 * - Does not enable customer email/SMS automation
 * - Does not require iCloud
 *
 * Usage:
 *   node scripts/ops/activate-highwater-scheduling.prod.mjs
 *   ALTUS_PROD_SCHEDULING_CONFIRM=YES node scripts/ops/activate-highwater-scheduling.prod.mjs
 */

import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";

const PROD_REF = "ljglwkijdwcawckltavz";
const STAGING_REF = "xrxikvktrngmbiavhwlp";
const ORG_SLUG = "altus";
const CAMPAIGN_ID = "2f3c71dc-0e03-417c-a9e6-661b446bf29c";
const AGENTS = [
  { email: "norge@rhpinsurance.com", display_name: "Norge" },
  { email: "amars.financial@gmail.com", display_name: "Alex" },
];

const WORKING_HOURS = {
  monday: [{ start: "09:00", end: "17:00" }],
  tuesday: [{ start: "09:00", end: "17:00" }],
  wednesday: [{ start: "09:00", end: "17:00" }],
  thursday: [{ start: "09:00", end: "17:00" }],
  friday: [{ start: "09:00", end: "17:00" }],
  saturday: [],
  sunday: [],
};

function loadEnv() {
  const file = {};
  if (fs.existsSync(".env.local")) {
    Object.assign(
      file,
      Object.fromEntries(
        fs
          .readFileSync(".env.local", "utf8")
          .split("\n")
          .filter((l) => l && !l.startsWith("#") && l.includes("="))
          .map((l) => {
            const i = l.indexOf("=");
            return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, "")];
          }),
      ),
    );
  }
  return { ...file, ...process.env };
}

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  process.exit(1);
}

const env = loadEnv();
const url = env.NEXT_PUBLIC_SUPABASE_URL || "";
const service = env.SUPABASE_SERVICE_ROLE_KEY || "";
const confirm = env.ALTUS_PROD_SCHEDULING_CONFIRM === "YES";
const publish = env.ALTUS_PROD_SCHEDULING_PUBLISH === "YES";
const dryRun = !confirm;

if (!url || !service) fail("Missing Supabase production credentials");
if (url.includes(STAGING_REF)) fail("Staging URL — refusing");
if (!url.includes(PROD_REF)) fail(`Expected production ref ${PROD_REF}`);

const admin = createClient(url, service, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const report = {
  mode: dryRun ? "dry-run" : "EXECUTE",
  publish_requested: publish,
  at: new Date().toISOString(),
};

async function findUser(email) {
  const target = email.toLowerCase();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) fail(error.message);
    const found = data.users?.find((u) => (u.email || "").toLowerCase() === target);
    if (found) return found;
    if (!data.users?.length || data.users.length < 200) break;
  }
  return null;
}

async function main() {
  const { data: org } = await admin
    .from("organizations")
    .select("id, slug")
    .eq("slug", ORG_SLUG)
    .single();
  if (!org) fail("altus org missing");
  report.organization_id = org.id;

  const settingsPayload = {
    organization_id: org.id,
    time_zone: "America/New_York",
    working_hours: WORKING_HOURS,
    default_duration_minutes: 30,
    buffer_minutes: 15,
    min_notice_minutes: 120,
    max_advance_days: 30,
    holiday_dates: [],
    hard_booking_enabled: publish,
    availability_published: publish,
    updated_at: new Date().toISOString(),
  };

  if (dryRun) {
    report.calendar_settings = { action: "would_upsert", ...settingsPayload };
  } else {
    const { error } = await admin
      .from("organization_calendar_settings")
      .upsert(settingsPayload, { onConflict: "organization_id" });
    if (error) fail(`settings: ${error.message}`);
    report.calendar_settings = {
      action: "upserted",
      hard_booking_enabled: publish,
      availability_published: publish,
      min_notice_minutes: 120,
    };
  }

  // Native connection (no credentials / no iCloud)
  if (dryRun) {
    report.native_connection = { action: "would_upsert_native" };
  } else {
    const { error } = await admin.from("organization_calendar_connections").upsert(
      {
        organization_id: org.id,
        provider: "native",
        label: "ALTUS Native Calendar",
        status: "connected",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id,provider" },
    );
    if (error) fail(`native connection: ${error.message}`);
    report.native_connection = { action: "upserted", provider: "native" };
  }

  report.agents = {};
  for (const agent of AGENTS) {
    const user = await findUser(agent.email);
    if (!user) {
      report.agents[agent.email] = { ok: false, error: "user_not_found" };
      continue;
    }
    const { data: member } = await admin
      .from("organization_members")
      .select("id, status")
      .eq("organization_id", org.id)
      .eq("profile_id", user.id)
      .eq("status", "active")
      .maybeSingle();
    if (!member) {
      report.agents[agent.email] = {
        ok: false,
        error: "no_active_altus_membership",
        user_id: user.id,
      };
      continue;
    }

    if (dryRun) {
      report.agents[agent.email] = {
        ok: true,
        action: "would_upsert_consultation_agent",
        member_id: member.id,
        confirm_availability: true,
      };
      continue;
    }

    const { data: row, error } = await admin
      .from("consultation_agents")
      .upsert(
        {
          organization_id: org.id,
          member_id: member.id,
          profile_id: user.id,
          campaign_id: CAMPAIGN_ID,
          display_name: agent.display_name,
          accepting_appointments: true,
          availability_confirmed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "organization_id,member_id" },
      )
      .select("id, availability_confirmed_at, accepting_appointments")
      .single();
    if (error) {
      report.agents[agent.email] = { ok: false, error: error.message };
      continue;
    }
    report.agents[agent.email] = {
      ok: true,
      consultation_agent_id: row.id,
      accepting: row.accepting_appointments,
      confirmed_at: row.availability_confirmed_at,
    };
  }

  // Intake smoke
  try {
    const res = await fetch("https://app.highwaterctl.com/api/public/assessment-session", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        organizationSlug: "altus",
        campaignSlug: "retirement-opportunity",
        attribution: { utm_source: "scheduling_activation_check" },
      }),
    });
    report.intake_smoke = { status: res.status, ok: res.status === 200 };
  } catch (e) {
    report.intake_smoke = {
      ok: false,
      error: e instanceof Error ? e.message : "fetch_failed",
    };
  }

  console.log(JSON.stringify(report, null, 2));
  if (dryRun) {
    console.log(
      "DRY-RUN complete. Set ALTUS_PROD_SCHEDULING_CONFIRM=YES (and optionally ALTUS_PROD_SCHEDULING_PUBLISH=YES) to execute.",
    );
  }
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
