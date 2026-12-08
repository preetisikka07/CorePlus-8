import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.userProfile.findUnique({
    where: { id: userId },
    select: { dailyStepGoal: true },
  });

  const logs = await prisma.dailyStepLog.findMany({
    where: { userId },
    orderBy: { logDate: "desc" },
    take: 7,
  });

  const today = logs.find((l) => l.logDate === todayKey()) ?? {
    logDate: todayKey(),
    steps: 0,
    source: "manual",
  };

  return NextResponse.json({
    dailyStepGoal: user?.dailyStepGoal ?? 8000,
    today,
    history: logs,
  });
}

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const steps = Math.max(0, Math.min(100000, Math.round(Number(body?.steps ?? 0))));
    const rawSource = String(body?.source || "manual");
    const source =
      rawSource === "apple_health" || rawSource === "health_connect"
        ? rawSource
        : "manual";

    if (body?.dailyStepGoal !== undefined) {
      const goal = Math.max(1000, Math.min(50000, Math.round(Number(body.dailyStepGoal))));
      await prisma.userProfile.update({
        where: { id: userId },
        data: { dailyStepGoal: goal },
      });
    }

    const logDate = body?.logDate ? String(body.logDate).slice(0, 10) : todayKey();
    const record = await prisma.dailyStepLog.upsert({
      where: { userId_logDate: { userId, logDate } },
      update: { steps, source },
      create: { userId, logDate, steps, source },
    });

    return NextResponse.json({ ok: true, today: record });
  } catch (err) {
    console.error("Steps POST error:", err);
    return NextResponse.json({ error: "Failed to save step log." }, { status: 500 });
  }
}
