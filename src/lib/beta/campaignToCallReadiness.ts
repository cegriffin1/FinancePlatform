/**
 * Honest end-to-end readiness for campaign → landing → lead → call → pipeline.
 * Classifications must never overclaim live ads or telephony evidence.
 */

export type CampaignToCallClass =
  | "LIVE_VERIFIED"
  | "IMPLEMENTED_UNVERIFIED"
  | "SIMULATED"
  | "MISSING"
  | "BLOCKED";

export type CampaignToCallCapability = {
  id: string;
  title: string;
  status: CampaignToCallClass;
  evidence: string;
  betaPath: "primary" | "supporting" | "out_of_scope";
};

export function getCampaignToCallCapabilities(input?: {
  liveSocialOauthEnabled?: boolean;
  allowLiveAdPublish?: boolean;
  founderLiveAdApproval?: boolean;
  providerMode?: string;
  acsConfigured?: boolean;
  publicLaunchOpen?: boolean;
}): CampaignToCallCapability[] {
  const liveOauth = input?.liveSocialOauthEnabled ?? false;
  const allowPublish = input?.allowLiveAdPublish ?? false;
  const founderApproval = input?.founderLiveAdApproval ?? false;
  const providerMode = (input?.providerMode ?? "SIMULATION").toUpperCase();
  const acs = input?.acsConfigured ?? false;
  const publicLaunchOpen =
    input?.publicLaunchOpen ??
    String(process.env.HIGHWATER_PUBLIC_LAUNCH ?? "")
      .trim()
      .toLowerCase() === "open";

  const liveAdsUnlocked =
    liveOauth &&
    allowPublish &&
    founderApproval &&
    providerMode === "LIVE";

  return [
    {
      id: "campaign_management",
      title: "Campaign management",
      status: "IMPLEMENTED_UNVERIFIED",
      evidence:
        "Draft + simulation launch via Campaign Studio /api/campaigns create_and_launch; status active_simulation.",
      betaPath: "primary",
    },
    {
      id: "facebook",
      title: "Facebook integration",
      status: liveOauth ? "IMPLEMENTED_UNVERIFIED" : "BLOCKED",
      evidence: liveOauth
        ? "Meta OAuth path coded; Marketing API publish not verified."
        : "LIVE_SOCIAL_OAUTH_ENABLED=false; simulation connect only.",
      betaPath: "out_of_scope",
    },
    {
      id: "instagram",
      title: "Instagram integration",
      status: liveOauth ? "IMPLEMENTED_UNVERIFIED" : "BLOCKED",
      evidence:
        "Instagram Pro via Meta Pages; ads scopes and live publish not ready.",
      betaPath: "out_of_scope",
    },
    {
      id: "linkedin",
      title: "LinkedIn integration",
      status: "SIMULATED",
      evidence: "No live LinkedIn OAuth adapter; mock channel + webhook shape only.",
      betaPath: "out_of_scope",
    },
    {
      id: "tiktok",
      title: "TikTok integration",
      status: "SIMULATED",
      evidence: "Simulation connect only; no Marketing API adapter.",
      betaPath: "out_of_scope",
    },
    {
      id: "landing_pages",
      title: "Landing page creation & publishing",
      status: publicLaunchOpen ? "IMPLEMENTED_UNVERIFIED" : "BLOCKED",
      evidence: publicLaunchOpen
        ? "Public /c/{org}/{slug} + assessment experience; process-local sim store until durable staging verification."
        : "HIGHWATER_PUBLIC_LAUNCH is closed — anonymous /c/ and assessment rewrite to coming-soon. Authorized Highwater launch testers only, or founder must open the gate for controlled beta traffic.",
      betaPath: "primary",
    },
    {
      id: "lead_capture",
      title: "Lead capture APIs",
      status: publicLaunchOpen ? "IMPLEMENTED_UNVERIFIED" : "BLOCKED",
      evidence: publicLaunchOpen
        ? "POST /api/public/leads with honeypot, consent, attribution; rateLimit is process-local."
        : "Public lead APIs return LAUNCH_GATE_CLOSED while HIGHWATER_PUBLIC_LAUNCH≠open (unless authorized tester session).",
      betaPath: "primary",
    },
    {
      id: "attribution",
      title: "Campaign attribution",
      status: "IMPLEMENTED_UNVERIFIED",
      evidence:
        "Immutable attribution frozen on lead; UTM + campaign_id in leadPipeline.",
      betaPath: "primary",
    },
    {
      id: "crm_pipeline",
      title: "CRM and pipeline",
      status: "IMPLEMENTED_UNVERIFIED",
      evidence:
        "Tenant-scoped /app/leads, /app/pipeline, CRM set_stage + follow-ups.",
      betaPath: "primary",
    },
    {
      id: "contact_center",
      title: "Contact center integration",
      status: "MISSING",
      evidence:
        "Dynamics 365 Contact Center / ACS agent softphone not implemented in app routes.",
      betaPath: "out_of_scope",
    },
    {
      id: "outbound_calling",
      title: "Outbound calling (browser/ACS)",
      status: acs ? "IMPLEMENTED_UNVERIFIED" : "MISSING",
      evidence: acs
        ? "ACS env present but browser calling UX not verified."
        : "No Azure Communication Services softphone; do not claim completed calls.",
      betaPath: "out_of_scope",
    },
    {
      id: "click_to_call",
      title: "Click-to-call (device tel:)",
      status: "IMPLEMENTED_UNVERIFIED",
      evidence:
        "Phase 1 CallLeadAction uses validated tel: + copy-number fallback. Browser softphone intentionally disabled (TelephonyProviderPort).",
      betaPath: "primary",
    },
    {
      id: "call_logging",
      title: "Call activity logging",
      status: "IMPLEMENTED_UNVERIFIED",
      evidence:
        "Dial = confirmation:attempted (Attempted). Agent Phase 1 outcomes = confirmation:confirmed. Org-scoped via CRM assertSameOrganization.",
      betaPath: "primary",
    },
    {
      id: "follow_up_tasks",
      title: "Follow-up tasks",
      status: "IMPLEMENTED_UNVERIFIED",
      evidence: "create_follow_up via /api/crm; /app/tasks surface.",
      betaPath: "primary",
    },
    {
      id: "reporting",
      title: "Reporting",
      status: "IMPLEMENTED_UNVERIFIED",
      evidence:
        "Campaign health + lead quality analytics pages; conversion counts from sim/store data.",
      betaPath: "supporting",
    },
    {
      id: "auth_tenant",
      title: "Authentication and tenant isolation",
      status: "IMPLEMENTED_UNVERIFIED",
      evidence:
        "Org-scoped RBAC + RLS model; three separate tester orgs require manual invite (no InvitationService).",
      betaPath: "supporting",
    },
    {
      id: "lead_assignment",
      title: "Lead assignment",
      status: "IMPLEMENTED_UNVERIFIED",
      evidence:
        "Distribution by campaign_owner / priority_tier in leadPipeline.",
      betaPath: "primary",
    },
    {
      id: "consent_privacy",
      title: "Consent and privacy on public forms",
      status: "IMPLEMENTED_UNVERIFIED",
      evidence:
        "PUBLIC_CONSENT_TEXT_V1 + required consent on assessment/campaign forms.",
      betaPath: "primary",
    },
    {
      id: "live_ad_publish",
      title: "Paid social publish",
      status: liveAdsUnlocked ? "IMPLEMENTED_UNVERIFIED" : "BLOCKED",
      evidence: liveAdsUnlocked
        ? "Env gates open — still requires provider confirmation before spend."
        : "Blocked until OAuth + LIVE mode + ALLOW_LIVE_AD_PUBLISH + FOUNDER_LIVE_AD_APPROVAL.",
      betaPath: "out_of_scope",
    },
  ];
}

