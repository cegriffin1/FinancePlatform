/**
 * Versioned public consent copy — stamped on every lead for auditability.
 *
 * DRAFT FOR LEGAL/COMPLIANCE REVIEW — not legally approved language.
 */

/** @deprecated Prefer HIGHWATER_PUBLIC_CONSENT_VERSION for consumer retirement path. */
export const PUBLIC_CONSENT_VERSION_V1 = "altus-public-consent-v1";

/** @deprecated Legacy single-checkbox text retained for audit continuity. */
export const PUBLIC_CONSENT_TEXT_V1 =
  "I agree to be contacted by phone, email, or text about retirement planning options related to this assessment. Message/data rates may apply. I can opt out anytime. This is not an offer of insurance or securities.";

/**
 * v3 — single required acknowledgment (privacy/terms + processing for
 * assessment response / consultation / callback). Optional marketing remains off.
 */
export const HIGHWATER_PUBLIC_CONSENT_VERSION = "highwater-public-consent-v3";

/** Required — concise privacy/terms + processing acknowledgment. */
export const HIGHWATER_CONSENT_EDUCATION_TEXT =
  "I agree to the Privacy Policy and Terms of Use and authorize Highwater Capital to use my submitted information to process my assessment and respond to my requested consultation or callback.";

/** @deprecated v2.2 education copy retained for historical evidence parsing. */
export const HIGHWATER_CONSENT_EDUCATION_TEXT_V2_2 =
  "I understand that Highwater Capital provides independent financial education and optional advisor matching, and that this assessment and its results are educational information only — not individualized financial, tax, legal, or investment advice, and not an advisor–client relationship. Participation is voluntary.";
/**
 * Optional — phone contact for educational follow-up / callback handling.
 * Distinct from providing contact details solely to receive your summary.
 */
export const HIGHWATER_CONSENT_PHONE_TEXT =
  "Optional: I agree that Highwater Capital may contact me by phone about my assessment inquiry and related educational follow-up. I can opt out at any time.";

/** Optional — email follow-up (automated marketing email remains disabled until separately authorized). */
export const HIGHWATER_CONSENT_EMAIL_TEXT =
  "Optional: I agree that Highwater Capital may contact me by email about my assessment inquiry and related educational follow-up. I can unsubscribe at any time.";

/** Optional — SMS (automated SMS remains disabled until separately authorized). */
export const HIGHWATER_CONSENT_SMS_TEXT =
  "Optional: I agree that Highwater Capital may contact me by text message about my assessment inquiry. Message and data rates may apply. Reply STOP to opt out. Automated SMS campaigns remain disabled until separately authorized.";

/**
 * @deprecated Prefer HIGHWATER_CONSENT_PHONE_TEXT / EMAIL / SMS.
 * Kept for audit continuity of v2.1 captures.
 */
export const HIGHWATER_CONSENT_MARKETING_TEXT =
  "Optional: I agree that Highwater Capital may contact me by phone, email, or text for educational follow-up and related offerings beyond delivering my assessment summary. Message and data rates may apply. I can opt out at any time.";

/** Optional — share with eligible participating professionals. */
export const HIGHWATER_CONSENT_MATCHING_SHARE_TEXT =
  "Optional: I consent to Highwater Capital sharing my assessment responses and contact details with eligible participating financial professionals for advisor matching. I understand participating professionals may pay for platform participation or lead access, and that eligibility and suitability take precedence over paid participation. No advisor is assigned until eligibility is reviewed. This is not an offer of insurance or securities.";

/**
 * Interim privacy language — no unverified mailbox is advertised.
 * In-product path: /privacy/request
 */
export const HIGHWATER_CONSENT_PRIVACY_NOTE =
  "Privacy: You may request access, correction, deletion, or withdrawal of consent for future contact using the Highwater privacy request form (/privacy/request). A dedicated privacy email inbox is not configured. Submitting a request does not automatically delete records and does not promise a specific response timeframe. Withdrawal does not affect processing already completed based on prior consent.";

