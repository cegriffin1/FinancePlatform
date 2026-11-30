import {
  getApplicableQuestions,
  getRetirementAssessmentDefinition,
  type AssessmentQuestionDef,
} from "@/application/retirement/assessmentDefinition";

/**
 * When primary_objective changes (or answers are reconciled), drop responses
 * that belong to conditional branch questions no longer on the applicable path.
 * Preserves non-definition meta keys (quiz_version, etc.).
 */
export function pruneStaleBranchAnswers(
  answers: Record<string, string>,
  definitionKey?: string | null,
): Record<string, string> {
  const resolved = getRetirementAssessmentDefinition(
    definitionKey ??
      answers.assessment_definition_id ??
      answers.quiz_version,
  );
  const definition = {
    questions: resolved.questions as AssessmentQuestionDef[],
  };
  const applicable = new Set(
    getApplicableQuestions(answers, definition).map((q) => q.id),
  );
  const definitionIds = new Set(definition.questions.map((q) => q.id));
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(answers)) {
    if (!definitionIds.has(key)) {
      next[key] = value;
      continue;
    }
    if (applicable.has(key)) {
      next[key] = value;
    }
  }
  return next;
}
