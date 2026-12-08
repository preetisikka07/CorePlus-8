import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { EXERCISE_MAP } from "@/data/exercises";
import { EIGHT_WEEK_PROGRAMME, computeSessionTotalSeconds } from "@/data/programme";
import { TrainingTrackKey } from "@/data/tracks";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { provisionUserProgrammeAndMeals } from "@/lib/programme-service";
import { evaluateProgrammeEligibility, filterExercisesBySafety, SafetyContext } from "@/lib/safety";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = String(body?.action || "preview");

    if (action === "preview") {
      const goal = String(body?.goal || "core_strength");
      const eqMode = String(body?.equipment || "no_equipment");
      const isUnder18 = Boolean(body?.isUnder18);
      const hasPain = Boolean(body?.hasPain);
      const painAreas: string[] = Array.isArray(body?.painAreas) ? body.painAreas.map(String) : [];

      const availableEquipment =
        eqMode === "full_gym"
          ? ["bodyweight", "tennis_ball", "chinup_bar", "dumbbell", "resistance_band", "physioball"]
          : eqMode === "dumbbells_bands"
            ? ["bodyweight", "dumbbell", "resistance_band"]
            : ["bodyweight"];

      const lowImpactOnly = goal === "low_impact" || painAreas.includes("knee");
      const ctx: SafetyContext = {
        ageBand: isUnder18 ? "under_18" : "25-34",
        isUnder18,
        hasPainOrInjury: hasPain,
        painAreas,
        movementsToAvoid: lowImpactOnly ? ["high_impact"] : [],
        hasCardioOrMedFlags: false,
        pregnancyOrPostpartum: false,
        eatingDisorderHistory: false,
        clinicianCleared: true,
        lowImpactOnly,
        availableEquipment,
        trainingExperience: "beginner",
      };

      const eligibility = evaluateProgrammeEligibility(ctx);
      const { allowed } = filterExercisesBySafety(ctx);
      const safeIds = new Set(allowed.map((e) => e.id));

      // Preserve verified Week 1 Day 1 baseline while substituting any unsafe item deterministically
      const day1 = EIGHT_WEEK_PROGRAMME[0].days[0];
      const previewExercises = day1.exercises.map((item) => {
        if (item.isRestInterval || !item.exerciseId || safeIds.has(item.exerciseId)) {
          return item;
        }
        const spec = EXERCISE_MAP.get(item.exerciseId);
        const altId =
          spec?.substitutions.find((s) => safeIds.has(s)) ??
          (spec?.regressionId && safeIds.has(spec.regressionId) ? spec.regressionId : null) ??
          allowed[0]?.id ??
          "dead-bug";
        const altSpec = EXERCISE_MAP.get(altId);
        return {
          ...item,
          exerciseId: altId,
          exerciseName: altSpec ? `${altSpec.name} (Safe Alt)` : item.exerciseName,
        };
      });

      const recommendedTrack: TrainingTrackKey =
        lowImpactOnly
          ? "low_impact_zone2"
          : eqMode === "full_gym"
            ? "gym_strength"
            : goal === "full_body"
              ? "full_body_home"
              : "core_finisher";

      return NextResponse.json({
        eligibility,
        recommendedTrack,
        availableEquipment,
        day1Preview: {
          title: day1.title,
          totalDurationSec: computeSessionTotalSeconds(previewExercises),
          warmUpText: day1.warmUpText,
          coolDownText: day1.coolDownText,
          exercises: previewExercises,
        },
      });
    }

    if (action === "migrate") {
      const email = String(body?.email || "").trim().toLowerCase();
      const password = String(body?.password || "");
      const displayName = String(body?.displayName || "Athlete").trim() || "Athlete";
      if (!email || password.length < 8) {
        return NextResponse.json(
          { error: "Valid email and password (min 8 chars) required." },
          { status: 400 }
        );
      }
      const existing = await prisma.userProfile.findUnique({ where: { email } });
      if (existing) {
        return NextResponse.json({ error: "Account already exists." }, { status: 409 });
      }

      const g = body?.guestAnswers ?? {};
      const isUnder18 = Boolean(g.isUnder18);
      const painAreas: string[] = Array.isArray(g.painAreas) ? g.painAreas.map(String) : [];
      const selectedTrack = String(g.recommendedTrack || "core_finisher") as TrainingTrackKey;
      const availableEquipment: string[] = Array.isArray(g.availableEquipment)
        ? g.availableEquipment.map(String)
        : ["bodyweight"];

      const passwordHash = await bcrypt.hash(password, 10);
      const user = await prisma.userProfile.create({
        data: {
          email,
          passwordHash,
          displayName,
          ageBand: isUnder18 ? "under_18" : "25-34",
          selectedTrack,
          isEnrolled: true,
          currentStreak: body?.completedDay1 ? 1 : 0,
          longestStreak: body?.completedDay1 ? 1 : 0,
          lastStreakDate: body?.completedDay1 ? new Date().toISOString().slice(0, 10) : null,
          healthScreening: {
            create: {
              isUnder18,
              hasPainOrInjury: Boolean(g.hasPain),
              painAreasJson: JSON.stringify(painAreas),
              movementsToAvoidJson: JSON.stringify(
                selectedTrack === "low_impact_zone2" ? ["high_impact"] : []
              ),
              clinicianCleared: true,
            },
          },
          availability: { create: { daysPerWeek: 5, sessionDurationMin: 15 } },
          dietaryPreference: { create: { dietaryPattern: "omnivore" } },
          notificationPref: { create: {} },
        },
      });

      for (const eq of availableEquipment) {
        await prisma.equipmentInventory.upsert({
          where: { userId_equipmentKey: { userId: user.id, equipmentKey: eq } },
          update: { available: true },
          create: { userId: user.id, equipmentKey: eq, available: true },
        });
      }

      await provisionUserProgrammeAndMeals(user.id, { track: selectedTrack, cycleNumber: 1 });

      // Migrate Day 1 completion if guest already completed Day 1 before signing up
      if (body?.completedDay1) {
        const firstDay = await prisma.programmeDay.findFirst({
          where: {
            dayNumber: 1,
            week: { weekNumber: 1, programme: { userId: user.id } },
          },
          include: { sessions: { take: 1 } },
        });
        if (firstDay) {
          await prisma.programmeDay.update({
            where: { id: firstDay.id },
            data: { status: "completed" },
          });
          if (firstDay.sessions[0]) {
            await prisma.workoutLog.create({
              data: {
                userId: user.id,
                sessionId: firstDay.sessions[0].id,
                dayId: firstDay.id,
                status: "completed",
                rpe: Number(body?.day1Rpe ?? 6),
                notes: "Migrated from Try-Before-Signup Day 1 session",
              },
            });
          }
        }
      }

      const token = signSessionToken(user.id);
      const res = NextResponse.json(
        {
          ok: true,
          token,
          user: {
            id: user.id,
            email: user.email,
            displayName: user.displayName,
            isEnrolled: user.isEnrolled,
            selectedTrack: user.selectedTrack,
          },
        },
        { status: 201 }
      );
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 14,
      });
      return res;
    }

    return NextResponse.json({ error: "Unsupported guest action." }, { status: 400 });
  } catch (err) {
    console.error("Guest onboarding error:", err);
    return NextResponse.json({ error: "Guest onboarding failed." }, { status: 500 });
  }
}
