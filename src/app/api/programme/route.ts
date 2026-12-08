import { NextResponse } from "next/server";
import { EXERCISE_MAP } from "@/data/exercises";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getUserSafetyContext, provisionUserProgrammeAndMeals } from "@/lib/programme-service";
import { evaluateProgrammeEligibility } from "@/lib/safety";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await provisionUserProgrammeAndMeals(userId);
  const safetyCtx = await getUserSafetyContext(userId);
  const eligibility = evaluateProgrammeEligibility(safetyCtx);

  const programme = await prisma.workoutProgramme.findFirst({
    where: { userId },
    include: {
      weeks: {
        orderBy: { weekNumber: "asc" },
        include: {
          days: {
            orderBy: { dayNumber: "asc" },
            include: {
              sessions: {
                where: { isShuffled: false },
                take: 1,
                include: {
                  exercises: {
                    orderBy: { orderIndex: "asc" },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  const favorites = await prisma.favoriteWorkout.findMany({
    where: { userId },
    select: { id: true, dayId: true, title: true },
  });

  return NextResponse.json({
    eligibility,
    programme,
    favorites,
  });
}

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const action = body?.action as string;

    if (action === "pause" || action === "resume") {
      const safetyCtx = await getUserSafetyContext(userId);
      const eligibility = evaluateProgrammeEligibility(safetyCtx);
      const nextStatus =
        action === "pause"
          ? "paused"
          : eligibility.allowed
            ? "active"
            : "blocked_clearance";

      await prisma.workoutProgramme.updateMany({
        where: { userId },
        data: { status: nextStatus },
      });
      return NextResponse.json({ ok: true, status: nextStatus });
    }

    if (action === "reset_cycle") {
      await prisma.workoutProgramme.deleteMany({ where: { userId } });
      await provisionUserProgrammeAndMeals(userId);
      return NextResponse.json({ ok: true });
    }

    if (action === "substitute_exercise") {
      const workoutExerciseId = String(body?.workoutExerciseId || "");
      const replacementExerciseId = String(body?.replacementExerciseId || "");
      const replacement = EXERCISE_MAP.get(replacementExerciseId);
      if (!workoutExerciseId || !replacement) {
        return NextResponse.json({ error: "Invalid substitution request." }, { status: 400 });
      }

      const target = await prisma.workoutExercise.findUnique({
        where: { id: workoutExerciseId },
        include: { session: true },
      });
      if (!target || target.session.userId !== userId) {
        return NextResponse.json({ error: "Exercise record not found." }, { status: 404 });
      }

      await prisma.workoutExercise.update({
        where: { id: workoutExerciseId },
        data: {
          exerciseId: replacement.id,
          exerciseName: replacement.name,
          equipment: replacement.equipment,
          difficulty: replacement.skillLevel,
          regressionId: replacement.regressionId,
          progressionId: replacement.progressionId,
          instructions: replacement.instructions,
          formCuesJson: JSON.stringify(replacement.formCues),
          contraindicationsJson: JSON.stringify(replacement.contraindications),
          verificationStatus: "user_substituted",
        },
      });

      if (target.session.dayId) {
        await prisma.programmeDay.update({
          where: { id: target.session.dayId },
          data: { status: "modified" },
        });
      }

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported programme action." }, { status: 400 });
  } catch (err) {
    console.error("Programme POST error:", err);
    return NextResponse.json({ error: "Programme update failed." }, { status: 500 });
  }
}
