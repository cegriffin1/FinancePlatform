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
import { rateLimit } from "@/lib/rateLimit";

const bodySchema = z.object({
  organizationSlug: z.string().min(1),
  campaignSlug: z.string().min(1),
  answers: z.record(z.string()),
  contact: z.object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    businessName: z.string().optional().default(""),
    email: z.string().email(),
    phone: z.string().min(7),
    state: z.string().min(2).max(2),
    preferredContact: z.string().min(1),
    /** Legacy single flag — Highwater path uses granular fields. */
    consent: z.boolean().optional(),
    /** Required educational acknowledgment. */
    consentEducation: z.literal(true),
    /** Optional marketing / proactive follow-up. */
    consentMarketing: z.boolean().optional().default(false),
    /** @deprecated Prefer consentMarketing. */
    consentContact: z.boolean().optional(),
    /** Optional advisor matching / information sharing. */
    consentMatchingShare: z.boolean().optional().default(false),
  }),
  appointmentRequested: z.boolean().default(false),
  honeypot: z.string().optional().nullable(),
  submissionStartedAt: z.string().optional().nullable(),
  sessionId: z.string().uuid().optional().nullable(),
  resumeToken: z.string().min(16).optional().nullable(),
  /** Cloudflare Turnstile token — verified server-side when required. */
  turnstileToken: z.string().max(2048).optional().nullable(),
  attribution: z
    .object({
      utm_source: z.string().nullable().optional(),
      utm_medium: z.string().nullable().optional(),
      utm_campaign: z.string().nullable().optional(),
      utm_content: z.string().nullable().optional(),
      utm_term: z.string().nullable().optional(),
      altus_campaign_id: z.string().nullable().optional(),
      altus_click_id: z.string().nullable().optional(),
      referrer: z.string().nullable().optional(),
      source_channel: z.string().nullable().optional(),
      landing_page: z.string().nullable().optional(),
      ad_provider: z.string().nullable().optional(),
      external_campaign_id: z.string().nullable().optional(),
      external_ad_set_id: z.string().nullable().optional(),
      external_ad_id: z.string().nullable().optional(),
      external_creative_id: z.string().nullable().optional(),
    })
    .default({}),
});

export async function POST(request: Request) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!rateLimit(`public-leads:${ip}`, 8, 60_000)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const json = await request.json();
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

    const marketing =
      parsed.contact.consentMarketing === true ||
      parsed.contact.consentContact === true;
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
    const message = error instanceof Error ? error.message : "Invalid request";
    const safe = message.replace(
      /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,
      "[redacted-email]",
    );
    return NextResponse.json({ error: safe }, { status: 400 });
  }
}
