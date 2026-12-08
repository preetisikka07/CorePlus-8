import { NextResponse } from "next/server";
import {
  canCreateOrAccessChat,
  getUserFreeChatQuota,
  normalizeChatPair,
  requireEnrolledUser,
} from "@/lib/community";
import { prisma } from "@/lib/db";
import { checkRateLimit, getBlockedUserIdsFor } from "@/lib/moderation";

export async function GET() {
  const gate = await requireEnrolledUser();
  if (!gate.ok || !gate.userId) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const quota = await getUserFreeChatQuota(gate.userId, gate.extraChatSlots ?? 0);
  const chats = await prisma.directChat.findMany({
    where: {
      OR: [{ participant1Id: gate.userId }, { participant2Id: gate.userId }],
    },
    orderBy: { createdAt: "desc" },
    include: {
      participant1: { select: { id: true, displayName: true, avatarColor: true } },
      participant2: { select: { id: true, displayName: true, avatarColor: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  const blockedIds = await getBlockedUserIdsFor(gate.userId);
  const formatted = chats
    .map((c) => {
      const peer = c.participant1Id === gate.userId ? c.participant2 : c.participant1;
      return {
        id: c.id,
        peer,
        lastMessage: c.messages[0] ?? null,
        createdAt: c.createdAt,
      };
    })
    .filter((c) => !blockedIds.has(c.peer.id));

  return NextResponse.json({
    chats: formatted,
    quota: {
      ...quota,
      hasProDmUpgrade: Boolean(gate.hasProDmUpgrade),
    },
  });
}

export async function POST(request: Request) {
  const gate = await requireEnrolledUser();
  if (!gate.ok || !gate.userId) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  if (!checkRateLimit(`dm:${gate.userId}`, 20, 60_000)) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  try {
    const body = await request.json();
    const recipientId = String(body?.recipientId || "");
    if (!recipientId || recipientId === gate.userId) {
      return NextResponse.json({ error: "Valid recipientId is required." }, { status: 400 });
    }
    const blockedIds = await getBlockedUserIdsFor(gate.userId);
    if (blockedIds.has(recipientId)) {
      return NextResponse.json({ error: "Messaging is blocked between these users." }, { status: 403 });
    }

    const recipient = await prisma.userProfile.findUnique({
      where: { id: recipientId },
      select: { id: true, displayName: true, isEnrolled: true },
    });
    if (!recipient || !recipient.isEnrolled) {
      return NextResponse.json({ error: "Enrolled recipient not found." }, { status: 404 });
    }

    const check = await canCreateOrAccessChat(
      gate.userId,
      recipientId,
      Boolean(gate.hasProDmUpgrade),
      gate.extraChatSlots ?? 0
    );

    if (!check.allowed) {
      return NextResponse.json(
        {
          error: `Free DM limit reached (${check.usedChats}/${check.maxFreeChats} unique chats). Upgrade to unlock unlimited 1-on-1 chats.`,
          limitReached: true,
          usedChats: check.usedChats,
          maxFreeChats: check.maxFreeChats,
        },
        { status: 402 }
      );
    }

    const [p1, p2] = normalizeChatPair(gate.userId, recipientId);
    const chat = check.existingChatId
      ? await prisma.directChat.findUnique({ where: { id: check.existingChatId } })
      : await prisma.directChat.create({
          data: { participant1Id: p1, participant2Id: p2 },
        });

    if (chat && body?.initialMessage) {
      await prisma.directMessage.create({
        data: {
          chatId: chat.id,
          senderId: gate.userId,
          content: String(body.initialMessage).trim(),
          mediaUrl: body?.mediaUrl ? String(body.mediaUrl) : null,
        },
      });
    }

    const updatedQuota = await getUserFreeChatQuota(gate.userId);
    return NextResponse.json({
      ok: true,
      chat,
      quota: updatedQuota,
    });
  } catch (err) {
    console.error("Chats POST error:", err);
    return NextResponse.json({ error: "Failed to initiate direct chat." }, { status: 500 });
  }
}
