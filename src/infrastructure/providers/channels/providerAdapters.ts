/**
 * Provider-specific advertising adapter contracts.
 * Meta, LinkedIn, and TikTok APIs are not interchangeable — keep separate adapters.
 * Current runtime publish path still uses mockChannelProviders until LIVE is approved.
 */

import type { LiveAdProvider } from "@/domain/types/social-integrations";

export type SocialAdProviderKey = "meta" | "linkedin" | "tiktok";

export type ProviderAdapterReadiness = {
  provider: SocialAdProviderKey;
  oauthImplemented: boolean;
  liveOauthEnabled: boolean;
  marketingApiAdapter: "mock" | "live" | "missing";
  leadWebhook: "mock" | "partial" | "missing";
  notes: string;
};

export function listProviderAdapterReadiness(input?: {
  liveSocialOauthEnabled?: boolean;
}): ProviderAdapterReadiness[] {
  const live = input?.liveSocialOauthEnabled ?? false;
  return [
    {
      provider: "meta",
      oauthImplemented: true,
      liveOauthEnabled: live,
      marketingApiAdapter: "mock",
      leadWebhook: "partial",
      notes:
        "Graph OAuth + Page/IG discovery exist. Marketing API createCampaign is mock-only. Webhook is simplified, not Leadgen fetch.",
    },
    {
      provider: "linkedin",
      oauthImplemented: false,
      liveOauthEnabled: false,
      marketingApiAdapter: "mock",
      leadWebhook: "partial",
      notes:
        "Simulation OAuth only. Mock ads provider. Webhook signature helper exists; payload not Campaign Manager Lead Gen Forms.",
    },
    {
      provider: "tiktok",
      oauthImplemented: false,
      liveOauthEnabled: false,
      marketingApiAdapter: "missing",
      leadWebhook: "missing",
      notes:
        "Simulation connect only. No TikTok Marketing API adapter or lead webhook route.",
    },
  ];
}

/** Map campaign channel keys that share Meta placements. */
export function channelToAdProvider(
  channel: "meta" | "facebook" | "instagram" | "linkedin" | "tiktok" | "google",
): LiveAdProvider | "tiktok" | null {
  if (channel === "meta" || channel === "facebook" || channel === "instagram") {
    return "meta";
  }
  if (channel === "linkedin") return "linkedin";
  if (channel === "tiktok") return "tiktok";
  if (channel === "google") return "google";
  return null;
}
