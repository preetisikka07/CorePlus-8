import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  getUserSafetyContext,
  provisionUserProgrammeAndMeals,
  safeJsonArray,
} from "@/lib/programme-service";
import { evaluateProgrammeEligibility } from "@/lib/safety";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profile = await prisma.userProfile.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      displayName: true,
      ageBand: true,
      sexForCalculation: true,
      genderPronouns: true,
      heightCm: true,
      currentWeightKg: true,
      trainingExperience: true,
      activityLevel: true,
      exerciseEnvironment: true,
      sessionDurationMin: true,
      unitSystem: true,
      somatotypeOptional: true,
      sleepHoursAvg: true,
      recoveryBaseline: true,
      location: true,
      healthSyncEnabled: true,
      dailyStepGoal: true,
      isPro: true,
      hasProDmUpgrade: true,
      goals: { orderBy: { priority: "asc" } },
      healthScreening: true,
      availability: true,
      equipment: true,
      dietaryPreference: true,
      consentRecords: true,
      notificationPref: true,
    },
  });

  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  const safetyCtx = await getUserSafetyContext(userId);
  const eligibility = evaluateProgrammeEligibility(safetyCtx);

  return NextResponse.json({
    profile: {
      ...profile,
      healthScreening: profile.healthScreening
        ? {
            ...profile.healthScreening,
            painAreas: safeJsonArray(profile.healthScreening.painAreasJson),
            movementsToAvoid: safeJsonArray(profile.healthScreening.movementsToAvoidJson),
          }
        : null,
      dietaryPreference: profile.dietaryPreference
        ? {
            ...profile.dietaryPreference,
            allergies: safeJsonArray(profile.dietaryPreference.allergiesJson),
            intolerances: safeJsonArray(profile.dietaryPreference.intolerancesJson),
            culturalPreferences: safeJsonArray(
              profile.dietaryPreference.culturalPreferencesJson
            ),
            dislikedFoods: safeJsonArray(profile.dietaryPreference.dislikedFoodsJson),
          }
        : null,
    },
    eligibility,
  });
}

