import Link from "next/link";
import { LaunchCampaignWizard } from "@/components/campaigns/LaunchCampaignWizard";
import { CampaignStudioShell } from "@/components/campaigns/CampaignStudioShell";

type SearchParams = Promise<{ owner?: string }>;

export default async function NewCampaignPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const ownerType =
    params.owner === "platform"
      ? "ALTUS_PLATFORM_CAMPAIGN"
      : "SUBSCRIBER_CAMPAIGN";

  return (
    <CampaignStudioShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-[var(--altus-text)]">
            Campaign builder
          </h2>
          <p className="mt-1 text-sm text-[var(--altus-text-secondary)]">
            Guided flow — objective, channels, audience, creative, budget,
            destination, review, then simulation launch only.
          </p>
        </div>
        <Link
          href="/app/campaigns"
          className="text-sm font-semibold text-[var(--altus-blue)]"
        >
          ← All campaigns
        </Link>
      </div>
      <LaunchCampaignWizard ownerType={ownerType} />
    </CampaignStudioShell>
  );
}
