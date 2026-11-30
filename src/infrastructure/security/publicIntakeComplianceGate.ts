/**
 * Explicit blocking controls for public consumer intake activation.
 * These gates do not open HIGHWATER_PUBLIC_LAUNCH — they only refuse
 * activation paths when compliance prerequisites are missing.
 */

import { isHighwaterLegalDocumentsApproved } from "@/lib/highwaterLegalConfig";
import { isPublicConsumerLaunchOpen } from "@/lib/launchGate";
import { isLifeInsuranceTemplateKey } from "@/application/life-insurance/assessmentDefinition";
import { isRetirementAnnuityTemplateKey } from "@/application/retirement/annuityConsultationDefinition";

export const COMPLIANCE_BLOCKED_CODE = "COMPLIANCE_BLOCKED" as const;

export type ComplianceBlock = {
  code: typeof COMPLIANCE_BLOCKED_CODE;
  reason: string;
  control:
    | "florida_licensing"
    | "florida_appointments"
    | "florida_annuity_authority"
    | "florida_annuity_appointments"
    | "florida_annuity_training"
    | "advertising"
    | "draft_consent"
    | "privacy_notice";
};

function envFlagTrue(name: string): boolean {
  const v = String(process.env[name] ?? "")
    .trim()
    .toLowerCase();
  return v === "true" || v === "1" || v === "yes";
}

/** Florida life insurance producer licensing verified for live intake. */
export function isFloridaLifeLicenseVerified(): boolean {
  return envFlagTrue("ALTUS_FL_LIFE_LICENSE_VERIFIED");
}

/** Carrier/agency appointments verified for live FL life consultations. */
export function isFloridaLifeAppointmentsVerified(): boolean {
  return envFlagTrue("ALTUS_FL_LIFE_APPOINTMENTS_VERIFIED");
}

/** Counsel has approved live consent language (not draft_for_legal_review). */
export function isPublicConsentLanguageApproved(): boolean {
  return (
    envFlagTrue("ALTUS_PUBLIC_CONSENT_APPROVED") ||
    isHighwaterLegalDocumentsApproved()
  );
}

/** Live advertising publish still requires separate founder flags. */
export function isLiveAdvertisingAuthorized(): boolean {
  return (
    envFlagTrue("ALLOW_LIVE_AD_PUBLISH") &&
    envFlagTrue("FOUNDER_LIVE_AD_APPROVAL")
  );
}

/** Fixed annuity authority / appointments verified for FL retirement consultations. */
export function isFloridaAnnuityAuthorityVerified(): boolean {
  return envFlagTrue("ALTUS_FL_ANNUITY_AUTHORITY_VERIFIED");
}

export function isFloridaAnnuityAppointmentsVerified(): boolean {
  return envFlagTrue("ALTUS_FL_ANNUITY_APPOINTMENTS_VERIFIED");
}

export function isFloridaAnnuityTrainingVerified(): boolean {
  return envFlagTrue("ALTUS_FL_ANNUITY_TRAINING_VERIFIED");
}

/** RHP retirement/annuity consent approved separately from life Approval C. */
export function isRetirementAnnuityConsentApproved(): boolean {
  return envFlagTrue("ALTUS_PUBLIC_RETIREMENT_CONSENT_APPROVED");
}

/**
 * Evaluate compliance blocks for a public lead/campaign path.
 * When launch is closed, returns [] (kill switch already blocks anonymous intake).
 * When launch is open, missing controls become hard blocks.
 *
 * Life-insurance consultation campaigns (e.g. RHP) use tenant Privacy/Terms URLs
 * and are authorized via ALTUS_PUBLIC_CONSENT_APPROVED (founder product approval).
 *
 * RHP retirement/annuity campaigns use separate flags — life Approval C does NOT
 * authorize annuity intake.
 *
 * HIGHWATER_LEGAL_DOCUMENTS_STATUS remains the Highwater Capital counsel gate for
 * Highwater-owned retirement/public surfaces — do not set it to imply counsel
 * review that has not occurred.
 */
