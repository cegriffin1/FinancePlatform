/**
 * Production onboarding — Highwater retirement agents (ALTUS only).
 *
 * SAFETY:
 * - Defaults to dry-run (no writes, no invites)
 * - Refuses staging Supabase ref
 * - Never prints invite links, tokens, or passwords
 * - Role: restricted_sales_agent only (never owner/admin/platform admin)
 * - Campaign ACL: retirement-opportunity only
 * - Deactivates RHP memberships (preserves rows / audit history)
 *
 * Usage:
 *   node scripts/ops/onboard-highwater-agents.prod.mjs
 *   ALTUS_PROD_AGENT_ONBOARD_CONFIRM=YES node scripts/ops/onboard-highwater-agents.prod.mjs
 */

import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";

const PROD_REF = "ljglwkijdwcawckltavz";
const STAGING_REF = "xrxikvktrngmbiavhwlp";
const APP_URL = "https://app.highwaterctl.com";
const ROLE_KEY = "restricted_sales_agent";
const ORG_SLUG = "altus";
const RHP_SLUG = "rhp-insurance";
const CAMPAIGN_ID = "2f3c71dc-0e03-417c-a9e6-661b446bf29c";
const CAMPAIGN_SLUG = "retirement-opportunity";
const INVITE_EXPIRES_HOURS = 72;

const AGENTS = [
  {
    key: "norge",
    email: "Norge@rhpinsurance.com",
    full_name: "Norge",
    title: "Highwater Restricted Sales Agent",
  },
  {
    key: "alex",
    email: "amars.financial@gmail.com",
    full_name: "Alex",
    title: "Highwater Restricted Sales Agent",
  },
];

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

function hashToken(raw) {
  return createHash("sha256").update(raw).digest("hex");
}

const env = loadEnv();
const url = env.NEXT_PUBLIC_SUPABASE_URL || "";
const service = env.SUPABASE_SERVICE_ROLE_KEY || "";
const confirm = env.ALTUS_PROD_AGENT_ONBOARD_CONFIRM === "YES";
const dryRun = !confirm;

if (!url || !service) fail("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
if (url.includes(STAGING_REF)) fail("Staging URL detected — refusing");
if (!url.includes(PROD_REF)) fail(`Expected production ref ${PROD_REF}`);

const admin = createClient(url, service, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const redirectTo = `${APP_URL}/auth/callback?next=${encodeURIComponent("/auth/set-password")}`;
const report = {
  mode: dryRun ? "dry-run" : "EXECUTE",
  at: new Date().toISOString(),
  organization: ORG_SLUG,
  campaign: { id: CAMPAIGN_ID, slug: CAMPAIGN_SLUG },
  role: ROLE_KEY,
  agents: {},
};

async function findUserByEmail(email) {
  const target = email.toLowerCase();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) fail(`listUsers: ${error.message}`);
    const found = data.users?.find((u) => (u.email || "").toLowerCase() === target);
    if (found) return found;
    if (!data.users?.length || data.users.length < 200) break;
  }
  return null;
}

async function resolveOrg(slug) {
  const { data, error } = await admin
    .from("organizations")
    .select("id, slug, name, status")
    .eq("slug", slug)
    .maybeSingle();
  if (error) fail(`org ${slug}: ${error.message}`);
  if (!data) fail(`Organization ${slug} not found`);
  return data;
}

async function ensureRole() {
  const { data: existing } = await admin
    .from("roles")
    .select("id, key")
    .eq("key", ROLE_KEY)
    .is("organization_id", null)
    .maybeSingle();
  if (existing) return existing;
  if (dryRun) {
    console.log(`[DRY] would insert system role ${ROLE_KEY}`);
    return { id: null, key: ROLE_KEY };
  }
  const { data, error } = await admin
    .from("roles")
    .insert({
      organization_id: null,
      key: ROLE_KEY,
      name: "Restricted Sales Agent",
      is_system: true,
    })
    .select("id, key")
    .single();
  if (error) fail(`create role: ${error.message}`);
  return data;
}

