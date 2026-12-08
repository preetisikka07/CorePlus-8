"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Activity, Users } from "lucide-react";

export default function InviteLandingPage() {
  const params = useParams<{ code: string }>();
  const code = params?.code || "";
  const [status, setStatus] = useState<string>("Checking your account...");
  const [joined, setJoined] = useState(false);

  useEffect(() => {
    async function tryRedeem() {
      const authRes = await fetch("/api/auth");
      const authData = await authRes.json();
      if (!authData.user) {
        setStatus(`Buddy invite code ${code} ready! Sign in or create an account to join your friend's Micro-Squad.`);
        return;
      }
      const res = await fetch("/api/squads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referralCode: code }),
      });
      const data = await res.json();
      if (res.ok) {
        setJoined(true);
        setStatus(`You joined ${data.inviterName}'s Micro-Squad on CorePulse 8!`);
      } else {
        setStatus(data.error ?? "Invite code could not be redeemed.");
      }
    }
    if (code) tryRedeem();
  }, [code]);

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center bg-[#050505] px-6 text-center text-zinc-100">
      <div className="rounded-2xl border border-zinc-800 bg-[#121214] p-6 space-y-4">
        <Activity className="mx-auto h-10 w-10 text-[#E10600]" />
        <h1 className="text-xl font-black text-white">Train Week 1 Together</h1>
        <p className="text-sm text-zinc-300">{status}</p>
        <Link
          href="/"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#E10600] py-3 text-sm font-bold text-white"
        >
          <Users className="h-4 w-4" />
          {joined ? "Open Community & Squad" : "Continue to CorePulse 8"}
        </Link>
      </div>
    </main>
  );
}