export function evaluatePublicIntakeCompliance(input: {
  templateKey?: string | null;
  /** When true, check advertising controls (ad publish paths). */
  advertisingPath?: boolean;
}): ComplianceBlock[] {
  if (!isPublicConsumerLaunchOpen()) {
    return [];
  }

  const blocks: ComplianceBlock[] = [];
  const life = isLifeInsuranceTemplateKey(input.templateKey ?? null);
  const retirementAnnuity = isRetirementAnnuityTemplateKey(
    input.templateKey ?? null,
  );

  if (life) {
    if (!envFlagTrue("ALTUS_PUBLIC_CONSENT_APPROVED")) {
      blocks.push({
        code: COMPLIANCE_BLOCKED_CODE,
        reason:
          "Life consultation consent remains draft until ALTUS_PUBLIC_CONSENT_APPROVED=true (tenant Privacy/Terms; not Highwater counsel docs).",
        control: "draft_consent",
      });
    }
    if (!isFloridaLifeLicenseVerified()) {
      blocks.push({
        code: COMPLIANCE_BLOCKED_CODE,
        reason:
          "Florida life insurance licensing is not verified (ALTUS_FL_LIFE_LICENSE_VERIFIED).",
        control: "florida_licensing",
      });
    }
    if (!isFloridaLifeAppointmentsVerified()) {
      blocks.push({
        code: COMPLIANCE_BLOCKED_CODE,
        reason:
          "Florida life insurance appointments are not verified (ALTUS_FL_LIFE_APPOINTMENTS_VERIFIED).",
        control: "florida_appointments",
      });
    }
  } else if (retirementAnnuity) {
    if (!isRetirementAnnuityConsentApproved()) {
      blocks.push({
        code: COMPLIANCE_BLOCKED_CODE,
        reason:
          "Retirement/annuity consultation consent remains draft until ALTUS_PUBLIC_RETIREMENT_CONSENT_APPROVED=true. Life Approval C does not authorize this campaign.",
        control: "draft_consent",
      });
    }
    if (!isFloridaAnnuityAuthorityVerified()) {
      blocks.push({
        code: COMPLIANCE_BLOCKED_CODE,
        reason:
          "Florida fixed annuity authority is not verified (ALTUS_FL_ANNUITY_AUTHORITY_VERIFIED).",
        control: "florida_annuity_authority",
      });
    }
    if (!isFloridaAnnuityAppointmentsVerified()) {
      blocks.push({
        code: COMPLIANCE_BLOCKED_CODE,
        reason:
          "Florida annuity appointments are not verified (ALTUS_FL_ANNUITY_APPOINTMENTS_VERIFIED).",
        control: "florida_annuity_appointments",
      });
    }
    if (!isFloridaAnnuityTrainingVerified()) {
      blocks.push({
        code: COMPLIANCE_BLOCKED_CODE,
        reason:
          "Applicable annuity training is not verified (ALTUS_FL_ANNUITY_TRAINING_VERIFIED).",
        control: "florida_annuity_training",
      });
    }
  } else {
    if (!isHighwaterLegalDocumentsApproved()) {
      blocks.push({
        code: COMPLIANCE_BLOCKED_CODE,
        reason:
          "Privacy Policy / Terms are not counsel-approved (HIGHWATER_LEGAL_DOCUMENTS_STATUS).",
        control: "privacy_notice",
      });
    }
    if (!isPublicConsentLanguageApproved()) {
      blocks.push({
        code: COMPLIANCE_BLOCKED_CODE,
        reason:
          "Public consent language remains draft until ALTUS_PUBLIC_CONSENT_APPROVED or legal documents are approved.",
        control: "draft_consent",
      });
    }
  }

  if (input.advertisingPath && !isLiveAdvertisingAuthorized()) {
    blocks.push({
      code: COMPLIANCE_BLOCKED_CODE,
      reason:
        "Live advertising is not authorized (ALLOW_LIVE_AD_PUBLISH + FOUNDER_LIVE_AD_APPROVAL).",
      control: "advertising",
    });
  }

  return blocks;
}

/** First blocking reason for API responses, or null if clear. */
export function firstComplianceBlock(
  input: Parameters<typeof evaluatePublicIntakeCompliance>[0],
): ComplianceBlock | null {
  return evaluatePublicIntakeCompliance(input)[0] ?? null;
}
