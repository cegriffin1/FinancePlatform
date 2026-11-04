/**
 * Organization-scoped durable campaigns (Supabase).
 * Landing-only publish uses status=published — never claims paid social confirmation.
 */

import { randomUUID } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DataModeError } from "@/lib/dataMode";

export type DurableCampaignDraftInput = {
  organizationId: string;
  organizationSlug: string;
  ownerType: "ALTUS_PLATFORM_CAMPAIGN" | "SUBSCRIBER_CAMPAIGN";
  name: string;
  description?: string;
  goal?: string;
  strategy?: string;
  secondaryStrategies?: string[];
  audience?: Record<string, unknown>;
  territories?: string[];
  channels?: string[];
  destination?: string;
  budgetCents?: number | null;
  budgetMode?: "daily" | "total" | null;
  startDate?: string | null;
  endDate?: string | null;
  targetLeadCount?: number | null;
  landingHeadline?: string | null;
  landingSupport?: string | null;
  branding?: Record<string, unknown> | null;
  qualificationTemplateKey?: string | null;
  createdBy?: string | null;
  /** Existing draft id to update/launch */
  campaignId?: string | null;
};

export type DurableCampaignRecord = {
  id: string;
  organization_id: string;
  organization_slug: string;
  slug: string;
  name: string;
  status: string;
  description: string | null;
  goal: string | null;
  strategy: string | null;
  audience: Record<string, unknown>;
  territories: string[];
  channels: string[];
  destination: string | null;
  budget_cents: number | null;
  branding: Record<string, unknown>;
  qualification_template_key: string | null;
  distribution_config: Record<string, unknown>;
  launched_at: string | null;
  owner_type: string | null;
  landing_headline: string | null;
  landing_support: string | null;
  publicPath: string;
  publish_mode: "landing_only";
};

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  const suffix = randomUUID().slice(0, 8);
  return `${base || "campaign"}-${suffix}`;
}

function brandingPayload(input: DurableCampaignDraftInput): Record<string, unknown> {
  const branding = { ...(input.branding ?? {}) };
  if (input.landingHeadline != null) branding.landing_headline = input.landingHeadline;
  if (input.landingSupport != null) branding.landing_support = input.landingSupport;
  if (input.budgetMode != null) branding.budget_mode = input.budgetMode;
  if (input.startDate !== undefined) branding.start_date = input.startDate;
  if (input.endDate !== undefined) branding.end_date = input.endDate;
  if (input.targetLeadCount !== undefined) {
    branding.target_lead_count = input.targetLeadCount;
  }
  if (input.secondaryStrategies?.length) {
    branding.secondary_strategies = input.secondaryStrategies;
  }
  branding.publish_mode = "landing_only";
  branding.social_publish_confirmed = false;
  return branding;
}

function mapRow(
  row: Record<string, unknown>,
  organizationSlug: string,
): DurableCampaignRecord {
  const branding =
    row.branding && typeof row.branding === "object"
      ? (row.branding as Record<string, unknown>)
      : {};
  const slug = String(row.slug ?? "");
  return {
    id: String(row.id),
    organization_id: String(row.organization_id),
    organization_slug: organizationSlug,
    slug,
    name: String(row.name ?? ""),
    status: String(row.status ?? "draft"),
    description: (row.description as string | null) ?? null,
    goal: (row.goal as string | null) ?? null,
    strategy: (row.strategy as string | null) ?? null,
    audience:
      row.audience && typeof row.audience === "object"
        ? (row.audience as Record<string, unknown>)
        : {},
    territories: Array.isArray(row.territories)
      ? (row.territories as string[])
      : [],
    channels: Array.isArray(row.channels) ? (row.channels as string[]) : [],
    destination: (row.destination as string | null) ?? null,
    budget_cents:
      typeof row.budget_cents === "number" ? row.budget_cents : null,
    branding,
    qualification_template_key:
      (row.qualification_template_key as string | null) ?? null,
    distribution_config:
      row.distribution_config && typeof row.distribution_config === "object"
        ? (row.distribution_config as Record<string, unknown>)
        : {},
    launched_at: (row.launched_at as string | null) ?? null,
    owner_type: (row.owner_type as string | null) ?? null,
    landing_headline:
      (branding.landing_headline as string | null | undefined) ?? null,
    landing_support:
      (branding.landing_support as string | null | undefined) ?? null,
    publicPath: `/c/${organizationSlug}/${slug}`,
    publish_mode: "landing_only",
  };
}

export class DurableCampaignService {
  constructor(private readonly supabase: SupabaseClient) {}

