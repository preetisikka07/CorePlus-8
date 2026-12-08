import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { EXERCISE_LIBRARY } from "../src/data/exercises";
import { FOOD_CATALOG } from "../src/data/nutrition";
import { provisionUserProgrammeAndMeals } from "../src/lib/programme-service";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Exercise library...");
  for (const ex of EXERCISE_LIBRARY) {
    await prisma.exercise.upsert({
      where: { id: ex.id },
      update: {
        name: ex.name,
        primaryMusclesJson: JSON.stringify(ex.primaryMuscles),
        secondaryMusclesJson: JSON.stringify(ex.secondaryMuscles),
        movementPattern: ex.movementPattern,
        equipment: ex.equipment,
        skillLevel: ex.skillLevel,
        impactLevel: ex.impactLevel,
        requiredSpace: ex.requiredSpace,
        instructions: ex.instructions,
        formCuesJson: JSON.stringify(ex.formCues),
        commonErrorsJson: JSON.stringify(ex.commonErrors),
        defaultDurationSec: ex.defaultDurationSec,
        restGuidanceSec: ex.restGuidanceSec,
        regressionId: ex.regressionId,
        progressionId: ex.progressionId,
        substitutionsJson: JSON.stringify(ex.substitutions),
        contraindicationsJson: JSON.stringify(ex.contraindications),
        accessibilityNotes: ex.accessibilityNotes,
        isLowImpact: ex.isLowImpact,
      },
      create: {
        id: ex.id,
        name: ex.name,
        primaryMusclesJson: JSON.stringify(ex.primaryMuscles),
        secondaryMusclesJson: JSON.stringify(ex.secondaryMuscles),
        movementPattern: ex.movementPattern,
        equipment: ex.equipment,
        skillLevel: ex.skillLevel,
        impactLevel: ex.impactLevel,
        requiredSpace: ex.requiredSpace,
        instructions: ex.instructions,
        formCuesJson: JSON.stringify(ex.formCues),
        commonErrorsJson: JSON.stringify(ex.commonErrors),
        defaultDurationSec: ex.defaultDurationSec,
        restGuidanceSec: ex.restGuidanceSec,
        regressionId: ex.regressionId,
        progressionId: ex.progressionId,
        substitutionsJson: JSON.stringify(ex.substitutions),
        contraindicationsJson: JSON.stringify(ex.contraindications),
        accessibilityNotes: ex.accessibilityNotes,
        isLowImpact: ex.isLowImpact,
      },
    });
  }

  console.log("Seeding Food catalog...");
  for (const food of FOOD_CATALOG) {
    await prisma.foodItem.upsert({
      where: { id: food.id },
      update: {
        name: food.name,
        category: food.category,
        regionTag: food.regionTag,
        servingSize: food.servingSize,
        caloriesEst: food.caloriesEst,
        proteinG: food.proteinG,
        carbsG: food.carbsG,
        fatG: food.fatG,
        fibreG: food.fibreG,
        dietaryTagsJson: JSON.stringify(food.dietaryTags),
        allergenTagsJson: JSON.stringify(food.allergenTags),
        sourceLabel: food.sourceLabel,
      },
      create: {
        id: food.id,
        name: food.name,
        category: food.category,
        regionTag: food.regionTag,
        servingSize: food.servingSize,
        caloriesEst: food.caloriesEst,
        proteinG: food.proteinG,
        carbsG: food.carbsG,
        fatG: food.fatG,
        fibreG: food.fibreG,
        dietaryTagsJson: JSON.stringify(food.dietaryTags),
        allergenTagsJson: JSON.stringify(food.allergenTags),
        sourceLabel: food.sourceLabel,
      },
    });
  }

  console.log("Seeding demo adult user...");
  const demoEmail = "demo@corepulse.local";
  const passwordHash = await bcrypt.hash("CorePulseDemo123!", 10);

  const user = await prisma.userProfile.upsert({
    where: { email: demoEmail },
    update: {},
    create: {
      email: demoEmail,
      passwordHash,
      displayName: "Demo Athlete",
      ageBand: "25-34",
      sexForCalculation: "prefer_not_to_say",
      genderPronouns: "prefer_not_to_say",
      trainingExperience: "beginner",
      activityLevel: "moderately_active",
      exerciseEnvironment: "home",
      sessionDurationMin: 15,
      unitSystem: "metric",
      location: "IN",
    },
  });

  await prisma.userGoal.upsert({
    where: { id: "demo-goal-1" },
    update: {},
    create: {
      id: "demo-goal-1",
      userId: user.id,
      goalType: "core_strength",
      priority: 1,
    },
  });

  await prisma.healthScreening.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      isUnder18: false,
      hasPainOrInjury: false,
      hasCardioOrMedFlags: false,
      pregnancyOrPostpartum: false,
      eatingDisorderHistory: false,
      medicalClearanceRequired: false,
      clinicianCleared: true,
    },
  });

  await prisma.trainingAvailability.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      daysPerWeek: 5,
      preferredDaysJson: "[1,2,4,5,6]",
      sessionDurationMin: 15,
    },
  });

  for (const eq of ["bodyweight", "tennis_ball"]) {
    await prisma.equipmentInventory.upsert({
      where: { userId_equipmentKey: { userId: user.id, equipmentKey: eq } },
      update: { available: true },
      create: { userId: user.id, equipmentKey: eq, available: true },
    });
  }

  await prisma.dietaryPreference.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      dietaryPattern: "omnivore",
      allergiesJson: "[]",
      intolerancesJson: "[]",
      culturalPreferencesJson: JSON.stringify(["indian", "global"]),
      dislikedFoodsJson: "[]",
      useBalancedNoCalorie: false,
    },
  });

  await prisma.notificationPreference.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      workoutReminders: true,
      mealReminders: true,
      recoveryReminders: true,
    },
  });

  await prisma.consentRecord.upsert({
    where: { userId_consentType: { userId: user.id, consentType: "health_data" } },
    update: {},
    create: {
      userId: user.id,
      consentType: "health_data",
      granted: true,
      version: "1.0",
    },
  });

  await provisionUserProgrammeAndMeals(user.id);

  console.log("Seeding community peer profiles and initial posts...");
  const peers = [
    {
      email: "aarav@corepulse.local",
      displayName: "Aarav Sharma",
      bio: "Week 3 core progression — focusing on steady Marching Planks & Indian home-cooked meals.",
      avatarColor: "#2563eb",
      plankBest: 75,
      postText: "Just wrapped Week 1 Day 2! Bent Knee Windshield Wipers felt super controlled today.",
    },
    {
      email: "priya@corepulse.local",
      displayName: "Priya Nair",
      bio: "Consistent 5-day core & mobility routine. Zero skipping rest days!",
      avatarColor: "#059669",
      plankBest: 90,
      postText: "Tip for anyone on Day 4: keep lower back gently anchored on Flutter Kicks — huge difference!",
    },
    {
      email: "rohan@corepulse.local",
      displayName: "Rohan Verma",
      bio: "Training at home with bodyweight + resistance bands.",
      avatarColor: "#d97706",
      plankBest: 65,
      postText: "Swapped Mountain Climbers for Slow Standing Knee Marches on a sore day — consistency > ego.",
    },
  ];

  const peerUsers: { id: string; displayName: string; postText: string }[] = [];
  for (const p of peers) {
    const peerUser = await prisma.userProfile.upsert({
      where: { email: p.email },
      update: { bio: p.bio, avatarColor: p.avatarColor, isEnrolled: true },
      create: {
        email: p.email,
        passwordHash,
        displayName: p.displayName,
        bio: p.bio,
        avatarColor: p.avatarColor,
        isEnrolled: true,
        ageBand: "25-34",
        trainingExperience: "intermediate",
      },
    });
    peerUsers.push({ id: peerUser.id, displayName: p.displayName, postText: p.postText });

    const existingPr = await prisma.progressMetric.findFirst({
      where: { userId: peerUser.id, metricType: "plank_hold" },
    });
    if (!existingPr) {
      await prisma.progressMetric.create({
        data: {
          userId: peerUser.id,
          metricType: "plank_hold",
          value: p.plankBest,
          unit: "seconds",
          notes: "Forearm Plank Hold PR",
        },
      });
    }
  }

  const existingPosts = await prisma.communityPost.count();
  if (existingPosts === 0) {
    for (const pu of peerUsers) {
      await prisma.communityPost.create({
        data: {
          authorId: pu.id,
          contentText: pu.postText,
          mediaType: "none",
          postSource: "direct",
        },
      });
    }
  }

  console.log("Seed complete.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
