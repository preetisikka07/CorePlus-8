import { EXERCISE_MAP } from "@/data/exercises";
import { computeSessionTotalSeconds } from "@/data/programme";
import { TRAINING_TRACKS, TrainingTrackKey, buildTrackProgramme } from "@/data/tracks";
import { MEAL_TEMPLATES, MealSlot } from "@/data/nutrition";
import { prisma } from "./db";
import { filterMealsSafely } from "./nutrition-engine";
import { evaluateProgrammeEligibility, filterExercisesBySafety, SafetyContext } from "./safety";
import { assignUserToMicroSquad, ensureUserReferralCode } from "./squads";

export async function getUserSafetyContext(userId: string): Promise<SafetyContext> {
  const user = await prisma.userProfile.findUnique({
    where: { id: userId },
    include: {
      healthScreening: true,
      equipment: true,
      recoveryCheckIns: { orderBy: { checkInDate: "desc" }, take: 1 },
    },
  });

  if (!user) {
    throw new Error("User profile not found");
  }

  const latestRecovery = user.recoveryCheckIns[0];
  const hs = user.healthScreening;
  const availableEquipment = user.equipment
    .filter((e) => e.available)
    .map((e) => e.equipmentKey);

  return {
    ageBand: user.ageBand,
    isUnder18: hs?.isUnder18 ?? user.ageBand === "under_18",
    hasPainOrInjury: hs?.hasPainOrInjury ?? false,
    painAreas: hs ? safeJsonArray(hs.painAreasJson) : [],
    movementsToAvoid: hs ? safeJsonArray(hs.movementsToAvoidJson) : [],
    hasCardioOrMedFlags: hs?.hasCardioOrMedFlags ?? false,
    pregnancyOrPostpartum: hs?.pregnancyOrPostpartum ?? false,
    eatingDisorderHistory: hs?.eatingDisorderHistory ?? false,
    clinicianCleared: hs?.clinicianCleared ?? false,
    lowImpactOnly: hs ? safeJsonArray(hs.movementsToAvoidJson).includes("high_impact") : false,
    availableEquipment: availableEquipment.length > 0 ? availableEquipment : ["bodyweight"],
    trainingExperience:
      (user.trainingExperience as "beginner" | "intermediate" | "advanced") || "beginner",
    readinessScore: latestRecovery?.readinessScore,
    fatigueLevel: latestRecovery?.fatigueLevel,
    sorenessLevel: latestRecovery?.sorenessLevel,
  };
}

