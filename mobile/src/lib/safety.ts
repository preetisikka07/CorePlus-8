import { EXERCISE_LIBRARY, ExerciseSpec } from "../data/exercises";

export interface SafetyContext {
  ageBand: string;
  isUnder18: boolean;
  hasPainOrInjury: boolean;
  painAreas: string[]; // e.g. ["low_back", "neck", "shoulder", "wrist", "knee", "disc"]
  movementsToAvoid: string[];
  hasCardioOrMedFlags: boolean;
  pregnancyOrPostpartum: boolean;
  eatingDisorderHistory: boolean;
  clinicianCleared: boolean;
  lowImpactOnly: boolean;
  availableEquipment: string[]; // always includes "bodyweight"
  trainingExperience: "beginner" | "intermediate" | "advanced";
  readinessScore?: number; // 1-5
  fatigueLevel?: number; // 1-5
  sorenessLevel?: number; // 1-5
}

export interface ProgrammeEligibilityResult {
  allowed: boolean;
  status: "eligible" | "blocked_minor" | "paused_medical_clearance";
  headline: string;
  guidance: string;
  urgentCareWarning: string;
  forceBalancedNutritionNoCalories: boolean;
  appliedRules: string[];
}

export interface ExerciseSafetyDecision {
  exercise: ExerciseSpec;
  allowed: boolean;
  exclusionReasons: string[];
}

export const URGENT_SYMPTOM_NOTICE =
  "Stop exercising immediately and seek urgent medical evaluation if you experience chest pain, dizziness, faintness, unusual shortness of breath, or sharp/worsening joint or spinal pain.";

const PAIN_TO_CONTRAINDICATION: Record<string, string[]> = {
  low_back: ["acute_low_back_pain", "disc_sensitivity"],
  back: ["acute_low_back_pain", "disc_sensitivity"],
  disc: ["disc_sensitivity", "acute_low_back_pain"],
  neck: ["neck_pain"],
  shoulder: ["shoulder_pain"],
  wrist: ["wrist_pain"],
  knee: ["knee_pain_kneeling"],
  osteoporosis: ["osteoporosis_flexion_caution"],
  balance: ["balance_impairment_unsupported"],
};

export function evaluateProgrammeEligibility(ctx: SafetyContext): ProgrammeEligibilityResult {
  const appliedRules: string[] = [];
  const forceBalancedNutritionNoCalories =
    ctx.isUnder18 || ctx.ageBand === "under_18" || ctx.eatingDisorderHistory || ctx.pregnancyOrPostpartum;

  if (ctx.isUnder18 || ctx.ageBand === "under_18") {
    appliedRules.push("RULE_MINOR_GATE_BLOCK_ADULT_PROGRAMME");
    return {
      allowed: false,
      status: "blocked_minor",
      headline: "Adult Programme Paused — Under-18 Safety Pathway",
      guidance:
        "This 8-week adult programme is not automatically assigned to users under 18. Youth training should follow an age-appropriate plan with qualified professional oversight, guardian consent where required, and no calorie-deficit or fat-loss targets.",
      urgentCareWarning: URGENT_SYMPTOM_NOTICE,
      forceBalancedNutritionNoCalories: true,
      appliedRules,
    };
  }

  if ((ctx.hasCardioOrMedFlags || ctx.pregnancyOrPostpartum) && !ctx.clinicianCleared) {
    appliedRules.push("RULE_MEDICAL_CLEARANCE_REQUIRED");
    return {
      allowed: false,
      status: "paused_medical_clearance",
      headline: "Clinician Clearance Recommended Before Starting",
      guidance:
        "Based on your screening responses (health considerations or pregnancy/postpartum status), automated workout assignment is paused until you confirm guidance or clearance from a qualified healthcare professional.",
      urgentCareWarning: URGENT_SYMPTOM_NOTICE,
      forceBalancedNutritionNoCalories,
      appliedRules,
    };
  }

  if (ctx.eatingDisorderHistory) {
    appliedRules.push("RULE_EATING_DISORDER_BALANCED_NUTRITION_ONLY");
  }
  if (ctx.ageBand === "55-64" || ctx.ageBand === "65+") {
    appliedRules.push("RULE_OLDER_ADULT_BALANCE_AND_RECOVERY_FOCUS");
  }
  if (ctx.hasPainOrInjury) {
    appliedRules.push("RULE_PAIN_CONTRAINDICATION_FILTER_ACTIVE");
  }

  return {
    allowed: true,
    status: "eligible",
    headline: "Cleared for Personalized Rules-Based Programme",
    guidance:
      "Your safety screening passed deterministic checks. Exercises are still filtered by your reported limitations, equipment, and daily recovery.",
    urgentCareWarning: URGENT_SYMPTOM_NOTICE,
    forceBalancedNutritionNoCalories,
    appliedRules,
  };
}

