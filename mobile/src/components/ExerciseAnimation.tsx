import React, { useEffect, useRef, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Video, ResizeMode, AVPlaybackStatus } from "expo-av";

// Add a static require for each delivered MP4 here. Metro bundles static requires
// into the app, so registered clips remain available without network access.
const EXERCISE_VIDEOS: Record<string, number> = {};

export function ExerciseAnimation({ exerciseId, label, instructions, startPosition, steps = [], breathing, tips = [], mistakes = [] }: {
  exerciseId?: string | null; label: string; instructions?: string; startPosition?: string; steps?: string[];
  breathing?: string; tips?: string[]; mistakes?: string[];
}) {
  const video = useRef<Video>(null);
  const asset = exerciseId ? EXERCISE_VIDEOS[exerciseId] : undefined;
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { setPaused(false); setReady(false); }, [exerciseId]);
  return (
    <View style={{ width: "100%", borderRadius: 12, overflow: "hidden", backgroundColor: "#09090b", borderWidth: 1, borderColor: "#27272a", padding: 12, gap: 8 }}>
      {asset ? (
        <View style={{ width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000" }}>
          <Video ref={video} source={asset} style={{ width: "100%", height: "100%" }} resizeMode={ResizeMode.CONTAIN} isMuted isLooping shouldPlay onPlaybackStatusUpdate={(s: AVPlaybackStatus) => { if (s.isLoaded) setReady(true); }} />
          <View style={{ flexDirection: "row", position: "absolute", bottom: 8, right: 8, gap: 8 }}>
            <TouchableOpacity onPress={() => { const next = !paused; setPaused(next); void video.current?.setIsPlayingAsync(!next); }} style={{ backgroundColor: "#111", padding: 8, borderRadius: 8 }}>
              <Text style={{ color: "#fff", fontWeight: "700" }}>{paused ? "Play" : "Pause"}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { setPaused(false); void video.current?.setPositionAsync(0).then(() => video.current?.playAsync()); }} style={{ backgroundColor: "#111", padding: 8, borderRadius: 8 }}>
              <Text style={{ color: "#fff", fontWeight: "700" }}>Replay</Text>
            </TouchableOpacity>
          </View>
          {!ready && <Text style={{ color: "#aaa", position: "absolute", alignSelf: "center", top: "45%" }}>Loading demonstration…</Text>}
        </View>
      ) : (
        <>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <Text style={{ color: "#fff", fontWeight: "800", flex: 1 }}>{label}</Text>
            <Text style={{ color: "#fbbf24", fontSize: 10, fontWeight: "800" }}>Demonstration coming soon</Text>
          </View>
          {!!startPosition && <Text style={{ color: "#d4d4d8", fontSize: 12, lineHeight: 18 }}>Start: {startPosition}</Text>}
          <Text style={{ color: "#d4d4d8", fontSize: 12, lineHeight: 18 }}>{instructions || "Follow the exercise-specific setup and movement cues."}</Text>
        </>
      )}
      {steps.length > 0 && <View style={{ gap: 3 }}><Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>Movement steps</Text>{steps.map((s, i) => <Text key={i} style={{ color: "#d4d4d8", fontSize: 12, lineHeight: 17 }}>{i + 1}. {s}</Text>)}</View>}
      {!!breathing && <Text style={{ color: "#a5f3fc", fontSize: 12, lineHeight: 17 }}>Breathing: {breathing}</Text>}
      {tips.length > 0 && <Text style={{ color: "#86efac", fontSize: 12, lineHeight: 17 }}>Form: {tips.join(" • ")}</Text>}
      {mistakes.length > 0 && <Text style={{ color: "#fcd34d", fontSize: 12, lineHeight: 17 }}>Avoid: {mistakes.join(" • ")}</Text>}
    </View>
  );
}
