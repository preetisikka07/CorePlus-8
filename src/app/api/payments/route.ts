import { NextResponse } from "next/server";
import { getAuthenticatedUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  PRO_MONTHLY_PRICE_MINOR_INR,
  canShowInterstitialAd,
  hasActiveProAccess,
  isRazorpayConfigured,
  thirtyDaysFromNow,
  verifyRazorpaySignature,
  verifyRevenueCatWebhook,
} from "@/lib/payments";

export async function GET() {
  const userId = await getAuthenticatedUserId();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.userProfile.findUnique({
    where: { id: userId },
    select: {
      isPro: true,
      hasProDmUpgrade: true,
      subscriptionExpiresAt: true,
      rewardedWeek5UnlockUntil: true,
      rewardedExtraChatSlots: true,
      lastInterstitialAdAt: true,
    },
  });

  return NextResponse.json({
    isPro: hasActiveProAccess(user),
    subscriptionExpiresAt: user?.subscriptionExpiresAt ?? null,
    rewardedWeek5UnlockUntil: user?.rewardedWeek5UnlockUntil ?? null,
    rewardedExtraChatSlots: user?.rewardedExtraChatSlots ?? 0,
    canShowInterstitialAd: !hasActiveProAccess(user) && canShowInterstitialAd(user?.lastInterstitialAdAt),
    priceMinorInr: PRO_MONTHLY_PRICE_MINOR_INR,
    priceDisplay: "₹99/mo",
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = String(body?.action || "");

    if (action === "revenuecat_webhook") {
      const authHeader = request.headers.get("authorization");
      if (!verifyRevenueCatWebhook(authHeader)) {
        return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
      }
      const appUserId = String(body?.event?.app_user_id || "");
      if (appUserId) {
        await prisma.userProfile.updateMany({
          where: { id: appUserId },
          data: {
            isPro: true,
            hasProDmUpgrade: true,
            subscriptionExpiresAt: thirtyDaysFromNow(),
          },
        });
      }
      return NextResponse.json({ ok: true });
    }

    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (action === "create_order") {
      const tx = await prisma.paymentTransaction.create({
        data: {
          userId,
          provider: isRazorpayConfigured() ? "razorpay" : "sandbox",
          amountMinor: PRO_MONTHLY_PRICE_MINOR_INR,
          currency: "INR",
          status: "created",
        },
      });
      return NextResponse.json({
        ok: true,
        orderId: tx.id,
        amountMinor: tx.amountMinor,
        currency: tx.currency,
        priceDisplay: "₹99/mo",
        razorpayConfigured: isRazorpayConfigured(),
      });
    }

    if (action === "verify_razorpay") {
      const orderId = String(body?.orderId || "");
      const paymentId = String(body?.paymentId || "");
      const signature = String(body?.signature || "");
      if (!verifyRazorpaySignature({ orderId, paymentId, signature })) {
        return NextResponse.json({ error: "Invalid Razorpay signature." }, { status: 400 });
      }
      await prisma.paymentTransaction.create({
        data: {
          userId,
          provider: "razorpay",
          externalOrderId: orderId,
          amountMinor: PRO_MONTHLY_PRICE_MINOR_INR,
          currency: "INR",
          status: "paid",
        },
      });
      const expiresAt = thirtyDaysFromNow();
      await prisma.userProfile.update({
        where: { id: userId },
        data: {
          isPro: true,
          hasProDmUpgrade: true,
          subscriptionExpiresAt: expiresAt,
        },
      });
      return NextResponse.json({
        ok: true,
        isPro: true,
        hasProDmUpgrade: true,
        subscriptionExpiresAt: expiresAt,
      });
    }

    if (action === "sandbox_unlock") {
      await prisma.paymentTransaction.create({
        data: {
          userId,
          provider: "sandbox",
          amountMinor: PRO_MONTHLY_PRICE_MINOR_INR,
          currency: "INR",
          status: "paid",
        },
      });
      const expiresAt = thirtyDaysFromNow();
      await prisma.userProfile.update({
        where: { id: userId },
        data: {
          isPro: true,
          hasProDmUpgrade: true,
          subscriptionExpiresAt: expiresAt,
        },
      });
      return NextResponse.json({
        ok: true,
        isPro: true,
        hasProDmUpgrade: true,
        subscriptionExpiresAt: expiresAt,
        message: "CorePulse Pro (₹99/mo) activated — Weeks 5–8, Cycle 2, Unlimited DMs & Ad-Free unlocked.",
      });
    }

    if (action === "claim_rewarded_ad") {
      const rewardType = String(body?.rewardType || "week5_preview");
      if (rewardType === "extra_chat") {
        const updated = await prisma.userProfile.update({
          where: { id: userId },
          data: { rewardedExtraChatSlots: { increment: 1 } },
          select: { rewardedExtraChatSlots: true },
        });
        return NextResponse.json({
          ok: true,
          rewardType,
          rewardedExtraChatSlots: updated.rewardedExtraChatSlots,
          message: "+1 extra DM chat unlocked via rewarded ad.",
        });
      }

      if (rewardType === "week5_preview") {
        const unlockUntil = new Date(Date.now() + 24 * 60 * 60 * 1000);
        await prisma.userProfile.update({
          where: { id: userId },
          data: { rewardedWeek5UnlockUntil: unlockUntil },
        });
        return NextResponse.json({
          ok: true,
          rewardType,
          rewardedWeek5UnlockUntil: unlockUntil,
          message: "24-hour Week 5 Day 1 preview unlocked via rewarded ad.",
        });
      }

      return NextResponse.json({ error: "Unsupported rewardType." }, { status: 400 });
    }

    if (action === "record_interstitial") {
      const user = await prisma.userProfile.findUnique({
        where: { id: userId },
        select: { lastInterstitialAdAt: true, isPro: true, hasProDmUpgrade: true },
      });
      if (hasActiveProAccess(user)) {
        return NextResponse.json({ ok: true, shown: false, reason: "pro_user" });
      }
      if (!canShowInterstitialAd(user?.lastInterstitialAdAt)) {
        return NextResponse.json({ ok: true, shown: false, reason: "24h_cap_active" });
      }
      await prisma.userProfile.update({
        where: { id: userId },
        data: { lastInterstitialAdAt: new Date() },
      });
      return NextResponse.json({ ok: true, shown: true });
    }

    return NextResponse.json({ error: "Unsupported payment action." }, { status: 400 });
  } catch (err) {
    console.error("Payments POST error:", err);
    return NextResponse.json({ error: "Payment operation failed." }, { status: 500 });
  }
}
