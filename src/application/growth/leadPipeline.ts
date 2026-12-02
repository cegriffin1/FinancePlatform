import { randomUUID } from "crypto";
import {
  BUSINESS_GROWTH_ASSESSMENT_V1,
  PRIORITY_TO_STRATEGY,
} from "@/application/growth/assessmentTemplate";
import { applyScoringRules } from "@/application/growth/scoringRules";
import {
  findOrgBySlug,
  getSimStore,
  type SimCampaign,
  type SimLead,
} from "@/application/growth/simulationStore";
import type { LeadEvent } from "@/domain/types";
import type { LeadAttribution } from "@/domain/types/campaign-engine";
import { applyLeadIntelligence } from "@/application/intelligence/orchestrate";
import { LeadIdentityResolutionService } from "@/application/intelligence/identityResolution";
import { LeadOwnershipService } from "@/application/crm/RetirementCrmService";
import { LeadInventoryService } from "@/application/inventory/LeadInventoryService";
import {
  LeadTemperatureTransitionService,
  LeadEngagementService,
} from "@/application/lifecycle/LeadLifecycleService";
import {
  SpeedToLeadService,
  issueHotLeadAlert,
} from "@/application/crm/SpeedToLeadService";
import {
  PUBLIC_CONSENT_VERSION,
  buildHighwaterConsentEvidence,
  buildHighwaterConsentTextPresented,
  buildLifeInsuranceConsentEvidence,
  buildLifeInsuranceConsentTextPresented,
  buildRetirementAnnuityConsentEvidence,
  buildRetirementAnnuityConsentTextPresented,
  RETIREMENT_ANNUITY_CONSULTATION_CONSENT_VERSION,
  serializeConsentEvidenceForStorage,
  LIFE_INSURANCE_CONSULTATION_CONSENT_VERSION,
} from "@/domain/compliance/consent";
import { isLifeInsuranceTemplateKey } from "@/application/life-insurance/assessmentDefinition";
import { isRetirementAnnuityTemplateKey } from "@/application/retirement/annuityConsultationDefinition";
import { defaultCompliance } from "@/domain/types/lead-inventory";
import { AltusCRMProvider } from "@/infrastructure/providers/AltusCRMProvider";
import { AssessmentSessionService } from "@/application/growth/AssessmentSessionService";
import { DurableProspectService } from "@/application/growth/DurableProspectService";
import { RetirementAssessmentEngine } from "@/application/retirement/RetirementAssessmentEngine";
import { RETIREMENT_OPPORTUNITY_V1 } from "@/application/retirement/assessmentDefinition";
import { isSupabaseDataMode } from "@/lib/dataMode";
import { logAltusError } from "@/lib/observability";

export type PublicLeadSubmission = {
  organizationSlug: string;
  campaignSlug: string;
  answers: Record<string, string>;
  contact: {
    firstName: string;
    lastName: string;
    businessName: string;
    email: string;
    phone: string;
    state: string;
    /** Optional; empty when the public form no longer collects a channel preference. */
    preferredContact?: string;
    consent: boolean;
    /** Required for Highwater v2.1 — educational disclaimer. */
    consentEducation?: boolean;
    /** @deprecated Use consentMarketing — treated as marketing opt-in when present. */
    consentContact?: boolean;
    /** Optional phone/email follow-up about this consultation request. */
    consentMarketing?: boolean;
    consentPhone?: boolean;
    consentEmail?: boolean;
    /** Optional transactional SMS (required when preferredContact is SMS/text). */
    consentSms?: boolean;
    /** Optional advisor matching / data sharing. */
    consentMatchingShare?: boolean;
  };
  appointmentRequested: boolean;
  attribution: {
    utm_source?: string | null;
    utm_medium?: string | null;
    utm_campaign?: string | null;
    utm_content?: string | null;
    utm_term?: string | null;
    channel?: string | null;
    referrer?: string | null;
    source_channel?: string | null;
    landing_page?: string | null;
    ad_provider?: string | null;
    gclid?: string | null;
    gbraid?: string | null;
    wbraid?: string | null;
    fbclid?: string | null;
    li_fat_id?: string | null;
    altus_click_id?: string | null;
    external_campaign_id?: string | null;
    external_ad_group_id?: string | null;
    external_ad_set_id?: string | null;
    external_ad_id?: string | null;
    external_creative_id?: string | null;
  };
  sessionId?: string | null;
  resumeToken?: string | null;
  submissionKey?: string;
  honeypot?: string | null;
  submissionStartedAt?: string | null;
};

function appendEvent(
  leadId: string,
  campaignId: string,
  organizationId: string | null,
  eventType: string,
  metadata: Record<string, unknown> = {},
) {
  const store = getSimStore();
  const event: LeadEvent = {
    id: randomUUID(),
    organization_id: organizationId ?? store.organizations[0]!.id,
    lead_id: leadId,
    event_type: eventType,
    occurred_at: new Date().toISOString(),
    actor_profile_id: null,
    payload: { campaign_id: campaignId, ...metadata },
    created_at: new Date().toISOString(),
  };
  store.events.push(event);
  return event;
}

function classifyStrategies(answers: Record<string, string>) {
  const now = new Date().toISOString();
  if (answers.primary_objective || answers.repositionable_assets) {
    return [
      {
        id: randomUUID(),
        organization_id: "",
        lead_id: "",
        strategy_category: "Retirement",
        strategy_confidence: 0.95,
        classification_reason: `Retirement assessment · objective ${answers.primary_objective ?? "unspecified"}`,
        classification_version: "retirement-strategy-map-v1",
        created_at: now,
      },
    ];
  }
  const priority = answers.financial_priority ?? "";
  const mapped = PRIORITY_TO_STRATEGY[priority] ?? ["Business Growth"];
  return mapped.map((strategy) => ({
    id: randomUUID(),
    organization_id: "",
    lead_id: "",
    strategy_category: strategy,
    strategy_confidence: strategy === mapped[0] ? 0.9 : 0.65,
    classification_reason: `Mapped from priority: ${priority || "unspecified"}`,
    classification_version: "strategy-map-v1",
    created_at: now,
  }));
}

