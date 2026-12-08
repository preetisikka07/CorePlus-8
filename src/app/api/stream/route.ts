import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return new Response("Unauthorized", { status: 401 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;
      request.signal.addEventListener("abort", () => {
        closed = true;
        try {
          controller.close();
        } catch {
          // ignore
        }
      });

      const sendSnapshot = async () => {
        if (closed) return;
        const [unreadNotifications, latestPost, latestDm] = await Promise.all([
          prisma.notification.count({ where: { recipientId: userId, isRead: false } }),
          prisma.communityPost.findFirst({ orderBy: { createdAt: "desc" }, select: { id: true, createdAt: true } }),
          prisma.directMessage.findFirst({
            where: { chat: { OR: [{ participant1Id: userId }, { participant2Id: userId }] } },
            orderBy: { createdAt: "desc" },
            select: { id: true, createdAt: true },
          }),
        ]);
        const payload = JSON.stringify({
          unreadNotifications,
          latestPostId: latestPost?.id ?? null,
          latestDmId: latestDm?.id ?? null,
        });
        controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
      };

      await sendSnapshot();
      const timer = setInterval(() => {
        if (closed) {
          clearInterval(timer);
          return;
        }
        sendSnapshot().catch(() => {});
      }, 4000);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
