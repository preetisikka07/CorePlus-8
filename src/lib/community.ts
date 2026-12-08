import { getAuthenticatedUserId } from "./auth";
import { prisma } from "./db";
import { hasActiveProAccess } from "./payments";

export const MAX_FREE_CHATS = 10;

export interface EnrolledCheckResult {
  ok: boolean;
  status: 200 | 401 | 403;
  userId?: string;
  displayName?: string;
  hasProDmUpgrade?: boolean;
  isPro?: boolean;
  extraChatSlots?: number;
  error?: string;
}

export async function requireEnrolledUser(): Promise<EnrolledCheckResult> {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  const user = await prisma.userProfile.findUnique({
    where: { id: userId },
    select: {
      id: true,
      displayName: true,
      isEnrolled: true,
      hasProDmUpgrade: true,
      isPro: true,
      subscriptionExpiresAt: true,
      rewardedExtraChatSlots: true,
    },
  });

  if (!user) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  if (!user.isEnrolled) {
    return {
      ok: false,
      status: 403,
      userId: user.id,
      error: "Enrollment required: only enrolled users can access Community and Direct Messages.",
    };
  }

  const pro = hasActiveProAccess(user);
  return {
    ok: true,
    status: 200,
    userId: user.id,
    displayName: user.displayName,
    hasProDmUpgrade: pro,
    isPro: pro,
    extraChatSlots: user.rewardedExtraChatSlots ?? 0,
  };
}

export function normalizeChatPair(userA: string, userB: string): [string, string] {
  return userA < userB ? [userA, userB] : [userB, userA];
}

export async function getUserFreeChatQuota(userId: string, extraChatSlots = 0) {
  const count = await prisma.directChat.count({
    where: {
      OR: [{ participant1Id: userId }, { participant2Id: userId }],
    },
  });
  const effectiveMax = MAX_FREE_CHATS + Math.max(0, extraChatSlots);
  return {
    usedChats: count,
    maxFreeChats: effectiveMax,
    remainingFreeChats: Math.max(0, effectiveMax - count),
    limitReached: count >= effectiveMax,
  };
}

export async function canCreateOrAccessChat(
  senderId: string,
  recipientId: string,
  hasProDmUpgrade = false,
  extraChatSlots = 0
): Promise<{
  allowed: boolean;
  existingChatId: string | null;
  limitReached: boolean;
  usedChats: number;
  maxFreeChats: number;
}> {
  const [p1, p2] = normalizeChatPair(senderId, recipientId);
  const existing = await prisma.directChat.findUnique({
    where: {
      participant1Id_participant2Id: { participant1Id: p1, participant2Id: p2 },
    },
    select: { id: true },
  });

  const quota = await getUserFreeChatQuota(senderId, extraChatSlots);
  if (existing) {
    return {
      allowed: true,
      existingChatId: existing.id,
      limitReached: false,
      usedChats: quota.usedChats,
      maxFreeChats: quota.maxFreeChats,
    };
  }

  if (!hasProDmUpgrade && quota.usedChats >= quota.maxFreeChats) {
    return {
      allowed: false,
      existingChatId: null,
      limitReached: true,
      usedChats: quota.usedChats,
      maxFreeChats: quota.maxFreeChats,
    };
  }

  return {
    allowed: true,
    existingChatId: null,
    limitReached: false,
    usedChats: quota.usedChats,
    maxFreeChats: quota.maxFreeChats,
  };
}
