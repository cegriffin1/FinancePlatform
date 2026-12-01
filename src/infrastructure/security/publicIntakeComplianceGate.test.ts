import { beforeEach, describe, expect, it, vi } from "vitest";

describe("publicIntakeComplianceGate", () => {
  beforeEach(() => {
    vi.resetModules();
    delete process.env.HIGHWATER_PUBLIC_LAUNCH;
    delete process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS;
    delete process.env.HIGHWATER_EDUCATIONAL_LEAD_INTAKE_AUTHORIZED;
    delete process.env.HIGHWATER_PUBLIC_CONSENT_AUTHORIZED;
    delete process.env.ALTUS_PUBLIC_CONSENT_APPROVED;
    delete process.env.ALTUS_FL_LIFE_LICENSE_VERIFIED;
    delete process.env.ALTUS_FL_LIFE_APPOINTMENTS_VERIFIED;
    delete process.env.ALTUS_PUBLIC_RETIREMENT_CONSENT_APPROVED;
    delete process.env.ALTUS_FL_ANNUITY_AUTHORITY_VERIFIED;
    delete process.env.ALTUS_FL_ANNUITY_APPOINTMENTS_VERIFIED;
    delete process.env.ALTUS_FL_ANNUITY_TRAINING_VERIFIED;
    delete process.env.ALLOW_LIVE_AD_PUBLISH;
    delete process.env.FOUNDER_LIVE_AD_APPROVAL;
  });

  it("returns no blocks while launch is closed", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "closed";
    const { evaluatePublicIntakeCompliance } = await import(
      "./publicIntakeComplianceGate"
    );
    expect(
      evaluatePublicIntakeCompliance({
        templateKey: "florida-life-insurance-consultation-v1",
        advertisingPath: true,
      }),
    ).toEqual([]);
  });

  it("blocks life intake when license/appointments/consent missing (not Highwater counsel docs)", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    const { evaluatePublicIntakeCompliance } = await import(
      "./publicIntakeComplianceGate"
    );
    const blocks = evaluatePublicIntakeCompliance({
      templateKey: "florida-life-insurance-consultation-v1",
    });
    const controls = blocks.map((b) => b.control).sort();
    expect(controls).toEqual([
      "draft_consent",
      "florida_appointments",
      "florida_licensing",
    ]);
  });

  it("clears life blocks with founder consent + FL flags (without HIGHWATER_LEGAL_DOCUMENTS_STATUS)", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    process.env.ALTUS_PUBLIC_CONSENT_APPROVED = "true";
    process.env.ALTUS_FL_LIFE_LICENSE_VERIFIED = "true";
    process.env.ALTUS_FL_LIFE_APPOINTMENTS_VERIFIED = "true";
    const { evaluatePublicIntakeCompliance } = await import(
      "./publicIntakeComplianceGate"
    );
    expect(
      evaluatePublicIntakeCompliance({
        templateKey: "florida-life-insurance-consultation-v1",
      }),
    ).toEqual([]);
  });

  it("requires founder authorization + published policies for Highwater educational intake", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    process.env.ALTUS_PUBLIC_CONSENT_APPROVED = "true";
    const { evaluatePublicIntakeCompliance } = await import(
      "./publicIntakeComplianceGate"
    );
    const blocks = evaluatePublicIntakeCompliance({
      templateKey: "retirement-assessment-v1",
    });
    expect(blocks.some((b) => b.control === "founder_authorization")).toBe(true);
    expect(blocks.some((b) => b.control === "privacy_notice")).toBe(true);
  });

  it("clears Highwater educational intake with founder auth + published policies", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    process.env.HIGHWATER_EDUCATIONAL_LEAD_INTAKE_AUTHORIZED = "true";
    process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS = "published";
    process.env.HIGHWATER_PUBLIC_CONSENT_AUTHORIZED = "true";
    const { evaluatePublicIntakeCompliance } = await import(
      "./publicIntakeComplianceGate"
    );
    expect(
      evaluatePublicIntakeCompliance({
        templateKey: "retirement-opportunity-v3",
      }),
    ).toEqual([]);
  });

  it("blocks RHP retirement annuity until separate consent + annuity flags (life flags insufficient)", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    process.env.ALTUS_PUBLIC_CONSENT_APPROVED = "true";
    process.env.ALTUS_FL_LIFE_LICENSE_VERIFIED = "true";
    process.env.ALTUS_FL_LIFE_APPOINTMENTS_VERIFIED = "true";
    const { evaluatePublicIntakeCompliance } = await import(
      "./publicIntakeComplianceGate"
    );
    const blocks = evaluatePublicIntakeCompliance({
      templateKey: "florida-retirement-annuity-consultation-v1",
    });
    const controls = blocks.map((b) => b.control).sort();
    expect(controls).toEqual([
      "draft_consent",
      "florida_annuity_appointments",
      "florida_annuity_authority",
      "florida_annuity_training",
    ]);
  });

  it("clears retirement annuity blocks only with retirement-specific flags", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    process.env.ALTUS_PUBLIC_RETIREMENT_CONSENT_APPROVED = "true";
    process.env.ALTUS_FL_ANNUITY_AUTHORITY_VERIFIED = "true";
    process.env.ALTUS_FL_ANNUITY_APPOINTMENTS_VERIFIED = "true";
    process.env.ALTUS_FL_ANNUITY_TRAINING_VERIFIED = "true";
    const { evaluatePublicIntakeCompliance } = await import(
      "./publicIntakeComplianceGate"
    );
    expect(
      evaluatePublicIntakeCompliance({
        templateKey: "florida-retirement-annuity-consultation-v1",
      }),
    ).toEqual([]);
  });

  it("blocks advertising path without founder approval", async () => {
    process.env.HIGHWATER_PUBLIC_LAUNCH = "open";
    process.env.HIGHWATER_EDUCATIONAL_LEAD_INTAKE_AUTHORIZED = "true";
    process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS = "published";
    process.env.HIGHWATER_PUBLIC_CONSENT_AUTHORIZED = "true";
    const { evaluatePublicIntakeCompliance } = await import(
      "./publicIntakeComplianceGate"
    );
    const blocks = evaluatePublicIntakeCompliance({ advertisingPath: true });
    expect(blocks.some((b) => b.control === "advertising")).toBe(true);
  });
});