export async function PUT(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    await prisma.userProfile.update({
      where: { id: userId },
      data: {
        displayName: body.displayName ?? undefined,
        ageBand: body.ageBand ?? undefined,
        sexForCalculation: body.sexForCalculation ?? undefined,
        genderPronouns: body.genderPronouns ?? undefined,
        heightCm: body.heightCm !== undefined ? Number(body.heightCm) || null : undefined,
        currentWeightKg:
          body.currentWeightKg !== undefined ? Number(body.currentWeightKg) || null : undefined,
        trainingExperience: body.trainingExperience ?? undefined,
        activityLevel: body.activityLevel ?? undefined,
        exerciseEnvironment: body.exerciseEnvironment ?? undefined,
        sessionDurationMin:
          body.sessionDurationMin !== undefined ? Number(body.sessionDurationMin) : undefined,
        unitSystem: body.unitSystem ?? undefined,
        somatotypeOptional: body.somatotypeOptional ?? undefined,
        sleepHoursAvg:
          body.sleepHoursAvg !== undefined ? Number(body.sleepHoursAvg) || null : undefined,
        location: body.location ?? undefined,
        healthSyncEnabled:
          body.healthSyncEnabled !== undefined ? Boolean(body.healthSyncEnabled) : undefined,
      },
    });

    if (body.futureMlConsent !== undefined) {
      const minorBlocked = Boolean(body.healthScreening?.isUnder18) || body.ageBand === "under_18";
      const granted = minorBlocked ? false : Boolean(body.futureMlConsent);
      await prisma.consentRecord.upsert({
        where: { userId_consentType: { userId, consentType: "future_ml_analytics" } },
        update: { granted },
        create: { userId, consentType: "future_ml_analytics", granted },
      });
    }

    if (Array.isArray(body.goals)) {
      await prisma.userGoal.deleteMany({ where: { userId } });
      for (let i = 0; i < body.goals.length; i++) {
        await prisma.userGoal.create({
          data: { userId, goalType: String(body.goals[i]), priority: i + 1 },
        });
      }
    }

    if (body.healthScreening) {
      const hs = body.healthScreening;
      const isUnder18 = Boolean(hs.isUnder18) || body.ageBand === "under_18";
      const medicalRequired = Boolean(hs.hasCardioOrMedFlags || hs.pregnancyOrPostpartum);
      await prisma.healthScreening.upsert({
        where: { userId },
        update: {
          isUnder18,
          hasPainOrInjury: Boolean(hs.hasPainOrInjury),
          painAreasJson: JSON.stringify(Array.isArray(hs.painAreas) ? hs.painAreas : []),
          movementsToAvoidJson: JSON.stringify(
            Array.isArray(hs.movementsToAvoid) ? hs.movementsToAvoid : []
          ),
          hasCardioOrMedFlags: Boolean(hs.hasCardioOrMedFlags),
          pregnancyOrPostpartum: Boolean(hs.pregnancyOrPostpartum),
          eatingDisorderHistory: Boolean(hs.eatingDisorderHistory),
          medicalClearanceRequired: medicalRequired,
          clinicianCleared: Boolean(hs.clinicianCleared),
          notes: hs.notes ?? null,
        },
        create: {
          userId,
          isUnder18,
          hasPainOrInjury: Boolean(hs.hasPainOrInjury),
          painAreasJson: JSON.stringify(Array.isArray(hs.painAreas) ? hs.painAreas : []),
          movementsToAvoidJson: JSON.stringify(
            Array.isArray(hs.movementsToAvoid) ? hs.movementsToAvoid : []
          ),
          hasCardioOrMedFlags: Boolean(hs.hasCardioOrMedFlags),
          pregnancyOrPostpartum: Boolean(hs.pregnancyOrPostpartum),
          eatingDisorderHistory: Boolean(hs.eatingDisorderHistory),
          medicalClearanceRequired: medicalRequired,
          clinicianCleared: Boolean(hs.clinicianCleared),
          notes: hs.notes ?? null,
        },
      });
    }

    if (Array.isArray(body.availableEquipment)) {
      const allKeys = [
        "bodyweight",
        "tennis_ball",
        "chinup_bar",
        "dumbbell",
        "resistance_band",
        "physioball",
      ];
      for (const key of allKeys) {
        const available = key === "bodyweight" || body.availableEquipment.includes(key);
        await prisma.equipmentInventory.upsert({
          where: { userId_equipmentKey: { userId, equipmentKey: key } },
          update: { available },
          create: { userId, equipmentKey: key, available },
        });
      }
    }

    if (body.dietaryPreference) {
      const dp = body.dietaryPreference;
      await prisma.dietaryPreference.upsert({
        where: { userId },
        update: {
          dietaryPattern: dp.dietaryPattern ?? "omnivore",
          allergiesJson: JSON.stringify(Array.isArray(dp.allergies) ? dp.allergies : []),
          intolerancesJson: JSON.stringify(Array.isArray(dp.intolerances) ? dp.intolerances : []),
          culturalPreferencesJson: JSON.stringify(
            Array.isArray(dp.culturalPreferences) ? dp.culturalPreferences : ["indian", "global"]
          ),
          dislikedFoodsJson: JSON.stringify(
            Array.isArray(dp.dislikedFoods) ? dp.dislikedFoods : []
          ),
          useBalancedNoCalorie: Boolean(dp.useBalancedNoCalorie),
        },
        create: {
          userId,
          dietaryPattern: dp.dietaryPattern ?? "omnivore",
          allergiesJson: JSON.stringify(Array.isArray(dp.allergies) ? dp.allergies : []),
          intolerancesJson: JSON.stringify(Array.isArray(dp.intolerances) ? dp.intolerances : []),
          culturalPreferencesJson: JSON.stringify(
            Array.isArray(dp.culturalPreferences) ? dp.culturalPreferences : ["indian", "global"]
          ),
          dislikedFoodsJson: JSON.stringify(
            Array.isArray(dp.dislikedFoods) ? dp.dislikedFoods : []
          ),
          useBalancedNoCalorie: Boolean(dp.useBalancedNoCalorie),
        },
      });
    }

    const safetyCtx = await getUserSafetyContext(userId);
    const eligibility = evaluateProgrammeEligibility(safetyCtx);

    await prisma.workoutProgramme.updateMany({
      where: { userId },
      data: { status: eligibility.allowed ? "active" : "blocked_clearance" },
    });

    if (!eligibility.allowed) {
      await prisma.safetyEvent.create({
        data: {
          userId,
          eventType:
            eligibility.status === "blocked_minor" ? "minor_gate" : "medical_clearance_pause",
          severity: "critical_stop",
          triggerSource: "onboarding_screening",
          messageShown: eligibility.headline,
          actionTaken: "Automated adult programme assignment paused.",
        },
      });
    }

    await provisionUserProgrammeAndMeals(userId);

    return NextResponse.json({ ok: true, eligibility });
  } catch (err) {
    console.error("Onboarding update error:", err);
    return NextResponse.json({ error: "Failed to save onboarding settings." }, { status: 500 });
  }
}
