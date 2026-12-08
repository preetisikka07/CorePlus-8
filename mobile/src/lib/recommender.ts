import { EXERCISE_LIBRARY, EXERCISE_MAP, ExerciseSpec } from "../data/exercises";
import {
  evaluateProgrammeEligibility,
  filterExercisesBySafety,
  SafetyContext,
} from "./safety";

export const RECOMMENDER_ENGINE_VERSION = "rules-v1.0.0";

export interface RecommenderInput {
  safetyContext: SafetyContext;
  goals: string[]; // e.g. ["core_strength", "mobility", "endurance"]
  preferredDurationMin: number; // e.g. 5 to 20
  recentExerciseIds: string[];
  targetLevelOverride?: 1 | 2 | 3; // From Shuffle modal (Level 1 Basic, 2 Intermediate, 3 Advanced)
  sessionCountTarget?: number;
}

export interface ScoreBreakdown {
  goal_match: number;        // 0..20
  ability_match: number;     // 0..20
  equipment_match: number;   // 0..15
  preference_match: number;  // 0..15
  schedule_fit: number;      // 0..15
  progression_fit: number;   // 0..15
  repetition_penalty: number;// 0..15
  fatigue_penalty: number;   // 0..15
  total: number;
}

export interface RankedExercise {
  exercise: ExerciseSpec;
  durationSeconds: number;
  score: ScoreBreakdown;
  selectionReason: string;
}

export interface ExcludedExerciseRecord {
  exerciseId: string;
  exerciseName: string;
  reasons: string[];
}

export interface ShuffleRecommendationResult {
  engineVersion: string;
  isRulesBasedOnly: true;
  eligibilityBlocked: boolean;
  eligibilityMessage?: string;
  totalDurationSeconds: number;
  restSeconds: number;
  exercises: RankedExercise[];
  excluded: ExcludedExerciseRecord[];
  safetyRulesApplied: string[];
  explanationSummary: string;
}

const LEVEL_TO_EXPERIENCE: Record<1 | 2 | 3, "beginner" | "intermediate" | "advanced"> = {
  1: "beginner",
  2: "intermediate",
  3: "advanced",
};

export function scoreExerciseCandidate(
  exercise: ExerciseSpec,
  input: RecommenderInput
): ScoreBreakdown {
  const exp = input.targetLevelOverride
    ? LEVEL_TO_EXPERIENCE[input.targetLevelOverride]
    : input.safetyContext.trainingExperience;

  // 1. goal_match (0..20)
  let goal_match = 10;
  if (input.goals.includes("mobility") && exercise.movementPattern === "mobility") {
    goal_match = 20;
  } else if (
    input.goals.includes("core_strength") &&
    ["anti_extension", "anti_rotation", "flexion", "lateral_flexion", "rotation"].includes(
      exercise.movementPattern
    )
  ) {
    goal_match = 18;
  } else if (
    input.goals.includes("endurance") &&
    ["conditioning", "anti_extension", "hip_flexion_core"].includes(exercise.movementPattern)
  ) {
    goal_match = 17;
  }

  // 2. ability_match (0..20)
  let ability_match = 12;
  if (exp === "beginner") {
    ability_match = exercise.skillLevel === "basic" ? 20 : exercise.skillLevel === "intermediate" ? 10 : 0;
  } else if (exp === "intermediate") {
    ability_match = exercise.skillLevel === "intermediate" ? 20 : exercise.skillLevel === "basic" ? 15 : 8;
  } else {
    ability_match = exercise.skillLevel === "advanced" ? 20 : exercise.skillLevel === "intermediate" ? 17 : 11;
  }

  // 3. equipment_match (0..15) — boost newly chosen non-bodyweight equipment slightly so Shuffle feels responsive
  const equipment_match =
    exercise.equipment !== "bodyweight" &&
    input.safetyContext.availableEquipment.includes(exercise.equipment)
      ? 15
      : 12;

  // 4. preference_match (0..15)
  const preference_match =
    input.safetyContext.lowImpactOnly && exercise.isLowImpact ? 15 : 12;

  // 5. schedule_fit (0..15)
  const schedule_fit =
    input.preferredDurationMin <= 10 && exercise.defaultDurationSec <= 45 ? 15 : 12;

  // 6. progression_fit (0..15)
  const progression_fit =
    exercise.movementPattern === "anti_extension" || exercise.movementPattern === "anti_rotation"
      ? 14
      : 11;

  // 7. repetition_penalty (0..15)
  const repeatCount = input.recentExerciseIds.filter((id) => id === exercise.id).length;
  const repetition_penalty = Math.min(15, repeatCount * 7);

  // 8. fatigue_penalty (0..15)
  const fatigue = input.safetyContext.fatigueLevel ?? 2;
  const readiness = input.safetyContext.readinessScore ?? 4;
  let fatigue_penalty = 0;
  if ((fatigue >= 4 || readiness <= 2) && exercise.skillLevel !== "basic" && exercise.movementPattern !== "mobility") {
    fatigue_penalty = 12;
  }

  const total =
    goal_match +
    ability_match +
    equipment_match +
    preference_match +
    schedule_fit +
    progression_fit -
    repetition_penalty -
    fatigue_penalty;

  return {
    goal_match,
    ability_match,
    equipment_match,
    preference_match,
    schedule_fit,
    progression_fit,
    repetition_penalty,
    fatigue_penalty,
    total,
  };
}

