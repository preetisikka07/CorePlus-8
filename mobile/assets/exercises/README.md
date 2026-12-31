# Offline exercise video assets (Expo / React Native)

Place each approved MP4 at `mobile/assets/exercises/<exercise-id>.mp4`.

Expo Metro requires **static** `require(...)` calls; it cannot resolve a dynamically constructed require by ID. When each video is delivered, register it in `mobile/src/components/ExerciseAnimation.tsx`:

```ts
const EXERCISE_VIDEOS: Record<string, number> = {
  "pelvic-tilt": require("../../assets/exercises/pelvic-tilt.mp4"),
  // Add one exact ID -> file mapping per approved clip.
};
```

The player is muted, loops, and exposes Play/Pause and Replay. Bundled static assets work offline after installation. Do not add a key until the corresponding file exists and its movement has been reviewed. Until then the exercise-specific written instructions are displayed instead of an unrelated figure.

Video requirements: H.264 MP4, full-body 9:16 master, no crop of hands/feet/head, clear start and end positions, continuous uncut repetitions, and exact match to the exercise ID. See `docs/exercise-video-filming-list.md` for camera and shot guidance.