export function filterExercisesBySafety(
  ctx: SafetyContext,
  candidates: ExerciseSpec[] = EXERCISE_LIBRARY
): {
  allowed: ExerciseSpec[];
  decisions: ExerciseSafetyDecision[];
  usedSafeFallback: boolean;
} {
  const equipmentSet = new Set(["bodyweight", ...ctx.availableEquipment.map((e) => e.toLowerCase())]);
  const blockedContras = new Set<string>();

  for (const pain of ctx.painAreas) {
    const mapped = PAIN_TO_CONTRAINDICATION[pain.toLowerCase()];
    if (mapped) {
      mapped.forEach((c) => blockedContras.add(c));
    }
    blockedContras.add(pain.toLowerCase());
  }

  const avoidTerms = ctx.movementsToAvoid.map((m) => m.toLowerCase().trim()).filter(Boolean);
  const lowRecovery =
    (ctx.readinessScore !== undefined && ctx.readinessScore <= 2) ||
    (ctx.fatigueLevel !== undefined && ctx.fatigueLevel >= 4) ||
    (ctx.sorenessLevel !== undefined && ctx.sorenessLevel >= 4);

  const decisions: ExerciseSafetyDecision[] = candidates.map((exercise) => {
    const reasons: string[] = [];

    if (!equipmentSet.has(exercise.equipment.toLowerCase())) {
      reasons.push(`Requires ${exercise.equipment.replace("_", " ")} (not in available equipment)`);
    }

    if (ctx.lowImpactOnly && !exercise.isLowImpact) {
      reasons.push("Excluded by low-impact safety preference");
    }

    for (const contra of exercise.contraindications) {
      if (blockedContras.has(contra)) {
        reasons.push(`Excluded due to reported limitation (${contra.replaceAll("_", " ")})`);
      }
    }

    if (avoidTerms.some((term) => exercise.name.toLowerCase().includes(term) || exercise.movementPattern.includes(term))) {
      reasons.push("Excluded by user movements-to-avoid preference");
    }

    if (ctx.trainingExperience === "beginner" && exercise.skillLevel === "advanced") {
      reasons.push("Advanced skill prerequisite exceeds current beginner level");
    }

    if (lowRecovery && exercise.skillLevel === "advanced") {
      reasons.push("High-demand movement held back due to low recovery / high fatigue");
    }

    if (
      (ctx.ageBand === "55-64" || ctx.ageBand === "65+") &&
      !exercise.isLowImpact
    ) {
      reasons.push("Higher-impact movement filtered for joint-friendly older adult progression");
    }

    return {
      exercise,
      allowed: reasons.length === 0,
      exclusionReasons: reasons,
    };
  });

  const allowed = decisions.filter((d) => d.allowed).map((d) => d.exercise);
  if (allowed.length > 0) {
    return { allowed, decisions, usedSafeFallback: false };
  }

  // Never bypass safety filter; return gentle mobility fallback if safe, or empty
  const safeMobility = EXERCISE_LIBRARY.filter(
    (ex) =>
      ex.movementPattern === "mobility" &&
      !ex.contraindications.some((c) => blockedContras.has(c))
  );

  return {
    allowed: safeMobility,
    decisions,
    usedSafeFallback: true,
  };
}
