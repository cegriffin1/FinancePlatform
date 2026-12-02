import type { AgentEmailEventType } from "./agentEmailConfig";
import { AGENT_EMAIL_SUBJECTS, secureLeadUrl } from "./agentEmailConfig";

export type AgentEmailTemplateInput = {
  eventType: AgentEmailEventType;
  leadId: string;
  campaignName: string;
  submittedAtIso: string;
  appointmentStatus: string;
  appointmentAtIso?: string | null;
  timeZone?: string | null;
  assignedAgentName?: string | null;
  isTest?: boolean;
};

function formatWhen(iso?: string | null, timeZone?: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-US", {
      dateStyle: "full",
      timeStyle: "short",
      hour12: true,
      timeZone: timeZone || "America/New_York",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function eventHeadline(eventType: AgentEmailEventType): string {
  switch (eventType) {
    case "new_lead":
      return "A new genuine retirement lead is ready in ALTUS.";
    case "appointment_confirmed":
      return "A retirement consultation has been confirmed.";
    case "callback_requested":
      return "A retirement prospect requested a callback.";
    case "lead_assigned":
      return "A retirement lead was assigned to you.";
    case "appointment_rescheduled":
      return "A retirement consultation was rescheduled.";
    case "appointment_cancelled":
      return "A retirement consultation was cancelled.";
    case "appointment_reminder_24h":
      return "Reminder: consultation starts in about 24 hours.";
    case "appointment_reminder_1h":
      return "Reminder: consultation starts in about one hour.";
    case "delivery_test":
      return "This is a labeled delivery test — not a genuine lead.";
    default:
      return "Highwater retirement update.";
  }
}

export function buildAgentEmailContent(input: AgentEmailTemplateInput): {
  subject: string;
  html: string;
  text: string;
} {
  const baseSubject = AGENT_EMAIL_SUBJECTS[input.eventType];
  const subject =
    input.isTest && !baseSubject.startsWith("[TEST]")
      ? `[TEST] ${baseSubject}`
      : baseSubject;
  const cta = secureLeadUrl(input.leadId);
  const whenSubmitted = formatWhen(input.submittedAtIso, input.timeZone);
  const whenAppt = formatWhen(input.appointmentAtIso, input.timeZone);
  const tz = input.timeZone || "America/New_York";
  const agent = input.assignedAgentName?.trim() || "Unassigned";
  const headline = eventHeadline(input.eventType);
  const testBanner = input.isTest
    ? `<tr><td style="padding:12px 24px;background:#967132;color:#f7f4ee;font:600 13px/1.4 Inter,Arial,sans-serif;">LABELED TEST NOTIFICATION — not a genuine conversion</td></tr>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/></head>
<body style="margin:0;padding:0;background:#f7f4ee;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f4ee;padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #d9cbaf;border-radius:18px;overflow:hidden;">
        <tr><td style="background:#0b1626;padding:20px 24px;">
          <div style="font:700 18px/1.2 Georgia,'Playfair Display',serif;color:#f7f4ee;">Highwater Capital</div>
          <div style="margin-top:4px;font:500 12px/1.4 Inter,Arial,sans-serif;color:#e2c487;letter-spacing:0.08em;text-transform:uppercase;">ALTUS CRM notice</div>
        </td></tr>
        ${testBanner}
        <tr><td style="padding:24px;">
          <p style="margin:0 0 12px;font:600 18px/1.35 Georgia,'Playfair Display',serif;color:#0b1626;">${headline}</p>
          <p style="margin:0 0 16px;font:400 14px/1.55 Inter,Arial,sans-serif;color:#635f58;">Customer contact details and assessment answers stay inside the authenticated CRM.</p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #d9cbaf;border-radius:12px;background:#f7f4ee;">
            <tr><td style="padding:14px 16px;font:400 13px/1.55 Inter,Arial,sans-serif;color:#0b1626;">
              <div><strong>Internal lead reference:</strong> ${input.leadId}</div>
              <div style="margin-top:6px;"><strong>Campaign:</strong> ${input.campaignName}</div>
              <div style="margin-top:6px;"><strong>Submitted:</strong> ${whenSubmitted} (${tz})</div>
              <div style="margin-top:6px;"><strong>Appointment status:</strong> ${input.appointmentStatus}</div>
              <div style="margin-top:6px;"><strong>Appointment:</strong> ${whenAppt} (${tz})</div>
              <div style="margin-top:6px;"><strong>Assigned agent:</strong> ${agent}</div>
            </td></tr>
          </table>
          <div style="margin-top:22px;">
            <a href="${cta}" style="display:inline-block;background:#0b1626;color:#f7f4ee;text-decoration:none;font:600 14px/1 Inter,Arial,sans-serif;padding:14px 18px;border-radius:10px;">View Lead in ALTUS</a>
          </div>
          <p style="margin:18px 0 0;font:400 12px/1.5 Inter,Arial,sans-serif;color:#635f58;">Sign in required. Access is limited to your authorized Highwater Retirement Opportunity campaign.</p>
        </td></tr>
        <tr><td style="padding:14px 24px;background:#17283e;font:400 11px/1.4 Inter,Arial,sans-serif;color:#e2c487;">
          Highwater Capital | ALTUS · notifications@highwaterctl.com
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    input.isTest ? "LABELED TEST NOTIFICATION — not a genuine conversion" : null,
    headline,
    "",
    `Internal lead reference: ${input.leadId}`,
    `Campaign: ${input.campaignName}`,
    `Submitted: ${whenSubmitted} (${tz})`,
    `Appointment status: ${input.appointmentStatus}`,
    `Appointment: ${whenAppt} (${tz})`,
    `Assigned agent: ${agent}`,
    "",
    `View Lead in ALTUS (sign-in required): ${cta}`,
    "",
    "Customer contact details and assessment answers remain inside the authenticated CRM.",
    "Highwater Capital | ALTUS",
  ]
    .filter((line) => line !== null)
    .join("\n");

  return { subject, html, text };
}