export type HighwaterConsentChoices = {
  educationAcknowledged: boolean;
  /** Aggregated optional outreach (phone/email/sms). */
  marketingOptIn: boolean;
  phoneOptIn?: boolean;
  emailOptIn?: boolean;
  smsOptIn?: boolean;
  matchingShareOptIn: boolean;
};

export type HighwaterConsentEvidence = {
  version: string;
  captured_at: string;
  source: "highwater_retirement_assessment_web";
  /** True only when language is still unpublished draft; false when founder-authorized live. */
  draft_for_legal_review: boolean;
  choices: HighwaterConsentChoices;
  language: {
    education: string;
    phone: string;
    email: string;
    sms: string;
    matching_share: string;
    privacy: string;
  };
  authorized_contact_channels: string[];
  session_id?: string | null;
  campaign_id?: string | null;
  organization_id?: string | null;
  lead_id?: string | null;
};

export function buildHighwaterConsentEvidence(input: {
  choices: HighwaterConsentChoices;
  capturedAt?: string;
  sessionId?: string | null;
  campaignId?: string | null;
  organizationId?: string | null;
  leadId?: string | null;
  draftForLegalReview?: boolean;
}): HighwaterConsentEvidence {
  const phoneOptIn = Boolean(
    input.choices.phoneOptIn ?? input.choices.marketingOptIn,
  );
  const emailOptIn = Boolean(
    input.choices.emailOptIn ?? input.choices.marketingOptIn,
  );
  const smsOptIn = Boolean(
    input.choices.smsOptIn ?? input.choices.marketingOptIn,
  );
  const marketingOptIn = phoneOptIn || emailOptIn || smsOptIn;
  const channels: string[] = ["assessment_summary"];
  if (phoneOptIn) channels.push("phone");
  if (emailOptIn) channels.push("email");
  if (smsOptIn) channels.push("sms");
  if (input.choices.matchingShareOptIn) channels.push("matching_share");

  return {
    version: HIGHWATER_PUBLIC_CONSENT_VERSION,
    captured_at: input.capturedAt ?? new Date().toISOString(),
    source: "highwater_retirement_assessment_web",
    draft_for_legal_review: input.draftForLegalReview ?? false,
    choices: {
      educationAcknowledged: Boolean(input.choices.educationAcknowledged),
      marketingOptIn,
      phoneOptIn,
      emailOptIn,
      smsOptIn,
      matchingShareOptIn: Boolean(input.choices.matchingShareOptIn),
    },
    language: {
      education: HIGHWATER_CONSENT_EDUCATION_TEXT,
      phone: HIGHWATER_CONSENT_PHONE_TEXT,
      email: HIGHWATER_CONSENT_EMAIL_TEXT,
      sms: HIGHWATER_CONSENT_SMS_TEXT,
      matching_share: HIGHWATER_CONSENT_MATCHING_SHARE_TEXT,
      privacy: HIGHWATER_CONSENT_PRIVACY_NOTE,
    },
    authorized_contact_channels: channels,
    session_id: input.sessionId ?? null,
    campaign_id: input.campaignId ?? null,
    organization_id: input.organizationId ?? null,
    lead_id: input.leadId ?? null,
  };
}

/** Compact durable stamp for lead_compliance_profiles.sharing_permissions_note (text). */
export function serializeConsentEvidenceForStorage(
  evidence:
    | HighwaterConsentEvidence
    | LifeInsuranceConsentEvidence
    | RetirementAnnuityConsentEvidence,
): string {
  return JSON.stringify(evidence);
}

export function parseConsentEvidenceFromStorage(
  raw: string | null | undefined,
): HighwaterConsentEvidence | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as HighwaterConsentEvidence;
    if (!parsed?.version || !parsed?.choices) return null;
    return parsed;
  } catch {
    return null;
  }
}

