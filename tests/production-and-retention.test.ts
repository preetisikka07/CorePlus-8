import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { buildTrackProgramme } from "../src/data/tracks";
import { suggestProteinBoosters } from "../src/lib/nutrition-engine";
import { isWithinQuietHours, renderStreakRescueCopy } from "../src/lib/push-notifications";
import { checkRateLimit, getBlockedUserIdsFor, moderateTextContent } from "../src/lib/moderation";
import {
  SQUAD_MAX_CAPACITY,
  assignUserToMicroSquad,
  ensureUserReferralCode,
  redeemBuddyInvite,
} from "../src/lib/squads";
import {
  PRO_MONTHLY_PRICE_MINOR_INR,
  canShowInterstitialAd,
  hasActiveProAccess,
  isWeekAccessibleForUser,
  verifyRazorpaySignature,
  verifyRevenueCatWebhook,
} from "../src/lib/payments";
import { canCreateOrAccessChat } from "../src/lib/community";
import { prisma } from "../src/lib/db";

test("buildTrackProgramme preserves Week 1-8 baseline and supports multi-track + Cycle 2", () => {
  const baseline = buildTrackProgramme("core_finisher", 1);
  assert.equal(baseline.length, 8);
  assert.equal(baseline[0].days[2].isRestDay, true);
  assert.equal(baseline[0].days[6].isRestDay, true);

  const cycle2 = buildTrackProgramme("core_finisher", 2);
  assert.equal(cycle2.length, 8);
  assert.ok(cycle2[0].emphasis.includes("Cycle 2"));
  assert.equal(cycle2[0].days[2].isRestDay, true);

  const fullBody = buildTrackProgramme("full_body_home", 1);
  const gym = buildTrackProgramme("gym_strength", 1);
  const lowImpact = buildTrackProgramme("low_impact_zone2", 1);
  assert.equal(fullBody.length, 8);
  assert.equal(gym.length, 8);
  assert.equal(lowImpact.length, 8);
  assert.ok(fullBody[0].days[0].exercises.some((e) => !e.isRestInterval && e.exerciseId));
  assert.ok(gym[0].days[0].exercises.some((e) => !e.isRestInterval && e.exerciseId));
  assert.ok(lowImpact[0].days[0].exercises.some((e) => !e.isRestInterval && e.exerciseId));
});

test("suggestProteinBoosters excludes allergens as hard filters", () => {
  const res = suggestProteinBoosters({
    remainingProteinG: 40,
    dietaryPattern: "vegetarian",
    allergies: ["dairy"],
  });
  assert.equal(res.remainingProteinG, 40);
  for (const item of res.suggestions) {
    assert.ok(!item.allergenTags.map((t) => t.toLowerCase()).includes("dairy"));
    assert.ok(item.proteinG >= 9);
  }
});

test("isWithinQuietHours and renderStreakRescueCopy behave accurately", () => {
  assert.equal(isWithinQuietHours("23:15", "22:00", "07:30"), true);
  assert.equal(isWithinQuietHours("06:45", "22:00", "07:30"), true);
  assert.equal(isWithinQuietHours("14:00", "22:00", "07:30"), false);

  const copy = renderStreakRescueCopy(12);
  assert.ok(copy.title.includes("Streak Rescue"));
  assert.ok(copy.body.includes("12-day streak"));
});

test("moderateTextContent & checkRateLimit enforce spam and rate bounds", () => {
  assert.equal(moderateTextContent("Just finished Week 2 Day 1!").allowed, true);
  assert.equal(moderateTextContent("DM me to buy followers fast").allowed, false);
  assert.equal(moderateTextContent("Check http://bad-site.ru/spam now").allowed, false);

  const key = `test-rate-${Date.now()}`;
  assert.equal(checkRateLimit(key, 2, 60_000), true);
  assert.equal(checkRateLimit(key, 2, 60_000), true);
  assert.equal(checkRateLimit(key, 2, 60_000), false);
});