export function safeJsonArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export async function provisionUserProgrammeAndMeals(
  userId: string,
  options?: { track?: TrainingTrackKey; cycleNumber?: number }
): Promise<void> {
  const ctx = await getUserSafetyContext(userId);
  const eligibility = evaluateProgrammeEligibility(ctx);
  const userRow = await prisma.userProfile.findUnique({
    where: { id: userId },
    select: { selectedTrack: true, isEnrolled: true },
  });

  const desiredTrack =
    options?.track ??
    ((ctx.lowImpactOnly || ctx.painAreas.includes("knee")) && !options?.track
      ? "low_impact_zone2"
      : ((userRow?.selectedTrack as TrainingTrackKey) || "core_finisher"));
  const cycleNumber = options?.cycleNumber ?? 1;

  if (userRow?.isEnrolled) {
    await ensureUserReferralCode(userId);
    await assignUserToMicroSquad(userId, desiredTrack);
  }

  const existingProg = await prisma.workoutProgramme.findFirst({
    where: { userId },
  });

  if (!existingProg) {
    const { allowed: safeExercises } = filterExercisesBySafety(ctx);
    const safeIds = new Set(safeExercises.map((e) => e.id));
    const trackMeta =
      TRAINING_TRACKS.find((t) => t.key === desiredTrack) ?? TRAINING_TRACKS[0];
    const weekSeeds = buildTrackProgramme(desiredTrack, cycleNumber);

    const programme = await prisma.workoutProgramme.create({
      data: {
        userId,
        title:
          cycleNumber > 1
            ? `CorePulse Cycle ${cycleNumber} — ${trackMeta.title}`
            : `CorePulse 8 — ${trackMeta.title}`,
        description: trackMeta.subtitle,
        track: desiredTrack,
        cycleNumber,
        totalWeeks: 8,
        status: eligibility.allowed ? "active" : "blocked_clearance",
      },
    });

    for (const weekSeed of weekSeeds) {
      const week = await prisma.programmeWeek.create({
        data: {
          programmeId: programme.id,
          weekNumber: weekSeed.weekNumber,
          emphasis: weekSeed.emphasis,
          designNotes: weekSeed.designNotes,
          isDeloadWeek: weekSeed.isDeloadWeek,
        },
      });

      for (const daySeed of weekSeed.days) {
        const adaptedExercises = daySeed.exercises.map((item) => {
          if (item.isRestInterval || !item.exerciseId) return item;
          // Preserve verified Week 1 structure unless safety filter blocks an exercise
          if (safeIds.has(item.exerciseId)) return item;
          const spec = EXERCISE_MAP.get(item.exerciseId);
          const subId =
            spec?.substitutions.find((s) => safeIds.has(s)) ??
            (spec?.regressionId && safeIds.has(spec.regressionId) ? spec.regressionId : null) ??
            safeExercises[0]?.id ??
            "cat-cow-thoracic-flow";
          const subSpec = EXERCISE_MAP.get(subId);
          return {
            ...item,
            exerciseId: subId,
            exerciseName: subSpec ? `${subSpec.name} (Safe Alt)` : item.exerciseName,
            verificationStatus: "generated_progression" as const,
          };
        });

        const totalSec = daySeed.isRestDay ? 0 : computeSessionTotalSeconds(adaptedExercises);
        const day = await prisma.programmeDay.create({
          data: {
            weekId: week.id,
            dayNumber: daySeed.dayNumber,
            dayName: daySeed.dayName,
            isRestDay: daySeed.isRestDay,
            sessionType: daySeed.sessionType,
            title: daySeed.title,
            totalDurationSec: totalSec,
            status: "planned",
          },
        });

        if (!daySeed.isRestDay) {
          const session = await prisma.workoutSession.create({
            data: {
              dayId: day.id,
              userId,
              isShuffled: false,
              warmUpText: daySeed.warmUpText,
              coolDownText: daySeed.coolDownText,
              totalDurationSec: totalSec,
            },
          });

          for (let idx = 0; idx < adaptedExercises.length; idx++) {
            const ex = adaptedExercises[idx];
            const spec = ex.exerciseId ? EXERCISE_MAP.get(ex.exerciseId) : undefined;
            await prisma.workoutExercise.create({
              data: {
                sessionId: session.id,
                exerciseId: ex.exerciseId,
                orderIndex: idx + 1,
                isRestInterval: ex.isRestInterval,
                exerciseName: ex.exerciseName,
                sets: ex.sets,
                durationSeconds: ex.durationSeconds,
                restSeconds: ex.restSeconds,
                sideLabel: ex.sideLabel,
                targetMuscleGroupsJson: JSON.stringify(spec?.primaryMuscles ?? []),
                equipment: spec?.equipment ?? "bodyweight",
                difficulty: spec?.skillLevel ?? "basic",
                regressionId: spec?.regressionId ?? null,
                progressionId: spec?.progressionId ?? null,
                instructions: spec?.instructions ?? null,
                formCuesJson: JSON.stringify(spec?.formCues ?? []),
                contraindicationsJson: JSON.stringify(spec?.contraindications ?? []),
                sourceReference: ex.sourceReference,
                verificationStatus: ex.verificationStatus,
              },
            });
          }
        }
      }
    }
  }

  const existingMealPlan = await prisma.mealPlan.findFirst({ where: { userId } });
  if (!existingMealPlan) {
    const dietPref = await prisma.dietaryPreference.findUnique({ where: { userId } });
    const allergies = safeJsonArray(dietPref?.allergiesJson);
    const disliked = safeJsonArray(dietPref?.dislikedFoodsJson);
    const pattern = dietPref?.dietaryPattern ?? "omnivore";
    const balancedMode =
      Boolean(dietPref?.useBalancedNoCalorie) || eligibility.forceBalancedNutritionNoCalories;

    const mealPlan = await prisma.mealPlan.create({
      data: {
        userId,
        title: "Daily Balanced Nutrition Plan",
        dayLabel: "Today",
        balancedMode,
      },
    });

    const slots: MealSlot[] = ["Breakfast", "Snack", "Lunch", "Dinner"];
    for (const slot of slots) {
      const candidates = filterMealsSafely(slot, {
        dietaryPattern: pattern,
        allergies,
        dislikedFoods: disliked,
        forceBalancedNoCalorie: balancedMode,
      });
      const chosen =
        candidates[0] ??
        MEAL_TEMPLATES.find((m) => m.slot === slot && m.allergenTags.length === 0) ??
        MEAL_TEMPLATES.find((m) => m.slot === slot)!;

      await prisma.meal.create({
        data: {
          mealPlanId: mealPlan.id,
          slot,
          title: chosen.title,
          itemsJson: JSON.stringify(chosen.items),
          caloriesEst: balancedMode ? null : chosen.caloriesEst,
          proteinGramsEst: balancedMode ? null : chosen.proteinGramsEst,
          carbsGramsEst: balancedMode ? null : chosen.carbsGramsEst,
          fatGramsEst: balancedMode ? null : chosen.fatGramsEst,
          fibreGramsEst: balancedMode ? null : chosen.fibreGramsEst,
          regionTag: chosen.regionTag,
          dietaryTagsJson: JSON.stringify(chosen.dietaryTags),
          allergenTagsJson: JSON.stringify(chosen.allergenTags),
        },
      });
    }
  }
}
