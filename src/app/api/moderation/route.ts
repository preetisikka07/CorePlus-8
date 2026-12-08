import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const blocked = await prisma.blockedUser.findMany({
    where: { blockerId: userId },
    include: {
      blocked: { select: { id: true, displayName: true } },
    },
  });

  return NextResponse.json({
    blockedUsers: blocked.map((b) => b.blocked),
  });
}

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const action = String(body?.action || "");

    if (action === "report") {
      const targetType = String(body?.targetType || "post");
      const targetId = String(body?.targetId || "");
      const reason = String(body?.reason || "Inappropriate content").trim();
      if (!targetId) {
        return NextResponse.json({ error: "targetId is required." }, { status: 400 });
      }
      const report = await prisma.moderationReport.create({
        data: {
          reporterId: userId,
          targetType,
          targetId,
          reason,
        },
      });
      return NextResponse.json({
        ok: true,
        report,
        message: "Thank you. Report submitted for moderation review.",
      });
    }

    if (action === "block") {
      const targetUserId = String(body?.targetUserId || "");
      if (!targetUserId || targetUserId === userId) {
        return NextResponse.json({ error: "Valid targetUserId required." }, { status: 400 });
      }
      await prisma.blockedUser.upsert({
        where: { blockerId_blockedId: { blockerId: userId, blockedId: targetUserId } },
        update: {},
        create: { blockerId: userId, blockedId: targetUserId },
      });
      return NextResponse.json({
        ok: true,
        message: "User blocked. Their posts, profile, and messages are now hidden.",
      });
    }

    if (action === "unblock") {
      const targetUserId = String(body?.targetUserId || "");
      await prisma.blockedUser.deleteMany({
        where: { blockerId: userId, blockedId: targetUserId },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported moderation action." }, { status: 400 });
  } catch (err) {
    console.error("Moderation POST error:", err);
    return NextResponse.json({ error: "Moderation action failed." }, { status: 500 });
  }
}
