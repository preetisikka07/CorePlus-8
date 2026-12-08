import { prisma } from "./db";

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function recordStreakCheckIn(userId: string) {
  const user = await prisma.userProfile.findUnique({
    where: { id: userId },
    select: { currentStreak: true, longestStreak: true, lastStreakDate: true },
  });
  if (!user) return null;

  const today = todayKey();
  if (user.lastStreakDate === today) {
    return user;
  }

  const nextCurrent = user.currentStreak + 1;
  const nextLongest = Math.max(user.longestStreak, nextCurrent);

  return prisma.userProfile.update({
    where: { id: userId },
    data: {
      currentStreak: nextCurrent,
      longestStreak: nextLongest,
      lastStreakDate: today,
    },
    select: { currentStreak: true, longestStreak: true, lastStreakDate: true },
  });
}