test("assignUserToMicroSquad caps capacity at 15, and redeemBuddyInvite + getBlockedUserIdsFor work end-to-end", async () => {
  const uniqueSuffix = Date.now().toString(36);
  const track = `test_track_${uniqueSuffix}`;
  const createdIds: string[] = [];

  try {
    for (let i = 0; i < SQUAD_MAX_CAPACITY + 1; i++) {
      const uid = `squad-test-${uniqueSuffix}-${i}`;
      createdIds.push(uid);
      await prisma.userProfile.create({
        data: {
          id: uid,
          email: `${uid}@example.com`,
          passwordHash: "test-hash-not-used",
          displayName: `SquadTester ${i}`,
          ageBand: "25-34",
          heightCm: 175,
          currentWeightKg: 72,
          trainingExperience: "beginner",
          isEnrolled: true,
          selectedTrack: track,
        },
      });
      await assignUserToMicroSquad(uid, track);
    }

    const memberships = await prisma.squadMember.findMany({
      where: { userId: { in: createdIds } },
      select: { squadId: true },
    });
    const countsBySquad = new Map<string, number>();
    for (const m of memberships) {
      countsBySquad.set(m.squadId, (countsBySquad.get(m.squadId) ?? 0) + 1);
    }
    assert.equal(countsBySquad.size, 2);
    const sortedCounts = Array.from(countsBySquad.values()).sort((a, b) => b - a);
    assert.deepEqual(sortedCounts, [SQUAD_MAX_CAPACITY, 1]);

    // Test referral invite between first two users
    const inviterId = createdIds[0];
    const inviteeId = createdIds[SQUAD_MAX_CAPACITY];
    const code = await ensureUserReferralCode(inviterId);
    assert.ok(code.startsWith("CP8-"));

    const inviteRes = await redeemBuddyInvite(inviteeId, code);
    assert.equal(inviteRes.ok, true);

    // Test user block symmetry
    await prisma.blockedUser.create({
      data: { blockerId: inviterId, blockedId: inviteeId },
    });
    const blockedForInviter = await getBlockedUserIdsFor(inviterId);
    const blockedForInvitee = await getBlockedUserIdsFor(inviteeId);
    assert.equal(blockedForInviter.has(inviteeId), true);
    assert.equal(blockedForInvitee.has(inviterId), true);
  } finally {
    await prisma.blockedUser.deleteMany({
      where: { OR: [{ blockerId: { in: createdIds } }, { blockedId: { in: createdIds } }] },
    });
    await prisma.directMessage.deleteMany({
      where: { senderId: { in: createdIds } },
    });
    await prisma.directChat.deleteMany({
      where: {
        OR: [{ participant1Id: { in: createdIds } }, { participant2Id: { in: createdIds } }],
      },
    });
    await prisma.squadMember.deleteMany({ where: { userId: { in: createdIds } } });
    await prisma.squad.deleteMany({ where: { track } });
    await prisma.userProfile.deleteMany({ where: { id: { in: createdIds } } });
  }
});

test("verifyRazorpaySignature & verifyRevenueCatWebhook validate HMAC and Bearer secrets", () => {
  const prevRzp = process.env.RAZORPAY_KEY_SECRET;
  const prevRc = process.env.REVENUECAT_WEBHOOK_SECRET;

  try {
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_secret_123";
    const orderId = "order_123";
    const paymentId = "pay_456";
    const validSig = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    assert.equal(verifyRazorpaySignature({ orderId, paymentId, signature: validSig }), true);
    assert.equal(verifyRazorpaySignature({ orderId, paymentId, signature: "0".repeat(validSig.length) }), false);

    process.env.REVENUECAT_WEBHOOK_SECRET = "rc_secret_789";
    assert.equal(verifyRevenueCatWebhook("Bearer rc_secret_789"), true);
    assert.equal(verifyRevenueCatWebhook("Bearer wrong_secret"), false);
  } finally {
    if (prevRzp === undefined) delete process.env.RAZORPAY_KEY_SECRET;
    else process.env.RAZORPAY_KEY_SECRET = prevRzp;
    if (prevRc === undefined) delete process.env.REVENUECAT_WEBHOOK_SECRET;
    else process.env.REVENUECAT_WEBHOOK_SECRET = prevRc;
  }
});

test("₹99/mo Pro entitlement, Week 5-8 gate, 24h interstitial cap & rewarded ad slots work cleanly", async () => {
  assert.equal(PRO_MONTHLY_PRICE_MINOR_INR, 9900);

  const freeUser = { isPro: false, hasProDmUpgrade: false };
  const proUser = {
    isPro: true,
    subscriptionExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  };
  const expiredPro = {
    isPro: true,
    subscriptionExpiresAt: new Date(Date.now() - 60_000),
  };
  const rewardedWeek5User = {
    isPro: false,
    rewardedWeek5UnlockUntil: new Date(Date.now() + 3600_000),
  };

  assert.equal(hasActiveProAccess(freeUser), false);
  assert.equal(hasActiveProAccess(proUser), true);
  assert.equal(hasActiveProAccess(expiredPro), false);

  // Weeks 1-4 free, Weeks 5-8 & Cycle 2 gated
  assert.equal(isWeekAccessibleForUser(1, 1, freeUser), true);
  assert.equal(isWeekAccessibleForUser(4, 1, freeUser), true);
  assert.equal(isWeekAccessibleForUser(5, 1, freeUser), false);
  assert.equal(isWeekAccessibleForUser(8, 1, freeUser), false);
  assert.equal(isWeekAccessibleForUser(1, 2, freeUser), false);
  assert.equal(isWeekAccessibleForUser(5, 1, rewardedWeek5User), true);
  assert.equal(isWeekAccessibleForUser(6, 1, rewardedWeek5User), false);
  assert.equal(isWeekAccessibleForUser(8, 1, proUser), true);
  assert.equal(isWeekAccessibleForUser(1, 2, proUser), true);

  // 24h interstitial cap
  assert.equal(canShowInterstitialAd(null), true);
  assert.equal(canShowInterstitialAd(new Date(Date.now() - 2 * 60 * 60 * 1000)), false);
  assert.equal(canShowInterstitialAd(new Date(Date.now() - 25 * 60 * 60 * 1000)), true);

  // Extra DM chat slot via rewarded ad unlocks 11th chat while capping 12th
  const checkRes = await canCreateOrAccessChat("nonexistent_sender_check", "nonexistent_rcpt", false, 1);
  assert.equal(checkRes.maxFreeChats, 11);
});