function distributePlatformLead(lead: SimLead, campaign: SimCampaign) {
  const store = getSimStore();
  const strategies = lead.classifications.map((c) => c.strategy_category);
  const rejections: Array<{ organization_id: string; reason: string }> = [];

  let candidates = store.organizations.filter(
    (o) => o.slug !== "altus" && o.status === "active",
  );

  candidates = candidates.filter((c) => {
    if (!c.territories.includes(lead.state) && !c.territories.includes("US")) {
      rejections.push({
        organization_id: c.id,
        reason: `Territory mismatch: ${lead.state}`,
      });
      return false;
    }
    if (!strategies.some((s) => c.strategies.includes(s))) {
      rejections.push({
        organization_id: c.id,
        reason: "Strategy eligibility mismatch",
      });
      return false;
    }
    if (!c.licenses.includes("life")) {
      rejections.push({
        organization_id: c.id,
        reason: "License eligibility mismatch",
      });
      return false;
    }
    if (c.capacityRemaining <= 0) {
      rejections.push({
        organization_id: c.id,
        reason: "No remaining capacity",
      });
      return false;
    }
    return true;
  });

  const isPriority =
    lead.temperature_key === "PRIORITY" || lead.temperature_key === "HOT";
  if (isPriority) {
    const premier = candidates.filter(
      (c) => c.tier === "PREMIER" || c.tier === "ENTERPRISE",
    );
    if (premier.length > 0) candidates = premier;
  }

  candidates.sort((a, b) => {
    const rank = { STANDARD: 1, PRO: 2, PREMIER: 3, ENTERPRISE: 3 } as const;
    return rank[b.tier] - rank[a.tier];
  });

  const topTier = candidates[0]?.tier;
  const peer = candidates.filter((c) => c.tier === topTier);
  const key = `tier:${topTier ?? "none"}:${lead.state}`;
  const cursor = store.roundRobinCursor[key] ?? 0;
  const selected = peer.length > 0 ? peer[cursor % peer.length]! : null;
  if (peer.length > 0) store.roundRobinCursor[key] = cursor + 1;

  appendEvent(lead.id, campaign.id, null, "distribution_started", {
    candidates: candidates.map((c) => c.id),
  });

  if (!selected) {
    lead.distribution_status = "unassigned_pool";
    lead.status = "unassigned_pool";
    const stateReason = rejections.find((r) =>
      r.reason.toLowerCase().includes("territory"),
    );
    lead.routing_attention =
      stateReason?.reason ??
      rejections[0]?.reason ??
      `No eligible ${lead.state} agent`;
    lead.assignment_reason = null;
    lead.distribution = {
      id: randomUUID(),
      lead_id: lead.id,
      candidates_considered: store.organizations.map((o) => o.id),
      candidate_rejections: rejections,
      selected_organization_id: null,
      selected_agent_id: null,
      distribution_method: "priority_tier",
      rule_version: "dist-vertical-v1",
      decided_at: new Date().toISOString(),
    };
    appendEvent(lead.id, campaign.id, null, "routing_attention_required", {
      reason: lead.routing_attention,
    });
    return lead;
  }

  selected.capacityRemaining -= 1;
  lead.assigned_organization_id = selected.id;
  lead.organization_id = selected.id;
  lead.assigned_agent_label = `${selected.name} Advisor`;
  lead.distribution_status = "assigned";
  lead.status = "qualified";
  lead.routing_attention = null;
  lead.assignment_reason = [
    `${lead.state} territory`,
    strategies[0] ? `${strategies[0]} specialist` : "Eligible strategies",
    "Eligible",
    "Capacity available",
    "Round-robin selection",
  ].join(" · ");
  new LeadOwnershipService().assign(lead, {
    organizationId: selected.id,
    ownerLabel: `${selected.name} Advisor`,
    source: "platform_distribution",
  });
  lead.classifications = lead.classifications.map((c) => ({
    ...c,
    organization_id: selected.id,
    lead_id: lead.id,
  }));
  lead.distribution = {
    id: randomUUID(),
    lead_id: lead.id,
    candidates_considered: candidates.map((c) => c.id),
    candidate_rejections: rejections,
    selected_organization_id: selected.id,
    selected_agent_id: null,
    distribution_method: "priority_tier",
    rule_version: "dist-vertical-v1",
    decided_at: new Date().toISOString(),
  };

  appendEvent(lead.id, campaign.id, selected.id, "lead_assigned", {
    organization_id: selected.id,
    organization_name: selected.name,
    reason: lead.assignment_reason,
  });
  new SpeedToLeadService().markAssigned(lead);
  if (lead.operational_temperature === "HOT") {
    issueHotLeadAlert(lead);
  }

  store.notifications.unshift({
    id: randomUUID(),
    organization_id: selected.id,
    lead_id: lead.id,
    title: "New Platform Lead",
    body: `${lead.business_name} · ${lead.state} · Score ${lead.score}`,
    created_at: new Date().toISOString(),
    read: false,
  });

  return lead;
}

