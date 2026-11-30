/**
 * Non-production founder assessment preview helpers.
 * Never true when VERCEL_ENV=production.
 */

export function isFounderAssessmentPreviewEnabled(): boolean {
  if (String(process.env.VERCEL_ENV ?? "").toLowerCase() === "production") {
    return false;
  }
  const flag = String(process.env.ALTUS_FOUNDER_ASSESSMENT_PREVIEW ?? "")
    .trim()
    .toLowerCase();
  return flag === "true" || flag === "1" || flag === "yes" || flag === "on";
}

/** Simulation-only synthetic journey testing on preview deploys. */
export function isFounderSimulationPreview(): boolean {
  if (!isFounderAssessmentPreviewEnabled()) return false;
  const mode = String(process.env.ALTUS_DATA_MODE ?? "")
    .trim()
    .toLowerCase();
  return mode === "simulation" || mode === "" || mode === "sim";
}

export function isFounderPreviewApiPath(pathname: string): boolean {
  if (!isFounderSimulationPreview()) return false;
  return (
    pathname.startsWith("/api/public/assessment-session") ||
    pathname.startsWith("/api/public/leads") ||
    pathname.startsWith("/api/public/retirement-next-step") ||
    pathname.startsWith("/api/public/appointment-request") ||
    pathname.startsWith("/api/public/appointment-slots") ||
    pathname.startsWith("/api/public/appointment-ics")
  );
}
