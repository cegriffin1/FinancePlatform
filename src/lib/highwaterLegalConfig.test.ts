import { describe, expect, it } from "vitest";
import {
  canExposeFullDraftLegalBody,
  getHighwaterLegalDocumentsStatus,
  getVerifiedPrivacyContactUrl,
} from "@/lib/highwaterLegalConfig";

describe("highwaterLegalConfig", () => {
  it("defaults legal documents to draft and accepts published", () => {
    const previous = process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS;
    delete process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS;
    try {
      expect(getHighwaterLegalDocumentsStatus()).toBe("draft");
      process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS = "published";
      expect(getHighwaterLegalDocumentsStatus()).toBe("published");
      expect(
        canExposeFullDraftLegalBody({
          nodeEnv: "production",
          legalStatus: "published",
        }),
      ).toBe(true);
    } finally {
      if (previous === undefined) delete process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS;
      else process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS = previous;
    }
  });

  it("hides full draft body in production unless preview flag set", () => {
    expect(
      canExposeFullDraftLegalBody({
        nodeEnv: "production",
        draftPreview: null,
        legalStatus: "draft",
      }),
    ).toBe(false);
    expect(
      canExposeFullDraftLegalBody({
        nodeEnv: "production",
        draftPreview: "true",
        legalStatus: "draft",
      }),
    ).toBe(true);
    expect(
      canExposeFullDraftLegalBody({
        nodeEnv: "development",
        legalStatus: "draft",
      }),
    ).toBe(true);
  });

  it("accepts only path or http(s) privacy contact URLs", () => {
    const previous = process.env.HIGHWATER_PRIVACY_CONTACT_URL;
    try {
      process.env.HIGHWATER_PRIVACY_CONTACT_URL = "/privacy/request";
      expect(getVerifiedPrivacyContactUrl()).toBe("/privacy/request");
      process.env.HIGHWATER_PRIVACY_CONTACT_URL = "https://example.com/privacy";
      expect(getVerifiedPrivacyContactUrl()).toBe("https://example.com/privacy");
      process.env.HIGHWATER_PRIVACY_CONTACT_URL = "javascript:alert(1)";
      expect(getVerifiedPrivacyContactUrl()).toBeNull();
      delete process.env.HIGHWATER_PRIVACY_CONTACT_URL;
      expect(getVerifiedPrivacyContactUrl()).toBeNull();
    } finally {
      if (previous === undefined) delete process.env.HIGHWATER_PRIVACY_CONTACT_URL;
      else process.env.HIGHWATER_PRIVACY_CONTACT_URL = previous;
    }
  });
});
