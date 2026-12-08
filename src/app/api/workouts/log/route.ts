import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isWeekAccessibleForUser } from "@/lib/payments";
import { evaluatePostSessionAdaptation } from "@/lib/recommender";
import { recordStreakCheckIn } from "@/lib/streaks";

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const sessionId = String(body?.sessionId || "");
    const dayId = body?.dayId ? String(body.dayId) : null;
    const status = String(body?.status || "completed"); // completed | skipped | modified
    const rpe = body?.rpe !== undefined ? Number(body.rpe) : 6;
    const painReported = Boolean(body?.painReported);
    const painLocation = body?.painLocation ? String(body.painLocation) : undefined;

    const session = await prisma.workoutSession.findUnique({
      where: { id: sessionId },
      include: {
        exercises: { orderBy: { orderIndex: "asc" } },
        day: { include: { week: { include: { programme: true } } } },
      },
    });
    if (!session || session.userId !== userId) {
      return NextResponse.json({ error: "Workout session not found." }, { status: 404 });
    }

    if (session.day?.week) {
      const user = await prisma.userProfile.findUnique({
        where: { id: userId },
        select: {
          isPro: true,
          hasProDmUpgrade: true,
          subscriptionExpiresAt: true,
          rewardedWeek5UnlockUntil: true,
        },
      });
      const weekNum = session.day.week.weekNumber;
      const cycleNum = session.day.week.programme?.cycleNumber ?? 1;
      if (!isWeekAccessibleForUser(weekNum, cycleNum, user)) {
        return NextResponse.json(
          {
            error: `Week ${weekNum} is locked on Free tier. Upgrade to CorePulse Pro (₹99/mo) or watch a rewarded ad for a 24h Week 5 Day 1 preview.`,
            paywallRequired: true,
            weekNumber: weekNum,
            cycleNumber: cycleNum,
          },
          { status: 402 }
        );
      }
    }

    const log = await prisma.workoutLog.create({
      data: {
        userId,
        sessionId,
        dayId,
        status,
        rpe: Number.isFinite(rpe) ? rpe : null,
        completedSetsJson: JSON.stringify(body?.completedSets ?? []),
        actualDurationSec:
          body?.actualDurationSec !== undefined
            ? Number(body.actualDurationSec)
            : session.totalDurationSec,
        loadNotes: body?.loadNotes ? String(body.loadNotes) : null,
        painReported,
        painLocation: painLocation ?? null,
        notes: body?.notes ? String(body.notes) : null,
      },
    });

    if (dayId) {
      await prisma.programmeDay.updateMany({
        where: { id: dayId },
        data: { status: status === "skipped" ? "skipped" : status === "modified" ? "modified" : "completed" },
      });
    }

    const streak =
      status === "completed" || status === "modified"
        ? await recordStreakCheckIn(userId)
        : null;

    const latestRecovery = await prisma.recoveryCheckIn.findFirst({
      where: { userId },
      orderBy: { checkInDate: "desc" },
    });

    const firstExId = session.exercises.find((e) => !e.isRestInterval)?.exerciseId ?? undefined;
    const adaptation = evaluatePostSessionAdaptation({
      rpe,
      painReported,
      painLocation,
      readinessScore: latestRecovery?.readinessScore,
      fatigueLevel: latestRecovery?.fatigueLevel,
      sorenessLevel: latestRecovery?.sorenessLevel,
      exerciseId: body?.provokingExerciseId ? String(body.provokingExerciseId) : firstExId,
    });

    if (painReported) {
      await prisma.safetyEvent.create({
        data: {
          userId,
          eventType: "pain_stop",
          severity: "warning",
          triggerSource: `session:${sessionId}`,
          messageShown: adaptation.message,
          actionTaken: `Recommended alternative: ${adaptation.alternativeExercise?.name ?? "Rest / clinician check"}`,
        },
      });
    }

    return NextResponse.json({ ok: true, log, adaptation, streak });
  } catch (err) {
    console.error("Workout log error:", err);
    return NextResponse.json({ error: "Failed to log workout." }, { status: 500 });
  }
}
