import {
  ASSESSMENT_STAGE_LABELS,
  type AssessmentQuestionDef,
  type AssessmentStageKey,
  getApplicableQuestions,
  getRetirementAssessmentDefinition,
  ACTIVE_RETIREMENT_ASSESSMENT,
} from "@/application/retirement/assessmentDefinition";
import { isDisclosureDecline } from "@/application/retirement/retirementOpportunityV3";
import { ProfileCompletenessService } from "@/application/retirement/ProfileCompletenessService";

export type OrderedRetirementQuestion = AssessmentQuestionDef & {
  stage_label: string;
  prompt: string;
  display_options: Array<{ value: string; label: string }>;
};

const STAGE_ORDER: AssessmentStageKey[] = [
  "ABOUT_YOU",
  "YOUR_MONEY",
  "YOUR_GOAL",
  "DYNAMIC_BRANCH",
  "YOUR_PRIORITIES",
  "YOUR_PLAN",
];

/**
 * Progressive retirement assessment engine.
 * Defaults to ACTIVE (v3); pass assessment_definition_id for historical resumes.
 */
export class RetirementAssessmentEngine {
  readonly definition: ReturnType<typeof getRetirementAssessmentDefinition>;

  constructor(definitionKey?: string | null) {
    this.definition = getRetirementAssessmentDefinition(
      definitionKey ?? ACTIVE_RETIREMENT_ASSESSMENT.key,
    );
  }

  getOrderedQuestions(answers: Record<string, string>): OrderedRetirementQuestion[] {
    return getApplicableQuestions(answers, this.definition).map((q) => ({
      ...q,
      option_labels: q.option_labels as Record<string, string> | undefined,
      stage_label: ASSESSMENT_STAGE_LABELS[q.stage],
      prompt: q.label,
      display_options: (q.options ?? []).map((value) => ({
        value,
        label: (q.option_labels as Record<string, string> | undefined)?.[value] ?? value,
      })),
    }));
  }

  nextQuestion(answers: Record<string, string>) {
    return (
      this.getOrderedQuestions(answers).find((q) => {
        const v = answers[q.id];
        return v == null || String(v).trim() === "";
      }) ?? null
    );
  }

  /** Progress based on actual applicable path length. */
  pathProgress(answers: Record<string, string>): {
    answered: number;
    total: number;
    percent: number;
    displayIndex: number;
  } {
    const applicable = this.getOrderedQuestions(answers);
    const answered = applicable.filter((q) => {
      const v = answers[q.id];
      return v != null && String(v).trim() !== "";
    }).length;
    const total = Math.max(1, applicable.length);
    const percent = Math.min(86, Math.round((answered / total) * 86));
    return {
      answered,
      total,
      percent: Math.max(4, percent),
      displayIndex: Math.min(answered + 1, total),
    };
  }

  stageProgress(answers: Record<string, string>): {
    stage: AssessmentStageKey | "CONTACT" | "INTRO";
    stage_label: string;
    percent: number;
    completed_stages: AssessmentStageKey[];
  } {
    const path = this.pathProgress(answers);
    const next = this.nextQuestion(answers);
    if (!next) {
      return {
        stage: "CONTACT",
        stage_label: ASSESSMENT_STAGE_LABELS.CONTACT,
        percent: 88,
        completed_stages: STAGE_ORDER.filter((s) => this.isStageComplete(s, answers)),
      };
    }

    const completed = STAGE_ORDER.filter((s) => this.isStageComplete(s, answers));
    return {
      stage: next.stage,
      stage_label: ASSESSMENT_STAGE_LABELS[next.stage],
      percent: path.percent,
      completed_stages: completed,
    };
  }

  isStageComplete(stage: AssessmentStageKey, answers: Record<string, string>) {
    const applicable = getApplicableQuestions(answers, this.definition).filter(
      (q) => q.stage === stage,
    );
    if (applicable.length === 0) return false;
    return applicable.every((q) => {
      if (!q.required) return true;
      const v = answers[q.id];
      return v != null && String(v).trim() !== "";
    });
  }

  completeness(answers: Record<string, string>) {
    return new ProfileCompletenessService().calculate(answers);
  }

  /** Consumer-safe profile summary — never includes scores/grades/tiers. */
  consumerProfile(answers: Record<string, string>) {
    const objective = answers.primary_objective;
    const labels = this.definition.questions.find(
      (q) => q.id === "primary_objective",
    )?.option_labels as Record<string, string> | undefined;
    const objectiveLabel =
      (objective && labels?.[objective]) || objective || null;

    return {
      primary_goal: objectiveLabel,
      retirement_timeline: answers.retirement_timing ?? null,
      important_priorities: [
        answers.inflation_concern && !isDisclosureDecline(answers.inflation_concern)
          ? `Inflation concern: ${answers.inflation_concern}/10`
          : null,
        answers.liquidity_importance &&
        !isDisclosureDecline(answers.liquidity_importance)
          ? `Liquidity importance: ${answers.liquidity_importance}/10`
          : null,
        answers.legacy_importance && !isDisclosureDecline(answers.legacy_importance)
          ? `Legacy: ${answers.legacy_importance}/10`
          : null,
        answers.healthcare_concern && !isDisclosureDecline(answers.healthcare_concern)
          ? `Healthcare concern: ${answers.healthcare_concern}/10`
          : null,
      ].filter(Boolean) as string[],
      planning_horizon: answers.decision_timeline ?? answers.consultation_preferred_at ?? null,
      repositionable_band: isDisclosureDecline(answers.repositionable_assets)
        ? null
        : answers.repositionable_assets ?? null,
      assessment_version: this.definition.version,
      state: answers.state ?? null,
      age_range: answers.age_range ?? null,
    };
  }
}
