import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(request: Request) {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    if (body?.token) {
      const token = String(body.token);
      const platform = String(body?.platform || "expo");
      await prisma.userDeviceToken.upsert({
        where: { token },
        update: { userId, platform },
        create: { userId, token, platform },
      });
    }

    if (body?.quietHoursStart && body?.quietHoursEnd) {
      await prisma.userProfile.update({
        where: { id: userId },
        data: {
          quietHoursStart: String(body.quietHoursStart),
          quietHoursEnd: String(body.quietHoursEnd),
        },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Device token POST error:", err);
    return NextResponse.json({ error: "Failed to register device." }, { status: 500 });
  }
}
