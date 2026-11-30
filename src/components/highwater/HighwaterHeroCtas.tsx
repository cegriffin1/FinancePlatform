"use client";

import Link from "next/link";
import { hwLinkButtonClass } from "@/components/highwater/ui/HwButton";
import {
  isRetirementAssessmentLiveIntakeEnabled,
  isRetirementAssessmentVisible,
} from "@/lib/retirementIntakeConfig";

function scrollToQuiz(event: React.MouseEvent<HTMLAnchorElement>) {
  const el = document.getElementById("retirement-quiz");
  if (!el) return;
  event.preventDefault();
  const headerOffset = 96;
  const top = el.getBoundingClientRect().top + window.scrollY - headerOffset;
  window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  try {
    history.replaceState(null, "", "#retirement-quiz");
  } catch {
    // ignore
  }
}

/** Hero CTA pair — primary scrolls to homepage quiz with sticky-header offset. */
export function HighwaterHeroCtas() {
  const visible = isRetirementAssessmentVisible();
  const liveIntake = isRetirementAssessmentLiveIntakeEnabled();
  return (
    <div className="mt-9 flex flex-wrap gap-3">
      <a
        href="#retirement-quiz"
        className={hwLinkButtonClass("on-dark")}
        onClick={scrollToQuiz}
      >
        {liveIntake
          ? "Start Your Free Retirement Assessment"
          : visible
            ? "Explore the Free Assessment"
            : "Learn About the Free Assessment"}
      </a>
      <Link href="/resources" className={hwLinkButtonClass("on-dark-secondary")}>
        Explore Retirement Resources
      </Link>
    </div>
  );
}
