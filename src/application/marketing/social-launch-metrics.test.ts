import { describe, expect, it } from "vitest";
import {
  computeSocialLaunchMetrics,
  isTestLeadRow,
} from "@/application/marketing/socialLaunchMetrics";

describe("socialLaunchMetrics", () => {
  it("excludes test inquiries and attributes platforms", () => {
    const metrics = computeSocialLaunchMetrics({
      landingVisitors: 100,
      advertisingSpendUsd: 0,
      leads: [
        {
          id: "1",
          score: 80,
          created_at: "2026-11-25T12:00:00Z",
          attribution: { utm_source: "facebook" },
          crm_pipeline_stage: "NEW",
        },
        {
          id: "2",
          score: 40,
          created_at: "2026-11-25T13:00:00Z",
          attribution: { utm_source: "instagram" },
        },
        {
          id: "3",
          score: 90,
          created_at: "2026-11-25T14:00:00Z",
          email: "altus.approvalc.test.nov25@example.com",
          last_name: "ApprovalC-TEST",
          compliance: { test_inquiry: true, exclude_from_conversion_reporting: true },
          attribution: { utm_source: "facebook" },
        },
      ],
      appointments: [
        { id: "a1", lead_id: "1", status: "requested", created_at: "2026-11-25T12:30:00Z" },
        { id: "a2", lead_id: "3", status: "cancelled", created_at: "2026-11-25T14:30:00Z" },
      ],
    });

    expect(isTestLeadRow({ id: "3", compliance: { test_inquiry: true } })).toBe(
      true,
    );
    expect(metrics.test_records_excluded).toBe(1);
    expect(metrics.leads_received).toBe(2);
    expect(metrics.qualified_leads).toBe(1);
    expect(metrics.appointments_booked).toBe(1);
    expect(metrics.advertising_spend_usd).toBe(0);
    expect(metrics.visitor_to_lead_rate).toBe(0.02);
    expect(metrics.lead_to_appointment_rate).toBe(0.5);
    const fb = metrics.by_platform.find((p) => p.platform === "facebook");
    const ig = metrics.by_platform.find((p) => p.platform === "instagram");
    expect(fb?.leads).toBe(1);
    expect(fb?.appointments).toBe(1);
    expect(ig?.leads).toBe(1);
  });

  it("attributes Google Ads and organic channels", () => {
    const metrics = computeSocialLaunchMetrics({
      leads: [
        {
          id: "g1",
          score: 70,
          created_at: "2026-11-25T15:00:00Z",
          attribution: {
            utm_source: "google",
            utm_medium: "cpc",
            channel: "google_ads",
            gclid: "GCLID",
          },
        },
        {
          id: "g2",
          score: 50,
          created_at: "2026-11-25T16:00:00Z",
          attribution: {
            utm_source: "google",
            utm_medium: "organic",
            channel: "google_organic",
          },
        },
      ],
      appointments: [],
    });
    expect(
      metrics.by_platform.find((p) => p.platform === "google_ads")?.leads,
    ).toBe(1);
    expect(
      metrics.by_platform.find((p) => p.platform === "google_organic")?.leads,
    ).toBe(1);
  });
});
