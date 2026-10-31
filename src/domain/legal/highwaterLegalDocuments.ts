/**
 * Highwater Capital legal document versions and draft body copy.
 *
 * DRAFT FOR LEGAL / COMPLIANCE REVIEW — not approved customer-facing policy.
 * Do not set HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved until counsel signs off.
 */

export const HIGHWATER_PRIVACY_POLICY_VERSION = "highwater-privacy-draft-v0.1";
export const HIGHWATER_TERMS_VERSION = "highwater-terms-draft-v0.1";
export const HIGHWATER_LEGAL_DRAFT_EFFECTIVE_LABEL = "Draft — not in effect";

export type HighwaterLegalDocumentKind = "privacy" | "terms";

export type HighwaterLegalSection = {
  heading: string;
  paragraphs: string[];
};

/** Structural draft only — no invented addresses, licenses, or SLAs. */
export const HIGHWATER_PRIVACY_DRAFT_SECTIONS: HighwaterLegalSection[] = [
  {
    heading: "Who we are",
    paragraphs: [
      "Highwater Capital provides independent financial education and optional advisor-matching experiences through digital assessments and related tools operated on the ALTUS platform.",
      "This draft does not identify a specific legal entity name, registered office, or regulatory registration. Those details must be supplied by counsel before publication.",
    ],
  },
  {
    heading: "Information we may collect",
    paragraphs: [
      "When you use the retirement assessment or related Highwater experiences, we may collect contact details you provide (such as name, email, phone, and state), assessment responses, appointment preferences you submit, technical logs needed to operate the service, and consent choices you make.",
      "We do not ask you to provide account numbers, Social Security numbers, or login credentials to third-party financial institutions through this assessment.",
    ],
  },
  {
    heading: "How we use information",
    paragraphs: [
      "We use information to deliver your educational summary, operate and secure the service, honor your consent choices, and—only if you opt in—consider advisor matching or marketing follow-up.",
      "Educational results are not individualized financial, tax, legal, or investment advice and do not create an advisor–client relationship.",
    ],
  },
  {
    heading: "Sharing",
    paragraphs: [
      "We do not automatically assign or sell your information to advisors. Sharing with participating professionals for matching occurs only when you provide optional matching consent and eligibility review allows it.",
      "Service providers that help operate the platform may process data under contractual obligations. Details of subprocessors must be finalized before this policy is approved.",
    ],
  },
  {
    heading: "Your choices and requests",
    paragraphs: [
      "You may request access, correction, deletion, or withdrawal of consent for future contact through the Highwater privacy request form when available.",
      "Submitting a request does not guarantee a specific response timeframe until operations and legal approve one. We will not promise a response window in this draft.",
    ],
  },
  {
    heading: "Retention",
    paragraphs: [
      "Retention periods will follow an approved retention schedule. Until that schedule is approved, this draft does not state a fixed retention period as a customer commitment.",
    ],
  },
  {
    heading: "Contact",
    paragraphs: [
      "Use only contact channels published through verified application configuration. Unverified email addresses are intentionally omitted from this draft.",
    ],
  },
];

export const HIGHWATER_TERMS_DRAFT_SECTIONS: HighwaterLegalSection[] = [
  {
    heading: "Agreement to these terms",
    paragraphs: [
      "These draft Terms of Use describe how visitors may use Highwater Capital public educational experiences. They are not final and are not a binding customer contract until approved by counsel and published.",
    ],
  },
  {
    heading: "Educational nature of the service",
    paragraphs: [
      "Highwater Capital content and assessments provide general educational information only. They are not offers of insurance or securities, not individualized advice, and not a substitute for a qualified professional who understands your full situation.",
    ],
  },
  {
    heading: "Accounts and acceptable use",
    paragraphs: [
      "You agree not to misuse the service, attempt unauthorized access, submit false information intentionally, or interfere with other users or platform security.",
    ],
  },
  {
    heading: "Appointment preferences",
    paragraphs: [
      "Any appointment preference you submit is a request only. It is not a confirmed booking and does not reserve a specific advisor, time, or meeting until separately confirmed through an approved scheduling process.",
    ],
  },
  {
    heading: "Disclaimers and limitation placeholders",
    paragraphs: [
      "Warranty disclaimers, limitation of liability, governing law, and dispute-resolution clauses are intentionally omitted from this draft until counsel provides approved language.",
    ],
  },
  {
    heading: "Changes",
    paragraphs: [
      "We may update these terms as the product and legal requirements evolve. Approved versions will show an effective date and version identifier.",
    ],
  },
];

export function legalDocumentMeta(kind: HighwaterLegalDocumentKind): {
  title: string;
  version: string;
  path: string;
} {
  if (kind === "privacy") {
    return {
      title: "Privacy Policy",
      version: HIGHWATER_PRIVACY_POLICY_VERSION,
      path: "/privacy-policy",
    };
  }
  return {
    title: "Terms of Use",
    version: HIGHWATER_TERMS_VERSION,
    path: "/terms",
  };
}
