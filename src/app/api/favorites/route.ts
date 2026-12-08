import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const favorites = await prisma.favoriteWorkout.findMany({
    where: { userId },
    include: {
      day: {
        include: {
          week: { select: { weekNumber: true, emphasis: true } },
          sessions: {
            where: { isShuffled: false },
            take: 1,
            include: { exercises: { orderBy: { orderIndex: "asc" } } },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ favorites });
}

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const dayId = String(body?.dayId || "");
    const title = String(body?.title || "Saved Workout");
    if (!dayId) {
      return NextResponse.json({ error: "dayId is required." }, { status: 400 });
    }

    const fav = await prisma.favoriteWorkout.upsert({
      where: { userId_dayId: { userId, dayId } },
      update: { title },
      create: { userId, dayId, title },
    });
    return NextResponse.json({ ok: true, favorite: fav });
  } catch (err) {
    console.error("Favorites POST error:", err);
    return NextResponse.json({ error: "Failed to save favorite." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const dayId = searchParams.get("dayId");
  if (!dayId) {
    return NextResponse.json({ error: "dayId query parameter is required." }, { status: 400 });
  }

  await prisma.favoriteWorkout.deleteMany({
    where: { userId, dayId },
  });
  return NextResponse.json({ ok: true });
}
