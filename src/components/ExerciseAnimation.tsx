"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";

interface ExerciseAnimationProps {
  exerciseId?: string | null;
  label: string;
  instructions?: string;
  startPosition?: string;
  steps?: string[];
  breathing?: string;
  tips?: string[];
  mistakes?: string[];
  className?: string;
}

/** Plays only the matching locally bundled exercise clip. Never substitutes another exercise's footage. */
export function ExerciseAnimation({ exerciseId, label, instructions, startPosition, steps = [], breathing, tips = [], mistakes = [], className = "" }: ExerciseAnimationProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [available, setAvailable] = useState(false);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);

  const source = exerciseId ? `/assets/exercises/${encodeURIComponent(exerciseId)}.mp4` : null;

  useEffect(() => {
    setAvailable(false);
    setFailed(false);
    setPaused(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  }, [exerciseId]);

  async function togglePlayback() {
    const video = videoRef.current;
    if (!video || !available) return;
    if (video.paused) {
      try { await video.play(); setPaused(false); } catch { setPaused(true); }
    } else {
      video.pause();
      setPaused(true);
    }
  }

  async function replay() {
    const video = videoRef.current;
    if (!video || !available) return;
    video.currentTime = 0;
    try { await video.play(); setPaused(false); } catch { setPaused(true); }
  }

  return (
    <section className={`w-full overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 ${className}`} aria-label={`${label} demonstration`}>
      {source && !failed ? (
        <div className="relative aspect-video w-full bg-black">
          <video
            ref={videoRef}
            src={source}
            muted
            loop
            autoPlay
            playsInline
            preload="metadata"
            className={`h-full w-full object-contain ${available ? "opacity-100" : "opacity-0"}`}
            onCanPlay={() => setAvailable(true)}
            onError={() => { setFailed(true); setAvailable(false); }}
            aria-label={`Athlete demonstrating ${label}`}
          />
          {!available && (
            <div className="absolute inset-0 flex items-center justify-center px-4 text-center text-sm text-zinc-400">
              Loading {label} demonstration…
            </div>
          )}
          {available && (
            <div className="absolute bottom-2 right-2 flex gap-2">
              <button type="button" onClick={togglePlayback} className="rounded-lg bg-black/80 p-2 text-white" aria-label={paused ? "Play demonstration" : "Pause demonstration"}>
                {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
              <button type="button" onClick={replay} className="rounded-lg bg-black/80 p-2 text-white" aria-label="Replay demonstration">
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2 p-3 text-left">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-white">{label}</h4>
            <span className="shrink-0 rounded-full bg-zinc-800 px-2 py-1 text-[10px] font-bold text-amber-300">Demonstration coming soon</span>
          </div>
          {startPosition && <p className="text-xs leading-relaxed text-zinc-300"><strong>Start position:</strong> {startPosition}</p>}
          <p className="text-xs leading-relaxed text-zinc-300">{instructions || "Follow the exercise-specific written setup and movement cues until a verified athlete video is available."}</p>
          {steps.length > 0 && <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-zinc-300">{steps.map((step, i) => <li key={i}>{step}</li>)}</ol>}
          {breathing && <p className="text-xs text-cyan-200"><strong>Breathing:</strong> {breathing}</p>}
          {tips.length > 0 && <p className="text-xs text-emerald-200"><strong>Form:</strong> {tips.join(" • ")}</p>}
          {mistakes.length > 0 && <p className="text-xs text-amber-200"><strong>Common mistakes:</strong> {mistakes.join(" • ")}</p>}
        </div>
      )}
    </section>
  );
}
