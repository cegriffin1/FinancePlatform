import { headers } from "next/headers";
import { AltusNav } from "@/components/altus/AltusNav";
import { AltusHero } from "@/components/altus/AltusHero";
import { AltusRetirementAssessmentSection } from "@/components/altus/AltusRetirementAssessmentSection";
import { AltusMetricStrip } from "@/components/altus/AltusMetricStrip";
import { AltusJourneyNav } from "@/components/altus/AltusJourneyNav";
import { AltusStartHere } from "@/components/altus/AltusStartHere";
import { AltusInsights } from "@/components/altus/AltusInsights";
import { AltusRecommendations } from "@/components/altus/AltusRecommendations";
import { AltusReviews } from "@/components/altus/AltusReviews";
import { AltusIntelligencePanel } from "@/components/altus/AltusIntelligencePanel";
import { AltusFinalCta } from "@/components/altus/AltusFinalCta";
import { AltusFooter } from "@/components/altus/AltusFooter";
import { AltusAssistant } from "@/components/altus/AltusAssistant";
import { HighwaterPublicShell } from "@/components/highwater/HighwaterPublicShell";
import { HighwaterHomePage } from "@/components/highwater/HighwaterHomePage";
import { resolveSiteMode } from "@/lib/brand/siteMode";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ site?: string }>;
}) {
  const h = await headers();
  const params = await searchParams;
  const mode = resolveSiteMode({
    host: h.get("host"),
    forwardedHost: h.get("x-forwarded-host"),
    siteModeHeader: h.get("x-altus-site-mode"),
    forcePublic:
      params.site === "highwater" || h.get("x-altus-force-public") === "1",
  });

  if (mode === "public") {
    return (
      <HighwaterPublicShell>
        <HighwaterHomePage />
      </HighwaterPublicShell>
    );
  }

  // ALTUS application / product host homepage (unchanged experience).
  return (
    <div className="min-h-screen bg-white">
      <AltusNav />
      <main>
        <AltusHero />
        <AltusRetirementAssessmentSection />
        <AltusMetricStrip />
        <AltusJourneyNav />
        <AltusStartHere />
        <AltusInsights />
        <AltusRecommendations />
        <AltusReviews />
        <AltusIntelligencePanel />
        <AltusFinalCta />
      </main>
      <AltusFooter />
      <AltusAssistant />
    </div>
  );
}
