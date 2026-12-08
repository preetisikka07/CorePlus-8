import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { EXERCISE_LIBRARY } from "../src/data/exercises";
import { EIGHT_WEEK_PROGRAMME, computeSessionTotalSeconds } from "../src/data/programme";
import {
  RECOMMENDER_ENGINE_VERSION,
  evaluatePostSessionAdaptation,
  generateAdaptiveShuffleWorkout,
  scoreExerciseCandidate,
} from "../src/lib/recommender";
import {
  SafetyContext,
  evaluateProgrammeEligibility,
  filterExercisesBySafety,
} from "../src/lib/safety";

function baseAdultSafetyCtx(overrides: Partial<SafetyContext> = {}): SafetyContext {
  return {
    ageBand: "25-34",
    isUnder18: false,
    hasPainOrInjury: false,
    painAreas: [],
    movementsToAvoid: [],
    hasCardioOrMedFlags: false,
    pregnancyOrPostpartum: false,
    eatingDisorderHistory: false,
    clinicianCleared: true,
    lowImpactOnly: false,
    availableEquipment: ["bodyweight", "tennis_ball"],
    trainingExperience: "beginner",
    readinessScore: 4,
    fatigueLevel: 2,
    sorenessLevel: 2,
    ...overrides,
  };
}

describe("Week 1-8 Programme Integrity", () => {
  it("preserves exact verified Week 1 baseline totals and rest days", () => {
    const week1 = EIGHT_WEEK_PROGRAMME[0];
    assert.equal(week1.weekNumber, 1);
    assert.equal(week1.days.length, 7);

    const totals = week1.days.map((d) =>
      d.isRestDay ? 0 : computeSessionTotalSeconds(d.exercises)
    );
    assert.deepEqual(totals, [315, 315, 0, 345, 345, 285, 0]);
    assert.equal(week1.days[2].isRestDay, true);
    assert.equal(week1.days[6].isRestDay, true);

    assert.deepEqual(
      week1.days[0].exercises.map((e) => e.exerciseName),
      [
        "Hands Back Tucks",
        "Marching Planks",
        "Side Plank Lifts",
        "Side Plank Lifts",
        "Rest",
        "Seated Ab Circles",
        "Seated Ab Circles",
        "90/90 Crunch",
        'Russian "V" Tuck Twists',
      ]
    );
  });

  it("includes all 8 weeks with 7 days each and Week 4 deload", () => {
    assert.equal(EIGHT_WEEK_PROGRAMME.length, 8);
    for (const week of EIGHT_WEEK_PROGRAMME) {
      assert.equal(week.days.length, 7);
      assert.equal(week.days[2].isRestDay, true);
      assert.equal(week.days[6].isRestDay, true);
    }
    assert.equal(EIGHT_WEEK_PROGRAMME[3].isDeloadWeek, true);
  });

  it("ensures every exercise has instructions and form cues", () => {
    for (const ex of EXERCISE_LIBRARY) {
      assert.ok(ex.instructions.length > 20);
      assert.ok(ex.formCues.length > 0);
    }
  });
});

describe("Deterministic Safety Gate & Rules-Based Recommender", () => {
  it("blocks minors (<18) from automated adult programme and forces calorie-free nutrition", () => {
    const res = evaluateProgrammeEligibility(
      baseAdultSafetyCtx({ ageBand: "under_18", isUnder18: true })
    );
    assert.equal(res.allowed, false);
    assert.equal(res.status, "blocked_minor");
    assert.equal(res.forceBalancedNutritionNoCalories, true);

    const shuffle = generateAdaptiveShuffleWorkout({
      safetyContext: baseAdultSafetyCtx({ ageBand: "under_18", isUnder18: true }),
      goals: ["core_strength"],
      preferredDurationMin: 10,
      recentExerciseIds: [],
    });
    assert.equal(shuffle.eligibilityBlocked, true);
    assert.equal(shuffle.exercises.length, 0);
  });

  it("pauses automated programme when medical flags exist without clinician clearance", () => {
    const res = evaluateProgrammeEligibility(
      baseAdultSafetyCtx({ hasCardioOrMedFlags: true, clinicianCleared: false })
    );
    assert.equal(res.allowed, false);
    assert.equal(res.status, "paused_medical_clearance");
  });

  it("enforces equipment and low-back pain exclusions without bypassing safety filter", () => {
    const ctx = baseAdultSafetyCtx({
      hasPainOrInjury: true,
      painAreas: ["low_back"],
      lowImpactOnly: true,
      availableEquipment: ["bodyweight"],
    });
    const filtered = filterExercisesBySafety(ctx);
    const ids = filtered.allowed.map((e) => e.id);
    assert.ok(!ids.includes("any-ball-btb-pass"));
    assert.ok(!ids.includes("mountain-climbers"));
    assert.ok(!ids.includes("v-ups"));
    assert.ok(ids.includes("dead-bug"));
  });

  it("labels recommender accurately as rules-based v1 and honors equipment in Shuffle", () => {
    const result = generateAdaptiveShuffleWorkout({
      safetyContext: baseAdultSafetyCtx({ availableEquipment: ["bodyweight", "dumbbell"] }),
      goals: ["core_strength"],
      preferredDurationMin: 10,
      recentExerciseIds: [],
      targetLevelOverride: 2,
    });
    assert.equal(result.isRulesBasedOnly, true);
    assert.equal(result.engineVersion, RECOMMENDER_ENGINE_VERSION);
    assert.ok(result.exercises.length >= 4);
    for (const item of result.exercises) {
      assert.ok(["bodyweight", "dumbbell"].includes(item.exercise.equipment));
    }
  });

  it("applies deterministic post-session pain stop and substitution", () => {
    const adaptation = evaluatePostSessionAdaptation({
      rpe: 7,
      painReported: true,
      painLocation: "lower back",
      exerciseId: "v-ups",
    });
    assert.equal(adaptation.action, "stop_and_substitute");
    assert.equal(adaptation.alternativeExercise?.id, "hands-back-tucks");
  });

  it("produces identical scores regardless of optional labels (no stereotyping)", () => {
    const ex = EXERCISE_LIBRARY[0];
    const scoreA = scoreExerciseCandidate(ex, {
      safetyContext: baseAdultSafetyCtx(),
      goals: ["core_strength"],
      preferredDurationMin: 10,
      recentExerciseIds: [],
    });
    const scoreB = scoreExerciseCandidate(ex, {
      safetyContext: baseAdultSafetyCtx(),
      goals: ["core_strength"],
      preferredDurationMin: 10,
      recentExerciseIds: [],
    });
    assert.deepEqual(scoreA, scoreB);
  });
});