export async function processPublicLeadSubmission(input: PublicLeadSubmission) {
  const store = getSimStore();
  const durable = new DurableProspectService();

  // Ensure campaign exists in sim (or hydrate from Supabase in durable mode)
  let campaign = store.campaigns.find(
    (c) =>
      c.organization_slug === input.organizationSlug &&
      c.slug === input.campaignSlug,
  );
  // In supabase mode, always rebind sim campaign IDs to durable rows so
  // placeholder simulation UUIDs never win over real organization/campaign FKs.
  if (isSupabaseDataMode()) {
    const remote = await durable.resolveCampaign(
      input.organizationSlug,
      input.campaignSlug,
    );
    if (remote) {
      const orgId = String(remote.organization_id ?? "");
      const ownerType = (remote.owner_type as SimCampaign["owner_type"]) ||
        "SUBSCRIBER_CAMPAIGN";
      const bySlug = store.organizations.find(
        (o) => o.slug === input.organizationSlug,
      );
      if (bySlug) {
        bySlug.id = orgId;
      } else if (orgId && !store.organizations.some((o) => o.id === orgId)) {
        store.organizations.push({
          id: orgId,
          slug: input.organizationSlug,
          name: String(
            (remote as { organization_name?: string }).organization_name ??
              input.organizationSlug,
          ),
          tier: "STANDARD",
          territories: ["FL", "TX", "CA", "GA", "NY"],
          strategies: ["retirement_income", "tax_advantaged_growth"],
          licenses: ["FL", "TX", "CA", "GA", "NY"],
          capacityRemaining: 50,
          status: "active",
        });
      }
      const remoteTemplate =
        (remote as { qualification_template_key?: string | null })
          .qualification_template_key ??
        (remote as { assessment_template_key?: string | null })
          .assessment_template_key ??
        RETIREMENT_OPPORTUNITY_V1.key;
      const remoteBranding =
        remote && typeof (remote as { branding?: unknown }).branding === "object"
          ? ((remote as { branding: Record<string, unknown> }).branding ?? {})
          : {};
      const remoteStatusRaw = String(
        (remote as { status?: string }).status ?? "published",
      );
      const remoteStatus = (
        remoteStatusRaw === "published" || remoteStatusRaw === "active"
          ? "active"
          : remoteStatusRaw === "active_simulation"
            ? "active_simulation"
            : remoteStatusRaw === "paused"
              ? "paused"
              : remoteStatusRaw === "archived"
                ? "archived"
                : remoteStatusRaw === "draft"
                  ? "draft"
                  : "paused"
      ) as SimCampaign["status"];
      if (campaign) {
        campaign.id = String(remote.id);
        campaign.organization_id = orgId;
        campaign.owner_id = orgId;
        campaign.owner_type = ownerType;
        campaign.qualification_template_key = remoteTemplate;
        campaign.assessment_template_key = remoteTemplate;
        campaign.branding = {
          ...(campaign.branding ?? {}),
          ...remoteBranding,
        };
        campaign.status = remoteStatus;
      } else {
        const hydrated: SimCampaign = {
          id: String(remote.id),
          organization_id: orgId,
          owner_id: orgId,
          owner_type: ownerType,
          name: String(remote.name ?? input.campaignSlug),
          slug: input.campaignSlug,
          organization_slug: input.organizationSlug,
          status: remoteStatus,
          goal: String(remote.goal ?? "generate_leads"),
          strategy: String(
            (remote as { strategy?: string }).strategy ?? "Life Insurance",
          ),
          secondary_strategies: [],
          channels: ["landing"],
          territories: ["FL"],
          budget_cents: 0,
          budget_mode: "daily",
          currency: "USD",
          start_date: null,
          end_date: null,
          target_lead_count: null,
          landing_headline: String(
            remoteBranding.landing_headline ?? "Consultation",
          ),
          landing_support: String(remoteBranding.landing_support ?? ""),
          assessment_template_key: remoteTemplate,
          qualification_template_key: remoteTemplate,
          branding: remoteBranding,
          distribution_config: {},
          workflow_status: "active",
          launched_at: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          analytics: {
            views: 0,
            assessment_starts: 0,
            assessment_completions: 0,
            leads: 0,
            qualified_leads: 0,
            hot_leads: 0,
            medium_leads: 0,
            cold_leads: 0,
            priority_leads: 0,
            appointments: 0,
          },
        } as unknown as SimCampaign;
        store.campaigns.unshift(hydrated);
        campaign = hydrated;
      }
    }
  }
  if (!campaign) throw new Error("Campaign not found");
  const status = String(campaign.status);
  if (!["active", "active_simulation", "published"].includes(status)) {
    throw new Error("Campaign is not accepting leads");
  }

  // Hard bot rejection — do not persist.
  if (input.honeypot && input.honeypot.trim()) {
    throw new Error("Submission rejected");
  }
  if (input.submissionStartedAt) {
    const elapsed =
      Date.now() - new Date(input.submissionStartedAt).getTime();
    if (Number.isFinite(elapsed) && elapsed < 3_000) {
      throw new Error("Submission rejected");
    }
  }

  const templateKey =
    campaign.qualification_template_key ??
    campaign.assessment_template_key ??
    null;
  const lifeInsurance = isLifeInsuranceTemplateKey(templateKey);
  const retirementAnnuity = isRetirementAnnuityTemplateKey(templateKey);
  const floridaAgencyConsultation = lifeInsurance || retirementAnnuity;

  if (floridaAgencyConsultation) {
    const state = String(input.contact.state || "").toUpperCase();
    if (state !== "FL") {
      throw new Error(
        "This consultation is currently available for Florida residents only.",
      );
    }
  }

  // Explicit compliance blocks when public launch is open (licensing, consent, privacy).
  {
    const { firstComplianceBlock } = await import(
      "@/infrastructure/security/publicIntakeComplianceGate"
    );
    const blocked = firstComplianceBlock({
      templateKey: templateKey,
    });
    if (blocked) {
      throw new Error(blocked.reason);
    }
  }

  if (!input.contact.consent) throw new Error("Consent is required");
  // Education acknowledgment required; matching/marketing optional.
  if (input.contact.consentEducation === false) {
    throw new Error("Educational acknowledgment is required");
  }
  if (!input.contact.email.includes("@")) throw new Error("Valid email required");

  const sessions = new AssessmentSessionService();
  let session = null as ReturnType<AssessmentSessionService["get"]>;
  if (input.sessionId && input.resumeToken) {
    session = await durable.getAuthorized(input.sessionId, input.resumeToken);
  } else if (input.sessionId && !isSupabaseDataMode()) {
    // Simulation-only: allow in-memory session id without resume token
    session = sessions.get(input.sessionId);
  }

  // Supabase mode: never accept a lead without an authorized durable session
  if (isSupabaseDataMode() && !session) {
    throw new Error(
      "A durable assessment session is required before submitting contact details.",
    );
  }

  // Idempotency: session already produced a lead (sim or durable).
  // Never reuse a lead owned by a different assessment session — that breaks Q25
  // booking with "Lead does not belong to this session."
  if (session?.lead_id) {
    const existing = await loadSessionOwnedLead({
      leadId: session.lead_id,
      sessionId: session.id,
      campaignId: campaign.id,
    });
    if (existing) {
      return {
        lead: existing,
        duplicate: true as const,
        consumerProfile: new RetirementAssessmentEngine(
          existing.assessment_answers.assessment_definition_id ??
            existing.assessment_template_version,
        ).consumerProfile(existing.assessment_answers),
      };
    }
  }

  const mergedAnswers = {
    ...(session?.answers ?? {}),
    ...input.answers,
  };

  // Session-scoped durable idempotency (retry / double-submit / refresh).
  if (isSupabaseDataMode() && session?.id) {
    try {
      const { createSupabaseServiceClient } = await import(
        "@/infrastructure/supabase/admin"
      );
      const supabase = createSupabaseServiceClient();
      const { data: bySession } = await supabase
        .from("leads")
        .select(
          "id, organization_id, campaign_id, assessment_answers, assessment_session_id, email, first_name, last_name, phone, preferred_contact, territory, status",
        )
        .eq("assessment_session_id", session.id)
        .maybeSingle();
      if (bySession?.id) {
        try {
          await durable.markCompleted(session, bySession.id as string);
        } catch {
          // Binding is best-effort; lead remains session-owned.
        }
        const existingLead = rowToSessionLead(bySession, campaign.id);
        return {
          lead: existingLead,
          duplicate: true as const,
          consumerProfile: new RetirementAssessmentEngine(
            existingLead.assessment_answers?.assessment_definition_id ??
              existingLead.assessment_answers?.quiz_version,
          ).consumerProfile(existingLead.assessment_answers ?? {}),
        };
      }

      // Same email + org may exist from a prior journey. Only reuse when that
      // lead is already bound to THIS authorized session. Otherwise create a
      // new session-scoped lead so booking ownership stays correct.
      const orgIdForDup =
        (campaign as { organization_id?: string }).organization_id ??
        session.organization_id ??
        null;
      if (orgIdForDup) {
        const { data: dup } = await supabase
          .from("leads")
          .select(
            "id, organization_id, campaign_id, assessment_answers, assessment_session_id, email, first_name, last_name, phone, preferred_contact, territory, status",
          )
          .eq("organization_id", orgIdForDup)
          .eq("email", input.contact.email.toLowerCase())
          .eq("assessment_session_id", session.id)
          .maybeSingle();
        if (dup?.id) {
          try {
            await durable.markCompleted(session, dup.id as string);
          } catch {
            // best-effort
          }
          const existingLead = rowToSessionLead(dup, campaign.id);
          return {
            lead: existingLead,
            duplicate: true as const,
            consumerProfile: new RetirementAssessmentEngine(
              existingLead.assessment_answers?.assessment_definition_id ??
                existingLead.assessment_answers?.quiz_version,
            ).consumerProfile(existingLead.assessment_answers ?? {}),
          };
        }
      }
    } catch {
      // Continue — durable lookup is best-effort before insert path
    }
  }

  const mergedAttribution = {
    ...input.attribution,
    utm_source: input.attribution.utm_source ?? session?.attribution.utm_source,
    utm_medium: input.attribution.utm_medium ?? session?.attribution.utm_medium,
    utm_campaign:
      input.attribution.utm_campaign ?? session?.attribution.utm_campaign,
    utm_content: input.attribution.utm_content ?? session?.attribution.utm_content,
    utm_term: input.attribution.utm_term ?? session?.attribution.utm_term,
    channel:
      input.attribution.channel ??
      session?.attribution.channel ??
      input.attribution.source_channel ??
      session?.attribution.source_channel,
    referrer: input.attribution.referrer ?? session?.attribution.referrer,
    source_channel:
      input.attribution.source_channel ??
      session?.attribution.source_channel ??
      session?.attribution.provider,
    landing_page:
      input.attribution.landing_page ?? session?.attribution.landing_page,
    ad_provider:
      input.attribution.ad_provider ?? session?.attribution.provider,
    gclid: input.attribution.gclid ?? session?.attribution.gclid ?? null,
    gbraid: input.attribution.gbraid ?? session?.attribution.gbraid ?? null,
    wbraid: input.attribution.wbraid ?? session?.attribution.wbraid ?? null,
    fbclid: input.attribution.fbclid ?? session?.attribution.fbclid ?? null,
    li_fat_id:
      input.attribution.li_fat_id ?? session?.attribution.li_fat_id ?? null,
    altus_click_id:
      input.attribution.altus_click_id ??
      session?.attribution.altus_click_id ??
      null,
    first_touch_at: session?.attribution.first_touch_at ?? null,
    last_touch_at: new Date().toISOString(),
    consultation_interest:
      (input.attribution as { consultation_interest?: string | null })
        .consultation_interest ??
      (retirementAnnuity
        ? "retirement_annuity"
        : lifeInsurance
          ? "life_insurance"
          : null),
    external_campaign_id:
      input.attribution.external_campaign_id ??
      session?.attribution.external_campaign_id,
    external_ad_group_id:
      input.attribution.external_ad_set_id ??
      session?.attribution.external_ad_set_id,
    external_ad_set_id:
      input.attribution.external_ad_set_id ??
      session?.attribution.external_ad_set_id,
    external_creative_id:
      input.attribution.external_creative_id ??
      session?.attribution.external_creative_id,
  };

  const identity = new LeadIdentityResolutionService().resolve(
    {
      id: "incoming",
      email: input.contact.email,
      phone: input.contact.phone,
      firstName: input.contact.firstName,
      lastName: input.contact.lastName,
      businessName: input.contact.businessName,
      campaignId: campaign.id,
    },
    store.leads.map((l) => ({
      id: l.id,
      email: l.email,
      phone: l.phone,
      firstName: l.first_name,
      lastName: l.last_name,
      businessName: l.business_name,
      campaignId: l.campaign_id,
    })),
  );

  // Same email+campaign is only a duplicate when THIS authorized session already
  // owns that lead. Reusing another journey's lead breaks Q25 session ownership.
  if (identity.result === "DUPLICATE_SUBMISSION" && identity.matched_lead_id) {
    const existing = store.leads.find((l) => l.id === identity.matched_lead_id);
    if (existing && session?.lead_id === existing.id) {
      appendEvent(existing.id, campaign.id, existing.organization_id, "campaign_touch", {
        mode: "duplicate_submission",
      });
      return {
        lead: existing,
        duplicate: true as const,
        consumerProfile: new RetirementAssessmentEngine(
          existing.assessment_answers.assessment_definition_id ??
            existing.assessment_template_version,
        ).consumerProfile(existing.assessment_answers),
      };
    }
  }

  const now = new Date().toISOString();
  const leadId = randomUUID();
  const org =
    campaign.owner_type === "SUBSCRIBER_CAMPAIGN"
      ? findOrgBySlug(campaign.organization_slug)
      : null;

  appendEvent(leadId, campaign.id, org?.id ?? null, "assessment_started");
  for (const [key, value] of Object.entries(mergedAnswers)) {
    appendEvent(leadId, campaign.id, org?.id ?? null, "assessment_question_completed", {
      question: key,
      answer: value,
    });
  }
  appendEvent(leadId, campaign.id, org?.id ?? null, "assessment_completed");
  appendEvent(leadId, campaign.id, org?.id ?? null, "contact_submitted");
  if (input.appointmentRequested) {
    appendEvent(leadId, campaign.id, org?.id ?? null, "appointment_cta_viewed");
    appendEvent(leadId, campaign.id, org?.id ?? null, "appointment_requested");
  }

  const scored = applyScoringRules(mergedAnswers, {
    assessmentCompleted: true,
    contactSubmitted: true,
    appointmentRequested: input.appointmentRequested,
  });

  const classifications = classifyStrategies(mergedAnswers).map((c) => ({
    ...c,
    lead_id: leadId,
    organization_id: org?.id ?? store.organizations[0]!.id,
  }));
  appendEvent(leadId, campaign.id, org?.id ?? null, "strategy_classified", {
    strategies: classifications.map((c) => c.strategy_category),
  });

  const attribution: LeadAttribution = {
    lead_id: leadId,
    organization_id: org?.id ?? null,
    campaign_id: campaign.id,
    platform_campaign_id:
      campaign.owner_type === "ALTUS_PLATFORM_CAMPAIGN" ? campaign.id : null,
    owner_type: campaign.owner_type,
    ad_provider: (mergedAttribution.ad_provider as LeadAttribution["ad_provider"]) ?? null,
    external_campaign_id: mergedAttribution.external_campaign_id ?? null,
    ad_set_id:
      mergedAttribution.external_ad_set_id ??
      mergedAttribution.external_ad_group_id ??
      null,
    creative_id: mergedAttribution.external_creative_id ?? null,
    source: mergedAttribution.source_channel ?? "campaign",
    medium: mergedAttribution.utm_medium ?? "simulation",
    utm_source: mergedAttribution.utm_source ?? null,
    utm_medium: mergedAttribution.utm_medium ?? null,
    utm_campaign: mergedAttribution.utm_campaign ?? null,
    utm_content: mergedAttribution.utm_content ?? null,
    utm_term: mergedAttribution.utm_term ?? null,
    landing_page:
      mergedAttribution.landing_page ??
      `/c/${campaign.organization_slug}/${campaign.slug}`,
    territory: input.contact.state,
    captured_at: session?.attribution.first_touch_at ?? now,
  };
  Object.freeze(attribution);

  let lead: SimLead = {
    id: leadId,
    organization_id: org?.id ?? null,
    assigned_organization_id: null,
    assigned_agent_label: null,
    campaign_id: campaign.id,
    platform_campaign_id:
      campaign.owner_type === "ALTUS_PLATFORM_CAMPAIGN" ? campaign.id : null,
    owner_type: campaign.owner_type,
    status: "new",
    temperature_key: scored.temperature,
    score: scored.total,
    fit_score: scored.fit,
    intent_score: scored.intent,
    engagement_score: scored.engagement,
    score_version: scored.scoringVersion,
    scored_at: now,
    score_breakdown: {
      total: scored.total,
      fit: scored.fit,
      intent: scored.intent,
      engagement: scored.engagement,
      classification: scored.temperature,
      scoring_version: scored.scoringVersion,
      factors: scored.factors,
      explanation: scored.explanation,
    },
    first_name: input.contact.firstName,
    last_name: input.contact.lastName,
    business_name:
      input.contact.businessName ||
      `${input.contact.firstName} ${input.contact.lastName}`.trim(),
    email: input.contact.email,
    phone: input.contact.phone,
    state: input.contact.state,
    preferred_contact: input.contact.preferredContact?.trim() || "",
    consent: input.contact.consent,
    assessment_answers: mergedAnswers,
    assessment_template_version:
      session?.assessment_version ??
      campaign.assessment_template_key ??
      campaign.qualification_template_key ??
      BUSINESS_GROWTH_ASSESSMENT_V1.version,
    attribution,
    classifications,
    distribution: null,
    distribution_status: "pending",
    created_at: now,
    updated_at: now,
    processing_flags: { scoring_pending: true },
  };

  // Persist before downstream processing
  store.leads.unshift(lead);
  new LeadInventoryService().initializeOnCreate(lead);
  const isGranularConsent =
    input.contact.consentEducation != null ||
    input.contact.consentMarketing != null ||
    input.contact.consentContact != null ||
    input.contact.consentMatchingShare != null;
  const agencyName =
    (campaign.branding &&
    typeof campaign.branding === "object" &&
    typeof (campaign.branding as { organization_name?: unknown })
      .organization_name === "string"
      ? (campaign.branding as { organization_name: string }).organization_name
      : null) ||
    campaign.organization_slug ||
    "Agency";

  lead.compliance = defaultCompliance({
    consent: input.contact.consent,
    state: input.contact.state,
    capturedAt: now,
    consentText: lifeInsurance
      ? buildLifeInsuranceConsentTextPresented({
          educationAcknowledged: true,
          contactOptIn: false,
          smsOptIn: false,
          agencyName,
        })
      : retirementAnnuity
        ? buildRetirementAnnuityConsentTextPresented({
            educationAcknowledged: true,
            contactOptIn: false,
            smsOptIn: false,
            agencyName,
          })
        : buildHighwaterConsentTextPresented({
            educationAcknowledged: true,
            marketingOptIn: true,
            matchingShareOptIn: true,
          }),
    consentVersion: lifeInsurance
      ? LIFE_INSURANCE_CONSULTATION_CONSENT_VERSION
      : retirementAnnuity
        ? RETIREMENT_ANNUITY_CONSULTATION_CONSENT_VERSION
        : PUBLIC_CONSENT_VERSION,
  });
  if (isGranularConsent) {
    const educationOk = input.contact.consentEducation === true;
    if (!educationOk) {
      throw new Error("Educational acknowledgment is required");
    }
    const phoneOptIn =
      input.contact.consentPhone === true ||
      input.contact.consentMarketing === true ||
      input.contact.consentContact === true;
    const emailOptIn =
      input.contact.consentEmail === true ||
      input.contact.consentMarketing === true ||
      input.contact.consentContact === true;
    const smsOptInExplicit = input.contact.consentSms === true;
    const marketingOptIn =
      phoneOptIn ||
      emailOptIn ||
      smsOptInExplicit ||
      input.contact.consentMarketing === true ||
      input.contact.consentContact === true;
    const matchingShare = input.contact.consentMatchingShare === true;
    const orgIdForConsent =
      org?.id ?? session?.organization_id ?? campaign.organization_id ?? null;

    if (lifeInsurance || retirementAnnuity) {
      const smsOptIn = smsOptInExplicit;

      const preferred = String(input.contact.preferredContact || "").toLowerCase();
      if ((preferred === "sms" || preferred === "text") && !smsOptIn) {
        throw new Error(
          "SMS consent is required when text message is the preferred contact method.",
        );
      }
      const agencyChoices = {
        educationAcknowledged: true,
        contactOptIn: marketingOptIn,
        smsOptIn,
        agencyName,
      };
      const evidence = lifeInsurance
        ? buildLifeInsuranceConsentEvidence({
            choices: agencyChoices,
            capturedAt: now,
            campaignId: campaign.id,
            organizationId: orgIdForConsent,
          })
        : buildRetirementAnnuityConsentEvidence({
            choices: agencyChoices,
            capturedAt: now,
            campaignId: campaign.id,
            organizationId: orgIdForConsent,
          });
      // Agency paths: optional contact/SMS only — never Highwater matching share.
      lead.compliance.contact_consent = marketingOptIn || smsOptIn;
      lead.compliance.marketing_consent = marketingOptIn;
      lead.compliance.data_sharing_permitted = false;
      lead.compliance.resale_permitted = false;
      lead.compliance.consent_version = lifeInsurance
        ? LIFE_INSURANCE_CONSULTATION_CONSENT_VERSION
        : RETIREMENT_ANNUITY_CONSULTATION_CONSENT_VERSION;
      lead.compliance.consent_text = lifeInsurance
        ? buildLifeInsuranceConsentTextPresented(agencyChoices)
        : buildRetirementAnnuityConsentTextPresented(agencyChoices);
      lead.compliance.consent_captured_at = now;
      lead.compliance.consent_basis = "web_form_express_granular";
      lead.compliance.sharing_permissions_note =
        serializeConsentEvidenceForStorage(evidence);
    } else {
      const choices = {
        educationAcknowledged: true,
        marketingOptIn,
        phoneOptIn,
        emailOptIn,
        smsOptIn: smsOptInExplicit,
        matchingShareOptIn: matchingShare,
      };
      const evidence = buildHighwaterConsentEvidence({
        choices,
        capturedAt: now,
        sessionId: input.sessionId ?? session?.id ?? null,
        campaignId: campaign.id,
        organizationId: orgIdForConsent,
        leadId: lead.id,
        draftForLegalReview: false,
      });
      lead.compliance.contact_consent = true;
      lead.compliance.marketing_consent = marketingOptIn;
      lead.compliance.data_sharing_permitted = matchingShare;
      lead.compliance.resale_permitted = false;
      lead.compliance.consent_version = PUBLIC_CONSENT_VERSION;
      lead.compliance.consent_text = buildHighwaterConsentTextPresented(choices);
      lead.compliance.consent_captured_at = now;
      lead.compliance.consent_basis = "web_form_express_granular";
      lead.compliance.sharing_permissions_note =
        serializeConsentEvidenceForStorage(evidence);
    }
  }
  lead.preferred_communication = input.contact.preferredContact?.trim() || "";
  appendEvent(leadId, campaign.id, org?.id ?? null, "lead_submitted", {
    source: input.attribution.ad_provider ?? input.attribution.source_channel,
    consent_version: lead.compliance?.consent_version ?? null,
    // Never log raw email/phone
  });
  campaign.analytics.assessment_completions += 1;
  campaign.analytics.leads += 1;

  try {
    lead = await applyLeadIntelligence({
      lead,
      campaign,
      appointmentRequested: input.appointmentRequested,
      extras: {
        honeypot: input.honeypot,
        submissionStartedAt: input.submissionStartedAt,
      },
    });
    lead.processing_flags = { scoring_pending: false };
    // Refresh inventory after qualification scoring
    new LeadInventoryService().initializeOnCreate(lead);
    if (lead.aging) {
      lead.aging.original_score = lead.score;
      lead.aging.current_score = lead.score;
      lead.aging.original_temperature = lead.temperature_key;
      lead.aging.current_temperature = lead.temperature_key;
    }
    // Seed operational HOT/MEDIUM/COLD without destroying Opportunity Score
    const tempScore =
      lead.qualification?.temperature.temperature_score ?? lead.score;
    new LeadTemperatureTransitionService().seedInitial(
      lead,
      tempScore,
      lead.qualification?.temperature.temperature ?? lead.temperature_key,
      "Assessment completed",
    );
    new LeadEngagementService().record(lead, "assessment_completed", {
      note: "Initial assessment completion",
    });
    new SpeedToLeadService().ensure(lead);
    appendEvent(leadId, campaign.id, org?.id ?? null, "lead_scored", {
      score: lead.score,
      temperature: lead.temperature_key,
      operational_temperature: lead.operational_temperature,
      grade: lead.intelligence?.quality_grade,
    });
    if (lead.operational_temperature === "HOT") {
      issueHotLeadAlert(lead);
      appendEvent(leadId, campaign.id, org?.id ?? null, "hot_lead_alert", {
        score: lead.score,
      });
    }
  } catch {
    lead.status = "scoring_pending";
    lead.processing_flags = { scoring_pending: true };
  }

  const gate = lead.intelligence?.quality_gate;
  const sharingPermitted = lead.compliance?.data_sharing_permitted === true;
  const canDistribute =
    sharingPermitted &&
    (!gate ||
      (gate === "ACCEPT" &&
        lead.distribution_status !== "held" &&
        lead.distribution_status !== "nurture" &&
        lead.status !== "rejected" &&
        lead.status !== "review" &&
        lead.status !== "nurture"));

  if (!sharingPermitted && isGranularConsent) {
    // Collecting org may retain the lead for education delivery/ops, but must not
    // distribute or marketplace-share without matching consent.
    lead.distribution_status = "held";
    lead.routing_attention = "Held — advisor matching consent not granted";
    lead.organization_id =
      org?.id ??
      session?.organization_id ??
      campaign.organization_id ??
      lead.organization_id;
    appendEvent(leadId, campaign.id, lead.organization_id, "distribution_held", {
      reason: "matching_share_consent_declined",
      consent_version: lead.compliance?.consent_version ?? null,
    });
  } else if (canDistribute) {
    if (campaign.owner_type === "SUBSCRIBER_CAMPAIGN" && org) {
      lead.organization_id = org.id;
      lead.assigned_organization_id = org.id;
      lead.assigned_agent_label = `${org.name} Advisor`;
      lead.status = "qualified";
      lead.distribution_status = "subscriber_owned";
      new LeadOwnershipService().assign(lead, {
        organizationId: org.id,
        ownerLabel: `${org.name} Advisor`,
        source: "subscriber_campaign",
      });
      lead.assignment_reason = [
        "Subscriber campaign owner",
        lead.state ? `${lead.state} territory` : null,
        "Capacity available",
      ]
        .filter(Boolean)
        .join(" · ");
      lead.routing_attention = null;
      new SpeedToLeadService().markAssigned(lead);
      appendEvent(leadId, campaign.id, org.id, "lead_assigned", {
        organization_id: org.id,
        mode: "subscriber_owned",
        reason: lead.assignment_reason,
      });
      try {
        if (lead.operational_temperature === "HOT") {
          issueHotLeadAlert(lead);
        } else {
          store.notifications.unshift({
            id: randomUUID(),
            organization_id: org.id,
            lead_id: lead.id,
            title:
              lead.intelligence?.quality_grade === "A+" ||
              lead.intelligence?.quality_grade === "A"
                ? `NEW ${lead.intelligence.quality_grade} LEAD`
                : "New Campaign Lead",
            body: `${lead.business_name} · ${lead.classifications[0]?.strategy_category ?? "Strategy"} · Priority ${lead.score}`,
            created_at: now,
            read: false,
          });
        }
        lead.processing_flags = {
          ...lead.processing_flags,
          notification_pending: false,
        };
      } catch {
        lead.processing_flags = {
          ...lead.processing_flags,
          notification_pending: true,
        };
      }
      try {
        await new AltusCRMProvider().syncSimLead(lead);
        lead.processing_flags = {
          ...lead.processing_flags,
          crm_sync_pending: false,
        };
      } catch {
        lead.processing_flags = {
          ...lead.processing_flags,
          crm_sync_pending: true,
        };
      }
    } else {
      try {
        lead = distributePlatformLead(lead, campaign);
        try {
          await new AltusCRMProvider().syncSimLead(lead);
          lead.processing_flags = {
            ...lead.processing_flags,
            crm_sync_pending: false,
          };
        } catch {
          lead.processing_flags = {
            ...lead.processing_flags,
            crm_sync_pending: true,
          };
        }
      } catch {
        lead.status = "distribution_pending";
        lead.processing_flags = {
          ...lead.processing_flags,
          distribution_pending: true,
        };
      }
    }
  }

  if (lead.score >= 60) campaign.analytics.qualified_leads += 1;
  const opTemp = lead.operational_temperature;
  if (opTemp === "HOT" || lead.temperature_key === "HOT") {
    campaign.analytics.hot_leads += 1;
  } else if (opTemp === "MEDIUM") {
    campaign.analytics.medium_leads = (campaign.analytics.medium_leads ?? 0) + 1;
  } else if (opTemp === "COLD") {
    campaign.analytics.cold_leads = (campaign.analytics.cold_leads ?? 0) + 1;
  }
  if (lead.temperature_key === "PRIORITY") campaign.analytics.priority_leads += 1;
  if (input.appointmentRequested) campaign.analytics.appointments += 1;

  // refresh stored lead reference
  const idx = store.leads.findIndex((l) => l.id === lead.id);
  if (idx >= 0) store.leads[idx] = lead;

  // Durable persist before session completion link (idempotent on session id)
  if (isSupabaseDataMode() && session) {
    try {
      await durable.persistLeadFromSim(lead, session);
    } catch (e) {
      logAltusError("LEAD_CREATION_ERROR", "Durable lead persist failed", {
        leadId: lead.id,
        reason: e instanceof Error ? e.message : "unknown",
      });
      try {
        const { dispatchFounderAlert } = await import(
          "@/infrastructure/ops/founderAlerts"
        );
        void dispatchFounderAlert({
          type: "crm_persistence_failure",
          severity: "critical",
          message: "Durable lead persist failed",
          meta: { leadId: lead.id },
        });
      } catch {
        /* alert best-effort */
      }
      // Lead remains in-process for recovery; fail the request so client can retry
      throw e;
    }
  }

  // Non-PII founder notification for every accepted lead (webhook + durable sinks).
  try {
    const { dispatchFounderAlert } = await import(
      "@/infrastructure/ops/founderAlerts"
    );
    void dispatchFounderAlert({
      type: "new_lead_received",
      severity:
        lead.operational_temperature === "HOT" || lead.temperature_key === "HOT"
          ? "warning"
          : "info",
      message: "New assessment lead received",
      meta: {
        leadId: lead.id,
        campaignId: campaign.id,
        campaignSlug: campaign.slug ?? null,
        organizationId: lead.organization_id ?? campaign.organization_id ?? null,
        assessmentTemplateKey: campaign.assessment_template_key ?? null,
        assessmentTemplateVersion: lead.assessment_template_version ?? null,
        score: lead.score,
        opportunityScore:
          lead.qualification?.opportunity?.opportunity_score ?? lead.score,
        temperature: lead.temperature_key,
        operationalTemperature: lead.operational_temperature,
        distributionStatus: lead.distribution_status,
        matchingShare: lead.compliance?.data_sharing_permitted === true,
        source:
          lead.attribution?.ad_provider ??
          lead.attribution?.source ??
          null,
        appointmentRequested: Boolean(input.appointmentRequested),
      },
    });
  } catch {
    /* alert best-effort — never block lead acceptance */
  }

  try {
    const { notifyAgentsBestEffort } = await import(
      "@/application/notifications/agentEmailNotifications"
    );
    const orgId =
      lead.organization_id ?? campaign.organization_id ?? null;
    if (orgId) {
      notifyAgentsBestEffort({
        eventType: "new_lead",
        organizationId: orgId,
        campaignId: campaign.id,
        campaignSlug: campaign.slug ?? null,
        campaignName: campaign.name ?? null,
        leadId: lead.id,
        submittedAtIso: lead.created_at ?? new Date().toISOString(),
        appointmentStatus: input.appointmentRequested
          ? "requested"
          : "none",
        assignedAgentName: lead.assigned_agent_label ?? null,
        dedupeGroup: `${orgId}:${lead.id}`,
      });
    }
  } catch {
    /* agent email best-effort — never block lead acceptance */
  }

  if (session) {
    try {
      await durable.markCompleted(session, lead.id);
    } catch (e) {
      logAltusError("ASSESSMENT_SESSION_ERROR", "Session complete failed", {
        reason: e instanceof Error ? e.message : "unknown",
      });
      if (input.sessionId) sessions.markCompleted(input.sessionId, lead.id);
    }
  } else if (input.sessionId) {
    sessions.markCompleted(input.sessionId, lead.id);
  }

  return {
    lead,
    duplicate: false as const,
    consumerProfile: new RetirementAssessmentEngine(
      lead.assessment_answers.assessment_definition_id ??
        lead.assessment_answers.quiz_version,
    ).consumerProfile(lead.assessment_answers),
  };
}

