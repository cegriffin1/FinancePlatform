/**
 * Prepare production RHP retirement & annuity campaign (draft only).
 *
 * SAFETY:
 * - Defaults to dry-run (no writes)
 * - Refuses staging Supabase ref
 * - Does NOT modify fl-life-consultations
 * - Does NOT add campaign to public allowlist
 * - Campaign remains draft until separate activation authorization
 *
 * Usage:
 *   node scripts/ops/prepare-prod-rhp-retirement-campaign.mjs
 *   ALTUS_PROD_ORG_PROVISION_CONFIRM=YES node scripts/ops/prepare-prod-rhp-retirement-campaign.mjs
 */

import { createClient } from "@supabase/supabase-js";
import fs from "node:fs";

const PROD_REF = "ljglwkijdwcawckltavz";
const STAGING_REF = "xrxikvktrngmbiavhwlp";

/**
 * Proposed RHP receiving campaign for Highwater-acquired retirement consultations.
 * Reuses the 20-question retirement-opportunity-v2 assessment (not the short
 * florida-retirement-annuity-consultation-v1 form). Remains draft until
 * separate founder activation — never auto-allowlisted.
 *
 * Historical altus/retirement-opportunity is left untouched (no record transfer).
 */
const PLAN = {
  organizationSlug: "rhp-insurance",
  campaign: {
    name: "Florida Retirement Consultations",
    slug: "fl-retirement-consultations",
    status: "draft",
    qualification_template_key: "retirement-opportunity-v2",
    strategy: "Retirement",
    branding: {
      organization_name: "RHP Insurance",
      landing_headline: "Build Your Retirement Profile",
      landing_support:
        "Answer a few questions about your retirement goals so a licensed Florida insurance professional can prepare for your consultation. Educational information only — not individualized financial, tax, or investment advice.",
      custom_cta: "Start Retirement Assessment",
      thank_you_message:
        "Thanks — a licensed RHP Insurance professional will follow up about your retirement consultation request.",
      privacy_url: "https://rhpinsurance.com/privacy-policy/",
      terms_url: "https://rhpinsurance.com/terms-of-use/",
    },
  },
  /**
   * Optional alternate (short annuity education form) — do not use for the
   * Highwater homepage 20-question journey. Kept for reference only:
   * slug: fl-retirement-annuity-consultations
   * template: florida-retirement-annuity-consultation-v1
   */
};

function loadEnv() {
  if (!fs.existsSync(".env.local")) return process.env;
  const file = Object.fromEntries(
    fs
      .readFileSync(".env.local", "utf8")
      .split("\n")
      .filter((l) => l && !l.startsWith("#") && l.includes("="))
      .map((l) => {
        const i = l.indexOf("=");
        return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, "")];
      }),
  );
  return { ...file, ...process.env };
}

function fail(msg) {
  console.error(`FAIL: ${msg}`);
  process.exit(1);
}

const env = loadEnv();
const url = env.NEXT_PUBLIC_SUPABASE_URL || "";
const service = env.SUPABASE_SERVICE_ROLE_KEY || "";
const confirm = env.ALTUS_PROD_ORG_PROVISION_CONFIRM === "YES";
const dryRun = !confirm;

if (PLAN.campaign.status !== "draft") {
  fail("Campaign must remain draft until separate activation approval");
}
if (PLAN.campaign.slug === "fl-life-consultations") {
  fail("Refusing to overwrite life campaign slug");
}
if (!url || !service) fail("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
if (url.includes(STAGING_REF)) {
  fail("Staging URL detected — refusing. Use a production-pointing env.");
}
if (!url.includes(PROD_REF)) {
  console.log(
    JSON.stringify(
      {
        dryRun: true,
        note: "URL does not match known production ref — printing plan only",
        production_ref: PROD_REF,
        plan: PLAN,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

const supabase = createClient(url, service, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: org, error: orgErr } = await supabase
  .from("organizations")
  .select("id, slug, name")
  .eq("slug", PLAN.organizationSlug)
  .maybeSingle();

if (orgErr) fail(orgErr.message);
if (!org) fail(`Organization ${PLAN.organizationSlug} not found — run prepare-prod-rhp-org first`);

const { data: existing, error: existErr } = await supabase
  .from("campaigns")
  .select("id, slug, status, qualification_template_key")
  .eq("organization_id", org.id)
  .eq("slug", PLAN.campaign.slug)
  .maybeSingle();

if (existErr) fail(existErr.message);

const result = {
  dryRun,
  organization: org,
  campaign: existing ?? PLAN.campaign,
  action: existing ? "exists" : dryRun ? "would_insert" : "insert",
  safety: {
    life_campaign_untouched: true,
    allowlist_unchanged: true,
    status: "draft",
    intake_blocked_until_activation: true,
  },
};

if (!existing && !dryRun) {
  const { data: inserted, error: insErr } = await supabase
    .from("campaigns")
    .insert({
      organization_id: org.id,
      name: PLAN.campaign.name,
      slug: PLAN.campaign.slug,
      status: "draft",
      qualification_template_key: PLAN.campaign.qualification_template_key,
      strategy: PLAN.campaign.strategy,
      branding: PLAN.campaign.branding,
    })
    .select("id, slug, status, qualification_template_key")
    .single();
  if (insErr) fail(insErr.message);
  result.campaign = inserted;
  result.action = "inserted";
}

console.log(JSON.stringify(result, null, 2));
if (dryRun) {
  console.error(
    "Dry-run only. Set ALTUS_PROD_ORG_PROVISION_CONFIRM=YES to insert draft campaign.",
  );
}
