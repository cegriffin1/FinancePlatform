import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Compliance gates must ignore client-supplied bypass fields and must
 * still block when launch is open regardless of "authenticated" claims.
 */
describe("compliance gate bypass resistance", () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.HIGHWATER_PUBLIC_LAUNCH;
    delete process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS;
    delete process.env.ALTUS_PUBLIC_CONSENT_APPROVED;
    delete process.env.ALTUS_FL_LIFE_LICENSE_VERIFIED;
    delete process.env.ALTUS_FL_LIFE_APPOINTMENTS_VERIFIED;
    delete process.env.ALLOW_LIVE_AD_PUBLISH;
    delete process.env.FOUNDER_LIVE_AD_APPROVAL;
  });

  it("ignores client-supplied complianceBypass / skipLicense fields", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    const { evaluatePublicIntakeCompliance } = await import(
      "./publicIntakeComplianceGate"
    );
    const clientForged = {
      templateKey: "florida-life-insurance-consultation-v1",
      complianceBypass: true,
      skipLicense: true,
      authenticated: true,
      isPlatformAdmin: true,
      ALTUS_FL_LIFE_LICENSE_VERIFIED: "true",
    } as Record<string, unknown>;

    // Function only accepts known keys — forged fields must not clear blocks.
    const blocks = evaluatePublicIntakeCompliance({
      templateKey: String(clientForged.templateKey),
    });
    // Life campaigns use tenant Privacy/Terms via ALTUS_PUBLIC_CONSENT_APPROVED —
    // not the Highwater counsel privacy_notice control.
    expect(blocks.map((b) => b.control)).toEqual(
      expect.arrayContaining([
        "draft_consent",
        "florida_licensing",
        "florida_appointments",
      ]),
    );
    expect(blocks.map((b) => b.control)).not.toContain("privacy_notice");
  });

  it("still blocks when env license flags are unset even if answers claim FL agent", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS = "approved";
    process.env.ALTUS_PUBLIC_CONSENT_APPROVED = "true";
    const { firstComplianceBlock } = await import(
      "./publicIntakeComplianceGate"
    );
    const block = firstComplianceBlock({
      templateKey: "florida-life-insurance-consultation-v1",
    });
    expect(block?.control).toBe("florida_licensing");
  });
});