/** Shortest safe private-beta path without paid ads or ACS softphone. */
export function getShortestSafeBetaPath(): string[] {
  return [
    "Founder opens HIGHWATER_PUBLIC_LAUNCH=open for controlled beta OR uses authorized Highwater launch-tester session",
    "Sign in (existing org membership — no account creation in this package)",
    "Create campaign draft in Campaign Studio",
    "Publish landing page only (active_simulation / controlled /c/ link — zero ad spend)",
    "Open controlled test link (no paid traffic)",
    "Submit synthetic lead on assessment form",
    "Confirm lead in tenant inbox with attribution",
    "Open lead → click-to-call (tel:) on authorized test number",
    "Record actual call outcome manually (CallOutcomePanel)",
    "Update pipeline stage / schedule follow-up",
    "Confirm dashboard activity; peer tenant cannot access records",
  ];
}

export function campaignToCallBetaVerdict(
  caps: CampaignToCallCapability[] = getCampaignToCallCapabilities(),
): {
  verdict: "GO" | "CONDITIONAL_GO" | "NO_GO";
  blockers: string[];
  primaryReady: boolean;
} {
  const primary = caps.filter((c) => c.betaPath === "primary");
  const blockers = primary
    .filter((c) => c.status === "MISSING" || c.status === "BLOCKED")
    .map((c) => c.title);
  const primaryReady = blockers.length === 0;
  const hasUnverified = primary.some(
    (c) => c.status === "IMPLEMENTED_UNVERIFIED" || c.status === "SIMULATED",
  );

  if (!primaryReady) {
    return { verdict: "NO_GO", blockers, primaryReady };
  }
  if (hasUnverified) {
    return {
      verdict: "CONDITIONAL_GO",
      blockers: [
        "Primary path is code-complete but not LIVE VERIFIED end-to-end on durable staging with three isolated accounts.",
      ],
      primaryReady,
    };
  }
  return { verdict: "GO", blockers: [], primaryReady };
}
