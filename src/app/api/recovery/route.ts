import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const checkIns = await prisma.recoveryCheckIn.findMany({
    where: { userId },
    orderBy: { checkInDate: "desc" },
    take: 14,
  });

  return NextResponse.json({ checkIns });
}

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const sleepHours = Math.max(0, Math.min(24, Number(body?.sleepHours ?? 7)));
    const sorenessLevel = Math.max(1, Math.min(5, Number(body?.sorenessLevel ?? 2)));
    const fatigueLevel = Math.max(1, Math.min(5, Number(body?.fatigueLevel ?? 2)));
    const readinessScore = Math.max(1, Math.min(5, Number(body?.readinessScore ?? 4)));
    const notes = body?.notes ? String(body.notes) : null;

    const record = await prisma.recoveryCheckIn.create({
      data: {
        userId,
        sleepHours,
        sorenessLevel,
        fatigueLevel,
        readinessScore,
        notes,
      },
    });

    const recommendation =
      readinessScore <= 2 || fatigueLevel >= 4 || sorenessLevel >= 4
        ? "Recovery signals suggest easing load today: consider a shorter 30s interval version, regressions, or a planned rest/mobility day."
        : "Readiness looks steady for your scheduled session. Warm up gently and monitor form.";

    return NextResponse.json({ ok: true, checkIn: record, recommendation });
  } catch (err) {
    console.error("Recovery POST error:", err);
    return NextResponse.json({ error: "Failed to save recovery check-in." }, { status: 500 });
  }
}