/** Human-readable rollup of presented language (for consent_text field in-memory). */
export function buildHighwaterConsentTextPresented(
  _choices: HighwaterConsentChoices,
): string {
  // Always include optional texts as "presented" for audit of what was shown
  return [
    HIGHWATER_CONSENT_EDUCATION_TEXT,
    HIGHWATER_CONSENT_PHONE_TEXT,
    HIGHWATER_CONSENT_EMAIL_TEXT,
    HIGHWATER_CONSENT_SMS_TEXT,
    HIGHWATER_CONSENT_MATCHING_SHARE_TEXT,
    HIGHWATER_CONSENT_PRIVACY_NOTE,
  ].join(" ");
}

/** @deprecated Use buildHighwaterConsentTextPresented / evidence helpers. */
export function buildHighwaterConsentEvidenceLegacy(): string {
  return buildHighwaterConsentTextPresented({
    educationAcknowledged: true,
    marketingOptIn: true,
    matchingShareOptIn: true,
  });
}

/** Active public consent identifiers used by the Highwater consumer journey. */
export const PUBLIC_CONSENT_VERSION = HIGHWATER_PUBLIC_CONSENT_VERSION;
export const PUBLIC_CONSENT_TEXT = buildHighwaterConsentTextPresented({
  educationAcknowledged: true,
  marketingOptIn: true,
  matchingShareOptIn: true,
});

/** @deprecated Renamed — kept for UI imports during transition. */
export const HIGHWATER_CONSENT_CONTACT_TEXT = HIGHWATER_CONSENT_MARKETING_TEXT;

export const ASSESSMENT_TEMPLATE_KEYS = {
  BUSINESS_GROWTH: "business-growth-assessment-v1",
  RETIREMENT: "retirement-opportunity-v1",
  FLORIDA_LIFE_INSURANCE: "florida-life-insurance-consultation-v1",
  FLORIDA_RETIREMENT_ANNUITY: "florida-retirement-annuity-consultation-v1",
} as const;

/**
 * Subscriber-org life insurance consultation consent (RHP launch).
 * Aligned to RHP Insurance LLC public Privacy Policy (2026-09-23) and
 * Terms (2026-09-24) SMS program: transactional follow-up only; SMS optional.
 * Still requires founder/counsel authorization before ALTUS_PUBLIC_CONSENT_APPROVED.
 */
export const LIFE_INSURANCE_CONSULTATION_CONSENT_VERSION =
  "life-insurance-consultation-consent-v1.1";

export const LIFE_INSURANCE_CONSENT_EDUCATION_TEXT =
  "I understand this form requests a life insurance consultation and that any discussion is educational information only — not a guarantee of coverage, not a binding quote, and not legal or tax advice. A licensed agent must review eligibility.";

/** Optional phone/email follow-up about this specific consultation request. */
export const LIFE_INSURANCE_CONSENT_CONTACT_TEXT =
  "I agree that the agency named on this page may contact me by phone or email about this Florida life insurance consultation request. This is optional and is not required to submit the request.";

/**
 * Optional transactional SMS — mirrors RHP published SMS program (not promotional ads).
 */
export const LIFE_INSURANCE_CONSENT_SMS_TEXT =
  "I agree to receive transactional text messages from the agency named on this page about this consultation request (for example responses, scheduling, and appointment reminders). Message frequency varies. Message and data rates may apply. Reply STOP to opt out, HELP for help. SMS consent is optional and is not a condition of submitting this request.";

export type LifeInsuranceConsentChoices = {
  educationAcknowledged: boolean;
  contactOptIn: boolean;
  smsOptIn: boolean;
  agencyName: string;
};

export type LifeInsuranceConsentEvidence = {
  version: string;
  captured_at: string;
  source: "rhp_florida_life_insurance_consultation_web";
  /**
   * false when founder product approval is recorded via
   * ALTUS_PUBLIC_CONSENT_APPROVED at capture time. Historical rows may still
   * show true — do not rewrite prior consent evidence.
   */
  draft_for_legal_review: boolean;
  choices: {
    educationAcknowledged: boolean;
    contactOptIn: boolean;
    smsOptIn: boolean;
  };
  agency_name: string;
  language: {
    education: string;
    contact: string;
    sms: string;
  };
  campaign_id?: string | null;
  organization_id?: string | null;
};

