import crypto from "node:crypto";
import { canCreateOrAccessChat, normalizeChatPair } from "./community";
import { prisma } from "./db";

export const SQUAD_MAX_CAPACITY = 15;

export function currentIsoWeekCohort(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export async function ensureUserReferralCode(userId: string): Promise<string> {
  const existing = await prisma.userProfile.findUnique({
    where: { id: userId },
    select: { referralCode: true },
  });
  if (existing?.referralCode) return existing.referralCode;

  const code = `CP8-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  await prisma.userProfile.update({
    where: { id: userId },
    data: { referralCode: code },
  });
  return code;
}

export async function assignUserToMicroSquad(userId: string, preferredTrack?: string) {
  const existingMembership = await prisma.squadMember.findFirst({
    where: { userId },
    include: { squad: { include: { members: { include: { user: { select: { id: true, displayName: true, avatarColor: true } } } } } } },
  });
  if (existingMembership) return existingMembership.squad;

  const user = await prisma.userProfile.findUnique({
    where: { id: userId },
    select: { selectedTrack: true, isEnrolled: true },
  });
  if (!user?.isEnrolled) return null;

  const track = preferredTrack || user.selectedTrack || "core_finisher";
  const cohort = currentIsoWeekCohort();

  const candidateSquads = await prisma.squad.findMany({
    where: { weekCohort: cohort, track },
    include: { _count: { select: { members: true } } },
    orderBy: { createdAt: "asc" },
  });

  let targetSquad = candidateSquads.find((s) => s._count.members < s.maxCapacity);
  if (!targetSquad) {
    const squadIndex = candidateSquads.length + 1;
    targetSquad = await prisma.squad.create({
      data: {
        name: `Squad ${cohort} #${squadIndex}`,
        weekCohort: cohort,
        track,
        maxCapacity: SQUAD_MAX_CAPACITY,
      },
      include: { _count: { select: { members: true } } },
    });
  }

  await prisma.squadMember.create({
    data: { squadId: targetSquad.id, userId },
  });

  return prisma.squad.findUnique({
    where: { id: targetSquad.id },
    include: {
      members: {
        include: {
          user: { select: { id: true, displayName: true, avatarColor: true } },
        },
      },
    },
  });
}

export async function redeemBuddyInvite(userId: string, referralCode: string) {
  const inviter = await prisma.userProfile.findUnique({
    where: { referralCode: referralCode.trim().toUpperCase() },
    select: { id: true, displayName: true, isEnrolled: true, selectedTrack: true },
  });
  if (!inviter || inviter.id === userId || !inviter.isEnrolled) {
    return { ok: false, error: "Invalid or unavailable referral code." };
  }

  const inviterSquad = await assignUserToMicroSquad(inviter.id, inviter.selectedTrack);
  if (inviterSquad) {
    const memberCount = await prisma.squadMember.count({
      where: { squadId: inviterSquad.id },
    });
    const alreadyIn = await prisma.squadMember.findUnique({
      where: { squadId_userId: { squadId: inviterSquad.id, userId } },
    });
    if (!alreadyIn && memberCount < SQUAD_MAX_CAPACITY) {
      await prisma.squadMember.deleteMany({ where: { userId } });
      await prisma.squadMember.create({
        data: { squadId: inviterSquad.id, userId },
      });
    }
  }

  await prisma.userProfile.update({
    where: { id: userId },
    data: { referredByCode: referralCode.trim().toUpperCase() },
  });

  // Open an initial 1-on-1 DM thread between buddies (respects MAX_FREE_CHATS = 10)
  const dmCheck = await canCreateOrAccessChat(userId, inviter.id, false);
  let chatId: string | null = dmCheck.existingChatId;
  if (dmCheck.allowed && !chatId) {
    const [p1, p2] = normalizeChatPair(userId, inviter.id);
    const chat = await prisma.directChat.create({
      data: { participant1Id: p1, participant2Id: p2 },
    });
    chatId = chat.id;
    await prisma.directMessage.create({
      data: {
        chatId,
        senderId: userId,
        content: `Joined via your CorePulse 8 buddy invite! Let's crush Week 1 together.`,
      },
    });
  }

  return {
    ok: true,
    inviterName: inviter.displayName,
    squadId: inviterSquad?.id ?? null,
    chatId,
    dmQuotaBlocked: !dmCheck.allowed,
  };
}
