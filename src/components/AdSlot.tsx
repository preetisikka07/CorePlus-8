"use client";

import React from "react";
import { Sparkles } from "lucide-react";

export type AdSlotPlacement =
  | "post_workout"
  | "community_feed"
  | "nutrition_banner"
  | "rest_day";

interface AdSlotProps {
  placement: AdSlotPlacement;
  isPro: boolean;
  onUpgradePro: () => void;
}

const AD_COPY: Record<
  AdSlotPlacement,
  { badge: string; title: string; subtitle: string; sponsor: string }
> = {
  post_workout: {
    badge: "Sponsored • Post-Workout Partner",
    title: "Electrolyte Hydration & Clean Whey Fuel",
    subtitle: "Zero added sugar post-session recovery blends for home & gym workouts.",
    sponsor: "AdSense / Partner Unit",
  },
  community_feed: {
    badge: "Sponsored",
    title: "Adjustable Cast-Iron Dumbbell Pair (5–24 kg)",
    subtitle: "Space-saving home strength upgrade for Full-Body & CorePulse Pro tracks.",
    sponsor: "Featured Equipment",
  },
  nutrition_banner: {
    badge: "Sponsored",
    title: "High-Protein Pantry Essentials — Lab-Tested Nutrition",
    subtitle: "Banner slot unmounts automatically on CorePulse Pro (₹99/mo).",
    sponsor: "Ad",
  },
  rest_day: {
    badge: "Sponsored • Recovery Corner",
    title: "Deep-Tissue Foam Roller & Cork Yoga Mat",
    subtitle: "Support spinal decompression & gentle mobility on Day 3 & Day 7 rest days.",
    sponsor: "Partner Gear",
  },
};

export function AdSlot({ placement, isPro, onUpgradePro }: AdSlotProps) {
  if (isPro) return null;

  const copy = AD_COPY[placement];
  const adsenseClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;

  if (placement === "nutrition_banner") {
    return (
      <div
        className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-2xl border border-zinc-800 bg-[#121214] px-3 py-2 text-left"
        data-ad-slot={placement}
        data-adsense-client={adsenseClient || "house"}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-300">
              {copy.badge}
            </span>
            <p className="truncate text-xs font-bold text-white">{copy.title}</p>
          </div>
          <p className="truncate text-[10px] text-zinc-400">{copy.subtitle}</p>
        </div>
        <button
          onClick={onUpgradePro}
          className="shrink-0 rounded-lg border border-red-900/60 bg-red-950/40 px-2 py-1 text-[10px] font-bold text-red-200 hover:bg-red-900/50"
        >
          Ad-Free ₹99
        </button>
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl border border-zinc-800 bg-[#121214] p-4 text-left"
      data-ad-slot={placement}
      data-adsense-client={adsenseClient || "house"}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="rounded bg-zinc-800 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-300">
          {copy.badge}
        </span>
        <button
          onClick={onUpgradePro}
          className="flex items-center gap-1 text-[10px] font-bold text-[#E10600] hover:underline"
        >
          <Sparkles className="h-3 w-3" /> Go Ad-Free • ₹99/mo
        </button>
      </div>
      <p className="mt-2 text-sm font-bold text-white">{copy.title}</p>
      <p className="mt-1 text-xs text-zinc-300">{copy.subtitle}</p>
      <p className="mt-2 text-[10px] text-zinc-500">
        {adsenseClient ? `Verified AdSense (${adsenseClient})` : copy.sponsor} • Never shown mid-workout
      </p>
    </div>
  );
}
