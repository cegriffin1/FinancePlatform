/**
 * Honest capability matrix for the two-user invitation-only beta.
 * Statuses must never overclaim live provider evidence.
 */

export type BetaCapabilityStatus =
  | "ready"
  | "simulation"
  | "blocked"
  | "missing"
  | "unverified";

export type BetaCapability = {
  id: string;
  title: string;
  status: BetaCapabilityStatus;
  summary: string;
  href?: string;
  /** When true, UI must disable controls that imply live provider action. */
  disableLiveAction: boolean;
};

export const LIVE_AD_FOUNDER_APPROVAL_ENV = "FOUNDER_LIVE_AD_APPROVAL";

/** Live Meta Marketing API publish requires explicit founder approval env. */
export function isFounderLiveAdApprovalGranted(
  raw = process.env[LIVE_AD_FOUNDER_APPROVAL_ENV],
): boolean {
  return String(raw ?? "")
    .trim()
    .toLowerCase() === "true";
}

export function getTwoUserBetaCapabilities(input?: {
  liveSocialOauthEnabled?: boolean;
  allowLiveAdPublish?: boolean;
  founderLiveAdApproval?: boolean;
  providerMode?: string;
}): BetaCapability[] {
  const liveOauth = input?.liveSocialOauthEnabled ?? false;
  const allowPublish = input?.allowLiveAdPublish ?? false;
  const founderApproval =
    input?.founderLiveAdApproval ?? isFounderLiveAdApprovalGranted();
  const providerMode = (input?.providerMode ?? "SIMULATION").toUpperCase();

  const livePublishUnlocked =
    liveOauth &&
    allowPublish &&
    founderApproval &&
    providerMode === "LIVE";

  return [
    {
      id: "auth",
      title: "Secure login & recovery",
      status: "unverified",
      summary:
        "Password recovery and invite acceptance are implemented in code. Live email delivery and two-user invite issuance are not verified for this beta.",
      href: "/forgot-password",
      disableLiveAction: false,
    },
    {
      id: "facebook",
      title: "Facebook connection",
      status: liveOauth ? "unverified" : "blocked",
      summary: liveOauth
        ? "Official Meta OAuth path exists but is not provider-verified in this environment."
        : "Live Facebook OAuth is disabled (LIVE_SOCIAL_OAUTH_ENABLED=false). Simulation connect only.",
      href: "/app/marketing/connected-accounts",
      disableLiveAction: !liveOauth,
    },
    {
      id: "instagram",
      title: "Instagram (via Meta)",
      status: liveOauth ? "unverified" : "blocked",
      summary:
        "Instagram professional accounts are discovered through Facebook Pages after Meta authorization. Instagram login alone cannot publish ads.",
      href: "/app/marketing/connected-accounts",
      disableLiveAction: !liveOauth,
    },
    {
      id: "ad_accounts",
      title: "Ad account selection",
      status: "missing",
      summary:
        "Ads scopes and ad-account picker are not requested yet (META_FUTURE_SCOPES). Cannot authorize spend without this.",
      href: "/app/marketing/connected-accounts",
      disableLiveAction: true,
    },
    {
      id: "campaign_draft",
      title: "Campaign drafts",
      status: "ready",
      summary:
        "Campaign wizard supports draft creation, review, and simulation launch labeling.",
      href: "/app/campaigns/new",
      disableLiveAction: false,
    },
    {
      id: "live_publish",
      title: "Live ad publishing",
      status: livePublishUnlocked ? "unverified" : "blocked",
      summary: livePublishUnlocked
        ? "Env gates open — still requires Meta Marketing API adapter verification before real spend."
        : "Blocked until live OAuth, PROVIDER_MODE=LIVE, ALLOW_LIVE_AD_PUBLISH, and FOUNDER_LIVE_AD_APPROVAL are all authorized.",
      href: "/app/campaigns/new",
      disableLiveAction: !livePublishUnlocked,
    },
    {
      id: "lead_capture",
      title: "Provider lead capture",
      status: "simulation",
      summary:
        "Meta Lead Ads webhook shape is simplified/simulated. Assessment intake can capture leads when launch gate allows testers.",
      href: "/app/leads",
      disableLiveAction: true,
    },
    {
      id: "pipeline",
      title: "Pipeline & follow-up",
      status: "ready",
      summary:
        "Tenant-scoped pipeline stages and CRM home are available for operator workflow.",
      href: "/app/pipeline",
      disableLiveAction: false,
    },
  ];
}

export function betaStatusLabel(status: BetaCapabilityStatus): string {
  switch (status) {
    case "ready":
      return "Ready";
    case "simulation":
      return "Simulation";
    case "blocked":
      return "Blocked";
    case "missing":
      return "Missing";
    case "unverified":
      return "Unverified";
  }
}