export function generateAdaptiveShuffleWorkout(
  input: RecommenderInput
): ShuffleRecommendationResult {
  const eligibility = evaluateProgrammeEligibility(input.safetyContext);

  if (!eligibility.allowed) {
    return {
      engineVersion: RECOMMENDER_ENGINE_VERSION,
      isRulesBasedOnly: true,
      eligibilityBlocked: true,
      eligibilityMessage: `${eligibility.headline}: ${eligibility.guidance}`,
      totalDurationSeconds: 0,
      restSeconds: 0,
      exercises: [],
      excluded: [],
      safetyRulesApplied: eligibility.appliedRules,
      explanationSummary:
        "Deterministic safety gate paused workout generation pending appropriate clearance or pathway.",
    };
  }

  const effectiveCtx: SafetyContext = {
    ...input.safetyContext,
    trainingExperience: input.targetLevelOverride
      ? LEVEL_TO_EXPERIENCE[input.targetLevelOverride]
      : input.safetyContext.trainingExperience,
  };

  const safetyResult = filterExercisesBySafety(effectiveCtx, EXERCISE_LIBRARY);
  const excluded: ExcludedExerciseRecord[] = safetyResult.decisions
    .filter((d) => !d.allowed)
    .map((d) => ({
      exerciseId: d.exercise.id,
      exerciseName: d.exercise.name,
      reasons: d.exclusionReasons,
    }));

  const scored = safetyResult.allowed
    .map((exercise) => {
      const score = scoreExerciseCandidate(exercise, input);
      return { exercise, score };
    })
    .sort((a, b) => b.score.total - a.score.total);

  // Balance movement patterns rather than stacking 6 identical crunches
  const targetCount = input.sessionCountTarget ?? (effectiveCtx.trainingExperience === "beginner" ? 6 : 7);
  const chosen: RankedExercise[] = [];
  const patternCounts = new Map<string, number>();

  for (const candidate of scored) {
    if (chosen.length >= targetCount) break;
    const pattern = candidate.exercise.movementPattern;
    const count = patternCounts.get(pattern) ?? 0;
    if (count >= 2 && scored.length > targetCount) continue;

    patternCounts.set(pattern, count + 1);
    const lowRecovery =
      (effectiveCtx.readinessScore !== undefined && effectiveCtx.readinessScore <= 2) ||
      (effectiveCtx.fatigueLevel !== undefined && effectiveCtx.fatigueLevel >= 4);

    const durationSeconds = lowRecovery
      ? Math.min(30, candidate.exercise.defaultDurationSec)
      : candidate.exercise.defaultDurationSec;

    chosen.push({
      exercise: candidate.exercise,
      durationSeconds,
      score: candidate.score,
      selectionReason: `Matched ${effectiveCtx.trainingExperience} level, ${candidate.exercise.equipment.replace("_", " ")} access, and ${candidate.exercise.movementPattern.replace("_", " ")} pattern balance (score ${candidate.score.total}).`,
    });
  }

  const restSeconds = 45;
  const totalDurationSeconds =
    chosen.reduce((sum, c) => sum + c.durationSeconds, 0) + (chosen.length > 3 ? restSeconds : 0);

  return {
    engineVersion: RECOMMENDER_ENGINE_VERSION,
    isRulesBasedOnly: true,
    eligibilityBlocked: false,
    totalDurationSeconds,
    restSeconds: chosen.length > 3 ? restSeconds : 0,
    exercises: chosen,
    excluded,
    safetyRulesApplied: [
      ...eligibility.appliedRules,
      ...(safetyResult.usedSafeFallback ? ["RULE_SAFE_MOBILITY_FALLBACK"] : []),
    ],
    explanationSummary: `Rules-based engine (${RECOMMENDER_ENGINE_VERSION}) filtered ${EXERCISE_LIBRARY.length} exercises down to ${safetyResult.allowed.length} safe candidates and selected ${chosen.length} balanced movements.`,
  };
}

