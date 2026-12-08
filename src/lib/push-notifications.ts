import { prisma } from "./db";

export const MAX_PEER_PUSH_PER_DAY = 2;

export function isWithinQuietHours(
  localTimeHHMM: string,
  quietStart = "22:00",
  quietEnd = "07:30"
): boolean {
  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const now = toMin(localTimeHHMM);
  const start = toMin(quietStart);
  const end = toMin(quietEnd);
  if (start > end) {
    // Overnight window e.g. 22:00 -> 07:30
    return now >= start || now < end;
  }
  return now >= start && now < end;
}

export function renderStreakRescueCopy(streakCount: number): { title: string; body: string } {
  return {
    title: "Streak Rescue 🔥",
    body: `Your ${streakCount}-day streak ends in 2 hours! Complete a 5-min Core Finisher to lock it in. 🔥`,
  };
}

export async function dispatchExpoPushIfEligible(params: {
  recipientId: string;
  type: "pr_upgrade" | "body_pic" | "selfie_private" | "selfie_broadcast" | "streak_rescue";
  title: string;
  body: string;
  referenceId?: string | null;
  localTimeHHMM?: string;
}): Promise<{ sent: number; skippedReason?: string }> {
  const user = await prisma.userProfile.findUnique({
    where: { id: params.recipientId },
    select: {
      quietHoursStart: true,
      quietHoursEnd: true,
      deviceTokens: true,
    },
  });

  if (!user || user.deviceTokens.length === 0) {
    return { sent: 0, skippedReason: "no_device_token" };
  }

  const nowHHMM =
    params.localTimeHHMM ?? new Date().toTimeString().slice(0, 5);
  if (
    params.type !== "selfie_private" &&
    isWithinQuietHours(nowHHMM, user.quietHoursStart, user.quietHoursEnd)
  ) {
    return { sent: 0, skippedReason: "quiet_hours" };
  }

  if (
    params.type === "pr_upgrade" ||
    params.type === "body_pic" ||
    params.type === "selfie_broadcast"
  ) {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const peerCountToday = await prisma.notification.count({
      where: {
        recipientId: params.recipientId,
        type: { in: ["pr_upgrade", "body_pic", "selfie_broadcast"] },
        createdAt: { gte: startOfDay },
      },
    });
    if (peerCountToday > MAX_PEER_PUSH_PER_DAY) {
      return { sent: 0, skippedReason: "daily_peer_push_cap_reached" };
    }
  }

  const expoTokens = user.deviceTokens
    .map((t) => t.token)
    .filter((tok) => tok.startsWith("ExponentPushToken[") || tok.startsWith("ExpoPushToken["));

  if (expoTokens.length === 0) {
    return { sent: 0, skippedReason: "no_expo_push_token" };
  }

  try {
    await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        expoTokens.map((to) => ({
          to,
          sound: "default",
          title: params.title,
          body: params.body,
          data: { type: params.type, referenceId: params.referenceId ?? null },
        }))
      ),
    });
    return { sent: expoTokens.length };
  } catch {
    return { sent: 0, skippedReason: "network_unavailable" };
  }
}
