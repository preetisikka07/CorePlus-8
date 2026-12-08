import { NextResponse } from "next/server";
import { TRAINING_TRACKS, TrainingTrackKey } from "@/data/tracks";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hasActiveProAccess } from "@/lib/payments";
import { getUserSafetyContext, provisionUserProgrammeAndMeals } from "@/lib/programme-service";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.userProfile.findUnique({
    where: { id: userId },
    select: { selectedTrack: true },
  });
  const ctx = await getUserSafetyContext(userId);
  const prog = await prisma.workoutProgramme.findFirst({
    where: { userId },
    select: { track: true, cycleNumber: true },
  });

  const recommendedTrack: TrainingTrackKey =
    ctx.lowImpactOnly || ctx.painAreas.includes("knee")
      ? "low_impact_zone2"
      : ((user?.selectedTrack as TrainingTrackKey) || "core_finisher");

  return NextResponse.json({
    tracks: TRAINING_TRACKS,
    selectedTrack: prog?.track ?? user?.selectedTrack ?? "core_finisher",
    cycleNumber: prog?.cycleNumber ?? 1,
    recommendedTrack,
    lowImpactSuggested: ctx.lowImpactOnly || ctx.painAreas.includes("knee"),
  });
}

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const track = String(body?.track || "core_finisher") as TrainingTrackKey;
    const cycleNumber = Math.max(1, Math.min(2, Number(body?.cycleNumber ?? 1)));

    if (!TRAINING_TRACKS.some((t) => t.key === track)) {
      return NextResponse.json({ error: "Invalid training track." }, { status: 400 });
    }

    if (cycleNumber > 1) {
      const user = await prisma.userProfile.findUnique({
        where: { id: userId },
        select: { isPro: true, hasProDmUpgrade: true, subscriptionExpiresAt: true },
      });
      if (!hasActiveProAccess(user)) {
        return NextResponse.json(
          {
            error: "CorePulse Pro (₹99/mo) required to unlock Cycle 2 (Weeks 9–16).",
            paywallRequired: true,
          },
          { status: 402 }
        );
      }
    }

    await prisma.userProfile.update({
      where: { id: userId },
      data: { selectedTrack: track },
    });
    await prisma.workoutProgramme.deleteMany({ where: { userId } });
    await provisionUserProgrammeAndMeals(userId, { track, cycleNumber });

    return NextResponse.json({ ok: true, track, cycleNumber });
  } catch (err) {
    console.error("Tracks POST error:", err);
    return NextResponse.json({ error: "Failed to switch training track." }, { status: 500 });
  }
}
