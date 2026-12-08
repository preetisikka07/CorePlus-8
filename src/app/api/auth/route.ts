import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import {
  getAuthenticatedUserId,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { hasActiveProAccess } from "@/lib/payments";
import { provisionUserProgrammeAndMeals } from "@/lib/programme-service";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ user: null });
  }
  const user = await prisma.userProfile.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      displayName: true,
      ageBand: true,
      trainingExperience: true,
      unitSystem: true,
      isEnrolled: true,
      bio: true,
      avatarColor: true,
      hasProDmUpgrade: true,
      isPro: true,
      subscriptionExpiresAt: true,
      rewardedWeek5UnlockUntil: true,
      rewardedExtraChatSlots: true,
      lastInterstitialAdAt: true,
      healthSyncEnabled: true,
      selectedTrack: true,
      dailyStepGoal: true,
      dailyProteinTargetG: true,
      currentStreak: true,
      longestStreak: true,
      referralCode: true,
    },
  });
  return NextResponse.json({
    user: user
      ? {
          ...user,
          isPro: hasActiveProAccess(user),
          hasProDmUpgrade: hasActiveProAccess(user),
        }
      : null,
  });
}

export async function PATCH(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => ({}));
  const updated = await prisma.userProfile.update({
    where: { id: userId },
    data: {
      healthSyncEnabled:
        body?.healthSyncEnabled !== undefined ? Boolean(body.healthSyncEnabled) : undefined,
      dailyStepGoal:
        body?.dailyStepGoal !== undefined
          ? Math.max(1000, Math.min(50000, Number(body.dailyStepGoal)))
          : undefined,
    },
    select: { healthSyncEnabled: true, dailyStepGoal: true },
  });
  return NextResponse.json({ ok: true, ...updated });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = body?.action as string;

    if (action === "logout") {
      const res = NextResponse.json({ ok: true });
      res.cookies.delete(SESSION_COOKIE_NAME);
      return res;
    }

    if (action === "demo") {
      let demoUser = await prisma.userProfile.findUnique({
        where: { email: "demo@corepulse.local" },
      });
      if (!demoUser) {
        const passwordHash = await bcrypt.hash("CorePulseDemo123!", 10);
        demoUser = await prisma.userProfile.create({
          data: {
            email: "demo@corepulse.local",
            passwordHash,
            displayName: "Demo Athlete",
            ageBand: "25-34",
            trainingExperience: "beginner",
            healthScreening: { create: { isUnder18: false, clinicianCleared: true } },
            availability: { create: { daysPerWeek: 5, sessionDurationMin: 15 } },
            dietaryPreference: { create: { dietaryPattern: "omnivore" } },
            notificationPref: { create: {} },
          },
        });
        await prisma.equipmentInventory.createMany({
          data: [
            { userId: demoUser.id, equipmentKey: "bodyweight", available: true },
            { userId: demoUser.id, equipmentKey: "tennis_ball", available: true },
          ],
        });
        await provisionUserProgrammeAndMeals(demoUser.id);
      }
      const token = signSessionToken(demoUser.id);
      const res = NextResponse.json({
        token,
        user: { id: demoUser.id, email: demoUser.email, displayName: demoUser.displayName, isEnrolled: demoUser.isEnrolled },
      });
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 14,
      });
      return res;
    }

    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    if (action === "register") {
      const existing = await prisma.userProfile.findUnique({ where: { email } });
      if (existing) {
        return NextResponse.json({ error: "An account with this email already exists." }, { status: 409 });
      }
      if (password.length < 8) {
        return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
      }
      const displayName = String(body?.displayName || "Athlete").trim() || "Athlete";
      const ageBand = String(body?.ageBand || "25-34");
      const isUnder18 = Boolean(body?.isUnder18) || ageBand === "under_18";
      const passwordHash = await bcrypt.hash(password, 10);

      const user = await prisma.userProfile.create({
        data: {
          email,
          passwordHash,
          displayName,
          ageBand,
          isEnrolled: body?.isEnrolled !== undefined ? Boolean(body.isEnrolled) : true,
          trainingExperience: String(body?.trainingExperience || "beginner"),
          healthScreening: {
            create: {
              isUnder18,
              hasPainOrInjury: Boolean(body?.hasPainOrInjury),
              hasCardioOrMedFlags: Boolean(body?.hasCardioOrMedFlags),
              pregnancyOrPostpartum: Boolean(body?.pregnancyOrPostpartum),
              eatingDisorderHistory: Boolean(body?.eatingDisorderHistory),
              medicalClearanceRequired: Boolean(body?.hasCardioOrMedFlags || body?.pregnancyOrPostpartum),
              clinicianCleared: Boolean(body?.clinicianCleared),
            },
          },
          availability: { create: { daysPerWeek: 5, sessionDurationMin: 15 } },
          dietaryPreference: { create: { dietaryPattern: "omnivore" } },
          notificationPref: { create: {} },
        },
      });
      await prisma.equipmentInventory.create({
        data: { userId: user.id, equipmentKey: "bodyweight", available: true },
      });
      await provisionUserProgrammeAndMeals(user.id);

      const token = signSessionToken(user.id);
      const res = NextResponse.json(
        { token, user: { id: user.id, email: user.email, displayName: user.displayName, isEnrolled: user.isEnrolled } },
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

    if (action === "login") {
      const user = await prisma.userProfile.findUnique({ where: { email } });
      if (!user) {
        return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
      }
      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
      }
      const token = signSessionToken(user.id);
      const res = NextResponse.json({
        token,
        user: { id: user.id, email: user.email, displayName: user.displayName, isEnrolled: user.isEnrolled },
      });
      res.cookies.set(SESSION_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 14,
      });
      return res;
    }

    return NextResponse.json({ error: "Unsupported auth action." }, { status: 400 });
  } catch (err) {
    console.error("Auth error:", err);
    return NextResponse.json({ error: "Authentication request failed." }, { status: 500 });
  }
}
