import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/infrastructure/security/highwaterLaunchTester", () => ({
  currentUserIsAuthorizedHighwaterLaunchTester: vi.fn(),
}));

vi.mock("@/infrastructure/security/stagingOrgLandingAccess", () => ({
  userIsAuthorizedStagingOrgMember: vi.fn(),
  userHasStagingSystemRoleMembership: vi.fn(),
}));

vi.mock("@/lib/environmentIdentity", () => ({
  isStagingSupabaseTarget: vi.fn(() => false),
}));

vi.mock("@/lib/env", () => ({
  hasSupabaseConfig: vi.fn(() => true),
}));

vi.mock("@/infrastructure/supabase/server", () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: {
      getUser: async () => ({
        data: { user: { id: "user-1" } },
        error: null,
      }),
    },
  })),
}));

import { currentUserIsAuthorizedHighwaterLaunchTester } from "@/infrastructure/security/highwaterLaunchTester";
import { userIsAuthorizedStagingOrgMember } from "@/infrastructure/security/stagingOrgLandingAccess";
import { enforcePublicConsumerLaunchGate } from "@/infrastructure/security/publicConsumerLaunchGate";
import { isStagingSupabaseTarget } from "@/lib/environmentIdentity";
import { LAUNCH_GATE_CLOSED_CODE } from "@/lib/launchGate";

describe("enforcePublicConsumerLaunchGate", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    delete process.env.HIGHWATER_PUBLIC_LAUNCH;
    vi.mocked(isStagingSupabaseTarget).mockReturnValue(false);
    vi.mocked(userIsAuthorizedStagingOrgMember).mockResolvedValue(false);
  });

  it("allows when HIGHWATER_PUBLIC_LAUNCH=open", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    await expect(enforcePublicConsumerLaunchGate()).resolves.toBeNull();
    expect(currentUserIsAuthorizedHighwaterLaunchTester).not.toHaveBeenCalled();
  });

  it("denies when closed and user is not an authorized org member", async () => {
    vi.mocked(currentUserIsAuthorizedHighwaterLaunchTester).mockResolvedValue(
      false,
    );
    const blocked = await enforcePublicConsumerLaunchGate();
    expect(blocked).not.toBeNull();
    expect(blocked!.status).toBe(403);
    const body = await blocked!.json();
    expect(body.code).toBe(LAUNCH_GATE_CLOSED_CODE);
  });

  it("allows authorized ALTUS org members when closed", async () => {
    vi.mocked(currentUserIsAuthorizedHighwaterLaunchTester).mockResolvedValue(
      true,
    );
    await expect(enforcePublicConsumerLaunchGate()).resolves.toBeNull();
  });

  it("on staging allows org-scoped members when closed", async () => {
    vi.mocked(currentUserIsAuthorizedHighwaterLaunchTester).mockResolvedValue(
      false,
    );
    vi.mocked(isStagingSupabaseTarget).mockReturnValue(true);
    vi.mocked(userIsAuthorizedStagingOrgMember).mockResolvedValue(true);
    await expect(
      enforcePublicConsumerLaunchGate({
        organizationSlug: "altus-test-org-a",
      }),
    ).resolves.toBeNull();
    expect(userIsAuthorizedStagingOrgMember).toHaveBeenCalled();
  });

  it("on staging denies wrong-org members when closed", async () => {
    vi.mocked(currentUserIsAuthorizedHighwaterLaunchTester).mockResolvedValue(
      false,
    );
    vi.mocked(isStagingSupabaseTarget).mockReturnValue(true);
    vi.mocked(userIsAuthorizedStagingOrgMember).mockResolvedValue(false);
    const blocked = await enforcePublicConsumerLaunchGate({
      organizationSlug: "other-org",
    });
    expect(blocked?.status).toBe(403);
  });
});
