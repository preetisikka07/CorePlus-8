import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { recordStreakCheckIn } from "@/lib/streaks";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.userProfile.findUnique({
    where: { id: userId },
    select: { currentStreak: true, longestStreak: true, lastStreakDate: true },
  });
  return NextResponse.json({ streak: user });
}

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  if (body?.dayId) {
    await prisma.programmeDay.updateMany({
      where: { id: String(body.dayId), isRestDay: true },
      data: { status: "completed" },
    });
  }

  const updated = await recordStreakCheckIn(userId);
  return NextResponse.json({
    ok: true,
    streak: updated,
    message: "Rest & Recover Check-In logged! Planned rest days protect and extend your streak.",
  });
}