function rowToSessionLead(
  row: {
    id: string;
    organization_id: string;
    campaign_id?: string | null;
    assessment_answers?: Record<string, string> | null;
    email?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    phone?: string | null;
    preferred_contact?: string | null;
    territory?: string | null;
    status?: string | null;
  },
  fallbackCampaignId: string,
): SimLead {
  return {
    id: row.id,
    organization_id: row.organization_id,
    assigned_organization_id: row.organization_id,
    campaign_id: (row.campaign_id as string) ?? fallbackCampaignId,
    assessment_answers:
      (row.assessment_answers as Record<string, string>) ?? {},
    email: (row.email as string) ?? "",
    first_name: (row.first_name as string) ?? "",
    last_name: (row.last_name as string) ?? "",
    phone: (row.phone as string) ?? "",
    preferred_contact: (row.preferred_contact as string) ?? "Phone",
    state: (row.territory as string) ?? "",
    status: (row.status as SimLead["status"]) ?? "new",
  } as SimLead;
}

async function loadSessionOwnedLead(input: {
  leadId: string;
  sessionId: string;
  campaignId: string;
}): Promise<SimLead | null> {
  const store = getSimStore();
  const fromSim = store.leads.find((l) => l.id === input.leadId) ?? null;
  if (fromSim) return fromSim;
  if (!isSupabaseDataMode()) return null;
  try {
    const { createSupabaseServiceClient } = await import(
      "@/infrastructure/supabase/admin"
    );
    const supabase = createSupabaseServiceClient();
    const { data } = await supabase
      .from("leads")
      .select(
        "id, organization_id, campaign_id, assessment_answers, assessment_session_id, email, first_name, last_name, phone, preferred_contact, territory, status",
      )
      .eq("id", input.leadId)
      .maybeSingle();
    if (!data?.id) return null;
    // Refuse leads bound to a different assessment session.
    if (
      data.assessment_session_id &&
      data.assessment_session_id !== input.sessionId
    ) {
      return null;
    }
    return rowToSessionLead(data, input.campaignId);
  } catch {
    return null;
  }
}

