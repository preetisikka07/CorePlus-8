import { NextResponse } from "next/server";
import { requireEnrolledUser } from "@/lib/community";
import { prisma } from "@/lib/db";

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
  const commentText = String(body?.commentText || "").trim();
  if (!commentText) {
    return NextResponse.json({ error: "Comment text cannot be empty." }, { status: 400 });
  }

  const post = await prisma.communityPost.findUnique({
    where: { id: postId },
    select: { id: true },
  });
  if (!post) {
    return NextResponse.json({ error: "Post not found." }, { status: 404 });
  }

  const comment = await prisma.postComment.create({
    data: {
      postId,
      userId: gate.userId,
      commentText,
    },
    include: {
      user: { select: { id: true, displayName: true, avatarColor: true } },
    },
  });

  return NextResponse.json({ ok: true, comment }, { status: 201 });
}