async function deactivateRhpMemberships(userId, rhpOrgId) {
  const { data: rows } = await admin
    .from("organization_members")
    .select("id, status, title")
    .eq("organization_id", rhpOrgId)
    .eq("profile_id", userId);
  const out = [];
  for (const row of rows || []) {
    if (row.status === "inactive") {
      out.push({ member_id: row.id, already: "inactive" });
      continue;
    }
    if (dryRun) {
      out.push({ member_id: row.id, action: "would_deactivate" });
      continue;
    }
    const { error } = await admin
      .from("organization_members")
      .update({
        status: "inactive",
        title: row.title ? `${row.title} (deactivated)` : "Deactivated RHP access",
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id);
    if (error) fail(`deactivate RHP member: ${error.message}`);
    out.push({ member_id: row.id, action: "deactivated" });
  }
  return out;
}

async function ensureAltusMembership(userId, altusOrgId, title) {
  const { data: existing } = await admin
    .from("organization_members")
    .select("id, status")
    .eq("organization_id", altusOrgId)
    .eq("profile_id", userId)
    .maybeSingle();

  if (dryRun) {
    return {
      member_id: existing?.id ?? null,
      action: existing ? "would_reactivate_or_keep" : "would_create",
    };
  }

  if (existing) {
    const { data, error } = await admin
      .from("organization_members")
      .update({
        status: "active",
        title,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id)
      .select("id")
      .single();
    if (error) fail(`reactivate membership: ${error.message}`);
    return { member_id: data.id, action: "updated" };
  }

  const { data, error } = await admin
    .from("organization_members")
    .insert({
      organization_id: altusOrgId,
      profile_id: userId,
      status: "active",
      title,
    })
    .select("id")
    .single();
  if (error) fail(`create membership: ${error.message}`);
  return { member_id: data.id, action: "created" };
}

async function ensureRestrictedRoleOnly(memberId, roleId) {
  if (dryRun || !memberId || !roleId) {
    return { action: dryRun ? "would_set_restricted_role_only" : "skip" };
  }
  const { data: existing } = await admin
    .from("member_roles")
    .select("role_id, roles(key)")
    .eq("member_id", memberId);
  for (const row of existing || []) {
    const key = Array.isArray(row.roles) ? row.roles[0]?.key : row.roles?.key;
    if (key !== ROLE_KEY) {
      await admin
        .from("member_roles")
        .delete()
        .eq("member_id", memberId)
        .eq("role_id", row.role_id);
    }
  }
  await admin.from("member_roles").upsert(
    { member_id: memberId, role_id: roleId },
    { onConflict: "member_id,role_id" },
  );
  return { action: "restricted_sales_agent_only" };
}

async function ensureCampaignAccess(memberId, altusOrgId) {
  if (dryRun || !memberId) {
    return { action: "would_grant_retirement_only" };
  }
  // Remove other campaign grants for this member
  await admin.from("member_campaign_access").delete().eq("member_id", memberId);
  const { error } = await admin.from("member_campaign_access").insert({
    organization_id: altusOrgId,
    member_id: memberId,
    campaign_id: CAMPAIGN_ID,
  });
  if (error) fail(`campaign access: ${error.message}`);
  return { action: "granted_retirement_opportunity_only" };
}

async function ensureProfile(userId, email, fullName) {
  if (dryRun) return { action: "would_upsert_profile" };
  const { error } = await admin.from("profiles").upsert({
    id: userId,
    email,
    full_name: fullName,
    is_platform_admin: false,
  });
  if (error) fail(`profile: ${error.message}`);
  // Force clear platform admin if somehow set
  await admin.from("profiles").update({ is_platform_admin: false }).eq("id", userId);
  return { action: "profile_ok" };
}

async function recordInvitation(altusOrgId, email) {
  const raw = randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + INVITE_EXPIRES_HOURS * 3600_000).toISOString();
  if (dryRun) {
    return { action: "would_record_invitation", expires_at: expires };
  }
  // Revoke prior pending invites for this email+org
  await admin
    .from("invitations")
    .update({ status: "revoked", updated_at: new Date().toISOString() })
    .eq("organization_id", altusOrgId)
    .eq("email", email.toLowerCase())
    .eq("status", "pending");

  const { data, error } = await admin
    .from("invitations")
    .insert({
      organization_id: altusOrgId,
      email: email.toLowerCase(),
      role_keys: [ROLE_KEY],
      token_hash: hashToken(raw),
      status: "pending",
      expires_at: expires,
    })
    .select("id, expires_at, status")
    .single();
  if (error) fail(`invitations row: ${error.message}`);
  return { id: data.id, expires_at: data.expires_at, status: data.status };
}

async function sendInviteOrRecovery(email, existingUser) {
  /**
   * Evidence-only: report API acceptance, never claim inbox delivery.
   * Subject line is controlled by Supabase Auth email templates (not overridden here).
   */
  if (dryRun) {
    return {
      method: existingUser ? "invite_or_recovery" : "inviteUserByEmail",
      submitted: false,
      dry_run: true,
    };
  }

  if (!existingUser) {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo,
      data: {
        full_name: AGENTS.find((a) => a.email.toLowerCase() === email.toLowerCase())
          ?.full_name,
        altus_invite: "highwater_retirement",
      },
    });
    if (error) {
      return {
        method: "inviteUserByEmail",
        submitted: false,
        error: error.message,
        email_delivery_claimed: false,
      };
    }
    return {
      method: "inviteUserByEmail",
      submitted: true,
      user_id: data.user?.id ?? null,
      email_delivery_claimed: false,
      note: "Supabase accepted invite request; inbox delivery not independently verified",
      subject_override: "RESTRICTED — Supabase Auth template controls subject",
    };
  }

  // Existing user: inviteUserByEmail usually fails; try invite then recovery.
  const inviteAttempt = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: { altus_invite: "highwater_retirement" },
  });
  if (!inviteAttempt.error) {
    return {
      method: "inviteUserByEmail",
      submitted: true,
      user_id: inviteAttempt.data.user?.id ?? existingUser.id,
      email_delivery_claimed: false,
      note: "Supabase accepted invite request for existing user; inbox delivery not independently verified",
      subject_override: "RESTRICTED — Supabase Auth template controls subject",
    };
  }

  // Generate invite link (no auto-email) for audit, then send recovery which does email.
  const { error: linkErr } = await admin.auth.admin.generateLink({
    type: "invite",
    email,
    options: { redirectTo },
  });
  const { data: recoveryData, error: recoveryErr } =
    await admin.auth.resetPasswordForEmail(email, { redirectTo });

  return {
    method: "generateLink_invite_plus_resetPasswordForEmail",
    invite_link_generated: !linkErr,
    invite_link_error: linkErr?.message ?? null,
    recovery_submitted: !recoveryErr,
    recovery_error: recoveryErr?.message ?? null,
    recovery_data_present: Boolean(recoveryData),
    email_delivery_claimed: false,
    note: "Existing account: recovery email API used because invite-email for existing users is unreliable. Subject will be recovery template, not the marketing invite subject.",
    subject_override: "RESTRICTED — recovery template subject (not custom invite subject)",
  };
}

