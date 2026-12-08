"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Camera, ChevronLeft, Flame, Footprints, Globe, Lock, Trash2, TrendingUp } from "lucide-react";
import { AdSlot } from "./AdSlot";

interface SelfieItem {
  id: string;
  weekNumber: number;
  imageUrl: string;
  caption: string | null;
  isBroadcasted: boolean;
  communityPostId: string | null;
  createdAt: string;
}

interface MetricItem {
  id: string;
  metricType: string;
  value: number;
  unit: string;
  recordedAt: string;
}

interface SelfiesAndProgressViewProps {
  isPro?: boolean;
  streakCount?: number;
  todaySteps?: number;
  stepGoal?: number;
  onBackHome: () => void;
  onNotificationsChanged?: () => void;
  onOpenCommunityPost?: (postId: string) => void;
  onOpenPaywall?: () => void;
}

export function SelfiesAndProgressView({
  isPro = false,
  streakCount = 0,
  todaySteps = 0,
  stepGoal = 8000,
  onBackHome,
  onNotificationsChanged,
  onOpenCommunityPost,
  onOpenPaywall,
}: SelfiesAndProgressViewProps) {
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [selfies, setSelfies] = useState<SelfieItem[]>([]);
  const [metrics, setMetrics] = useState<MetricItem[]>([]);
  const [adherencePct, setAdherencePct] = useState(0);
  const [completedDays, setCompletedDays] = useState(0);
  const [totalDays, setTotalDays] = useState(40);
  const [metricType, setMetricType] = useState("plank_hold");
  const [metricVal, setMetricVal] = useState("");
  const [shareToCommunityOnUpload, setShareToCommunityOnUpload] = useState(false);
  const [captionDraft, setCaptionDraft] = useState("");
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [selfieRes, progRes] = await Promise.all([
      fetch("/api/selfies"),
      fetch("/api/progress"),
    ]);
    if (selfieRes.ok) {
      const sd = await selfieRes.json();
      setSelfies(sd.selfies ?? []);
    }
    if (progRes.ok) {
      const pd = await progRes.json();
      setMetrics(pd.metrics ?? []);
      setAdherencePct(pd.adherence?.percent ?? 0);
      setCompletedDays(pd.adherence?.completedTrainingDays ?? 0);
      setTotalDays(pd.adherence?.totalTrainingDays ?? 40);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const weekSelfies = selfies.filter((p) => p.weekNumber === selectedWeek);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    setErrorMsg(null);
    setStatusBanner(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      setErrorMsg("Please select an image smaller than 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const imageUrl = String(reader.result || "");
      const res = await fetch("/api/selfies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          weekNumber: selectedWeek,
          imageUrl,
          caption: captionDraft.trim() || `Week ${selectedWeek} check-in`,
          isBroadcasted: shareToCommunityOnUpload,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Upload failed.");
        return;
      }
      setCaptionDraft("");
      setStatusBanner(
        shareToCommunityOnUpload
          ? "Selfie saved & broadcasted to Community! Squad notified."
          : "Selfie saved privately to your vault (not posted to Community)."
      );
      await loadData();
      onNotificationsChanged?.();
    };
    reader.readAsDataURL(file);
  }

  async function handleToggleBroadcast(selfie: SelfieItem) {
    setErrorMsg(null);
    setStatusBanner(null);
    const nextBroadcast = !selfie.isBroadcasted;
    const res = await fetch("/api/selfies", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ selfieId: selfie.id, isBroadcasted: nextBroadcast }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error ?? "Could not update broadcast visibility.");
      return;
    }
    setStatusBanner(
      nextBroadcast
        ? "Selfie broadcasted to Community feed!"
        : "Selfie returned to Private Vault and removed from Community feed."
    );
    await loadData();
    onNotificationsChanged?.();
  }

  async function handleDeleteSelfie(selfieId: string) {
    await fetch(`/api/selfies?id=${encodeURIComponent(selfieId)}`, {
      method: "DELETE",
    });
    await loadData();
  }

  async function handleAddMetric(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(metricVal);
    if (!Number.isFinite(num) || num <= 0) return;
    const unit =
      metricType === "plank_hold" ? "seconds" : metricType === "weight" ? "kg" : "cm";
    const res = await fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "metric",
        metricType,
        value: num,
        unit,
        exerciseName: metricType === "plank_hold" ? "Forearm Plank Hold" : undefined,
      }),
    });
    const data = await res.json();
    setMetricVal("");
    if (data.isNewPr) {
      setStatusBanner("New PR logged! Motivational PR alert sent to enrolled peers.");
      onNotificationsChanged?.();
    }
    await loadData();
  }

  return (
    <div className="min-h-screen bg-[#050505] pb-20 text-zinc-100">
      <header className="flex items-center justify-between border-b border-zinc-900 bg-[#18181b] px-4 py-3">
        <button
          onClick={onBackHome}
          className="flex items-center gap-1 text-sm font-semibold text-[#E10600] hover:underline"
        >
          <ChevronLeft className="h-4 w-4" /> Home
        </button>
        <h1 className="text-base font-bold text-white">Selfie Vault & Progress</h1>
        <label
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-zinc-200 hover:bg-zinc-800"
          aria-label="Upload selfie"
        >
          <Camera className="h-5 w-5" />
          <input
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>
      </header>

      {/* Week selector tabs */}
      <div className="flex overflow-x-auto border-b border-zinc-900 bg-[#09090b]">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((w) => (
          <button
            key={w}
            onClick={() => setSelectedWeek(w)}
            className={`shrink-0 px-5 py-3 text-sm font-semibold ${
              selectedWeek === w
                ? "border-b-2 border-[#E10600] text-[#E10600]"
                : "text-zinc-300"
            }`}
          >
            Week {w}
          </button>
        ))}
      </div>

      {/* Streak Flame & Daily Step Progress Header */}
      <div className="mx-4 mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-zinc-800 bg-[#121214] p-3 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-amber-300">
            <Flame className="h-4 w-4 text-[#E10600]" />
            <span>{streakCount}-Day Streak</span>
          </div>
          <p className="mt-1 text-[11px] text-zinc-400">Rest-day protected</p>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-[#121214] p-3 text-xs">
          <div className="flex items-center justify-between font-bold text-sky-300">
            <span className="flex items-center gap-1">
              <Footprints className="h-3.5 w-3.5" /> Steps
            </span>
            <span className="text-white">
              {todaySteps}/{stepGoal}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
            <div
              className="h-full bg-sky-500"
              style={{ width: `${Math.min(100, Math.round((todaySteps / Math.max(1, stepGoal)) * 100))}%` }}
            />
          </div>
        </div>
      </div>

      {/* Upload & Opt-In Broadcast Controls */}
      <div className="mx-4 mt-3 space-y-3 rounded-2xl border border-zinc-800 bg-[#121214] p-4 text-xs">
        <div className="flex items-start gap-2 text-zinc-300">
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <p>
            <strong>Private by default:</strong> Selfies stay in your private vault unless you
            explicitly choose <em>Share/Broadcast to Community</em>.
          </p>
        </div>

        <input
          type="text"
          value={captionDraft}
          onChange={(e) => setCaptionDraft(e.target.value)}
          placeholder={`Optional caption for Week ${selectedWeek}...`}
          className="w-full rounded-lg border border-zinc-800 bg-black px-3 py-2 text-xs text-white"
        />

        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 font-semibold text-zinc-200">
            <input
              type="checkbox"
              checked={shareToCommunityOnUpload}
              onChange={(e) => setShareToCommunityOnUpload(e.target.checked)}
              className="h-4 w-4 accent-[#E10600]"
            />
            Share/Broadcast to Community? ({shareToCommunityOnUpload ? "Yes" : "No — Private"})
          </label>
        </div>

        <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#E10600] py-2.5 text-xs font-bold text-white hover:bg-[#ff1e17]">
          <Camera className="h-4 w-4" />
          <span>Upload Week {selectedWeek} Selfie</span>
          <input
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>
      </div>

      {statusBanner && (
        <div className="mx-4 mt-3 rounded-xl border border-emerald-700 bg-emerald-950/60 p-3 text-xs text-emerald-200">
          {statusBanner}
        </div>
      )}

      {errorMsg && (
        <div className="mx-4 mt-3 rounded-xl border border-red-800 bg-red-950/60 p-3 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {/* Selfie Gallery for Selected Week */}
      <div className="p-4">
        <div className="min-h-[160px] rounded-xl border border-zinc-800 bg-[#18181b] p-4">
          {weekSelfies.length === 0 ? (
            <div className="flex h-32 flex-col items-center justify-center text-center">
              <p className="text-sm font-medium text-zinc-300">No Selfies Found</p>
              <p className="mt-1 text-xs text-zinc-500">
                Upload a private check-in or opt in to broadcast to Community.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {weekSelfies.map((s) => (
                <div
                  key={s.id}
                  className="overflow-hidden rounded-2xl border border-zinc-800 bg-black"
                >
                  <img
                    src={s.imageUrl}
                    alt={s.caption ?? `Week ${s.weekNumber} selfie`}
                    className="aspect-square w-full object-cover"
                  />
                  <div className="space-y-2 p-2.5 text-xs">
                    {s.caption && <p className="text-zinc-200">{s.caption}</p>}
                    <div className="flex items-center justify-between gap-2">
                      <button
                        onClick={() => handleToggleBroadcast(s)}
                        className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                          s.isBroadcasted
                            ? "border-[#E10600] bg-[#E10600]/20 text-red-200"
                            : "border-emerald-700 bg-emerald-950/50 text-emerald-300"
                        }`}
                      >
                        {s.isBroadcasted ? (
                          <>
                            <Globe className="h-3 w-3" /> Broadcasted (Make Private)
                          </>
                        ) : (
                          <>
                            <Lock className="h-3 w-3" /> Private (Broadcast?)
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => handleDeleteSelfie(s.id)}
                        className="text-red-400 hover:text-red-300"
                        aria-label="Delete selfie"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    {s.isBroadcasted && s.communityPostId && onOpenCommunityPost && (
                      <button
                        onClick={() => onOpenCommunityPost(s.communityPostId!)}
                        className="text-[11px] font-semibold text-sky-400 hover:underline"
                      >
                        View in Community Feed →
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Adherence & PR Metrics */}
      <div className="space-y-4 px-4">
        <div className="rounded-xl border border-zinc-800 bg-[#121214] p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[#E10600]" />
              <h2 className="text-sm font-bold text-white">8-Week Programme Adherence</h2>
            </div>
            <span className="text-lg font-extrabold text-white">{adherencePct}%</span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-zinc-900">
            <div
              className="h-full bg-[#E10600] transition-all"
              style={{ width: `${adherencePct}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-zinc-400">
            {completedDays} of {totalDays} planned training sessions completed.
          </p>
        </div>

        <form
          onSubmit={handleAddMetric}
          className="space-y-3 rounded-xl border border-zinc-800 bg-[#121214] p-4"
        >
          <h3 className="text-sm font-bold text-white">Log PR or Body Measurement</h3>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={metricType}
              onChange={(e) => setMetricType(e.target.value)}
              className="rounded-lg border border-zinc-700 bg-black px-3 py-2 text-xs text-white"
            >
              <option value="plank_hold">Plank Hold PR (sec)</option>
              <option value="weight">Body Weight (kg)</option>
              <option value="waist">Waist Measure (cm)</option>
            </select>
            <input
              type="number"
              step="0.1"
              value={metricVal}
              onChange={(e) => setMetricVal(e.target.value)}
              placeholder="Value"
              className="rounded-lg border border-zinc-700 bg-black px-3 py-2 text-xs text-white"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-[#E10600] py-2 text-xs font-bold text-white"
          >
            Save Metric / PR
          </button>

          {metrics.length > 0 && (
            <ul className="space-y-1.5 pt-2 text-xs text-zinc-300">
              {metrics.slice(0, 6).map((m) => (
                <li
                  key={m.id}
                  className="flex justify-between border-b border-zinc-900 pb-1"
                >
                  <span className="capitalize">{m.metricType.replace("_", " ")}</span>
                  <span className="font-semibold text-white">
                    {m.value} {m.unit}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </form>

        <AdSlot
          placement="nutrition_banner"
          isPro={isPro}
          onUpgradePro={() => onOpenPaywall?.()}
        />
      </div>
    </div>
  );
}
