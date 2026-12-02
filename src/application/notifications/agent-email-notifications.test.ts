import { describe, expect, it } from "vitest";
import {
  AGENT_EMAIL_EVENT_PRIORITY,
  AGENT_EMAIL_SUBJECTS,
  agentEmailNotificationsEnabled,
  secureLeadUrl,
} from "./agentEmailConfig";
import { buildAgentEmailContent } from "./agentEmailTemplates";

describe("agent email notifications", () => {
  it("uses Highwater-branded subjects", () => {
    expect(AGENT_EMAIL_SUBJECTS.new_lead).toContain("New Retirement Lead");
    expect(AGENT_EMAIL_SUBJECTS.appointment_confirmed).toContain(
      "Consultation Scheduled",
    );
    expect(AGENT_EMAIL_SUBJECTS.callback_requested).toContain("Callback");
  });

  it("coalesces appointment_confirmed above new_lead", () => {
    expect(AGENT_EMAIL_EVENT_PRIORITY.appointment_confirmed).toBeGreaterThan(
      AGENT_EMAIL_EVENT_PRIORITY.new_lead,
    );
    expect(AGENT_EMAIL_EVENT_PRIORITY.callback_requested).toBeGreaterThan(
      AGENT_EMAIL_EVENT_PRIORITY.new_lead,
    );
  });

  it("builds HTML/text without customer PII fields", () => {
    const content = buildAgentEmailContent({
      eventType: "new_lead",
      leadId: "lead-123",
      campaignName: "Direct Retirement Assessment",
      submittedAtIso: "2026-12-02T15:00:00.000Z",
      appointmentStatus: "none",
      assignedAgentName: "Alex",
    });
    expect(content.subject).toBe("New Retirement Lead | Highwater Capital");
    expect(content.html).toContain("lead-123");
    expect(content.html).toContain("View Lead in ALTUS");
    expect(content.html).not.toMatch(/@gmail\.com/);
    expect(content.text).toContain(secureLeadUrl("lead-123"));
  });

  it("labels test notifications clearly", () => {
    const content = buildAgentEmailContent({
      eventType: "delivery_test",
      leadId: "test-lead",
      campaignName: "Direct Retirement Assessment",
      submittedAtIso: new Date().toISOString(),
      appointmentStatus: "test_only",
      isTest: true,
    });
    expect(content.subject.startsWith("[TEST]")).toBe(true);
    expect(content.text).toContain("LABELED TEST NOTIFICATION");
  });

  it("defaults live sends to disabled", () => {
    expect(agentEmailNotificationsEnabled({})).toBe(false);
    expect(
      agentEmailNotificationsEnabled({
        AGENT_EMAIL_NOTIFICATIONS_ENABLED: "true",
      }),
    ).toBe(true);
  });

  it("sanitizes quoted/newline Resend API keys", async () => {
    const { resendApiKey } = await import("./agentEmailConfig");
    expect(resendApiKey({ RESEND_API_KEY: '"re_test_key"' })).toBe("re_test_key");
    expect(resendApiKey({ RESEND_API_KEY: "re_test_key\n" })).toBe("re_test_key");
  });
});