async function onboardAgent(agent, altus, rhp, role) {
  const entry = {
    email: agent.email,
    steps: {},
  };
  let user = await findUserByEmail(agent.email);
  entry.steps.locate_account = user
    ? { found: true, user_id: user.id, created_at: user.created_at }
    : { found: false };

  if (!user && !dryRun) {
    // inviteUserByEmail creates the user
    const invited = await sendInviteOrRecovery(agent.email, null);
    entry.steps.invitation = invited;
    user = await findUserByEmail(agent.email);
    if (!user && invited.user_id) {
      user = { id: invited.user_id, email: agent.email };
    }
    if (!user) {
      entry.steps.result = "FAIL_no_user_after_invite";
      report.agents[agent.key] = entry;
      return;
    }
  } else if (!user && dryRun) {
    entry.steps.invitation = {
      dry_run: true,
      method: "inviteUserByEmail",
      submitted: false,
    };
    entry.steps.result = "DRY_would_create_and_invite";
    report.agents[agent.key] = entry;
    return;
  } else {
    entry.steps.invitation = await sendInviteOrRecovery(agent.email, user);
  }

  entry.steps.profile = await ensureProfile(user.id, agent.email, agent.full_name);
  entry.steps.rhp_deactivate = await deactivateRhpMemberships(user.id, rhp.id);
  const membership = await ensureAltusMembership(user.id, altus.id, agent.title);
  entry.steps.altus_membership = membership;
  entry.steps.roles = await ensureRestrictedRoleOnly(membership.member_id, role.id);
  entry.steps.campaign_access = await ensureCampaignAccess(
    membership.member_id,
    altus.id,
  );
  entry.steps.invitation_record = await recordInvitation(altus.id, agent.email);
  entry.steps.platform_admin = { is_platform_admin: false };
  entry.steps.redirect = {
    invite_callback: redirectTo,
    post_password_login_next: "/app/leads",
  };
  entry.steps.result = dryRun ? "DRY_OK" : "PROVISIONED";
  report.agents[agent.key] = entry;
}

async function main() {
  console.log(JSON.stringify({ mode: report.mode, redirectTo }, null, 2));
  const altus = await resolveOrg(ORG_SLUG);
  const rhp = await resolveOrg(RHP_SLUG);
  const { data: campaign } = await admin
    .from("campaigns")
    .select("id, slug, organization_id, status")
    .eq("id", CAMPAIGN_ID)
    .maybeSingle();
  if (!campaign || campaign.slug !== CAMPAIGN_SLUG) {
    fail("retirement-opportunity campaign mismatch");
  }
  if (campaign.organization_id !== altus.id) {
    fail("Campaign not owned by altus org");
  }

  // Ensure member_campaign_access exists
  const { error: tableErr } = await admin
    .from("member_campaign_access")
    .select("id")
    .limit(1);
  if (tableErr && /relation|does not exist|schema cache/i.test(tableErr.message)) {
    fail(
      "member_campaign_access missing — apply migration 20261201180000_member_campaign_access.sql before EXECUTE",
    );
  }

  const role = await ensureRole();
  for (const agent of AGENTS) {
    await onboardAgent(agent, altus, rhp, role);
  }

  // Intake smoke (read-only session create)
  try {
    const res = await fetch(`${APP_URL}/api/public/assessment-session`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        organizationSlug: "altus",
        campaignSlug: "retirement-opportunity",
        attribution: { utm_source: "agent_onboard_check" },
      }),
    });
    report.intake_smoke = {
      status: res.status,
      ok: res.status === 200,
    };
  } catch (e) {
    report.intake_smoke = {
      ok: false,
      error: e instanceof Error ? e.message : "fetch_failed",
    };
  }

  console.log(JSON.stringify(report, null, 2));
  if (dryRun) {
    console.log("DRY-RUN complete — set ALTUS_PROD_AGENT_ONBOARD_CONFIRM=YES to execute.");
  }
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
