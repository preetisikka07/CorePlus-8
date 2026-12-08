import { NextResponse } from "next/server";
import { requireEnrolledUser } from "@/lib/community";
import {
  assignUserToMicroSquad,
  ensureUserReferralCode,
  redeemBuddyInvite,
} from "@/lib/squads";

export async function GET() {
  const gate = await requireEnrolledUser();
  if (!gate.ok || !gate.userId) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const [referralCode, squad] = await Promise.all([
    ensureUserReferralCode(gate.userId),
    assignUserToMicroSquad(gate.userId),
  ]);

  return NextResponse.json({
    referralCode,
    inviteUrl: `/invite/${referralCode}`,
    squad,
  });
}

export async function POST(request: Request) {
  const gate = await requireEnrolledUser();
  if (!gate.ok || !gate.userId) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  try {
    const body = await request.json();
    const referralCode = String(body?.referralCode || "");
    if (!referralCode) {
      return NextResponse.json({ error: "Referral code required." }, { status: 400 });
    }
    const result = await redeemBuddyInvite(gate.userId, referralCode);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error("Squad invite error:", err);
    return NextResponse.json({ error: "Failed to redeem buddy invite." }, { status: 500 });
  }
}
