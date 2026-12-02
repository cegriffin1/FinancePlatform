import { describe, expect, it } from "vitest";
import {
  HIGHWATER_CONSENT_EDUCATION_TEXT,
  HIGHWATER_CONSENT_MARKETING_TEXT,
  HIGHWATER_CONSENT_MATCHING_SHARE_TEXT,
  HIGHWATER_CONSENT_PRIVACY_NOTE,
  HIGHWATER_PUBLIC_CONSENT_VERSION,
  LIFE_INSURANCE_CONSULTATION_CONSENT_VERSION,
  PUBLIC_CONSENT_VERSION,
  RETIREMENT_ANNUITY_CONSULTATION_CONSENT_VERSION,
  buildHighwaterConsentEvidence,
  buildLifeInsuranceConsentEvidence,
  buildRetirementAnnuityConsentEvidence,
  parseConsentEvidenceFromStorage,
  serializeConsentEvidenceForStorage,
} from "./consent";

describe("Highwater consent v3", () => {
  it("uses highwater-public-consent-v3", () => {
    expect(PUBLIC_CONSENT_VERSION).toBe("highwater-public-consent-v3");
    expect(HIGHWATER_PUBLIC_CONSENT_VERSION).toBe(PUBLIC_CONSENT_VERSION);
  });

  it("uses concise required acknowledgment and keeps marketing optional", () => {
    expect(HIGHWATER_CONSENT_EDUCATION_TEXT.toLowerCase()).toContain(
      "privacy policy",
    );
    expect(HIGHWATER_CONSENT_EDUCATION_TEXT.toLowerCase()).toContain(
      "terms of use",
    );
    expect(HIGHWATER_CONSENT_EDUCATION_TEXT.toLowerCase()).toContain(
      "consultation or callback",
    );
    expect(HIGHWATER_CONSENT_MARKETING_TEXT.toLowerCase()).toContain("optional");
    expect(HIGHWATER_CONSENT_MATCHING_SHARE_TEXT.toLowerCase()).toContain(
      "optional",
    );
    expect(HIGHWATER_CONSENT_PRIVACY_NOTE.toLowerCase()).toContain(
      "/privacy/request",
    );
    expect(HIGHWATER_CONSENT_PRIVACY_NOTE.toLowerCase()).toContain(
      "not configured",
    );
    expect(HIGHWATER_CONSENT_PRIVACY_NOTE).not.toContain("privacy@highwaterctl.com");
    expect(HIGHWATER_CONSENT_PRIVACY_NOTE.toLowerCase()).not.toContain(
      "within 30 days",
    );
  });

  it("serializes durable evidence with each choice and presented language", () => {
    const evidence = buildHighwaterConsentEvidence({
      choices: {
        educationAcknowledged: true,
        marketingOptIn: false,
        matchingShareOptIn: false,
      },
      capturedAt: "2026-10-16T12:00:00.000Z",
      sessionId: "11111111-1111-4111-8111-111111111111",
      campaignId: "22222222-2222-4222-8222-222222222222",
      organizationId: "33333333-3333-4333-8333-333333333333",
    });
    const raw = serializeConsentEvidenceForStorage(evidence);
    const parsed = parseConsentEvidenceFromStorage(raw);
    expect(parsed?.version).toBe("highwater-public-consent-v3");
    expect(parsed?.choices.educationAcknowledged).toBe(true);
    expect(parsed?.choices.marketingOptIn).toBe(false);
    expect(parsed?.choices.matchingShareOptIn).toBe(false);
    expect(parsed?.language.education).toBe(HIGHWATER_CONSENT_EDUCATION_TEXT);
    expect(parsed?.language.matching_share).toBe(
      HIGHWATER_CONSENT_MATCHING_SHARE_TEXT,
    );
    // v3 defaults to live (non-draft) unless explicitly marked for legal review.
    expect(parsed?.draft_for_legal_review).toBe(false);
  });
});

describe("Life insurance consultation consent v1.1", () => {
  it("clears draft_for_legal_review when founder consent approval is recorded", () => {
    const approved = buildLifeInsuranceConsentEvidence({
      choices: {
        educationAcknowledged: true,
        contactOptIn: false,
        smsOptIn: false,
        agencyName: "RHP Insurance",
      },
      founderConsentApproved: true,
    });
    expect(approved.version).toBe(LIFE_INSURANCE_CONSULTATION_CONSENT_VERSION);
    expect(approved.draft_for_legal_review).toBe(false);
    expect(approved.choices.contactOptIn).toBe(false);
    expect(approved.choices.smsOptIn).toBe(false);

    const draft = buildLifeInsuranceConsentEvidence({
      choices: {
        educationAcknowledged: true,
        contactOptIn: false,
        smsOptIn: false,
        agencyName: "RHP Insurance",
      },
      founderConsentApproved: false,
    });
    expect(draft.draft_for_legal_review).toBe(true);
  });
});

describe("Retirement annuity consultation consent v1.0", () => {
  it("stays draft until retirement-specific founder approval", () => {
    const draft = buildRetirementAnnuityConsentEvidence({
      choices: {
        educationAcknowledged: true,
        contactOptIn: false,
        smsOptIn: false,
        agencyName: "RHP Insurance",
      },
      founderConsentApproved: false,
    });
    expect(draft.version).toBe(RETIREMENT_ANNUITY_CONSULTATION_CONSENT_VERSION);
    expect(draft.source).toBe("rhp_florida_retirement_annuity_consultation_web");
    expect(draft.draft_for_legal_review).toBe(true);
    expect(draft.language.education.toLowerCase()).toContain("not investment advice");

    const approved = buildRetirementAnnuityConsentEvidence({
      choices: {
        educationAcknowledged: true,
        contactOptIn: true,
        smsOptIn: false,
        agencyName: "RHP Insurance",
      },
      founderConsentApproved: true,
    });
    expect(approved.draft_for_legal_review).toBe(false);
  });
});
