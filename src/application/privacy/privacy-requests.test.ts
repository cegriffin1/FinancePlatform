import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createPrivacyRequestMemory,
  getPrivacyRequestByReferenceMemory,
  listPrivacyRequestsMemory,
  resetPrivacyRequestStore,
  updatePrivacyRequestStatusMemory,
} from "@/application/privacy/privacyRequestStore";
import { publicPrivacyRequestView } from "@/domain/privacy/privacyRequest";
import { canExposeFullDraftLegalBody } from "@/lib/highwaterLegalConfig";
import {
  PRODUCTION_SUPABASE_PROJECT_REF,
  STAGING_SUPABASE_PROJECT_REF,
} from "@/lib/environmentIdentity";
import { resetRateLimitsForTests } from "@/lib/rateLimit";

const ORG_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ORG_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

beforeEach(() => {
  resetPrivacyRequestStore();
  resetRateLimitsForTests();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("privacy request memory foundation", () => {
  it("creates received requests with public reference and audit", () => {
    const row = createPrivacyRequestMemory({
      organizationId: ORG_A,
      requestType: "access",
      requesterName: "Jordan Lee",
      requesterEmail: "jordan@example.com",
      details: "Please provide a copy of my assessment data.",
    });
    expect(row.status).toBe("received");
    expect(row.public_reference.startsWith("HW-PR-")).toBe(true);
    expect(row.public_reference.length).toBeGreaterThan(20);
    expect(row.audit).toHaveLength(1);
    expect(getPrivacyRequestByReferenceMemory(row.public_reference)?.id).toBe(
      row.id,
    );
    const pub = publicPrivacyRequestView(row);
    expect(pub).not.toHaveProperty("requester_email");
    expect(JSON.stringify(pub)).not.toMatch(/jordan@example.com/i);
  });

  it("scopes list by organization and blocks cross-tenant status updates", () => {
    const a = createPrivacyRequestMemory({
      organizationId: ORG_A,
      requestType: "inquiry",
      requesterName: "A",
      requesterEmail: "a@example.com",
      details: "Question",
    });
    createPrivacyRequestMemory({
      organizationId: ORG_B,
      requestType: "deletion",
      requesterName: "B",
      requesterEmail: "b@example.com",
      details: "Please delete",
    });
    createPrivacyRequestMemory({
      organizationId: null,
      requestType: "inquiry",
      requesterName: "Orphan",
      requesterEmail: "orphan@example.com",
      details: "No org",
    });
    expect(listPrivacyRequestsMemory({ organizationId: ORG_A })).toHaveLength(1);

    const cross = updatePrivacyRequestStatusMemory({
      id: a.id,
      status: "in_review",
      actor: "ops",
      organizationId: ORG_B,
    });
    expect(cross).toBeNull();

    const ok = updatePrivacyRequestStatusMemory({
      id: a.id,
      status: "in_review",
      actor: "ops",
      organizationId: ORG_A,
      note: "Assigned to privacy queue",
    });
    expect(ok?.status).toBe("in_review");
    expect(ok?.audit.length).toBe(2);
    expect(ok?.audit[1]?.actor).toBe("ops");
  });

  it("does not perform automatic deletion when completing a deletion request", () => {
    const row = createPrivacyRequestMemory({
      organizationId: ORG_A,
      requestType: "deletion",
      requesterName: "Casey",
      requesterEmail: "casey@example.com",
      details: "Delete my data",
    });
    const completed = updatePrivacyRequestStatusMemory({
      id: row.id,
      status: "completed",
      actor: "ops",
      organizationId: ORG_A,
      note: "Manual review finished",
    });
    expect(completed?.status).toBe("completed");
    expect(completed?.status_note?.toLowerCase()).toContain(
      "does not delete production",
    );
    expect(getPrivacyRequestByReferenceMemory(row.public_reference)).toBeTruthy();
  });
});

describe("privacy request repository dual-mode", () => {
  it("persists via memory when durable mode is off", async () => {
    vi.stubEnv("ALTUS_DATA_MODE", "simulation");
    const { createPrivacyRequest, isDurablePrivacyRequestsEnabled } =
      await import("@/application/privacy/PrivacyRequestRepository");
    expect(isDurablePrivacyRequestsEnabled()).toBe(false);
    const row = await createPrivacyRequest({
      organizationId: ORG_A,
      requestType: "correction",
      requesterName: "Pat",
      requesterEmail: "pat@example.com",
      details: "Fix my phone number",
    });
    expect(row.public_reference).toMatch(/^HW-PR-/);
    expect(listPrivacyRequestsMemory({ organizationId: ORG_A })).toHaveLength(1);
  });

  it("fails closed on durable create when service client throws", async () => {
    vi.stubEnv("ALTUS_DATA_MODE", "supabase");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-test-key");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-test-key");
    vi.doMock("@/infrastructure/supabase/admin", () => ({
      createSupabaseServiceClient: () => {
        throw new Error("db unavailable");
      },
    }));
    const { createPrivacyRequest, isDurablePrivacyRequestsEnabled } =
      await import("@/application/privacy/PrivacyRequestRepository");
    expect(isDurablePrivacyRequestsEnabled()).toBe(true);
    await expect(
      createPrivacyRequest({
        organizationId: ORG_A,
        requestType: "access",
        requesterName: "Fail",
        requesterEmail: "fail@example.com",
        details: "Should not fall back to memory",
      }),
    ).rejects.toThrow(/Unable to save|db unavailable/i);
    expect(listPrivacyRequestsMemory({ organizationId: ORG_A })).toHaveLength(0);
  });
});

describe("privacy-requests API", () => {
  it("creates via POST without leaking details in public response", async () => {
    vi.stubEnv("ALTUS_DATA_MODE", "simulation");
    const { POST } = await import("@/app/api/privacy-requests/route");
    const res = await POST(
      new Request("http://localhost/api/privacy-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestType: "consent_withdrawal",
          name: "Sam Rivera",
          email: "sam@example.com",
          details: "Please stop marketing contact.",
        }),
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.publicReference).toMatch(/^HW-PR-/);
    expect(JSON.stringify(json)).not.toMatch(/sam@example.com|Please stop/i);
  });

  it("rate limits public submission", async () => {
    vi.stubEnv("ALTUS_DATA_MODE", "simulation");
    const { POST } = await import("@/app/api/privacy-requests/route");
    const make = () =>
      POST(
        new Request("http://localhost/api/privacy-requests", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": "203.0.113.50",
          },
          body: JSON.stringify({
            requestType: "inquiry",
            name: "Rate Limit",
            email: "rate@example.com",
            details: "Checking rate limit behavior",
          }),
        }),
      );
    let lastStatus = 200;
    for (let i = 0; i < 7; i += 1) {
      const res = await make();
      lastStatus = res.status;
    }
    expect(lastStatus).toBe(429);
  });

  it("requires auth to list requests", async () => {
    vi.doMock("@/infrastructure/security/requireOrgAuth", () => ({
      requireOrgAuth: vi.fn(async () => ({
        ok: false as const,
        response: Response.json(
          { error: "Forbidden", code: "AUTHORIZATION_ERROR" },
          { status: 403 },
        ),
      })),
    }));
    const { GET } = await import("@/app/api/privacy-requests/route");
    const res = await GET(
      new Request("http://localhost/api/privacy-requests"),
    );
    expect(res.status).toBe(403);
  });

  it("requires manage permission for status changes", async () => {
    vi.doMock("@/infrastructure/security/requireOrgAuth", () => ({
      requireOrgAuth: vi.fn(async ({ permission }: { permission?: string }) => {
        if (permission === "privacy.requests.manage") {
          return {
            ok: false as const,
            response: Response.json(
              { error: "Forbidden", code: "AUTHORIZATION_ERROR" },
              { status: 403 },
            ),
          };
        }
        return {
          ok: true as const,
          ctx: {
            organizationId: ORG_A,
            profileId: "profile-a",
            userId: "user-a",
            permissions: ["privacy.requests.view"],
          },
        };
      }),
    }));
    const { PATCH } = await import("@/app/api/privacy-requests/route");
    const res = await PATCH(
      new Request("http://localhost/api/privacy-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          status: "in_review",
        }),
      }),
    );
    expect(res.status).toBe(403);
  });

  it("enforces operator role + tenant isolation on list and patch", async () => {
    vi.stubEnv("ALTUS_DATA_MODE", "simulation");
    const a = createPrivacyRequestMemory({
      organizationId: ORG_A,
      requestType: "access",
      requesterName: "Tenant A",
      requesterEmail: "a-tenant@example.com",
      details: "Secret A details",
    });
    createPrivacyRequestMemory({
      organizationId: ORG_B,
      requestType: "deletion",
      requesterName: "Tenant B",
      requesterEmail: "b-tenant@example.com",
      details: "Secret B details",
    });

    vi.doMock("@/infrastructure/security/requireOrgAuth", () => ({
      requireOrgAuth: vi.fn(async () => ({
        ok: true as const,
        ctx: {
          organizationId: ORG_A,
          profileId: "profile-a",
          userId: "user-a",
          permissions: ["privacy.requests.view", "privacy.requests.manage"],
        },
      })),
    }));

    const { GET, PATCH } = await import("@/app/api/privacy-requests/route");
    const list = await GET(
      new Request("http://localhost/api/privacy-requests"),
    );
    expect(list.status).toBe(200);
    const listJson = await list.json();
    expect(listJson.requests).toHaveLength(1);
    expect(listJson.requests[0].id).toBe(a.id);
    expect(JSON.stringify(listJson)).not.toMatch(/Secret B|b-tenant/i);

    const foreign = createPrivacyRequestMemory({
      organizationId: ORG_B,
      requestType: "inquiry",
      requesterName: "Other",
      requesterEmail: "other@example.com",
      details: "Should not update",
    });
    const patch = await PATCH(
      new Request("http://localhost/api/privacy-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: foreign.id,
          status: "completed",
          note: "cross tenant attempt",
        }),
      }),
    );
    expect(patch.status).toBe(404);
    expect(getPrivacyRequestByReferenceMemory(foreign.public_reference)?.status).toBe(
      "received",
    );

    const ok = await PATCH(
      new Request("http://localhost/api/privacy-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: a.id,
          status: "in_review",
          note: "Verified identity",
          assignToSelf: true,
        }),
      }),
    );
    expect(ok.status).toBe(200);
    const okJson = await ok.json();
    expect(okJson.status).toBe("in_review");
    expect(okJson.assignedProfileId).toBe("profile-a");
    expect(okJson.audit?.length).toBeGreaterThanOrEqual(2);
  });

  it("blocks durable privacy intake against production without explicit allow", async () => {
    vi.stubEnv("ALTUS_DATA_MODE", "supabase");
    vi.stubEnv(
      "NEXT_PUBLIC_SUPABASE_URL",
      `https://${PRODUCTION_SUPABASE_PROJECT_REF}.supabase.co`,
    );
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-test-key");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-test-key");
    vi.stubEnv("HIGHWATER_ALLOW_PROD_PRIVACY_INTAKE", "");
    const { POST } = await import("@/app/api/privacy-requests/route");
    const res = await POST(
      new Request("http://localhost/api/privacy-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          requestType: "inquiry",
          name: "Prod Block",
          email: "prod@example.com",
          details: "Must not hit production",
        }),
      }),
    );
    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json.code).toBe("PROD_TARGET_BLOCKED");
  });

  it("does not target production identity constants for staging ref", () => {
    expect(STAGING_SUPABASE_PROJECT_REF).toBe("xrxikvktrngmbiavhwlp");
    expect(PRODUCTION_SUPABASE_PROJECT_REF).toBe("ljglwkijdwcawckltavz");
    expect(STAGING_SUPABASE_PROJECT_REF).not.toBe(PRODUCTION_SUPABASE_PROJECT_REF);
  });
});

describe("legal publication safety", () => {
  it("fails closed for unapproved drafts in production", () => {
    expect(
      canExposeFullDraftLegalBody({
        nodeEnv: "production",
        legalStatus: "draft",
        draftPreview: null,
      }),
    ).toBe(false);
    expect(
      canExposeFullDraftLegalBody({
        nodeEnv: "production",
        legalStatus: "draft",
        draftPreview: "true",
      }),
    ).toBe(true);
    expect(
      canExposeFullDraftLegalBody({
        nodeEnv: "production",
        legalStatus: "approved",
        draftPreview: null,
      }),
    ).toBe(true);
  });
});
