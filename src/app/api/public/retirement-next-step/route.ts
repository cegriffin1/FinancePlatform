import { NextResponse } from "next/server";
import { z } from "zod";
import { DurableProspectService } from "@/application/growth/DurableProspectService";
import { getSimStore } from "@/application/growth/simulationStore";
import { applyRetirementNextStep } from "@/application/retirement/nextStepService";
import { RETIREMENT_NEXT_STEP_OPTIONS } from "@/domain/brand/highwater";
import { rateLimit } from "@/lib/rateLimit";
import { enforcePublicConsumerLaunchGate } from "@/infrastructure/security/publicConsumerLaunchGate";

const nextStepEnum = z.enum(
  RETIREMENT_NEXT_STEP_OPTIONS.map((o) => o.id) as [
    "consultation",
    "callback",
    "resources",
  ],
);

const bodySchema = z.object({
  sessionId: z.string().uuid(),
  resumeToken: z.string().min(16),
  leadId: z.string().uuid(),
  nextStep: nextStepEnum,
  tags: z.array(z.string().min(1).max(64)).max(24).optional().default([]),
  preferredCallbackContact: z.string().min(1).max(64).optional(),
  preferredCallbackWindow: z.string().min(1).max(120).optional(),
});

export async function POST(request: Request) {
  try {
    const gated = await enforcePublicConsumerLaunchGate();
    if (gated) return gated;

    const ip = request.headers.get("x-forwarded-for") ?? "local";
    if (!rateLimit(`public-retirement-next-step:${ip}`, 12, 60_000)) {
      return NextResponse.json({ error: "Too many requests" }, { status: 429 });
    }

    const parsed = bodySchema.parse(await request.json());
    const durable = new DurableProspectService();
    const session = await durable.getAuthorized(
      parsed.sessionId,
      parsed.resumeToken,
    );
    if (!session) {
      return NextResponse.json(
        {
          error: "Assessment session not found or expired.",
          code: "SESSION_INVALID",
        },
        { status: 401 },
      );
    }

    if (session.lead_id && session.lead_id !== parsed.leadId) {
      return NextResponse.json(
        {
          error: "Lead does not belong to this session.",
          code: "FORBIDDEN",
        },
        { status: 403 },
      );
    }

    const option = RETIREMENT_NEXT_STEP_OPTIONS.find(
      (o) => o.id === parsed.nextStep,
    );
    const tags = [
      ...(option?.tags ?? []),
      ...parsed.tags,
    ];

    // Ensure lead exists in sim store when session already bound.
    const store = getSimStore();
    const lead = store.leads.find((l) => l.id === parsed.leadId);
    if (!lead) {
      return NextResponse.json(
        { error: "Lead not found.", code: "NOT_FOUND" },
        { status: 404 },
      );
    }
    if (
      lead.organization_id &&
      session.organization_id &&
      lead.organization_id !== session.organization_id
    ) {
      return NextResponse.json(
        { error: "Cross-organization request denied.", code: "FORBIDDEN" },
        { status: 403 },
      );
    }

    const result = applyRetirementNextStep({
      leadId: parsed.leadId,
      nextStep: parsed.nextStep,
      tags,
      preferredCallbackContact: parsed.preferredCallbackContact,
      preferredCallbackWindow: parsed.preferredCallbackWindow,
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error, code: result.code },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      nextStep: result.nextStep,
      tags: result.tags,
      confirmationPath: result.confirmationPath,
      distributionStatus: result.lead.distribution_status,
      message: "Next step recorded.",
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request.", details: error.flatten() },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: "Unable to record next step." },
      { status: 500 },
    );
  }
}
