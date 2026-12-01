import { NextResponse } from "next/server";
import { z } from "zod";
import { DurableProspectService } from "@/application/growth/DurableProspectService";
import { BUSINESS_GROWTH_ASSESSMENT_V1 } from "@/application/growth/assessmentTemplate";
import {
  FLORIDA_LIFE_INSURANCE_CONSULTATION_V1,
} from "@/application/life-insurance/assessmentDefinition";
import { FLORIDA_RETIREMENT_ANNUITY_CONSULTATION_V1 } from "@/application/retirement/annuityConsultationDefinition";
import {
  ACTIVE_RETIREMENT_ASSESSMENT,
  RETIREMENT_OPPORTUNITY_V1,
  getRetirementAssessmentDefinition,
} from "@/application/retirement/assessmentDefinition";
import { DataModeError } from "@/lib/dataMode";
import { logAltusError, publicError } from "@/lib/observability";
import { enforcePublicConsumerLaunchGate } from "@/infrastructure/security/publicConsumerLaunchGate";
import { publicLaunchCampaignBlock } from "@/infrastructure/security/publicLaunchCampaignAllowlist";
import { distributedRateLimit } from "@/lib/distributedRateLimit";
import { isPublicConsumerLaunchOpen } from "@/lib/launchGate";
import { resolveSyntheticIntakeAuth } from "@/infrastructure/security/stagingSyntheticIntake";
import {
  STRICT_PUBLIC_JSON_BODY_LIMIT_BYTES,
  jsonBodyErrorResponse,
  readJsonBodyWithLimit,
} from "@/lib/safeJsonBody";

function assessmentVersionForDefinition(definitionId: string): string {
  if (definitionId === FLORIDA_LIFE_INSURANCE_CONSULTATION_V1.key) {
    return FLORIDA_LIFE_INSURANCE_CONSULTATION_V1.version;
  }
  if (definitionId === FLORIDA_RETIREMENT_ANNUITY_CONSULTATION_V1.key) {
    return FLORIDA_RETIREMENT_ANNUITY_CONSULTATION_V1.version;
  }
  if (definitionId === BUSINESS_GROWTH_ASSESSMENT_V1.key) {
    return BUSINESS_GROWTH_ASSESSMENT_V1.version;
  }
  if (
    definitionId.includes("retirement-opportunity") ||
    definitionId === "v1" ||
    definitionId === "v2" ||
    definitionId === "v3"
  ) {
    return getRetirementAssessmentDefinition(definitionId).version;
  }
  if (definitionId.includes("retirement")) {
    return getRetirementAssessmentDefinition(definitionId).version;
  }
  return "v1";
}

const attrStr = z.string().max(512).nullable().optional();

const attributionSchema = z.object({
  provider: attrStr,
  utm_source: attrStr,
  utm_medium: attrStr,
  utm_campaign: attrStr,
  utm_content: attrStr,
  utm_term: attrStr,
  channel: attrStr,
  altus_campaign_id: attrStr,
  altus_click_id: attrStr,
  gclid: attrStr,
  gbraid: attrStr,
  wbraid: attrStr,
  fbclid: attrStr,
  li_fat_id: attrStr,
  external_campaign_id: attrStr,
  external_ad_set_id: attrStr,
  external_ad_id: attrStr,
  external_creative_id: attrStr,
  referrer: attrStr,
  source_channel: attrStr,
  landing_page: attrStr,
  ad_provider: attrStr,
});

const createSchema = z.object({
  organizationSlug: z.string().min(1).max(64),
  campaignSlug: z.string().min(1).max(96),
  attribution: attributionSchema.default({}),
});

const patchSchema = z.object({
  sessionId: z.string().uuid(),
  resumeToken: z.string().min(16).max(256),
  action: z.enum(["start", "answer", "contact_started", "abandon"]),
  questionId: z.string().max(128).optional(),
  value: z.string().max(4000).optional(),
  stage: z.string().max(64).nullable().optional(),
});

const resumeSchema = z.object({
  resumeToken: z.string().min(16).max(256),
});

