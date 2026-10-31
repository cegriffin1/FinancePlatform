/**
 * Privacy / DSAR-style request domain for Highwater consumers.
 * Foundation only — no automatic deletion, no unverified inbox activation.
 */

export const PRIVACY_REQUEST_TYPES = [
  "inquiry",
  "access",
  "deletion",
  "consent_withdrawal",
  "correction",
] as const;

export type PrivacyRequestType = (typeof PRIVACY_REQUEST_TYPES)[number];

export const PRIVACY_REQUEST_STATUSES = [
  "received",
  "in_review",
  "needs_verification",
  "completed",
  "declined",
  "cancelled",
] as const;

export type PrivacyRequestStatus = (typeof PRIVACY_REQUEST_STATUSES)[number];

export type PrivacyRequestRecord = {
  id: string;
  organization_id: string | null;
  request_type: PrivacyRequestType;
  status: PrivacyRequestStatus;
  requester_name: string;
  requester_email: string;
  requester_phone: string | null;
  details: string;
  /** Opaque public reference for the requester — not a secret capability token. */
  public_reference: string;
  created_at: string;
  updated_at: string;
  status_note: string | null;
  assigned_profile_id: string | null;
  /** Audit trail of status changes (no secrets). */
  audit: Array<{
    at: string;
    actor: string;
    from_status: PrivacyRequestStatus | null;
    to_status: PrivacyRequestStatus;
    note: string | null;
  }>;
};

export function isPrivacyRequestType(value: string): value is PrivacyRequestType {
  return (PRIVACY_REQUEST_TYPES as readonly string[]).includes(value);
}

export function privacyRequestTypeLabel(type: PrivacyRequestType): string {
  switch (type) {
    case "inquiry":
      return "General privacy inquiry";
    case "access":
      return "Data access request";
    case "deletion":
      return "Deletion request";
    case "consent_withdrawal":
      return "Consent withdrawal";
    case "correction":
      return "Correction request";
  }
}

export function publicPrivacyRequestView(row: PrivacyRequestRecord) {
  return {
    publicReference: row.public_reference,
    status: row.status,
    requestType: row.request_type,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    // Never echo full contact or free-text details back to anonymous clients after create
    // beyond what they just submitted in the confirmation UI.
  };
}
