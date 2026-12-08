import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dispatchMotivationalNotification } from "@/lib/notifications";
import { saveDataUrlToObjectStore } from "@/lib/storage-provider";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const selfies = await prisma.userSelfie.findMany({
    where: { userId },
    orderBy: [{ weekNumber: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ selfies });
}

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const weekNumber = Math.max(1, Math.min(8, Number(body?.weekNumber ?? 1)));
    const rawImageUrl = String(body?.imageUrl || "");
    const caption = body?.caption ? String(body.caption).trim() : null;
    // Strict default: isBroadcasted = false unless user explicitly opted in
    const isBroadcasted = Boolean(body?.isBroadcasted === true);

    if (!rawImageUrl.startsWith("data:image/") && !rawImageUrl.startsWith("http") && !rawImageUrl.startsWith("/api/uploads/")) {
      return NextResponse.json({ error: "Valid image is required." }, { status: 400 });
    }
    if (rawImageUrl.length > 5_000_000) {
      return NextResponse.json(
        { error: "Image is too large (max ~3 MB)." },
        { status: 413 }
      );
    }

    const imageUrl = rawImageUrl.startsWith("data:image/")
      ? (await saveDataUrlToObjectStore(rawImageUrl)).url
      : rawImageUrl;

    const user = await prisma.userProfile.findUnique({
      where: { id: userId },
      select: { displayName: true, isEnrolled: true },
    });
    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    let communityPostId: string | null = null;
    if (isBroadcasted && user.isEnrolled) {
      const post = await prisma.communityPost.create({
        data: {
          authorId: userId,
          contentText: caption || `Week ${weekNumber} check-in selfie`,
          mediaUrl: imageUrl,
          mediaType: "image",
          postSource: "selfie_broadcast",
        },
      });
      communityPostId = post.id;
    }

    const selfie = await prisma.userSelfie.create({
      data: {
        userId,
        weekNumber,
        imageUrl,
        caption,
        isBroadcasted: Boolean(isBroadcasted && communityPostId),
        communityPostId,
      },
    });

    if (selfie.isBroadcasted && communityPostId) {
      await dispatchMotivationalNotification({
        actorId: userId,
        type: "selfie_broadcast",
        referenceId: communityPostId,
        vars: { user_name: user.displayName },
      });
    } else {
      await dispatchMotivationalNotification({
        actorId: userId,
        type: "selfie_private",
        referenceId: selfie.id,
        vars: { user_name: user.displayName },
      });
    }

    return NextResponse.json({ ok: true, selfie }, { status: 201 });
  } catch (err) {
    console.error("Selfie POST error:", err);
    return NextResponse.json({ error: "Failed to save selfie." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const selfieId = String(body?.selfieId || "");
    const nextBroadcast = Boolean(body?.isBroadcasted);

    const existing = await prisma.userSelfie.findUnique({
      where: { id: selfieId },
    });
    if (!existing || existing.userId !== userId) {
      return NextResponse.json({ error: "Selfie not found." }, { status: 404 });
    }

    const user = await prisma.userProfile.findUnique({
      where: { id: userId },
      select: { displayName: true, isEnrolled: true },
    });

    if (nextBroadcast && !existing.isBroadcasted) {
      if (!user?.isEnrolled) {
        return NextResponse.json(
          { error: "Only enrolled users can broadcast to Community." },
          { status: 403 }
        );
      }
      const post = await prisma.communityPost.create({
        data: {
          authorId: userId,
          contentText: existing.caption || `Week ${existing.weekNumber} check-in selfie`,
          mediaUrl: existing.imageUrl,
          mediaType: "image",
          postSource: "selfie_broadcast",
        },
      });
      const updated = await prisma.userSelfie.update({
        where: { id: selfieId },
        data: { isBroadcasted: true, communityPostId: post.id },
      });
      await dispatchMotivationalNotification({
        actorId: userId,
        type: "selfie_broadcast",
        referenceId: post.id,
        vars: { user_name: user.displayName },
      });
      return NextResponse.json({ ok: true, selfie: updated });
    }

    if (!nextBroadcast && existing.isBroadcasted) {
      if (existing.communityPostId) {
        await prisma.communityPost.deleteMany({
          where: { id: existing.communityPostId, authorId: userId },
        });
      }
      const updated = await prisma.userSelfie.update({
        where: { id: selfieId },
        data: { isBroadcasted: false, communityPostId: null },
      });
      return NextResponse.json({ ok: true, selfie: updated });
    }

    return NextResponse.json({ ok: true, selfie: existing });
  } catch (err) {
    console.error("Selfie PATCH error:", err);
    return NextResponse.json({ error: "Failed to update selfie visibility." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const selfieId = searchParams.get("id");
  if (!selfieId) {
    return NextResponse.json({ error: "Selfie id required." }, { status: 400 });
  }

  const existing = await prisma.userSelfie.findUnique({ where: { id: selfieId } });
  if (!existing || existing.userId !== userId) {
    return NextResponse.json({ error: "Selfie not found." }, { status: 404 });
  }

  if (existing.communityPostId) {
    await prisma.communityPost.deleteMany({
      where: { id: existing.communityPostId, authorId: userId },
    });
  }
  await prisma.userSelfie.delete({ where: { id: selfieId } });
  return NextResponse.json({ ok: true });
}