export interface AdaptationFeedbackInput {
  rpe: number; // 1-10
  painReported: boolean;
  painLocation?: string;
  readinessScore?: number; // 1-5
  fatigueLevel?: number; // 1-5
  sorenessLevel?: number; // 1-5
  exerciseId?: string;
}

export interface AdaptationSuggestion {
  action: "stop_and_substitute" | "deload_reduce" | "maintain" | "modest_progression";
  message: string;
  alternativeExercise?: ExerciseSpec;
}

export function evaluatePostSessionAdaptation(
  feedback: AdaptationFeedbackInput
): AdaptationSuggestion {
  if (feedback.painReported) {
    const current = feedback.exerciseId ? EXERCISE_MAP.get(feedback.exerciseId) : undefined;
    const altId = current?.regressionId ?? current?.substitutions[0] ?? "dead-bug";
    const alt = EXERCISE_MAP.get(altId) ?? EXERCISE_MAP.get("dead-bug");
    return {
      action: "stop_and_substitute",
      message: `Pain reported${feedback.painLocation ? ` (${feedback.painLocation})` : ""}. We have paused recommending this movement and logged a safety event. Do not train through pain; switch to a gentle alternative or consult a qualified clinician if pain persists.`,
      alternativeExercise: alt,
    };
  }

  if (
    feedback.rpe >= 9 ||
    (feedback.readinessScore !== undefined && feedback.readinessScore <= 2) ||
    (feedback.fatigueLevel !== undefined && feedback.fatigueLevel >= 4) ||
    (feedback.sorenessLevel !== undefined && feedback.sorenessLevel >= 4)
  ) {
    return {
      action: "deload_reduce",
      message:
        "Recovery or exertion signals indicate high fatigue. Your next session will favor shorter 30s intervals, regressions, or active mobility recovery.",
    };
  }

  if (feedback.rpe <= 6) {
    const current = feedback.exerciseId ? EXERCISE_MAP.get(feedback.exerciseId) : undefined;
    const prog = current?.progressionId ? EXERCISE_MAP.get(current.progressionId) : undefined;
    return {
      action: "modest_progression",
      message:
        "You completed this session with controlled effort. You are ready for a small single-variable progression (e.g., +15s hold or stepping up one progression) on your next scheduled day.",
      alternativeExercise: prog,
    };
  }

  return {
    action: "maintain",
    message:
      "Target effort achieved cleanly (RPE 7–8). Maintain current volume to consolidate form before progressing.",
  };
}
