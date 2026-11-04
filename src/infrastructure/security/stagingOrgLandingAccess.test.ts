import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/infrastructure/supabase/admin", () => ({
  createSupabaseServiceClient: vi.fn(),
}));

vi.mock("@/lib/env", () => ({
  hasSupabaseConfig: vi.fn(() => true),
}));

vi.mock("@/lib/environmentIdentity", () => ({
  isStagingSupabaseTarget: vi.fn(() => true),
}));

import { createSupabaseServiceClient } from "@/infrastructure/supabase/admin";
import { isStagingSupabaseTarget } from "@/lib/environmentIdentity";
import {
  organizationSlugFromConsumerPath,
  userIsAuthorizedStagingOrgMember,
} from "@/infrastructure/security/stagingOrgLandingAccess";

function mockAdminQuery(result: { data: unknown; error: unknown }) {
  vi.mocked(createSupabaseServiceClient).mockReturnValue({
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(async () => result),
        })),
      })),
    })),
  } as never);
}

describe("staging org landing access", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(isStagingSupabaseTarget).mockReturnValue(true);
  });

  it("extracts org slug from /c paths", () => {
    expect(organizationSlugFromConsumerPath("/c/altus-test-org-a/foo")).toBe(
      "altus-test-org-a",
    );
    expect(organizationSlugFromConsumerPath("/api/public/leads")).toBeNull();
  });

  it("fails closed outside staging", async () => {
    vi.mocked(isStagingSupabaseTarget).mockReturnValue(false);
    await expect(
      userIsAuthorizedStagingOrgMember(
        { id: "u1" } as never,
        "altus-test-org-a",
      ),
    ).resolves.toBe(false);
  });

  it("rejects missing org slug even on staging", async () => {
    await expect(
      userIsAuthorizedStagingOrgMember({ id: "u1" } as never, null),
    ).resolves.toBe(false);
  });

  it("rejects membership in a different org", async () => {
    mockAdminQuery({
      data: [
        {
          id: "m1",
          status: "active",
          organizations: { slug: "other-org" },
          member_roles: [{ roles: { key: "sales" } }],
        },
      ],
      error: null,
    });
    await expect(
      userIsAuthorizedStagingOrgMember(
        { id: "u1" } as never,
        "altus-test-org-a",
      ),
    ).resolves.toBe(false);
  });

  it("allows active system-role member of the named staging org", async () => {
    mockAdminQuery({
      data: [
        {
          id: "m1",
          status: "active",
          organizations: { slug: "altus-test-org-a" },
          member_roles: [{ roles: { key: "marketing" } }],
        },
      ],
      error: null,
    });
    await expect(
      userIsAuthorizedStagingOrgMember(
        { id: "u1" } as never,
        "altus-test-org-a",
      ),
    ).resolves.toBe(true);
  });
});
