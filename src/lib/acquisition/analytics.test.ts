import { describe, expect, it } from "vitest";
import {
  looksLikeTestInquiry,
  sanitizeAnalyticsParams,
} from "./analytics";

describe("acquisition analytics privacy", () => {
  it("strips PII and click-id keys from analytics params", () => {
    const safe = sanitizeAnalyticsParams({
      organization_slug: "rhp-insurance",
      campaign_slug: "fl-life-consultations",
      email: "person@example.com",
      phone: "555-0100",
      first_name: "Pat",
      gclid: "SECRET",
      gbraid: "SECRET",
      wbraid: "SECRET",
      note: "ok",
    });
    expect(safe).toEqual({
      organization_slug: "rhp-insurance",
      campaign_slug: "fl-life-consultations",
      note: "ok",
    });
  });

  it("detects test inquiries for conversion exclusion", () => {
    expect(
      looksLikeTestInquiry({
        email: "altus.approvalc.test.nov25@example.com",
        lastName: "ApprovalC-TEST",
      }),
    ).toBe(true);
    expect(
      looksLikeTestInquiry({ email: "real@rhp.example", lastName: "Garcia" }),
    ).toBe(false);
  });
});
