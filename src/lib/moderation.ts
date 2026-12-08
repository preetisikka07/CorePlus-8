import { prisma } from "./db";

const rateWindowMap = new Map<string, number[]>();

export function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (rateWindowMap.get(key) ?? []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    rateWindowMap.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateWindowMap.set(key, timestamps);
  return true;
}

const BLOCKED_MODERATION_PATTERNS = [
  /\b(buy followers|free crypto|whatsapp me for steroids)\b/i,
  /(http:\/\/|https:\/\/).*\.(ru|tk|xyz)\//i,
];

export function moderateTextContent(text: string): { allowed: boolean; reason?: string } {
  for (const pat of BLOCKED_MODERATION_PATTERNS) {
    if (pat.test(text)) {
      return { allowed: false, reason: "Content flagged by automated spam/safety filter." };
    }
  }
  return { allowed: true };
}

export async function getBlockedUserIdsFor(userId: string): Promise<Set<string>> {
  const rows = await prisma.blockedUser.findMany({
    where: { OR: [{ blockerId: userId }, { blockedId: userId }] },
    select: { blockerId: true, blockedId: true },
  });
  const set = new Set<string>();
  for (const r of rows) {
    if (r.blockerId !== userId) set.add(r.blockerId);
    if (r.blockedId !== userId) set.add(r.blockedId);
  }
  return set;
}
