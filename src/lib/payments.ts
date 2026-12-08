import crypto from "node:crypto";

export const PRO_MONTHLY_PRICE_MINOR_INR = 9900; // ₹99 / month
export const PRO_DM_PRICE_MINOR_INR = PRO_MONTHLY_PRICE_MINOR_INR;
export const INTERSTITIAL_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export interface ProEntitlementSnapshot {
  isPro?: boolean;
  hasProDmUpgrade?: boolean;
  subscriptionExpiresAt?: Date | string | null;
  rewardedWeek5UnlockUntil?: Date | string | null;
}

export function hasActiveProAccess(user?: ProEntitlementSnapshot | null): boolean {
  if (!user) return false;
  if (!user.isPro && !user.hasProDmUpgrade) return false;
  if (!user.subscriptionExpiresAt) return true;
  const exp = new Date(user.subscriptionExpiresAt).getTime();
  return Number.isFinite(exp) ? exp > Date.now() : true;
}

export function isWeekAccessibleForUser(
  weekNumber: number,
  cycleNumber = 1,
  user?: ProEntitlementSnapshot | null
): boolean {
  if (cycleNumber === 1 && weekNumber >= 1 && weekNumber <= 4) {
    return true;
  }
  if (hasActiveProAccess(user)) {
    return true;
  }
  if (cycleNumber === 1 && weekNumber === 5 && user?.rewardedWeek5UnlockUntil) {
    const until = new Date(user.rewardedWeek5UnlockUntil).getTime();
    if (Number.isFinite(until) && until > Date.now()) {
      return true;
    }
  }
  return false;
}

export function canShowInterstitialAd(
  lastShownAt?: Date | string | null,
  now = new Date()
): boolean {
  if (!lastShownAt) return true;
  const last = new Date(lastShownAt).getTime();
  if (!Number.isFinite(last)) return true;
  return now.getTime() - last >= INTERSTITIAL_COOLDOWN_MS;
}

export function thirtyDaysFromNow(now = new Date()): Date {
  return new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
}

export function isRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(params.signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function verifyRevenueCatWebhook(authHeader: string | null): boolean {
  const secret = process.env.REVENUECAT_WEBHOOK_SECRET;
  if (!secret || !authHeader) return false;
  return authHeader === `Bearer ${secret}`;
}
