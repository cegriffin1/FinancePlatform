/**
 * Highwater Capital published legal document versions and body copy.
 *
 * Status meanings (env HIGHWATER_LEGAL_DOCUMENTS_STATUS):
 * - draft — not published for customers
 * - published — founder-authorized publication of accurate disclosures
 * - approved — reserved for genuine counsel approval only (do not fabricate)
 */

export const HIGHWATER_PRIVACY_POLICY_VERSION = "highwater-privacy-v1.0";
export const HIGHWATER_TERMS_VERSION = "highwater-terms-v1.0";
export const HIGHWATER_LEGAL_DRAFT_EFFECTIVE_LABEL = "Draft — not in effect";
export const HIGHWATER_LEGAL_PUBLISHED_LABEL = "Published — founder authorized";

export type HighwaterLegalDocumentKind = "privacy" | "terms";

export type HighwaterLegalSection = {
  heading: string;
  paragraphs: string[];
};

export const HIGHWATER_PRIVACY_DRAFT_SECTIONS: HighwaterLegalSection[] = [
  {
    heading: "Who we are",
    paragraphs: [
      "Highwater Capital is an independent educational and marketing business that operates retirement education experiences and optional advisor-matching introductions. Customer-facing experiences run on the ALTUS platform.",
      "Highwater Capital is not a licensed insurance agency or registered investment adviser unless separately and explicitly stated with verified credentials. Educational content is not individualized financial, tax, legal, investment, or insurance advice.",
    ],
  },
  {
    heading: "Information we collect",
    paragraphs: [
      "Through the retirement assessment and related Highwater experiences, we may collect: contact details you submit (such as name, email, phone, and state); assessment responses and retirement objectives; approximate asset or income ranges you choose; appointment or callback preferences; technical logs needed to operate and secure the service (such as IP address, device/browser metadata, and timestamps); marketing attribution parameters (such as UTM fields and advertising click identifiers retained in our CRM); and consent choices you make.",
      "We do not collect Social Security numbers, bank account numbers, retirement account login credentials, or similar highly sensitive identifiers through this assessment.",
    ],
  },
  {
    heading: "How we use information",
    paragraphs: [
      "We use information to deliver your educational summary, operate and secure the service, prevent abuse, honor your consent choices, store and manage leads inside ALTUS, notify authorized Highwater/ALTUS operators of new inquiries, and—only if you opt in—send educational follow-up or consider advisor matching introductions.",
      "Internal Opportunity Score and similar scores are marketing qualification tools. They are not financial suitability determinations and are not used to approve or deny regulated products.",
    ],
  },
  {
    heading: "Where information is stored and who processes it",
    paragraphs: [
      "Lead and assessment records for Highwater experiences are stored in ALTUS systems. Highwater leads are not sold or automatically distributed to external agencies. External distribution requires separate explicit founder authorization.",
      "Service providers that help operate the platform may process data under contractual obligations. Depending on configuration, these may include hosting and application infrastructure (such as Vercel), database and authentication services (such as Supabase), bot-protection providers (such as Cloudflare Turnstile), and optional analytics providers when enabled. Operator alert channels (such as Discord webhooks) may receive limited operational notifications.",
    ],
  },
  {
    heading: "Cookies and analytics",
    paragraphs: [
      "We may use essential cookies or similar technologies required to operate the website and assessment. If analytics tools such as Google Analytics or Google Tag Manager are enabled, they are configured with consent defaults denied until permitted by product controls, and we do not intentionally send sensitive assessment answers, email addresses, phone numbers, or advertising click identifiers to advertising platforms through those tools.",
      "First-party marketing attribution may still be stored in ALTUS for CRM reporting.",
    ],
  },
  {
    heading: "Sharing",
    paragraphs: [
      "We do not automatically assign or sell your information to advisors. Sharing with participating professionals for matching occurs only when you provide optional matching consent and eligibility review allows it.",
      "We may disclose information if required by law, to protect rights and security, or to service providers solely to operate the platform as described above.",
    ],
  },
  {
    heading: "Retention",
    paragraphs: [
      "We retain lead, assessment, consent, and operational records for as long as needed to operate the business, respond to your requests, maintain security and audit trails, and comply with legal obligations. You may request deletion; some records may be retained where required for security, fraud prevention, legal compliance, or dispute resolution.",
    ],
  },
  {
    heading: "Your choices and privacy requests",
    paragraphs: [
      "You may request access, correction, deletion, or withdrawal of consent for future contact using the Highwater privacy request form at /privacy/request.",
      "Submitting a request does not automatically delete all records and does not guarantee a specific response timeframe. We will review requests in good faith. Withdrawal of consent does not affect processing already completed based on prior consent.",
    ],
  },
  {
    heading: "Consumer privacy rights",
    paragraphs: [
      "Depending on your location, you may have rights to know, access, correct, delete, or limit certain uses of personal information, and to appeal denied requests where applicable law provides that right. Use /privacy/request to exercise these rights. We will not discriminate against you for exercising privacy rights available under applicable law.",
    ],
  },
  {
    heading: "Contact",
    paragraphs: [
      "For privacy requests, use /privacy/request. For general Highwater inquiries, use the Contact page published on the Highwater website. Do not send Social Security numbers, account credentials, or other highly sensitive identifiers through assessment or contact forms.",
    ],
  },
];

export const HIGHWATER_TERMS_DRAFT_SECTIONS: HighwaterLegalSection[] = [
  {
    heading: "Agreement to these terms",
    paragraphs: [
      "These Terms of Use describe how visitors may use Highwater Capital public educational experiences operated on the ALTUS platform. By using these experiences, you agree to these terms and to our Privacy Policy.",
    ],
  },
  {
    heading: "Educational nature of the service",
    paragraphs: [
      "Highwater Capital provides independent educational information and optional introductions. Content and assessments are not offers of insurance or securities, not individualized advice, and not a substitute for a qualified professional who understands your full situation.",
      "Highwater Capital does not represent itself as a licensed insurance agency or registered investment adviser through these educational experiences unless separately and explicitly verified credentials are published.",
    ],
  },
  {
    heading: "Assessments, scores, and requests",
    paragraphs: [
      "Assessment participation is voluntary. Internal scores such as Opportunity Score are marketing qualification indicators only and are not suitability or underwriting decisions.",
      "A consultation request, callback request, or appointment preference is a request only. It is not a confirmed booking and does not guarantee that a specific professional will contact you at a specific time unless separately confirmed.",
    ],
  },
  {
    heading: "Accounts and acceptable use",
    paragraphs: [
      "You agree not to misuse the service, attempt unauthorized access, submit false information intentionally, scrape the service abusively, or interfere with other users or platform security.",
    ],
  },
  {
    heading: "Lead handling",
    paragraphs: [
      "Information submitted through Highwater educational experiences is managed inside ALTUS. External agency distribution is disabled by default and occurs only if you later provide applicable consent and Highwater separately authorizes that activity.",
    ],
  },
  {
    heading: "Disclaimers",
    paragraphs: [
      "Educational content is provided as-is for informational purposes. To the fullest extent permitted by law, Highwater Capital and ALTUS operators disclaim warranties not expressly stated and limit liability for indirect, incidental, or consequential damages arising from use of the educational experiences.",
    ],
  },
  {
    heading: "Changes",
    paragraphs: [
      "We may update these terms as the product and legal requirements evolve. The version identifier on this page shows the current published version.",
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
