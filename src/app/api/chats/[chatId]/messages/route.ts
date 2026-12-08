import { NextResponse } from "next/server";
import { requireEnrolledUser } from "@/lib/community";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ chatId: string }> }
) {
  const gate = await requireEnrolledUser();
  if (!gate.ok || !gate.userId) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const { chatId } = await context.params;
  const chat = await prisma.directChat.findUnique({
    where: { id: chatId },
    include: {
      participant1: { select: { id: true, displayName: true, avatarColor: true } },
      participant2: { select: { id: true, displayName: true, avatarColor: true } },
      messages: {
        orderBy: { createdAt: "asc" },
        include: {
          sender: { select: { id: true, displayName: true, avatarColor: true } },
        },
      },
    },
  });

  if (
    !chat ||
    (chat.participant1Id !== gate.userId && chat.participant2Id !== gate.userId)
  ) {
    return NextResponse.json({ error: "Direct chat not found." }, { status: 404 });
  }

  return NextResponse.json({ chat });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ chatId: string }> }
) {
  const gate = await requireEnrolledUser();
  if (!gate.ok || !gate.userId) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const { chatId } = await context.params;
  const chat = await prisma.directChat.findUnique({ where: { id: chatId } });
  if (
    !chat ||
    (chat.participant1Id !== gate.userId && chat.participant2Id !== gate.userId)
  ) {
    return NextResponse.json({ error: "Direct chat not found." }, { status: 404 });
  }

  const body = await request.json();
  const content = String(body?.content || "").trim();
  const mediaUrl = body?.mediaUrl ? String(body.mediaUrl) : null;

  if (!content && !mediaUrl) {
    return NextResponse.json({ error: "Message cannot be empty." }, { status: 400 });
  }
  if (mediaUrl && mediaUrl.length > 3_000_000) {
    return NextResponse.json({ error: "Media attachment too large." }, { status: 413 });
  }

  const message = await prisma.directMessage.create({
    data: {
      chatId,
      senderId: gate.userId,
      content,
      mediaUrl,
    },
    include: {
      sender: { select: { id: true, displayName: true, avatarColor: true } },
    },
  });

  return NextResponse.json({ ok: true, message }, { status: 201 });
}
