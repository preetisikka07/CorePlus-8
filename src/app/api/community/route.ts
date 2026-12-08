import { NextResponse } from "next/server";
import { requireEnrolledUser } from "@/lib/community";
import { prisma } from "@/lib/db";
import {
  checkRateLimit,
  getBlockedUserIdsFor,
  moderateTextContent,
} from "@/lib/moderation";
import { dispatchMotivationalNotification } from "@/lib/notifications";
import { assignUserToMicroSquad } from "@/lib/squads";
import { saveDataUrlToObjectStore } from "@/lib/storage-provider";

const MAX_IMAGE_DATA_LEN = 5_000_000;
const MAX_VIDEO_DATA_LEN = 26_000_000;

export async function GET(request: Request) {
  const gate = await requireEnrolledUser();
  if (!gate.ok || !gate.userId) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const { searchParams } = new URL(request.url);
  const sort = searchParams.get("sort") === "top" ? "top" : "latest";
  const scope = searchParams.get("scope") === "squad" ? "squad" : "all";

  const blockedIds = await getBlockedUserIdsFor(gate.userId);
  const mySquad = await assignUserToMicroSquad(gate.userId);
  const squadMemberIds = mySquad ? mySquad.members.map((m) => m.userId) : [];

  const posts = await prisma.communityPost.findMany({
    where: {
      authorId: {
        notIn: Array.from(blockedIds),
        ...(scope === "squad" && squadMemberIds.length > 0 ? { in: squadMemberIds } : {}),
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      author: {
        select: { id: true, displayName: true, avatarColor: true, trainingExperience: true },
      },
      reactions: {
        select: { id: true, userId: true, reactionType: true },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          user: { select: { id: true, displayName: true, avatarColor: true } },
        },
      },
    },
  });

  const formatted = posts.map((post) => {
    const visibleComments = post.comments.filter((c) => !blockedIds.has(c.userId));
    const counts: Record<string, number> = {};
    let myReaction: string | null = null;
    for (const r of post.reactions) {
      counts[r.reactionType] = (counts[r.reactionType] ?? 0) + 1;
      if (r.userId === gate.userId) {
        myReaction = r.reactionType;
      }
    }
    return {
      ...post,
      comments: visibleComments,
      reactionCounts: counts,
      totalReactions: post.reactions.length,
      myReaction,
    };
  });

  if (sort === "top") {
    formatted.sort(
      (a, b) =>
        b.totalReactions + b.comments.length - (a.totalReactions + a.comments.length)
    );
  }

  return NextResponse.json({ posts: formatted, squadName: mySquad?.name ?? null });
}

export async function POST(request: Request) {
  const gate = await requireEnrolledUser();
  if (!gate.ok || !gate.userId) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  if (!checkRateLimit(`post:${gate.userId}`, 15, 60_000)) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a moment before posting again." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const contentText = String(body?.contentText || "").trim();
    const rawMediaUrl = body?.mediaUrl ? String(body.mediaUrl) : null;
    const rawMediaType = String(body?.mediaType || "none");
    const mediaType =
      rawMediaType === "image" || rawMediaType === "video" ? rawMediaType : "none";
    const isProgressBodyPic = Boolean(body?.isBodyPic);

    if (!contentText && !rawMediaUrl) {
      return NextResponse.json(
        { error: "Post must include text or media." },
        { status: 400 }
      );
    }

    const modCheck = moderateTextContent(contentText);
    if (!modCheck.allowed) {
      return NextResponse.json({ error: modCheck.reason }, { status: 400 });
    }

    let mediaUrl: string | null = rawMediaUrl;
    if (rawMediaUrl && rawMediaUrl.startsWith("data:")) {
      if (mediaType === "image" && rawMediaUrl.length > MAX_IMAGE_DATA_LEN) {
        return NextResponse.json({ error: "Image exceeds upload limit." }, { status: 413 });
      }
      if (mediaType === "video") {
        if (rawMediaUrl.length > MAX_VIDEO_DATA_LEN) {
          return NextResponse.json({ error: "Video exceeds upload limit (<= 25 MB)." }, { status: 413 });
        }
        if (body?.durationSeconds && Number(body.durationSeconds) > 30) {
          return NextResponse.json({ error: "Video duration must be 30 seconds or less." }, { status: 400 });
        }
      }
      const stored = await saveDataUrlToObjectStore(rawMediaUrl);
      mediaUrl = stored.url;
    }

    const mySquad = await assignUserToMicroSquad(gate.userId);
    const post = await prisma.communityPost.create({
      data: {
        authorId: gate.userId,
        squadId: mySquad?.id ?? null,
        contentText,
        mediaUrl,
        mediaType,
        postSource: "direct",
      },
      include: {
        author: {
          select: { id: true, displayName: true, avatarColor: true, trainingExperience: true },
        },
      },
    });

    if (mediaType === "image" && isProgressBodyPic) {
      await dispatchMotivationalNotification({
        actorId: gate.userId,
        type: "body_pic",
        referenceId: post.id,
        vars: { user_name: gate.displayName ?? "A member" },
      });
    }

    return NextResponse.json({ ok: true, post }, { status: 201 });
  } catch (err) {
    console.error("Community POST error:", err);
    return NextResponse.json({ error: "Failed to publish post." }, { status: 500 });
  }
}
