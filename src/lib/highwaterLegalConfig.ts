/**
 * Publication and contact configuration for Highwater legal surfaces.
 * Contact channels appear only when explicitly configured — never invented.
 *
 * HIGHWATER_LEGAL_DOCUMENTS_STATUS:
 * - draft (default)
 * - published — founder-authorized accurate disclosures
 * - approved — reserved for genuine counsel approval only
 */

export type HighwaterLegalDocumentsStatus =
  | "draft"
  | "published"
  | "approved";

export function getHighwaterLegalDocumentsStatus(
  raw = process.env.HIGHWATER_LEGAL_DOCUMENTS_STATUS,
): HighwaterLegalDocumentsStatus {
  const v = String(raw ?? "")
    .trim()
    .toLowerCase();
  if (v === "approved") return "approved";
  if (v === "published" || v === "founder_published" || v === "live") {
    return "published";
  }
  return "draft";
}

/** Counsel-approved only — do not fabricate. */
export function isHighwaterLegalDocumentsApproved(): boolean {
  return getHighwaterLegalDocumentsStatus() === "approved";
}

/** Founder-published or counsel-approved — customer-facing policies available. */
export function areHighwaterLegalDocumentsPublished(): boolean {
  const status = getHighwaterLegalDocumentsStatus();
  return status === "published" || status === "approved";
}

/**
 * Full legal body is shown when published/approved, or in non-production,
 * or when explicit draft preview is enabled.
 */
export function canExposeFullDraftLegalBody(input?: {
  nodeEnv?: string | null;
  draftPreview?: string | null;
  legalStatus?: HighwaterLegalDocumentsStatus;
}): boolean {
  const status =
    input?.legalStatus ?? getHighwaterLegalDocumentsStatus();
  if (status === "approved" || status === "published") return true;
  const nodeEnv = (input?.nodeEnv ?? process.env.NODE_ENV ?? "").toLowerCase();
  if (nodeEnv !== "production") return true;
  const preview = (
    input?.draftPreview ??
    process.env.HIGHWATER_LEGAL_DRAFT_PREVIEW ??
    ""
  )
    .trim()
    .toLowerCase();
  return preview === "true" || preview === "1";
}

/** Optional verified privacy contact URL (form path or external HTTPS URL). */
export function getVerifiedPrivacyContactUrl(): string | null {
  const raw = process.env.HIGHWATER_PRIVACY_CONTACT_URL?.trim();
  if (!raw) return null;
  if (raw.startsWith("/")) return raw;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Optional verified support URL — never invent mailto addresses. */
export function getVerifiedSupportContactUrl(): string | null {
  const raw = process.env.HIGHWATER_SUPPORT_CONTACT_URL?.trim();
  if (!raw) return null;
  if (raw.startsWith("/")) return raw;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** Default in-product privacy request path (always available as a relative route). */
export const HIGHWATER_PRIVACY_REQUEST_PATH = "/privacy/request";
