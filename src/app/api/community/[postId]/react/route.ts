import { NextResponse } from "next/server";
import { requireEnrolledUser } from "@/lib/community";
import { prisma } from "@/lib/db";

const ALLOWED_REACTIONS = new Set(["🔥", "💪", "👏", "❤️"]);

export async function POST(
  request: Request,
  context: { params: Promise<{ postId: string }> }
) {
  const gate = await requireEnrolledUser();
  if (!gate.ok || !gate.userId) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const { postId } = await context.params;
  const body = await request.json();
  const reactionType = String(body?.reactionType || "");

  if (!ALLOWED_REACTIONS.has(reactionType)) {
    return NextResponse.json({ error: "Unsupported reaction emoji." }, { status: 400 });
  }

  const post = await prisma.communityPost.findUnique({
    where: { id: postId },
    select: { id: true },
  });
  if (!post) {
    return NextResponse.json({ error: "Post not found." }, { status: 404 });
  }

  const existing = await prisma.postReaction.findUnique({
    where: { postId_userId: { postId, userId: gate.userId } },
  });

  if (existing && existing.reactionType === reactionType) {
    await prisma.postReaction.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true, activeReaction: null });
  }

  await prisma.postReaction.upsert({
    where: { postId_userId: { postId, userId: gate.userId } },
    update: { reactionType },
    create: { postId, userId: gate.userId, reactionType },
  });

  return NextResponse.json({ ok: true, activeReaction: reactionType });
}
