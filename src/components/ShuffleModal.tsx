"use client";

import React, { useState } from "react";
import { Dumbbell, Minus, Plus, X } from "lucide-react";

interface ShuffleModalProps {
  initialEquipment: string[];
  initialLevel: 1 | 2 | 3;
  onClose: () => void;
  onGenerate: (equipment: string[], level: 1 | 2 | 3) => Promise<void>;
}

const EQUIPMENT_OPTIONS = [
  { key: "bodyweight", label: "Bodyweight", locked: true },
  { key: "tennis_ball", label: "Tennis Ball", locked: false },
  { key: "chinup_bar", label: "Chinup Bar", locked: false },
  { key: "dumbbell", label: "Dumbbell", locked: false },
  { key: "resistance_band", label: "Resistance Band", locked: false },
  { key: "physioball", label: "Physioball", locked: false },
];

const LEVEL_INFO: Record<1 | 2 | 3, { title: string; subtitle: string }> = {
  1: { title: "Basic Level", subtitle: "I train a few times per month" },
  2: { title: "Intermediate Level", subtitle: "I train consistently 2–4 times per week" },
  3: { title: "Advanced Level", subtitle: "I have strong core control and regular training history" },
};

export function ShuffleModal({
  initialEquipment,
  initialLevel,
  onClose,
  onGenerate,
}: ShuffleModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>(
    initialEquipment.includes("bodyweight")
      ? initialEquipment
      : ["bodyweight", ...initialEquipment]
  );
  const [level, setLevel] = useState<1 | 2 | 3>(initialLevel);
  const [loading, setLoading] = useState(false);

  function toggleEquipment(key: string, locked: boolean) {
    if (locked) return;
    setSelectedEquipment((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  }

  async function handleShuffle() {
    setLoading(true);
    try {
      await onGenerate(selectedEquipment, level);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Shuffle Workout Configuration"
    >
      <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 text-zinc-900 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100"
          aria-label="Close shuffle modal"
        >
          <X className="h-5 w-5" />
        </button>

        {step === 1 ? (
          <div>
            <h2 className="text-center text-xl font-bold">Select Your Equipment</h2>
            <p className="mt-1 text-center text-xs text-zinc-600">
              Bodyweight is always selected
            </p>

            <div className="mt-5 grid grid-cols-3 gap-3">
              {EQUIPMENT_OPTIONS.map((opt) => {
                const active = selectedEquipment.includes(opt.key);
                return (
                  <button
                    type="button"
                    key={opt.key}
                    onClick={() => toggleEquipment(opt.key, opt.locked)}
                    className={`flex flex-col items-center rounded-lg border-2 p-2.5 text-center transition ${
                      active
                        ? "border-[#E10600] bg-zinc-950 text-white"
                        : "border-zinc-200 bg-zinc-900 text-zinc-300 opacity-75 hover:opacity-100"
                    }`}
                  >
                    <Dumbbell className="h-7 w-7" />
                    <span className="mt-2 text-[11px] font-semibold leading-tight">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-6 flex items-center justify-between">
              <div className="flex gap-1.5" aria-label="Step 1 of 2">
                <span className="h-2 w-2 rounded-full bg-[#E10600]" />
                <span className="h-2 w-2 rounded-full bg-zinc-300" />
              </div>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-md bg-[#E10600] px-5 py-2 text-sm font-bold text-white hover:bg-[#ff1e17]"
              >
                Next
              </button>
            </div>
          </div>
        ) : (
          <div className="text-center">
            <h2 className="text-xl font-bold">Choose your fitness level:</h2>

            <div className="mt-6 flex items-center justify-center gap-5">
              <button
                type="button"
                onClick={() => setLevel((l) => (l > 1 ? ((l - 1) as 1 | 2 | 3) : 1))}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E10600] text-white hover:bg-[#ff1e17]"
                aria-label="Decrease fitness level"
              >
                <Minus className="h-5 w-5" />
              </button>
              <div className="flex h-24 w-24 flex-col items-center justify-center rounded-xl bg-zinc-950 text-white">
                <Dumbbell className="h-9 w-9" />
                <span className="mt-1 text-sm font-bold">Level {level}</span>
              </div>
              <button
                type="button"
                onClick={() => setLevel((l) => (l < 3 ? ((l + 1) as 1 | 2 | 3) : 3))}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E10600] text-white hover:bg-[#ff1e17]"
                aria-label="Increase fitness level"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>

            <h3 className="mt-4 text-base font-bold text-zinc-900">{LEVEL_INFO[level].title}</h3>
            <p className="mt-1 text-sm text-zinc-600">{LEVEL_INFO[level].subtitle}</p>

            <div className="mt-6 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-xs font-semibold text-zinc-600 underline"
              >
                Back
              </button>
              <div className="flex gap-1.5" aria-label="Step 2 of 2">
                <span className="h-2 w-2 rounded-full bg-zinc-300" />
                <span className="h-2 w-2 rounded-full bg-[#E10600]" />
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={handleShuffle}
                className="rounded-md bg-[#E10600] px-5 py-2 text-sm font-bold text-white hover:bg-[#ff1e17] disabled:opacity-50"
              >
                {loading ? "Shuffling..." : "Shuffle"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
