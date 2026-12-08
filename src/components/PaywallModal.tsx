"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Crown, Lock, PlayCircle, Sparkles, X } from "lucide-react";

export type PaywallTrigger = "week5_gate" | "dm_limit" | "cycle2_gate" | "early_upgrade";

interface PaywallModalProps {
  trigger: PaywallTrigger;
  lockedWeekNumber?: number;
  onClose: () => void;
  onUnlockedPro: () => Promise<void>;
  onRewardClaimed?: (rewardType: "extra_chat" | "week5_preview") => Promise<void>;
}

export function PaywallModal({
  trigger,
  lockedWeekNumber,
  onClose,
  onUnlockedPro,
  onRewardClaimed,
}: PaywallModalProps) {
  const [busy, setBusy] = useState(false);
  const [watchingAd, setWatchingAd] = useState(false);
  const [adSecondsLeft, setAdSecondsLeft] = useState(5);
  const [error, setError] = useState<string | null>(null);

  const rewardType: "extra_chat" | "week5_preview" | null =
    trigger === "dm_limit" ? "extra_chat" : trigger === "week5_gate" ? "week5_preview" : null;

  useEffect(() => {
    if (!watchingAd) return;
    if (adSecondsLeft <= 0) {
      let active = true;
      (async () => {
        if (!rewardType) return;
        const res = await fetch("/api/payments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "claim_rewarded_ad", rewardType }),
        });
        if (active && res.ok) {
          setWatchingAd(false);
          if (onRewardClaimed) await onRewardClaimed(rewardType);
          onClose();
        } else if (active) {
          setWatchingAd(false);
          setError("Could not claim rewarded preview.");
        }
      })();
      return () => {
        active = false;
      };
    }
    const timer = setTimeout(() => setAdSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [watchingAd, adSecondsLeft, rewardType, onRewardClaimed, onClose]);

  async function handleUpgradePro() {
    setBusy(true);
    setError(null);
    try {
      await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_order" }),
      });
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sandbox_unlock" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Upgrade failed.");
        setBusy(false);
        return;
      }
      await onUnlockedPro();
      onClose();
    } catch {
      setError("Network error while activating CorePulse Pro.");
      setBusy(false);
    }
  }

  const headline =
    trigger === "week5_gate"
      ? `Unlock Week ${lockedWeekNumber ?? 5}–8 Peak Strength & Go 100% Ad-Free`
      : trigger === "cycle2_gate"
        ? "Unlock Cycle 2 (Weeks 9–16) Progression & Go Ad-Free"
        : trigger === "dm_limit"
          ? "Unlock Unlimited 1-on-1 Chats & Go 100% Ad-Free"
          : "Go 100% Ad-Free + Unlock Every Week";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#0d0d10] p-5 text-white shadow-2xl">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-amber-300">
            <Crown className="h-5 w-5 text-[#E10600]" />
            <span className="text-xs font-extrabold uppercase tracking-wider">
              CorePulse Pro • ₹99/month
            </span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Close paywall"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h2 className="mt-3 text-lg font-black leading-snug text-white">{headline}</h2>
        <p className="mt-1 text-xs text-zinc-400">
          Weeks 1–4 across all 4 tracks, Community feed, Micro-Squads, and up to 10 unique 1-on-1
          DMs remain free forever.
        </p>

        <div className="mt-4 space-y-2 rounded-2xl border border-zinc-800 bg-[#141418] p-3.5 text-xs">
          <div className="flex items-center gap-2 text-zinc-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              Full access to <strong>Weeks 5–8</strong> + Cycle 2 (<strong>Weeks 9–16</strong>)
            </span>
          </div>
          <div className="flex items-center gap-2 text-zinc-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              <strong>Zero ads</strong> across feeds, banners, rest days & post-workout cards
            </span>
          </div>
          <div className="flex items-center gap-2 text-zinc-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              <strong>Unlimited 1-on-1 Direct Messages</strong> (removes the 10-chat limit)
            </span>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-red-800 bg-red-950/50 px-3 py-2 text-xs text-red-200">
            {error}
          </div>
        )}

        {watchingAd ? (
          <div className="mt-4 rounded-2xl border border-amber-700/60 bg-amber-950/30 p-4 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Sponsored Rewarded Preview
            </p>
            <p className="mt-1 text-sm font-black text-white">
              Unlocking reward in {adSecondsLeft}s...
            </p>
            <p className="mt-1 text-[11px] text-zinc-400">
              Watch to unlock without paying — never interrupts active sets.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-2">
            <button
              onClick={handleUpgradePro}
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E10600] py-3 text-sm font-black text-white transition hover:bg-[#ff1e17] disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {busy ? "Activating..." : "Unlock Everything Ad-Free — ₹99/mo"}
            </button>

            {rewardType && (
              <button
                onClick={() => {
                  setAdSecondsLeft(5);
                  setWatchingAd(true);
                }}
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 py-2.5 text-xs font-bold text-zinc-200 hover:bg-zinc-800"
              >
                <PlayCircle className="h-4 w-4 text-amber-300" />
                {rewardType === "extra_chat"
                  ? "Watch a short ad to unlock 1 extra DM chat"
                  : "Watch a short ad to preview Week 5 Day 1 (24h)"}
              </button>
            )}
          </div>
        )}

        <p className="mt-3 flex items-center justify-center gap-1 text-center text-[10px] text-zinc-500">
          <Lock className="h-3 w-3" /> Razorpay UPI/Cards & RevenueCat IAP verification ready •
          Cancel anytime
        </p>
      </div>
    </div>
  );
}
