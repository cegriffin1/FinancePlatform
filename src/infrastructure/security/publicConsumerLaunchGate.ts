import { NextResponse } from "next/server";
import { currentUserIsAuthorizedHighwaterLaunchTester } from "@/infrastructure/security/highwaterLaunchTester";
import {
  userHasStagingSystemRoleMembership,
  userIsAuthorizedStagingOrgMember,
} from "@/infrastructure/security/stagingOrgLandingAccess";
import { createSupabaseServerClient } from "@/infrastructure/supabase/server";
import { hasSupabaseConfig } from "@/lib/env";
import { isStagingSupabaseTarget } from "@/lib/environmentIdentity";
import {
  isPublicConsumerLaunchOpen,
  LAUNCH_GATE_CLOSED_CODE,
} from "@/lib/launchGate";
import { isFounderSimulationPreview } from "@/lib/founderPreview";

const CLOSED_MESSAGE =
  "Consumer intake is not publicly available yet.";

export type PublicConsumerLaunchGateOptions = {
  /** When set, staging access requires membership in this org slug. */
  organizationSlug?: string | null;
};

/**
 * Fail-closed gate for anonymous Highwater / public consumer intake.
 *
 * - HIGHWATER_PUBLIC_LAUNCH=open → allow
 * - else founder simulation preview (non-production only) → allow
 * - else Highwater launch-tester org membership → allow
 * - else staging-only + membership in organizationSlug (or any staging
 *   system-role membership when slug omitted) → allow
 * - else 403
 *
 * A valid Supabase login alone is insufficient on production.
 * No query-string secrets, no IP allowlists, no client-only checks.
 */
export async function enforcePublicConsumerLaunchGate(
  opts: PublicConsumerLaunchGateOptions = {},
): Promise<NextResponse | null> {
  if (isPublicConsumerLaunchOpen()) {
    return null;
  }

  // Preview-only synthetic journeys — never honored on production.
  if (isFounderSimulationPreview()) {
    return null;
  }

  const authorizedTester = await currentUserIsAuthorizedHighwaterLaunchTester();
  if (authorizedTester) {
    return null;
  }

  if (isStagingSupabaseTarget() && hasSupabaseConfig()) {
    try {
      const supabase = await createSupabaseServerClient();
      const { data, error } = await supabase.auth.getUser();
      const user = error ? null : data.user;
      if (opts.organizationSlug) {
        if (await userIsAuthorizedStagingOrgMember(user, opts.organizationSlug)) {
          return null;
        }
      } else if (await userHasStagingSystemRoleMembership(user)) {
        // Coarse staging API path — prefer passing organizationSlug when known.
        return null;
      }
    } catch {
      // fall through to closed
    }
  }

  return NextResponse.json(
    {
      error: CLOSED_MESSAGE,
      code: LAUNCH_GATE_CLOSED_CODE,
    },
    { status: 403 },
  );
}
