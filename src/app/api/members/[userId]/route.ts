import { NextResponse } from "next/server";
import { canCreateOrAccessChat, requireEnrolledUser } from "@/lib/community";
import { prisma } from "@/lib/db";

export async function GET(
  _request: Request,
  context: { params: Promise<{ userId: string }> }
) {
  const gate = await requireEnrolledUser();
  if (!gate.ok || !gate.userId) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const { userId: targetUserId } = await context.params;
  const member = await prisma.userProfile.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      displayName: true,
      bio: true,
      avatarColor: true,
      trainingExperience: true,
      isEnrolled: true,
      progressMetrics: {
        where: { metricType: { in: ["plank_hold", "pr"] } },
        orderBy: { value: "desc" },
        take: 5,
        select: { id: true, metricType: true, value: true, unit: true, notes: true, recordedAt: true },
      },
      communityPosts: {
        orderBy: { createdAt: "desc" },
        take: 12,
        select: {
          id: true,
          contentText: true,
          mediaUrl: true,
          mediaType: true,
          postSource: true,
          createdAt: true,
        },
      },
      // Strictly ONLY publicly broadcasted selfies on public profile!
      selfies: {
        where: { isBroadcasted: true },
        orderBy: { createdAt: "desc" },
        take: 12,
        select: {
          id: true,
          weekNumber: true,
          imageUrl: true,
          caption: true,
          communityPostId: true,
          createdAt: true,
        },
      },
    },
  });

  if (!member || !member.isEnrolled) {
    return NextResponse.json({ error: "Member profile not found." }, { status: 404 });
  }

  const dmQuota =
    targetUserId === gate.userId
      ? null
      : await canCreateOrAccessChat(
          gate.userId,
          targetUserId,
          Boolean(gate.hasProDmUpgrade)
        );

  return NextResponse.json({
    member,
    isSelf: targetUserId === gate.userId,
    dmQuota,
  });
}
