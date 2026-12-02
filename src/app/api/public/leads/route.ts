import { NextResponse } from "next/server";
import { z } from "zod";
import { processPublicLeadSubmission } from "@/application/growth/leadPipeline";
import { getSimStore } from "@/application/growth/simulationStore";
import { enforcePublicConsumerLaunchGate } from "@/infrastructure/security/publicConsumerLaunchGate";
import { publicLaunchCampaignBlock } from "@/infrastructure/security/publicLaunchCampaignAllowlist";
import {
  isTurnstileRequiredForRequest,
  verifyTurnstileToken,
} from "@/infrastructure/security/turnstile";
import { distributedRateLimit } from "@/lib/distributedRateLimit";
import {
  DEFAULT_PUBLIC_JSON_BODY_LIMIT_BYTES,
  jsonBodyErrorResponse,
  readJsonBodyWithLimit,
} from "@/lib/safeJsonBody";

const attrStr = z.string().max(512).nullable().optional();
const answersSchema = z
  .record(z.string().max(4000))
  .refine((obj) => Object.keys(obj).length <= 80, {
    message: "Too many answer fields",
  });

const bodySchema = z.object({
  organizationSlug: z.string().min(1).max(64),
  campaignSlug: z.string().min(1).max(96),
  answers: answersSchema,
  contact: z.object({
    firstName: z.string().min(1).max(80),
    lastName: z.string().min(1).max(80),
    businessName: z.string().max(160).optional().default(""),
    email: z.string().email().max(254),
    phone: z.string().min(7).max(32),
    state: z.string().min(2).max(2),
    /** Optional — Highwater public form no longer collects this field. */
    preferredContact: z.string().max(32).optional().default(""),
    /** Legacy single flag — Highwater path uses granular fields. */
    consent: z.boolean().optional(),
    /** Required educational acknowledgment. */
    consentEducation: z.literal(true),
    /** Optional marketing / proactive follow-up. */
    consentMarketing: z.boolean().optional().default(false),
    consentPhone: z.boolean().optional().default(false),
    consentEmail: z.boolean().optional().default(false),
    consentSms: z.boolean().optional().default(false),
    /** @deprecated Prefer consentMarketing. */
    consentContact: z.boolean().optional(),
    /** Optional advisor matching / information sharing. */
    consentMatchingShare: z.boolean().optional().default(false),
  }),
  appointmentRequested: z.boolean().default(false),
  honeypot: z.string().max(256).optional().nullable(),
  submissionStartedAt: z.string().max(64).optional().nullable(),
  sessionId: z.string().uuid().optional().nullable(),
  resumeToken: z.string().min(16).max(256).optional().nullable(),
  /** Cloudflare Turnstile token — verified server-side when required. */
  turnstileToken: z.string().max(2048).optional().nullable(),
  attribution: z
    .object({
      utm_source: attrStr,
      utm_medium: attrStr,
      utm_campaign: attrStr,
      utm_content: attrStr,
      utm_term: attrStr,
      altus_campaign_id: attrStr,
      altus_click_id: attrStr,
      referrer: attrStr,
      source_channel: attrStr,
      landing_page: attrStr,
      ad_provider: attrStr,
      external_campaign_id: attrStr,
      external_ad_set_id: attrStr,
      external_ad_id: attrStr,
      external_creative_id: attrStr,
    })
    .default({}),
});

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const rl = await distributedRateLimit(`public-leads:${ip}`, 8, 60_000, {
      failClosed: true,
    });
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const json = await readJsonBodyWithLimit(
      request,
      DEFAULT_PUBLIC_JSON_BODY_LIMIT_BYTES,
    );
    const parsed = bodySchema.parse(json);

    const campaignRef = {
      organizationSlug: parsed.organizationSlug,
      campaignSlug: parsed.campaignSlug,
    };

    // Defense in depth: even when HIGHWATER_PUBLIC_LAUNCH=open, only allowlisted
    // campaigns may collect leads. Retirement stays blocked until founder adds it.
    const campaignBlock = publicLaunchCampaignBlock(campaignRef);
    if (campaignBlock) {
      return NextResponse.json(
        { error: campaignBlock.reason, code: campaignBlock.code },
        { status: 403 },
      );
    }

    const gated = await enforcePublicConsumerLaunchGate({
      organizationSlug: parsed.organizationSlug,
    });
    if (gated) return gated;

    // Never skip bot verification while public launch is open — even if
    // ALTUS_TURNSTILE_MODE=off (isTurnstileRequiredForRequest fail-closes).
    const turnstileRequired = isTurnstileRequiredForRequest();
    const turnstile = await verifyTurnstileToken({
      token: parsed.turnstileToken,
      remoteIp: ip === "local" ? null : ip,
      expectedAction: "public_lead_submit",
      required: turnstileRequired,
    });
    if (!turnstile.ok) {
      return NextResponse.json(
        { error: turnstile.reason, code: turnstile.code },
        { status: turnstile.code === "BOT_PROTECTION_UNAVAILABLE" ? 503 : 403 },
      );
    }

    if (parsed.honeypot && parsed.honeypot.trim()) {
      return NextResponse.json({ error: "Submission rejected" }, { status: 400 });
    }

    const phone = parsed.contact.consentPhone === true;
    const email = parsed.contact.consentEmail === true;
    const sms = parsed.contact.consentSms === true;
    const marketing =
      parsed.contact.consentMarketing === true ||
      parsed.contact.consentContact === true ||
      phone ||
      email ||
      sms;
    const matching = parsed.contact.consentMatchingShare === true;

    const result = await processPublicLeadSubmission({
      ...parsed,
      contact: {
        ...parsed.contact,
        businessName:
          parsed.contact.businessName ||
          `${parsed.contact.firstName} ${parsed.contact.lastName}`.trim(),
        // Base consent = education acknowledged (required by schema).
        consent: true,
        consentEducation: true,
        consentMarketing: marketing,
        consentPhone: phone,
        consentEmail: email,
        consentSms: sms,
        consentMatchingShare: matching,
      },
    });
    return NextResponse.json({
      ok: true,
      duplicate: result.duplicate,
      leadId: result.lead.id,
      // Consumer-safe profile only — no score/grade/tier/temperature
      consumerProfile: result.consumerProfile,
      assignedOrganizationId: result.lead.assigned_organization_id,
      distributionStatus: result.lead.distribution_status,
      matchingConsent: matching,
      marketingConsent: marketing,
      poolSize: getSimStore().leads.length,
    });
  } catch (error) {
    const limited = jsonBodyErrorResponse(error);
    if (limited) return limited as NextResponse;
    const message = error instanceof Error ? error.message : "Invalid request";
    const safe = message.replace(
      /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
      "[redacted-email]",
    );
    return NextResponse.json({ error: safe }, { status: 400 });
  }
}