export async function generateTestLead(campaignId: string) {
  const store = getSimStore();
  const campaign = store.campaigns.find((c) => c.id === campaignId);
  if (!campaign) throw new Error("Campaign not found");

  const sampleAnswers = {
    business_stage: "Growing steadily",
    financial_priority: "Reduce tax exposure",
    team_size: "26–50",
    revenue_range: "$5M–$10M",
    timeline: "Within 30 days",
  };

  return processPublicLeadSubmission({
    organizationSlug: campaign.organization_slug,
    campaignSlug: campaign.slug,
    answers: sampleAnswers,
    contact: {
      firstName: "Marcus",
      lastName: "Reed",
      businessName: "Reed Logistics LLC",
      email: `marcus.reed+${Date.now()}@example.com`,
      phone: "(305) 555-0142",
      state: campaign.territories[0] ?? "FL",
      preferredContact: "Phone",
      consent: true,
    },
    appointmentRequested: true,
    attribution: {
      utm_source: "simulation",
      utm_medium: "test",
      utm_campaign: campaign.slug,
      source_channel: campaign.channels[0] ?? "linkedin",
      landing_page: `/c/${campaign.organization_slug}/${campaign.slug}`,
    },
    submissionStartedAt: new Date(Date.now() - 90_000).toISOString(),
  });
}
