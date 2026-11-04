/**
 * Four-platform social advertising readiness for ALTUS beta.
 * Statuses must not overclaim live provider evidence.
 */

export type PlatformIntegrationClass =
  | "LIVE_VERIFIED"
  | "IMPLEMENTED_UNVERIFIED"
  | "SIMULATED"
  | "MISSING"
  | "BLOCKED";

export type FourPlatformCapabilityRow = {
  platform: "facebook" | "instagram" | "linkedin" | "tiktok";
  oauthProvider: "meta" | "linkedin" | "tiktok";
  connection: PlatformIntegrationClass;
  adAccounts: PlatformIntegrationClass;
  campaignPublish: PlatformIntegrationClass;
  leadIngestion: PlatformIntegrationClass;
  notes: string;
};

export function getFourPlatformCapabilityMatrix(input?: {
  liveSocialOauthEnabled?: boolean;
}): FourPlatformCapabilityRow[] {
  const liveOauth = input?.liveSocialOauthEnabled ?? false;
  const metaConnect: PlatformIntegrationClass = liveOauth
    ? "IMPLEMENTED_UNVERIFIED"
    : "BLOCKED";

  return [
    {
      platform: "facebook",
      oauthProvider: "meta",
      connection: metaConnect,
      adAccounts: "MISSING",
      campaignPublish: "SIMULATED",
      leadIngestion: "SIMULATED",
      notes:
        "Meta OAuth + Page discovery coded; LIVE gated. Ads scopes not requested. Publish/leads use mock adapters.",
    },
    {
      platform: "instagram",
      oauthProvider: "meta",
      connection: metaConnect,
      adAccounts: "MISSING",
      campaignPublish: "SIMULATED",
      leadIngestion: "SIMULATED",
      notes:
        "IG Pro discovered via Facebook Pages. Instagram login alone cannot authorize ads.",
    },
    {
      platform: "linkedin",
      oauthProvider: "linkedin",
      connection: "SIMULATED",
      adAccounts: "MISSING",
      campaignPublish: "SIMULATED",
      leadIngestion: "SIMULATED",
      notes:
        "No live LinkedIn OAuth adapter. Simulation connect + mock channel provider + simplified webhook only.",
    },
    {
      platform: "tiktok",
      oauthProvider: "tiktok",
      connection: "SIMULATED",
      adAccounts: "MISSING",
      campaignPublish: "SIMULATED",
      leadIngestion: "MISSING",
      notes:
        "No live TikTok OAuth or Marketing API adapter. Simulation connect for UI/tenant tests only.",
    },
  ];
}

export type StudioLifecycleState =
  | "connection_required"
  | "simulation_connected"
  | "permissions_required"
  | "provider_approval_pending"
  | "draft_ready"
  | "publishing_available"
  | "live_blocked";

export function resolveStudioLifecycle(input: {
  hasConnection: boolean;
  connectionMode: string;
  advertisingCapability: string;
  liveOauthEnabled: boolean;
  founderPublishApproved: boolean;
}): StudioLifecycleState {
  if (!input.hasConnection) return "connection_required";
  const mode = input.connectionMode.toUpperCase();
  if (mode !== "LIVE") return "simulation_connected";
  if (input.advertisingCapability === "requires_provider_approval") {
    return "provider_approval_pending";
  }
  if (input.advertisingCapability === "requires_developer_app") {
    return "permissions_required";
  }
  if (!input.liveOauthEnabled || !input.founderPublishApproved) {
    return "live_blocked";
  }
  return "publishing_available";
}

export function studioLifecycleLabel(state: StudioLifecycleState): string {
  switch (state) {
    case "connection_required":
      return "Connection required";
    case "simulation_connected":
      return "Simulation connected";
    case "permissions_required":
      return "Permissions required";
    case "provider_approval_pending":
      return "Provider approval pending";
    case "draft_ready":
      return "Draft ready";
    case "publishing_available":
      return "Publishing available";
    case "live_blocked":
      return "Live publishing blocked";
  }
}