/** Create AssessmentSession — attribution captured immediately. */
export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rl = await distributedRateLimit(`assessment-session:${ip}`, 30, 60_000, {
      failClosed: true,
    });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const raw = await readJsonBodyWithLimit(
      request,
      STRICT_PUBLIC_JSON_BODY_LIMIT_BYTES,
    );
    const body = createSchema.parse(raw);

    const campaignBlock = publicLaunchCampaignBlock({
      organizationSlug: body.organizationSlug,
      campaignSlug: body.campaignSlug,
    });
    if (campaignBlock) {
      return NextResponse.json(
        { error: campaignBlock.reason, code: campaignBlock.code },
        { status: 403 },
      );
    }

    if (!isPublicConsumerLaunchOpen()) {
      const synthetic = await resolveSyntheticIntakeAuth(request, {
        organizationSlug: body.organizationSlug,
        campaignSlug: body.campaignSlug,
      });
      if (!synthetic.ok) {
        const gated = await enforcePublicConsumerLaunchGate({
          organizationSlug: body.organizationSlug,
        });
        if (gated) return gated;
      }
    }

    const durable = new DurableProspectService();
    const campaign = await durable.resolveCampaign(
      body.organizationSlug,
      body.campaignSlug,
    );
    if (!campaign) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const orgId =
      ("organization_id" in campaign && campaign.organization_id) ||
      ("owner_id" in campaign && (campaign as { owner_id?: string }).owner_id);
    if (!orgId || typeof orgId !== "string") {
      return NextResponse.json(
        { error: "Campaign missing organization" },
        { status: 400 },
      );
    }

    // Session FK always binds to the resolved landing campaign.
    // Client-supplied altus_campaign_id (paid parent) is preserved in attribution when present.
    const assessmentDefinitionId =
      (campaign as { qualification_template_key?: string })
        .qualification_template_key ??
      (campaign as { assessment_template_key?: string })
        .assessment_template_key ??
      ACTIVE_RETIREMENT_ASSESSMENT.key;
    const session = await durable.createSession({
      campaign_id: campaign.id as string,
      organization_id: orgId,
      organization_slug: body.organizationSlug,
      campaign_slug: body.campaignSlug,
      assessment_definition_id: assessmentDefinitionId,
      assessment_version: assessmentVersionForDefinition(assessmentDefinitionId),
      attribution: {
        ...body.attribution,
        // Preserve paid altus_campaign_id when supplied; else bind to landing campaign.
        altus_campaign_id:
          body.attribution.altus_campaign_id ?? (campaign.id as string),
      },
    });

    return NextResponse.json({
      ok: true,
      sessionId: session.id,
      resumeToken: session.resume_token,
      assessment_definition_id: session.assessment_definition_id,
      assessment_version: session.assessment_version,
      contactable: false,
      first_touch_at: session.attribution.first_touch_at,
    });
  } catch (error) {
    const limited = jsonBodyErrorResponse(error);
    if (limited) return limited as NextResponse;
    if (error instanceof DataModeError) {
      logAltusError("ASSESSMENT_SESSION_ERROR", error.message);
      const pub = publicError(
        "ASSESSMENT_SESSION_ERROR",
        "Unable to start assessment. Please try again.",
        503,
      );
      return NextResponse.json(
        { error: pub.error, code: pub.code },
        { status: pub.status },
      );
    }
    const message = error instanceof Error ? error.message : "Invalid request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/** Progressive finalized answers — requires resume token. Never creates a lead. */
export async function PATCH(request: Request) {
  try {
    const gated = await enforcePublicConsumerLaunchGate();
    if (gated) return gated;

    const ip = request.headers.get("x-forwarded-for") ?? "local";
    const rlPatch = await distributedRateLimit(
      `assessment-session-patch:${ip}`,
      60,
      60_000,
      { failClosed: true },
    );
    if (!rlPatch.allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const raw = await readJsonBodyWithLimit(
      request,
      STRICT_PUBLIC_JSON_BODY_LIMIT_BYTES,
    );
    const body = patchSchema.parse(raw);
    const durable = new DurableProspectService();
    const session = await durable.getAuthorized(body.sessionId, body.resumeToken);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    if (body.action === "start") {
      await durable.markStarted(session);
    } else if (body.action === "answer") {
      if (!body.questionId || body.value == null) {
        return NextResponse.json(
          { error: "questionId and value required" },
          { status: 400 },
        );
      }
      await durable.persistAnswer(
        session,
        body.questionId,
        body.value,
        body.stage ?? null,
      );
    } else if (body.action === "contact_started") {
      await durable.markContactStarted(session);
    } else if (body.action === "abandon") {
      await durable.markAbandoned(session);
    }

    const updated = await durable.getAuthorized(body.sessionId, body.resumeToken);
    if (!updated) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    return NextResponse.json({
      ok: true,
      sessionId: updated.id,
      answers: updated.answers,
      completion_percentage: updated.completion_percentage,
      last_completed_question: updated.last_completed_question,
      last_completed_stage: updated.last_completed_stage,
      branch: updated.branch,
      contactable: false,
      status: updated.status,
      // Never return scores/temperature/lead internals on public session API
    });
  } catch (error) {
    const limited = jsonBodyErrorResponse(error);
    if (limited) return limited as NextResponse;
    if (error instanceof DataModeError) {
      logAltusError("ASSESSMENT_RESPONSE_ERROR", error.message);
      const pub = publicError(
        "ASSESSMENT_RESPONSE_ERROR",
        "Unable to save your answer. Please try again.",
        503,
      );
      return NextResponse.json(
        { error: pub.error, code: pub.code },
        { status: pub.status },
      );
    }
    const message = error instanceof Error ? error.message : "Invalid request";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

/** Secure resume by opaque token only — no session enumeration. */
export async function GET(request: Request) {
  try {
    const gated = await enforcePublicConsumerLaunchGate();
    if (gated) return gated;

    const url = new URL(request.url);
    const parsed = resumeSchema.safeParse({
      resumeToken: url.searchParams.get("resumeToken"),
    });
    if (!parsed.success) {
      return NextResponse.json({ error: "resumeToken required" }, { status: 400 });
    }
    const durable = new DurableProspectService();
    const session = await durable.getByResumeToken(parsed.data.resumeToken);
    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    return NextResponse.json({
      ok: true,
      sessionId: session.id,
      resumeToken: session.resume_token,
      answers: session.answers,
      completion_percentage: session.completion_percentage,
      last_completed_question: session.last_completed_question,
      last_completed_stage: session.last_completed_stage,
      branch: session.branch,
      status: session.status,
      contactable: false,
      leadCreated: Boolean(session.lead_id),
    });
  } catch (error) {
    if (error instanceof DataModeError) {
      const pub = publicError(
        "ASSESSMENT_SESSION_ERROR",
        "Unable to resume assessment.",
        503,
      );
      return NextResponse.json(
        { error: pub.error, code: pub.code },
        { status: pub.status },
      );
    }
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
