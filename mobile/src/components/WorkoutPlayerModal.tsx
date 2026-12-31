import React, { useEffect, useRef, useState } from "react";
import {
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as Speech from "expo-speech";
import { EXERCISE_MAP } from "../data/exercises";
import { ExerciseAnimation } from "./ExerciseAnimation";
import { ProgrammeExerciseSeed } from "../data/programme";
import { evaluatePostSessionAdaptation } from "../lib/recommender";

type AudioMode = "voice_and_haptics" | "haptics_only" | "silent";

interface WorkoutPlayerModalProps {
  visible: boolean;
  title: string;
  exercises: ProgrammeExerciseSeed[];
  readinessScore: number;
  fatigueLevel: number;
  sorenessLevel: number;
  onClose: () => void;
  onSaveLog: (entry: {
    status: "completed" | "modified" | "skipped";
    rpe: number;
    painReported: boolean;
    painLocation: string;
    notes: string;
  }) => void;
}

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function WorkoutPlayerModal({
  visible,
  title,
  exercises,
  readinessScore,
  fatigueLevel,
  sorenessLevel,
  onClose,
  onSaveLog,
}: WorkoutPlayerModalProps) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"active" | "log" | "done">("active");
  const [running, setRunning] = useState(true);
  const [audioMode, setAudioMode] = useState<AudioMode>("voice_and_haptics");
  const [showMistakeSplit, setShowMistakeSplit] = useState(false);

  const [secondsLeft, setSecondsLeft] = useState(30);
  const [rpe, setRpe] = useState(6);
  const [status, setStatus] = useState<"completed" | "modified" | "skipped">("completed");
  const [painReported, setPainReported] = useState(false);
  const [painLocation, setPainLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [adaptationMsg, setAdaptationMsg] = useState("");

  const halfwayRef = useRef(false);
  const tenSecRef = useRef(false);

  const current = exercises[index];
  const spec = current?.exerciseId ? EXERCISE_MAP.get(current.exerciseId) : undefined;

  useEffect(() => {
    if (!visible) {
      Speech.stop();
      return;
    }
    setIndex(0);
    setPhase("active");
    setRunning(true);
    setShowMistakeSplit(false);
    setPainReported(false);
    setPainLocation("");
    setNotes("");
    setStatus("completed");
    setRpe(6);
    const first = exercises[0];
    setSecondsLeft(first ? (first.durationSeconds ?? first.restSeconds ?? 30) : 30);
  }, [visible, exercises]);

  useEffect(() => {
    if (!visible || phase !== "active" || !current) return;
    const dur = current.durationSeconds ?? current.restSeconds ?? 30;
    setSecondsLeft(dur);
    halfwayRef.current = false;
    tenSecRef.current = false;

    if (audioMode !== "silent") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
    }
    if (audioMode === "voice_and_haptics") {
      Speech.stop();
      const side = current.sideLabel ? `, ${current.sideLabel}` : "";
      const cue = spec?.formCues[0] ? `. ${spec.formCues[0]}` : "";
      Speech.speak(
        current.isRestInterval
          ? `Rest for ${dur} seconds`
          : `${current.exerciseName}${side} for ${dur} seconds${cue}`,
        { rate: 1.02 }
      );
    }
  }, [index, visible, phase, current, spec, audioMode]);

  useEffect(() => {
    if (!visible || phase !== "active" || !running || !current) return;
    const totalDur = current.durationSeconds ?? current.restSeconds ?? 30;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        const nextVal = prev - 1;
        if (nextVal === Math.floor(totalDur / 2) && totalDur >= 25 && !halfwayRef.current) {
          halfwayRef.current = true;
          if (audioMode === "voice_and_haptics") Speech.speak("Halfway there", { rate: 1.02 });
        }
        if (nextVal === 10 && totalDur > 15 && !tenSecRef.current) {
          tenSecRef.current = true;
          if (audioMode === "voice_and_haptics") Speech.speak("10 seconds left", { rate: 1.02 });
        }
        if (nextVal <= 3 && nextVal >= 1) {
          if (audioMode !== "silent") {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          }
          if (nextVal === 3 && audioMode === "voice_and_haptics" && index + 1 < exercises.length) {
            const nxt = exercises[index + 1];
            Speech.speak(`3, 2, 1, next: ${nxt.exerciseName}`, { rate: 1.04 });
          }
        }
        if (prev <= 1) {
          if (index + 1 < exercises.length) {
            setIndex((i) => i + 1);
          } else {
            if (audioMode !== "silent") {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            }
            if (audioMode === "voice_and_haptics") {
              Speech.speak("Workout complete. Great consistency.");
            }
            setRunning(false);
            setPhase("log");
          }
          return 0;
        }
        return nextVal;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [visible, phase, running, index, exercises, current, audioMode]);

  function handleSave() {
    const firstExId = exercises.find((e) => !e.isRestInterval)?.exerciseId ?? undefined;
    const adaptation = evaluatePostSessionAdaptation({
      rpe,
      painReported,
      painLocation: painReported ? painLocation : undefined,
      readinessScore,
      fatigueLevel,
      sorenessLevel,
      exerciseId: current?.exerciseId ?? firstExId,
    });
    setAdaptationMsg(
      adaptation.alternativeExercise
        ? `${adaptation.message} Suggested alternative: ${adaptation.alternativeExercise.name}.`
        : adaptation.message
    );
    onSaveLog({ status, rpe, painReported, painLocation, notes });
    setPhase("done");
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.kicker}>{title}</Text>
              <Text style={styles.headerTitle}>
                {phase === "active"
                  ? `Interval ${index + 1} of ${exercises.length}`
                  : phase === "log"
                    ? "Log Session & Effort"
                    : "Session Logged"}
              </Text>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              {phase === "active" && (
                <TouchableOpacity
                  onPress={() =>
                    setAudioMode((m) =>
                      m === "voice_and_haptics"
                        ? "haptics_only"
                        : m === "haptics_only"
                          ? "silent"
                          : "voice_and_haptics"
                    )
                  }
                  style={styles.audioPill}
                >
                  <MaterialCommunityIcons
                    name={audioMode === "silent" ? "volume-off" : "volume-high"}
                    size={16}
                    color={audioMode === "silent" ? "#a1a1aa" : "#E10600"}
                  />
                  <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>
                    {audioMode === "voice_and_haptics"
                      ? "Voice"
                      : audioMode === "haptics_only"
                        ? "Haptics"
                        : "Silent"}
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={onClose} style={styles.closeIcon}>
                <MaterialCommunityIcons name="close" size={22} color="#e4e4e7" />
              </TouchableOpacity>
            </View>
          </View>

          {phase === "active" && current && (
            <View style={styles.body}>
              {!current.isRestInterval && (
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => setShowMistakeSplit(false)}
                    style={[styles.splitPill, !showMistakeSplit && { backgroundColor: "#E10600" }]}
                  >
                    <Text style={styles.splitPillText}>Correct Form</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setShowMistakeSplit(true)}
                    style={[styles.splitPill, showMistakeSplit && { backgroundColor: "#d97706" }]}
                  >
                    <Text style={styles.splitPillText}>Mistake Split View</Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {current.isRestInterval
                    ? "REST INTERVAL"
                    : (spec?.equipment ?? "BODYWEIGHT").toUpperCase()}
                </Text>
              </View>
              <Text style={styles.exTitle}>
                {current.exerciseName}
                {current.sideLabel ? ` (${current.sideLabel})` : ""}
              </Text>
              <Text style={styles.timerText}>{fmtSec(secondsLeft)}</Text>

              {!current.isRestInterval && spec && (
                <ExerciseAnimation exerciseId={current.exerciseId} label={current.exerciseName} instructions={spec.instructions} startPosition={spec.startPosition} steps={spec.movementSteps} breathing={spec.breathing} tips={spec.formCues} mistakes={spec.commonErrors} />
              )}

              {spec && !showMistakeSplit && (
                <View style={styles.cueBox}>
                  <Text style={styles.cueTitle}>Voice Form Cue</Text>
                  <Text style={styles.cueBody}>{spec.formCues[0] ?? spec.instructions}</Text>
                </View>
              )}

              {spec && showMistakeSplit && (
                <View style={[styles.cueBox, { flexDirection: "row", gap: 10 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cueTitle, { color: "#34d399" }]}>✓ Correct</Text>
                    {spec.formCues.slice(0, 2).map((c, i) => (
                      <Text key={i} style={styles.cueBody}>• {c}</Text>
                    ))}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cueTitle, { color: "#fbbf24" }]}>✕ Avoid</Text>
                    {spec.commonErrors.slice(0, 2).map((e, i) => (
                      <Text key={i} style={styles.cueBody}>• {e}</Text>
                    ))}
                  </View>
                </View>
              )}

              <View style={styles.controlsRow}>
                <TouchableOpacity
                  onPress={() => setRunning((r) => !r)}
                  style={[styles.primaryBtn, { flex: 1 }]}
                >
                  <Text style={styles.primaryBtnText}>{running ? "Pause" : "Resume"}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    if (index + 1 < exercises.length) setIndex((i) => i + 1);
                    else {
                      setRunning(false);
                      setPhase("log");
                    }
                  }}
                  style={styles.secondaryBtn}
                >
                  <Text style={styles.secondaryBtnText}>Next</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                onPress={() => {
                  setRunning(false);
                  setPainReported(true);
                  setStatus("modified");
                  setPhase("log");
                }}
                style={styles.warnBtn}
              >
                <MaterialCommunityIcons name="alert" size={16} color="#fde68a" />
                <Text style={styles.warnBtnText}>Stop — Pain, Dizziness, or Discomfort</Text>
              </TouchableOpacity>
            </View>
          )}

          {phase === "log" && (
            <ScrollView style={{ padding: 18 }} contentContainerStyle={{ gap: 14 }}>
              <Text style={styles.label}>Completion Status</Text>
              <View style={styles.row3}>
                {(["completed", "modified", "skipped"] as const).map((st) => (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setStatus(st)}
                    style={[styles.pillBtn, status === st && styles.pillBtnActive]}
                  >
                    <Text style={styles.pillText}>{st.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.label}>Effort / RPE (1–10): {rpe}/10</Text>
              <View style={styles.rpeRow}>
                {[3, 5, 6, 7, 8, 9].map((val) => (
                  <TouchableOpacity
                    key={val}
                    onPress={() => setRpe(val)}
                    style={[styles.rpeChip, rpe === val && styles.pillBtnActive]}
                  >
                    <Text style={styles.pillText}>{val}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Report pain or discomfort</Text>
                <Switch
                  value={painReported}
                  onValueChange={setPainReported}
                  trackColor={{ true: "#E10600", false: "#3f3f46" }}
                />
              </View>

              {painReported && (
                <TextInput
                  value={painLocation}
                  onChangeText={setPainLocation}
                  placeholder="Where did you feel discomfort? (e.g. lower back)"
                  placeholderTextColor="#71717a"
                  style={styles.input}
                />
              )}

              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Optional notes (form, regressions used)"
                placeholderTextColor="#71717a"
                style={styles.input}
              />

              <TouchableOpacity onPress={handleSave} style={styles.primaryBtn}>
                <Text style={styles.primaryBtnText}>Save Workout Log</Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {phase === "done" && (
            <View style={styles.body}>
              <MaterialCommunityIcons name="check-circle" size={52} color="#34d399" />
              <Text style={[styles.exTitle, { marginTop: 10 }]}>Workout Logged</Text>
              <View style={styles.cueBox}>
                <Text style={[styles.cueTitle, { color: "#E10600" }]}>Adaptive Next Step</Text>
                <Text style={styles.cueBody}>{adaptationMsg}</Text>
              </View>
              <TouchableOpacity onPress={onClose} style={[styles.primaryBtn, { width: "100%" }]}>
                <Text style={styles.primaryBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.88)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#121214",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderColor: "#27272a",
    maxHeight: "90%",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#27272a",
  },
  kicker: { color: "#a1a1aa", fontSize: 11, fontWeight: "700", textTransform: "uppercase" },
  headerTitle: { color: "#ffffff", fontSize: 16, fontWeight: "800" },
  audioPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#18181b",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  closeIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#18181b",
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    padding: 20,
    alignItems: "center",
    gap: 12,
  },
  splitPill: {
    backgroundColor: "#18181b",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  splitPillText: { color: "#ffffff", fontSize: 11, fontWeight: "800" },
  badge: {
    backgroundColor: "#450a0a",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: { color: "#fca5a5", fontSize: 11, fontWeight: "800" },
  exTitle: { color: "#ffffff", fontSize: 22, fontWeight: "800", textAlign: "center" },
  timerText: { color: "#E10600", fontSize: 50, fontWeight: "900", fontVariant: ["tabular-nums"] },
  cueBox: {
    width: "100%",
    backgroundColor: "#09090b",
    borderColor: "#27272a",
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  cueTitle: { color: "#ffffff", fontSize: 12, fontWeight: "800" },
  cueBody: { color: "#d4d4d8", fontSize: 12, marginTop: 4, lineHeight: 17 },
  controlsRow: { flexDirection: "row", gap: 10, width: "100%" },
  primaryBtn: {
    backgroundColor: "#E10600",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryBtnText: { color: "#ffffff", fontWeight: "800", fontSize: 15 },
  secondaryBtn: {
    backgroundColor: "#18181b",
    borderWidth: 1,
    borderColor: "#3f3f46",
    borderRadius: 12,
    paddingHorizontal: 20,
    justifyContent: "center",
  },
  secondaryBtnText: { color: "#ffffff", fontWeight: "700", fontSize: 14 },
  warnBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    width: "100%",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#b45309",
    backgroundColor: "rgba(120,53,15,0.35)",
    paddingVertical: 11,
  },
  warnBtnText: { color: "#fde68a", fontSize: 12, fontWeight: "700" },
  label: { color: "#a1a1aa", fontSize: 12, fontWeight: "700" },
  row3: { flexDirection: "row", gap: 8 },
  pillBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: "#09090b",
    borderWidth: 1,
    borderColor: "#27272a",
    alignItems: "center",
  },
  pillBtnActive: {
    borderColor: "#E10600",
    backgroundColor: "rgba(225,6,0,0.2)",
  },
  pillText: { color: "#ffffff", fontSize: 11, fontWeight: "800" },
  rpeRow: { flexDirection: "row", gap: 8 },
  rpeChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: "#09090b",
    borderWidth: 1,
    borderColor: "#27272a",
    alignItems: "center",
  },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  switchLabel: { color: "#e4e4e7", fontSize: 14 },
  input: {
    backgroundColor: "#09090b",
    borderWidth: 1,
    borderColor: "#3f3f46",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: "#ffffff",
    fontSize: 13,
  },
});
