# Production legal & consent text extract — 2026-11-30

**Status:** DRAFT FOR COUNSEL — not approved. Do not set `HIGHWATER_LEGAL_DOCUMENTS_STATUS=approved` until genuine counsel sign-off.

Source of truth in deployed code (`8471462` / subsequent security patch).

## Privacy Policy

- Version: `highwater-privacy-draft-v0.1`
- Path: `/privacy-policy`
- Label: `Draft — not in effect`
- Sections (verbatim from `src/domain/legal/highwaterLegalDocuments.ts`):

### Who we are
Highwater Capital provides independent financial education and optional advisor-matching experiences through digital assessments and related tools operated on the ALTUS platform.

This draft does not identify a specific legal entity name, registered office, or regulatory registration. Those details must be supplied by counsel before publication.

### Information we may collect
When you use the retirement assessment or related Highwater experiences, we may collect contact details you provide (such as name, email, phone, and state), assessment responses, appointment preferences you submit, technical logs needed to operate the service, and consent choices you make.

We do not ask you to provide account numbers, Social Security numbers, or login credentials to third-party financial institutions through this assessment.

### How we use information
We use information to deliver your educational summary, operate and secure the service, honor your consent choices, and—only if you opt in—consider advisor matching or marketing follow-up.

Educational results are not individualized financial, tax, legal, or investment advice and do not create an advisor–client relationship.

### Sharing
We do not automatically assign or sell your information to advisors. Sharing with participating professionals for matching occurs only when you provide optional matching consent and eligibility review allows it.

Service providers that help operate the platform may process data under contractual obligations. Details of subprocessors must be finalized before this policy is approved.

### Your choices and requests
You may request access, correction, deletion, or withdrawal of consent for future contact through the Highwater privacy request form when available.

Submitting a request does not guarantee a specific response timeframe until operations and legal approve one. We will not promise a response window in this draft.

### Retention
Retention periods will follow an approved retention schedule. Until that schedule is approved, this draft does not state a fixed retention period as a customer commitment.

### Contact
Use only contact channels published through verified application configuration. Unverified email addresses are intentionally omitted from this draft.

## Terms of Use

- Version: `highwater-terms-draft-v0.1`
- Path: `/terms`

### Agreement to these terms
These draft Terms of Use describe how visitors may use Highwater Capital public educational experiences. They are not final and are not a binding customer contract until approved by counsel and published.

### Educational nature of the service
Highwater Capital content and assessments provide general educational information only. They are not offers of insurance or securities, not individualized advice, and not a substitute for a qualified professional who understands your full situation.

### Accounts and acceptable use
You agree not to misuse the service, attempt unauthorized access, submit false information intentionally, or interfere with other users or platform security.

### Appointment preferences
Any appointment preference you submit is a request only. It is not a confirmed booking and does not reserve a specific advisor, time, or meeting until separately confirmed through an approved scheduling process.

### Disclaimers and limitation placeholders
Warranty disclaimers, limitation of liability, governing law, and dispute-resolution clauses are intentionally omitted from this draft until counsel provides approved language.

### Changes
We may update these terms as the product and legal requirements evolve. Approved versions will show an effective date and version identifier.

## Assessment consent (`highwater-public-consent-v2.1`)

### Educational disclaimer (required)
I understand that Highwater Capital provides independent financial education and optional advisor matching, and that this assessment and its results are educational information only — not individualized financial, tax, legal, or investment advice, and not an advisor–client relationship.

### Contact / marketing permission (optional)
Optional: I agree that Highwater Capital may contact me by phone, email, or text for educational follow-up and related offerings beyond delivering my assessment summary. Message and data rates may apply. I can opt out at any time.

### Matching / consultation share (optional)
Optional: I consent to Highwater Capital sharing my assessment responses and contact details with eligible participating financial professionals for advisor matching. I understand participating professionals may pay for platform participation or lead access, and that eligibility and suitability take precedence over paid participation. No advisor is assigned until eligibility is reviewed. This is not an offer of insurance or securities.

### Privacy note (always shown)
Privacy: You may request access, correction, deletion, or withdrawal of consent for future contact using the Highwater privacy request form (/privacy/request). A dedicated privacy email inbox is not configured. Submitting a request does not automatically delete records and does not promise a specific response timeframe. Withdrawal does not affect processing already completed based on prior consent.

## Callback / consultation / SMS

- Consultation and callback are next-step choices after contact; they reuse the same educational + optional marketing/matching consent captured above.
- Separate SMS-specific Highwater retirement checkbox text is not currently a distinct production string (marketing opt-in covers phone/email/text). Life-insurance path has separate SMS consent copy for that campaign only.
- Appointment preference language (Terms): preference ≠ confirmed booking.

## Footer educational disclaimer (live site)

Highwater Capital is an independent educational and marketing platform. Information is provided for educational purposes only and does not constitute individualized financial, tax, legal, investment or insurance advice.

## Actual legal obligations vs internal safeguards

| Item | Type |
|---|---|
| Accurate privacy/terms once collecting personal data for business use | Legal obligation (counsel) |
| Required education acknowledgment before contact capture | Internal + best-practice consent design |
| Optional marketing / matching checkboxes | Consent design — counsel should review TCPA/email rules |
| `HIGHWATER_LEGAL_DOCUMENTS_STATUS` gate | Internal safeguard |
| Turnstile / rate limits / allowlist | Security / operational safeguards |
| No external agency distribution by default | Business policy (Highwater → ALTUS only) |
| Hard booking disabled | Operational safeguard until availability confirmed |

## Outstanding before genuine intake

1. Counsel approval of Privacy, Terms, consent v2.1, and footer disclaimer  
2. Entity/contact details for Privacy Policy  
3. Subprocessor list  
4. Retention schedule  
5. TCPA/email compliance review for optional phone/email/text marketing  
6. Founder written authorization to enable intake flags  
