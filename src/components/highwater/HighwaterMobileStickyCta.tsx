"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import { isRetirementAssessmentVisible } from "@/lib/retirementIntakeConfig";

export function HighwaterMobileStickyCta() {
  const [visible, setVisible] = useState(false);
  const assessmentVisible = isRetirementAssessmentVisible();

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 480);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const root = document.querySelector(".hw-public");
    if (!(root instanceof HTMLElement)) return;
    if (visible) {
      root.style.paddingBottom = "5.5rem";
    } else {
      root.style.paddingBottom = "";
    }
    return () => {
      root.style.paddingBottom = "";
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t border-[var(--hw-border)] bg-[color-mix(in_srgb,var(--hw-ivory)_92%,white)]/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden">
      {assessmentVisible ? (
        <a href="#retirement-quiz" className={`${hwLinkButtonClass("primary")} w-full`}>
          Start Your Retirement Planning
        </a>
      ) : (
        <Link href="/resources" className={`${hwLinkButtonClass("primary")} w-full`}>
          Explore Educational Resources
        </Link>
      )}
    </div>
  );
}