  async getOrganizationSlug(organizationId: string): Promise<string | null> {
    const { data, error } = await this.supabase
      .from("organizations")
      .select("slug")
      .eq("id", organizationId)
      .maybeSingle();
    if (error) throw new DataModeError(error.message);
    return data?.slug ? String(data.slug) : null;
  }

  async getForOrganization(
    campaignId: string,
    organizationId: string,
  ): Promise<DurableCampaignRecord | null> {
    const slug = await this.getOrganizationSlug(organizationId);
    if (!slug) return null;
    const { data, error } = await this.supabase
      .from("campaigns")
      .select("*")
      .eq("id", campaignId)
      .eq("organization_id", organizationId)
      .maybeSingle();
    if (error) throw new DataModeError(error.message);
    if (!data) return null;
    return mapRow(data as Record<string, unknown>, slug);
  }

  /** Create or update a draft — never launches and never claims social publish. */
  async saveDraft(input: DurableCampaignDraftInput): Promise<DurableCampaignRecord> {
    const orgSlug =
      input.organizationSlug ||
      (await this.getOrganizationSlug(input.organizationId));
    if (!orgSlug) throw new DataModeError("Organization slug missing");

    const branding = brandingPayload(input);
    const now = new Date().toISOString();

    if (input.campaignId) {
      const existing = await this.getForOrganization(
        input.campaignId,
        input.organizationId,
      );
      if (!existing) {
        throw new DataModeError("Campaign not found for organization");
      }
      if (existing.status !== "draft" && existing.status !== "paused") {
        // Allow updating metadata on published landing campaigns without social flags.
      }
      const { data, error } = await this.supabase
        .from("campaigns")
        .update({
          name: input.name,
          description: input.description ?? existing.description,
          goal: input.goal ?? existing.goal,
          strategy: input.strategy ?? existing.strategy,
          audience: input.audience ?? existing.audience,
          territories: input.territories ?? existing.territories,
          channels: input.channels ?? existing.channels,
          destination: input.destination ?? existing.destination,
          budget_cents:
            input.budgetCents !== undefined
              ? input.budgetCents
              : existing.budget_cents,
          branding: { ...existing.branding, ...branding },
          qualification_template_key:
            input.qualificationTemplateKey ??
            existing.qualification_template_key,
          updated_at: now,
          updated_by: input.createdBy ?? null,
        })
        .eq("id", input.campaignId)
        .eq("organization_id", input.organizationId)
        .select("*")
        .single();
      if (error) throw new DataModeError(error.message);
      return mapRow(data as Record<string, unknown>, orgSlug);
    }

    const slug = slugify(input.name);
    const { data, error } = await this.supabase
      .from("campaigns")
      .insert({
        organization_id: input.organizationId,
        name: input.name,
        status: "draft",
        slug,
        description: input.description ?? "Campaign draft",
        owner_type: input.ownerType,
        owner_id: input.organizationId,
        goal: input.goal ?? "generate_leads",
        strategy: input.strategy ?? "Retirement",
        audience: input.audience ?? {},
        territories: input.territories?.length ? input.territories : ["FL"],
        channels: input.channels?.length ? input.channels : ["meta"],
        destination: input.destination ?? "interactive_assessment",
        budget_cents: input.budgetCents ?? 0,
        branding,
        qualification_template_key:
          input.qualificationTemplateKey ?? "retirement-opportunity-v1",
        distribution_config: {
          method:
            input.ownerType === "ALTUS_PLATFORM_CAMPAIGN"
              ? "priority_tier"
              : "campaign_owner",
        },
        created_by: input.createdBy ?? null,
      })
      .select("*")
      .single();
    if (error) throw new DataModeError(error.message);
    return mapRow(data as Record<string, unknown>, orgSlug);
  }

  /**
   * Persist and mark landing page published (status=published).
   * Does NOT confirm Meta/LinkedIn/TikTok ad creation.
   */
  async createAndLaunchLanding(
    input: DurableCampaignDraftInput,
  ): Promise<DurableCampaignRecord> {
    const draft = await this.saveDraft({
      ...input,
      campaignId: input.campaignId ?? null,
    });
    const now = new Date().toISOString();
    const branding = {
      ...draft.branding,
      publish_mode: "landing_only",
      social_publish_confirmed: false,
      landing_published_at: now,
    };
    const { data, error } = await this.supabase
      .from("campaigns")
      .update({
        status: "published",
        launched_at: now,
        branding,
        updated_at: now,
        updated_by: input.createdBy ?? null,
      })
      .eq("id", draft.id)
      .eq("organization_id", input.organizationId)
      .select("*")
      .single();
    if (error) throw new DataModeError(error.message);
    return mapRow(data as Record<string, unknown>, draft.organization_slug);
  }
}
