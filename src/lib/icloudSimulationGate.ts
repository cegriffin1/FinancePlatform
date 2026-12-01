/**
 * Simulated iCloud is for development/testing only.
 * Never enabled on production unless ALTUS_ICLOUD_SIMULATION=true is explicitly set
 * (still never uses real Apple credentials).
 */

import { isSimulationDataMode } from "@/lib/dataMode";

export function isICloudSimulationAllowed(
  vercelEnv = process.env.VERCEL_ENV,
  simFlag = process.env.ALTUS_ICLOUD_SIMULATION,
): boolean {
  const flag = String(simFlag ?? "")
    .trim()
    .toLowerCase();
  const explicit = flag === "true" || flag === "1" || flag === "yes" || flag === "on";
  if (String(vercelEnv ?? "").toLowerCase() === "production") {
    return explicit;
  }
  return explicit || isSimulationDataMode();
}

export const ICLOUD_SIM_CREDENTIAL_MARKER = {
  simulation: true as const,
  provider: "icloud" as const,
  note: "No real Apple credentials stored",
};

export function isICloudSimulationCredentialPayload(
  parsed: unknown,
): boolean {
  if (!parsed || typeof parsed !== "object") return false;
  const o = parsed as { simulation?: unknown; provider?: unknown };
  return o.simulation === true && o.provider === "icloud";
}