function isPublicConsentApprovedAtCapture(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const v = String(env.ALTUS_PUBLIC_CONSENT_APPROVED ?? "")
    .trim()
    .toLowerCase();
  return v === "true" || v === "1" || v === "yes";
}

export function lifeInsuranceContactTextForAgency(agencyName: string): string {
  const name = agencyName.trim() || "the agency named on this page";
  return LIFE_INSURANCE_CONSENT_CONTACT_TEXT.replace(
    "the agency named on this page",
    name,
  );
}

export function lifeInsuranceSmsTextForAgency(agencyName: string): string {
  const name = agencyName.trim() || "the agency named on this page";
  return LIFE_INSURANCE_CONSENT_SMS_TEXT.replace(
    "the agency named on this page",
    name,
  );
}

export function buildLifeInsuranceConsentEvidence(input: {
  choices: LifeInsuranceConsentChoices;
  capturedAt?: string;
  campaignId?: string | null;
  organizationId?: string | null;
  /** Override for tests; defaults to ALTUS_PUBLIC_CONSENT_APPROVED env. */
  founderConsentApproved?: boolean;
}): LifeInsuranceConsentEvidence {
  const agencyName = input.choices.agencyName.trim() || "Agency";
  const founderApproved =
    input.founderConsentApproved ?? isPublicConsentApprovedAtCapture();
  return {
    version: LIFE_INSURANCE_CONSULTATION_CONSENT_VERSION,
    captured_at: input.capturedAt ?? new Date().toISOString(),
    source: "rhp_florida_life_insurance_consultation_web",
    draft_for_legal_review: !founderApproved,
    choices: {
      educationAcknowledged: Boolean(input.choices.educationAcknowledged),
      contactOptIn: Boolean(input.choices.contactOptIn),
      smsOptIn: Boolean(input.choices.smsOptIn),
    },
    agency_name: agencyName,
    language: {
      education: LIFE_INSURANCE_CONSENT_EDUCATION_TEXT,
      contact: lifeInsuranceContactTextForAgency(agencyName),
      sms: lifeInsuranceSmsTextForAgency(agencyName),
    },
    campaign_id: input.campaignId ?? null,
    organization_id: input.organizationId ?? null,
  };
}

export function buildLifeInsuranceConsentTextPresented(
  choices: LifeInsuranceConsentChoices,
): string {
  const parts = [
    LIFE_INSURANCE_CONSENT_EDUCATION_TEXT,
    lifeInsuranceContactTextForAgency(choices.agencyName),
  ];
  if (choices.smsOptIn) {
    parts.push(lifeInsuranceSmsTextForAgency(choices.agencyName));
  }
  return parts.join(" ");
}

/**
 * Subscriber-org retirement & annuity consultation consent (RHP).
 * Fixed / fixed indexed annuity education only — not securities advice.
 * Requires separate founder authorization (ALTUS_PUBLIC_RETIREMENT_CONSENT_APPROVED).
 * Life Approval C does NOT authorize this consent path.
 */
export const RETIREMENT_ANNUITY_CONSULTATION_CONSENT_VERSION =
  "retirement-annuity-consultation-consent-v1.0";

export const RETIREMENT_ANNUITY_CONSENT_EDUCATION_TEXT =
  "I understand this form requests a retirement and annuity consultation and that any discussion is educational information about insurance products only — not investment advice, not a securities recommendation, not tax or legal advice, and not a guarantee of income, returns, or product suitability. A licensed insurance professional must review my situation. Annuities may involve surrender charges, limited liquidity, fees, and insurer claims-paying ability risk.";

/** Optional phone/email follow-up about this specific consultation request. */
export const RETIREMENT_ANNUITY_CONSENT_CONTACT_TEXT =
  "I agree that the agency named on this page may contact me by phone or email about this Florida retirement and annuity consultation request. This is optional and is not required to submit the request.";

