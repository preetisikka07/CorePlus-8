import { NextResponse } from "next/server";
import { getAuthenticatedUserId, SESSION_COOKIE_NAME } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await prisma.userProfile.findUnique({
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
      location: true,
      createdAt: true,
      goals: true,
      healthScreening: true,
      equipment: true,
      dietaryPreference: true,
      workoutLogs: true,
      recoveryCheckIns: true,
      progressMetrics: true,
      progressPhotos: { select: { id: true, weekNumber: true, caption: true, isPrivate: true, createdAt: true } },
      consentRecords: true,
      notificationPref: true,
      safetyEvents: true,
      recommendations: { include: { explanation: true } },
    },
  });

  return NextResponse.json({ exportedAt: new Date().toISOString(), userData: data });
}

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    if (body.consentType) {
      await prisma.consentRecord.upsert({
        where: {
          userId_consentType: { userId, consentType: String(body.consentType) },
        },
        update: { granted: Boolean(body.granted) },
        create: {
          userId,
          consentType: String(body.consentType),
          granted: Boolean(body.granted),
          version: "1.0",
        },
      });
    }

    if (body.notificationPref) {
      const np = body.notificationPref;
      await prisma.notificationPreference.upsert({
        where: { userId },
        update: {
          workoutReminders: Boolean(np.workoutReminders),
          mealReminders: Boolean(np.mealReminders),
          recoveryReminders: Boolean(np.recoveryReminders),
          mealReminderTimesJson: np.mealReminderTimes
            ? JSON.stringify(np.mealReminderTimes)
            : undefined,
        },
        create: {
          userId,
          workoutReminders: Boolean(np.workoutReminders),
          mealReminders: Boolean(np.mealReminders),
          recoveryReminders: Boolean(np.recoveryReminders),
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Privacy POST error:", err);
    return NextResponse.json({ error: "Failed to update privacy settings." }, { status: 500 });
  }
}

export async function DELETE() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await prisma.userProfile.delete({ where: { id: userId } });
  const res = NextResponse.json({ ok: true, deleted: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  return res;
}
