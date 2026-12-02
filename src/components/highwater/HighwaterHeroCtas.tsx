"use client";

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

/** Hero primary CTA — scrolls to homepage quiz with sticky-header offset. */
export function HighwaterHeroCtas() {
  const visible = isRetirementAssessmentVisible();
  const liveIntake = isRetirementAssessmentLiveIntakeEnabled();
  return (
    <div className="mt-9">
      <a
        href="#retirement-quiz"
        className={hwLinkButtonClass("on-dark")}
        onClick={scrollToQuiz}
      >
        {liveIntake || visible
          ? "Start Your Retirement Planning"
          : "Learn About Retirement Planning"}
      </a>
    </div>
  );
}
