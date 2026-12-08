import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dispatchMotivationalNotification } from "@/lib/notifications";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [logs, metrics, photos, programme, recovery, recommendations] = await Promise.all([
    prisma.workoutLog.findMany({
      where: { userId },
      orderBy: { completedAt: "desc" },
      take: 30,
      include: { session: { select: { isShuffled: true, totalDurationSec: true } } },
    }),
    prisma.progressMetric.findMany({
      where: { userId },
      orderBy: { recordedAt: "desc" },
      take: 30,
    }),
    prisma.progressPhoto.findMany({
      where: { userId },
      orderBy: [{ weekNumber: "asc" }, { createdAt: "desc" }],
    }),
    prisma.workoutProgramme.findFirst({
      where: { userId },
      include: {
        weeks: {
          include: {
            days: { select: { isRestDay: true, status: true } },
          },
        },
      },
    }),
    prisma.recoveryCheckIn.findMany({
      where: { userId },
      orderBy: { checkInDate: "desc" },
      take: 7,
    }),
    prisma.recommendation.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { explanation: true },
    }),
  ]);

  const allDays = programme?.weeks.flatMap((w) => w.days) ?? [];
  const trainingDays = allDays.filter((d) => !d.isRestDay);
  const completedTrainingDays = trainingDays.filter(
    (d) => d.status === "completed" || d.status === "modified"
  ).length;

  return NextResponse.json({
    adherence: {
      totalTrainingDays: trainingDays.length,
      completedTrainingDays,
      percent:
        trainingDays.length > 0
          ? Math.round((completedTrainingDays / trainingDays.length) * 100)
          : 0,
      totalLoggedSessions: logs.length,
    },
    logs,
    metrics,
    photos,
    recovery,
    recommendations,
  });
}

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const type = String(body?.type || "");

    if (type === "metric") {
      const metricType = String(body?.metricType || "plank_hold");
      const value = Number(body?.value);
      const unit = String(body?.unit || "seconds");
      if (!Number.isFinite(value)) {
        return NextResponse.json({ error: "Valid numeric value required." }, { status: 400 });
      }
      const prevBest = await prisma.progressMetric.findFirst({
        where: { userId, metricType },
        orderBy: { value: "desc" },
      });
      const metric = await prisma.progressMetric.create({
        data: {
          userId,
          metricType,
          value,
          unit,
          notes: body?.notes ? String(body.notes) : null,
        },
      });

      const isNewPr =
        (metricType === "plank_hold" || metricType === "pr") &&
        (!prevBest || value > prevBest.value);

      if (isNewPr) {
        const actor = await prisma.userProfile.findUnique({
          where: { id: userId },
          select: { displayName: true, isEnrolled: true },
        });
        if (actor?.isEnrolled) {
          const exerciseLabel = body?.exerciseName
            ? String(body.exerciseName)
            : metricType === "plank_hold"
              ? "Forearm Plank Hold"
              : "Core PR";
          const prPost = await prisma.communityPost.create({
            data: {
              authorId: userId,
              contentText: `New Personal Record! ${exerciseLabel}: ${value} ${unit}`,
              mediaType: "none",
              postSource: "pr_update",
            },
          });
          await dispatchMotivationalNotification({
            actorId: userId,
            type: "pr_upgrade",
            referenceId: prPost.id,
            vars: {
              user_name: actor.displayName,
              exercise_name: exerciseLabel,
              pr_value: `${value} ${unit}`,
            },
          });
        }
      }

      return NextResponse.json({ ok: true, metric, isNewPr });
    }

    if (type === "photo") {
      const weekNumber = Math.max(1, Math.min(8, Number(body?.weekNumber ?? 1)));
      const dataUrl = String(body?.dataUrl || "");
      if (!dataUrl.startsWith("data:image/")) {
        return NextResponse.json(
          { error: "Please upload a valid image file." },
          { status: 400 }
        );
      }
      if (dataUrl.length > 2_000_000) {
        return NextResponse.json(
          { error: "Image is too large (max ~1.5 MB). Please choose a smaller image." },
          { status: 413 }
        );
      }

      // Progress photos are ALWAYS private by default; no automated image inference is performed.
      const photo = await prisma.progressPhoto.create({
        data: {
          userId,
          weekNumber,
          dataUrl,
          caption: body?.caption ? String(body.caption) : null,
          isPrivate: true,
          shareConsent: false,
        },
      });
      return NextResponse.json({ ok: true, photo });
    }

    return NextResponse.json({ error: "Unsupported progress item type." }, { status: 400 });
  } catch (err) {
    console.error("Progress POST error:", err);
    return NextResponse.json({ error: "Failed to save progress entry." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { searchParams } = new URL(request.url);
  const photoId = searchParams.get("photoId");
  const metricId = searchParams.get("metricId");

  if (photoId) {
    const deleted = await prisma.progressPhoto.deleteMany({
      where: { id: photoId, userId },
    });
    if (deleted.count === 0) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  if (metricId) {
    const deleted = await prisma.progressMetric.deleteMany({
      where: { id: metricId, userId },
    });
    if (deleted.count === 0) {
      return NextResponse.json({ error: "Metric not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Specify photoId or metricId." }, { status: 400 });
}
