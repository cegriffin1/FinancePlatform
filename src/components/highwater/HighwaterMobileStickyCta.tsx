"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import { isRetirementAssessmentPubliclyEnabled } from "@/lib/retirementIntakeConfig";

export function HighwaterMobileStickyCta() {
  const [visible, setVisible] = useState(false);
  const intakeOpen = isRetirementAssessmentPubliclyEnabled();

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 480);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--hw-border)] bg-[color-mix(in_srgb,var(--hw-ivory)_92%,white)]/95 p-3 backdrop-blur md:hidden">
      {intakeOpen ? (
        <a href="#retirement-quiz" className={`${hwLinkButtonClass("primary")} w-full`}>
          Free Retirement Assessment
        </a>
      ) : (
        <Link href="/resources" className={`${hwLinkButtonClass("primary")} w-full`}>
          Explore Educational Resources
        </Link>
      )}
    </div>
  );
}