/**
 * Optional transactional SMS — not promotional advertising.
 */
export const RETIREMENT_ANNUITY_CONSENT_SMS_TEXT =
  "I agree to receive transactional text messages from the agency named on this page about this consultation request (for example responses, scheduling, and appointment reminders). Message frequency varies. Message and data rates may apply. Reply STOP to opt out, HELP for help. SMS consent is optional and is not a condition of submitting this request.";

export type RetirementAnnuityConsentChoices = {
  educationAcknowledged: boolean;
  contactOptIn: boolean;
  smsOptIn: boolean;
  agencyName: string;
};

export type RetirementAnnuityConsentEvidence = {
  version: string;
  captured_at: string;
  source: "rhp_florida_retirement_annuity_consultation_web";
  /**
   * false when founder product approval is recorded via
   * ALTUS_PUBLIC_RETIREMENT_CONSENT_APPROVED at capture time.
   */
  draft_for_legal_review: boolean;
  choices: {
    educationAcknowledged: boolean;
    contactOptIn: boolean;
    smsOptIn: boolean;
  };
  agency_name: string;
  language: {
    education: string;
    contact: string;
    sms: string;
  };
  campaign_id?: string | null;
  organization_id?: string | null;
};

function isRetirementConsentApprovedAtCapture(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  const v = String(env.ALTUS_PUBLIC_RETIREMENT_CONSENT_APPROVED ?? "")
    .trim()
    .toLowerCase();
  return v === "true" || v === "1" || v === "yes";
}

export function retirementAnnuityContactTextForAgency(agencyName: string): string {
  const name = agencyName.trim() || "the agency named on this page";
  return RETIREMENT_ANNUITY_CONSENT_CONTACT_TEXT.replace(
    "the agency named on this page",
    name,
  );
}

export function retirementAnnuitySmsTextForAgency(agencyName: string): string {
  const name = agencyName.trim() || "the agency named on this page";
  return RETIREMENT_ANNUITY_CONSENT_SMS_TEXT.replace(
    "the agency named on this page",
    name,
  );
}

export function buildRetirementAnnuityConsentEvidence(input: {
  choices: RetirementAnnuityConsentChoices;
  capturedAt?: string;
  campaignId?: string | null;
  organizationId?: string | null;
  founderConsentApproved?: boolean;
}): RetirementAnnuityConsentEvidence {
  const agencyName = input.choices.agencyName.trim() || "Agency";
  const founderApproved =
    input.founderConsentApproved ?? isRetirementConsentApprovedAtCapture();
  return {
    version: RETIREMENT_ANNUITY_CONSULTATION_CONSENT_VERSION,
    captured_at: input.capturedAt ?? new Date().toISOString(),
    source: "rhp_florida_retirement_annuity_consultation_web",
    draft_for_legal_review: !founderApproved,
    choices: {
      educationAcknowledged: Boolean(input.choices.educationAcknowledged),
      contactOptIn: Boolean(input.choices.contactOptIn),
      smsOptIn: Boolean(input.choices.smsOptIn),
    },
    agency_name: agencyName,
    language: {
      education: RETIREMENT_ANNUITY_CONSENT_EDUCATION_TEXT,
      contact: retirementAnnuityContactTextForAgency(agencyName),
      sms: retirementAnnuitySmsTextForAgency(agencyName),
    },
    campaign_id: input.campaignId ?? null,
    organization_id: input.organizationId ?? null,
  };
}

export function buildRetirementAnnuityConsentTextPresented(
  choices: RetirementAnnuityConsentChoices,
): string {
  const parts = [
    RETIREMENT_ANNUITY_CONSENT_EDUCATION_TEXT,
    retirementAnnuityContactTextForAgency(choices.agencyName),
  ];
  if (choices.smsOptIn) {
    parts.push(retirementAnnuitySmsTextForAgency(choices.agencyName));
  }
  return parts.join(" ");
}
