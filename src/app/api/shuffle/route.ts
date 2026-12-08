import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getUserSafetyContext } from "@/lib/programme-service";
import { generateAdaptiveShuffleWorkout } from "@/lib/recommender";

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const selectedEquipment: string[] = Array.isArray(body?.equipment)
      ? body.equipment.map(String)
      : ["bodyweight"];
    if (!selectedEquipment.includes("bodyweight")) {
      selectedEquipment.unshift("bodyweight");
    }

    const rawLevel = Number(body?.level ?? 1);
    const level: 1 | 2 | 3 = rawLevel >= 3 ? 3 : rawLevel === 2 ? 2 : 1;

    const baseCtx = await getUserSafetyContext(userId);
    const user = await prisma.userProfile.findUnique({
      where: { id: userId },
      include: { goals: true },
    });

    const recentLogs = await prisma.workoutLog.findMany({
      where: { userId },
      orderBy: { completedAt: "desc" },
      take: 3,
      include: { session: { include: { exercises: true } } },
    });
    const recentExerciseIds = recentLogs.flatMap((l) =>
      l.session.exercises.map((e) => e.exerciseId).filter((id): id is string => Boolean(id))
    );

    const result = generateAdaptiveShuffleWorkout({
      safetyContext: {
        ...baseCtx,
        availableEquipment: selectedEquipment,
      },
      goals: user?.goals.map((g) => g.goalType) ?? ["core_strength"],
      preferredDurationMin: user?.sessionDurationMin ?? 10,
      recentExerciseIds,
      targetLevelOverride: level,
    });

    if (result.eligibilityBlocked) {
      return NextResponse.json({ result, sessionId: null }, { status: 200 });
    }

    const session = await prisma.workoutSession.create({
      data: {
        userId,
        isShuffled: true,
        shuffleEquipmentJson: JSON.stringify(selectedEquipment),
        shuffleLevel: level,
        warmUpText: "2-minute gentle spine & hip prep before starting your shuffled circuit.",
        coolDownText: "60s diaphragmatic breathing and gentle low-back release.",
        totalDurationSec: result.totalDurationSeconds,
      },
    });

    const halfIdx = Math.ceil(result.exercises.length / 2);
    let order = 1;
    for (let i = 0; i < result.exercises.length; i++) {
      if (i === halfIdx && result.restSeconds > 0) {
        await prisma.workoutExercise.create({
          data: {
            sessionId: session.id,
            exerciseId: null,
            orderIndex: order++,
            isRestInterval: true,
            exerciseName: "Rest",
            restSeconds: result.restSeconds,
            verificationStatus: "rules_generated",
          },
        });
      }
      const item = result.exercises[i];
      await prisma.workoutExercise.create({
        data: {
          sessionId: session.id,
          exerciseId: item.exercise.id,
          orderIndex: order++,
          isRestInterval: false,
          exerciseName: item.exercise.name,
          sets: 1,
          durationSeconds: item.durationSeconds,
          targetMuscleGroupsJson: JSON.stringify(item.exercise.primaryMuscles),
          equipment: item.exercise.equipment,
          difficulty: item.exercise.skillLevel,
          regressionId: item.exercise.regressionId,
          progressionId: item.exercise.progressionId,
          instructions: item.exercise.instructions,
          formCuesJson: JSON.stringify(item.exercise.formCues),
          contraindicationsJson: JSON.stringify(item.exercise.contraindications),
          sourceReference: `Shuffle (${result.engineVersion})`,
          verificationStatus: "rules_generated",
        },
      });
    }

    const avgScore =
      result.exercises.length > 0
        ? result.exercises.reduce((s, e) => s + e.score.total, 0) / result.exercises.length
        : 0;

    await prisma.recommendation.create({
      data: {
        userId,
        contextType: "shuffle",
        targetId: session.id,
        score: avgScore,
        engineVersion: result.engineVersion,
        isRulesBasedOnly: true,
        explanation: {
          create: {
            reasonSummary: result.explanationSummary,
            scoreBreakdownJson: JSON.stringify(
              result.exercises.map((e) => ({
                exerciseId: e.exercise.id,
                exerciseName: e.exercise.name,
                score: e.score,
                reason: e.selectionReason,
              }))
            ),
            excludedItemsJson: JSON.stringify(result.excluded),
            safetyRulesAppliedJson: JSON.stringify(result.safetyRulesApplied),
          },
        },
      },
    });

    const createdSession = await prisma.workoutSession.findUnique({
      where: { id: session.id },
      include: { exercises: { orderBy: { orderIndex: "asc" } } },
    });

    return NextResponse.json({
      result,
      session: createdSession,
    });
  } catch (err) {
    console.error("Shuffle error:", err);
    return NextResponse.json({ error: "Failed to generate shuffled workout." }, { status: 500 });
  }
}
