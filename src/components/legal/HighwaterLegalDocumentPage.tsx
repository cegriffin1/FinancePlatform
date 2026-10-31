import {
  HIGHWATER_LEGAL_DRAFT_EFFECTIVE_LABEL,
  HIGHWATER_PRIVACY_DRAFT_SECTIONS,
  HIGHWATER_TERMS_DRAFT_SECTIONS,
  legalDocumentMeta,
  type HighwaterLegalDocumentKind,
} from "@/domain/legal/highwaterLegalDocuments";
import { HighwaterLegalShell } from "@/components/legal/HighwaterLegalShell";
import {
  canExposeFullDraftLegalBody,
  getHighwaterLegalDocumentsStatus,
} from "@/lib/highwaterLegalConfig";

export function HighwaterLegalDocumentPage({
  kind,
}: {
  kind: HighwaterLegalDocumentKind;
}) {
  const meta = legalDocumentMeta(kind);
  const status = getHighwaterLegalDocumentsStatus();
  const showFullDraft = canExposeFullDraftLegalBody();
  const sections =
    kind === "privacy"
      ? HIGHWATER_PRIVACY_DRAFT_SECTIONS
      : HIGHWATER_TERMS_DRAFT_SECTIONS;

  if (status === "draft" && !showFullDraft) {
    return (
      <HighwaterLegalShell
        title={meta.title}
        version={meta.version}
        effectiveLabel="Not yet published"
        draftBanner={false}
      >
        <p>
          The {meta.title.toLowerCase()} for Highwater Capital is undergoing legal
          review and is not published for customers yet.
        </p>
        <p>
          You may still submit a privacy-related request using the privacy request
          form. We do not publish unapproved legal commitments on this page.
        </p>
      </HighwaterLegalShell>
    );
  }

  const draftBanner = status === "draft";
  const effectiveLabel =
    status === "approved"
      ? `Effective upon approved publication (${meta.version})`
      : HIGHWATER_LEGAL_DRAFT_EFFECTIVE_LABEL;

  return (
    <HighwaterLegalShell
      title={meta.title}
      version={meta.version}
      effectiveLabel={effectiveLabel}
      draftBanner={draftBanner}
    >
      {sections.map((section) => (
        <section key={section.heading}>
          <h2 className="text-xl font-bold text-[var(--altus-text)]">
            {section.heading}
          </h2>
          <div className="mt-3 space-y-3">
            {section.paragraphs.map((paragraph) => (
              <p key={paragraph.slice(0, 48)}>{paragraph}</p>
            ))}
          </div>
        </section>
      ))}
    </HighwaterLegalShell>
  );
}
