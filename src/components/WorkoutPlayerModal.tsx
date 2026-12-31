"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Pause,
  Play,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { EXERCISE_MAP } from "@/data/exercises";
import { ExerciseAnimation } from "./ExerciseAnimation";
import { WorkoutSessionDTO, formatSecondsMMSS } from "./types";

type AudioMode = "voice_and_beeps" | "beeps_only" | "silent";

interface WorkoutPlayerModalProps {
  session: WorkoutSessionDTO;
  dayTitle: string;
  dayId: string | null;
  onClose: () => void;
  onLogged: (summary?: { milestoneLabel: string; rpe: number }) => Promise<void>;
  isGuestPreview?: boolean;
  onGuestCompleted?: (rpe: number) => void;
}

export function WorkoutPlayerModal({
  session,
  dayTitle,
  dayId,
  onClose,
  onLogged,
  isGuestPreview = false,
  onGuestCompleted,
}: WorkoutPlayerModalProps) {
  const items = session.exercises;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"active" | "log" | "done">("active");
  const [running, setRunning] = useState(true);
  const [audioMode, setAudioMode] = useState<AudioMode>("voice_and_beeps");
  const [showMistakeSplit, setShowMistakeSplit] = useState(false);

  const currentItem = items[index];
  const initialSec = currentItem
    ? (currentItem.durationSeconds ?? currentItem.restSeconds ?? 30)
    : 0;
  const [secondsLeft, setSecondsLeft] = useState(initialSec);
  const [elapsedTotal, setElapsedTotal] = useState(0);
  const halfwaySpokenRef = useRef(false);
  const tenSecSpokenRef = useRef(false);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Post-workout logger state
  const [rpe, setRpe] = useState(6);
  const [status, setStatus] = useState<"completed" | "modified" | "skipped">("completed");
  const [painReported, setPainReported] = useState(false);
  const [painLocation, setPainLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [adaptationMsg, setAdaptationMsg] = useState<string | null>(null);
  const [altName, setAltName] = useState<string | null>(null);

  const playBeep = useCallback(
    (freq = 880, durationMs = 120) => {
      if (audioMode === "silent" || typeof window === "undefined") return;
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.value = 0.08;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        setTimeout(() => {
          osc.stop();
          osc.disconnect();
        }, durationMs);
      } catch {
        // Ignore audio context autoplay errors
      }
    },
    [audioMode]
  );

  const speakCue = useCallback(
    (text: string) => {
      if (audioMode !== "voice_and_beeps" || typeof window === "undefined") return;
      if (!("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1.05;
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore speech synthesis errors
      }
    },
    [audioMode]
  );

  const currentSpec = useMemo(() => {
    if (!currentItem?.exerciseId) return undefined;
    return EXERCISE_MAP.get(currentItem.exerciseId);
  }, [currentItem]);

  useEffect(() => {
    if (!currentItem || phase !== "active") return;
    const dur = currentItem.durationSeconds ?? currentItem.restSeconds ?? 30;
    setSecondsLeft(dur);
    halfwaySpokenRef.current = false;
    tenSecSpokenRef.current = false;

    const side = currentItem.sideLabel ? `, ${currentItem.sideLabel}` : "";
    const cue = currentSpec?.formCues[0] ? `. ${currentSpec.formCues[0]}` : "";
    playBeep(1040, 160);
    speakCue(
      currentItem.isRestInterval
        ? `Rest for ${dur} seconds`
        : `${currentItem.exerciseName}${side} for ${dur} seconds${cue}`
    );
  }, [index, currentItem, currentSpec, phase, playBeep, speakCue]);

  useEffect(() => {
    if (phase !== "active" || !running || !currentItem) return;
    const totalDur = currentItem.durationSeconds ?? currentItem.restSeconds ?? 30;

    const timer = setInterval(() => {
      setElapsedTotal((prev) => prev + 1);
      setSecondsLeft((prev) => {
        const nextVal = prev - 1;
        if (nextVal === Math.floor(totalDur / 2) && totalDur >= 25 && !halfwaySpokenRef.current) {
          halfwaySpokenRef.current = true;
          speakCue("Halfway there");
        }
        if (nextVal === 10 && totalDur > 15 && !tenSecSpokenRef.current) {
          tenSecSpokenRef.current = true;
          speakCue("10 seconds left");
        }
        if (nextVal <= 3 && nextVal >= 1) {
          playBeep(720, 90);
          if (nextVal === 3 && index + 1 < items.length) {
            const nxt = items[index + 1];
            speakCue(`3, 2, 1, next: ${nxt.exerciseName}${nxt.sideLabel ? `, ${nxt.sideLabel}` : ""}`);
          }
        }
        if (prev <= 1) {
          if (index + 1 < items.length) {
            setIndex((i) => i + 1);
          } else {
            playBeep(1240, 260);
            speakCue("Workout complete. Great consistency.");
            setRunning(false);
            setPhase("log");
          }
          return 0;
        }
        return nextVal;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, running, index, items, currentItem, playBeep, speakCue]);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  async function handleSubmitLog(e: React.FormEvent) {
    e.preventDefault();
    if (isGuestPreview) {
      onGuestCompleted?.(rpe);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/workouts/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          dayId,
          status,
          rpe,
          actualDurationSec: elapsedTotal || session.totalDurationSec,
          painReported,
          painLocation: painReported ? painLocation : undefined,
          provokingExerciseId: currentItem?.exerciseId ?? undefined,
          notes,
        }),
      });
      const data = await res.json();
      if (data?.adaptation) {
        setAdaptationMsg(data.adaptation.message);
        setAltName(data.adaptation.alternativeExercise?.name ?? null);
      }
      await onLogged({ milestoneLabel: `${dayTitle} Complete`, rpe });
      setPhase("done");
    } finally {
      setSubmitting(false);
    }
  }

  function triggerPainStop() {
    setRunning(false);
    setPainReported(true);
    setStatus("modified");
    setPhase("log");
  }

  function cycleAudioMode() {
    setAudioMode((m) =>
      m === "voice_and_beeps" ? "beeps_only" : m === "beeps_only" ? "silent" : "voice_and_beeps"
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Guided Audio-Visual Workout Player"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-zinc-800 bg-[#121214] shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              {dayTitle}
            </p>
            <h2 className="text-base font-bold text-white">
              {phase === "active"
                ? `Interval ${index + 1} of ${items.length}`
                : phase === "log"
                  ? "Log Workout & Effort"
                  : "Session Saved"}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {phase === "active" && (
              <button
                onClick={cycleAudioMode}
                className="flex items-center gap-1 rounded-full bg-zinc-900 px-2.5 py-1.5 text-[11px] font-bold text-zinc-200 hover:bg-zinc-800"
                aria-label="Toggle audio coaching mode"
              >
                {audioMode === "silent" ? (
                  <VolumeX className="h-3.5 w-3.5 text-zinc-400" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[#E10600]" />
                )}
                <span>
                  {audioMode === "voice_and_beeps"
                    ? "Voice"
                    : audioMode === "beeps_only"
                      ? "Beeps"
                      : "Silent"}
                </span>
              </button>
            )}
            <button
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
              aria-label="Close workout player"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {phase === "active" && currentItem && (
          <div className="space-y-4 p-5">
            <div className="flex flex-col items-center text-center">
              {!currentItem.isRestInterval && (
                <div className="w-full">
                  <div className="mb-2 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowMistakeSplit(false)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        !showMistakeSplit ? "bg-[#E10600] text-white" : "bg-zinc-900 text-zinc-400"
                      }`}
                    >
                      Correct Form
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMistakeSplit(true)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        showMistakeSplit ? "bg-amber-600 text-white" : "bg-zinc-900 text-zinc-400"
                      }`}
                    >
                      Mistake Split View
                    </button>
                  </div>

                  {!showMistakeSplit ? (
                    <ExerciseAnimation
                      exerciseId={currentItem.exerciseId}
                      label={currentItem.exerciseName}
                      instructions={currentSpec?.instructions}
                      startPosition={currentSpec?.startPosition}
                      steps={currentSpec?.movementSteps}
                      breathing={currentSpec?.breathing}
                      tips={currentSpec?.formCues}
                      mistakes={currentSpec?.commonErrors}
                      className="mx-auto"
                    />
                  ) : (
                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-left text-[11px]">
                      <div>
                        <p className="font-bold text-emerald-400">✓ Correct Form</p>
                        <ul className="mt-1 space-y-1 text-zinc-300">
                          {(currentSpec?.formCues ?? []).slice(0, 2).map((c, i) => (
                            <li key={i}>• {c}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <p className="font-bold text-amber-400">✕ Avoid Mistakes</p>
                        <ul className="mt-1 space-y-1 text-zinc-300">
                          {(currentSpec?.commonErrors ?? []).slice(0, 2).map((e, i) => (
                            <li key={i}>• {e}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <span
                className={`mt-2 rounded-full px-3 py-0.5 text-xs font-semibold ${
                  currentItem.isRestInterval
                    ? "bg-emerald-950 text-emerald-300"
                    : "bg-red-950 text-red-300"
                }`}
              >
                {currentItem.isRestInterval
                  ? "REST INTERVAL"
                  : currentItem.equipment.replace("_", " ").toUpperCase()}
              </span>
              <h3 className="mt-2 text-2xl font-bold text-white">
                {currentItem.exerciseName}
                {currentItem.sideLabel ? ` (${currentItem.sideLabel})` : ""}
              </h3>
              <p className="mt-2 font-mono text-5xl font-extrabold tracking-tight text-[#E10600]">
                {formatSecondsMMSS(secondsLeft)}
              </p>
            </div>

            {currentSpec && !showMistakeSplit && (
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-300">
                <p className="font-semibold text-white">Voice Cue:</p>
                <p className="mt-0.5">{currentSpec.formCues[0] ?? currentSpec.instructions}</p>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => setRunning((r) => !r)}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#E10600] py-3.5 text-sm font-bold text-white hover:bg-[#ff1e17]"
              >
                {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {running ? "Pause" : "Resume"}
              </button>
              <button
                onClick={() => {
                  if (index + 1 < items.length) {
                    setIndex((i) => i + 1);
                  } else {
                    setRunning(false);
                    setPhase("log");
                  }
                }}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-3.5 text-sm font-semibold text-white hover:bg-zinc-800"
              >
                <SkipForward className="h-4 w-4" />
                Next
              </button>
            </div>

            <button
              onClick={triggerPainStop}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-700/60 bg-amber-950/40 py-2.5 text-xs font-semibold text-amber-200 hover:bg-amber-950/70"
            >
              <AlertTriangle className="h-4 w-4" />
              Stop — Pain, Dizziness, or Discomfort
            </button>
          </div>
        )}

        {phase === "log" && (
          <form onSubmit={handleSubmitLog} className="space-y-4 p-5">
            {painReported && (
              <div className="rounded-xl border border-red-700/70 bg-red-950/50 p-3 text-xs text-red-100">
                <p className="font-bold">Safety Stop Activated</p>
                <p className="mt-1">
                  Never train through sharp pain, dizziness, chest pain, or faintness. Seek urgent
                  medical care for concerning symptoms.
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase text-zinc-400">
                Completion Status
              </label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {(["completed", "modified", "skipped"] as const).map((st) => (
                  <button
                    type="button"
                    key={st}
                    onClick={() => setStatus(st)}
                    className={`rounded-lg border py-2.5 text-xs font-semibold capitalize ${
                      status === st
                        ? "border-[#E10600] bg-[#E10600]/20 text-white"
                        : "border-zinc-800 bg-zinc-950 text-zinc-400"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="flex justify-between text-xs font-semibold uppercase text-zinc-400">
                <span>Perceived Exertion (RPE 1–10)</span>
                <span className="text-white">{rpe}/10</span>
              </label>
              <input
                type="range"
                min={1}
                max={10}
                value={rpe}
                onChange={(e) => setRpe(Number(e.target.value))}
                className="mt-2 w-full accent-[#E10600]"
              />
            </div>

            {!isGuestPreview && (
              <>
                <label className="flex items-center gap-2 text-sm text-zinc-200">
                  <input
                    type="checkbox"
                    checked={painReported}
                    onChange={(e) => setPainReported(e.target.checked)}
                    className="h-4 w-4 accent-[#E10600]"
                  />
                  Report pain or movement discomfort
                </label>

                {painReported && (
                  <input
                    type="text"
                    placeholder="Where did you feel discomfort? (e.g. lower back, neck)"
                    value={painLocation}
                    onChange={(e) => setPainLocation(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                  />
                )}

                <textarea
                  rows={2}
                  placeholder="Optional notes (form feel, regressions used, load)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                />
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#E10600] py-3.5 text-sm font-bold text-white hover:bg-[#ff1e17] disabled:opacity-50"
            >
              {isGuestPreview
                ? "Save Day 1 Progress (Create Free Account)"
                : submitting
                  ? "Saving..."
                  : "Save Workout Log"}
            </button>
          </form>
        )}

        {phase === "done" && (
          <div className="space-y-4 p-5 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
            <h3 className="text-lg font-bold text-white">Workout Logged</h3>
            {adaptationMsg && (
              <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-left text-xs text-zinc-200">
                <p className="font-semibold text-[#E10600]">Adaptive Next-Step Guidance</p>
                <p className="mt-1">{adaptationMsg}</p>
                {altName && (
                  <p className="mt-1 font-medium text-emerald-300">
                    Suggested Option: {altName}
                  </p>
                )}
              </div>
            )}
            <button
              onClick={onClose}
              className="w-full rounded-xl bg-[#E10600] py-3 text-sm font-bold text-white"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
