import { EXERCISE_MAP } from "./exercises";
import { EIGHT_WEEK_PROGRAMME, ProgrammeDaySeed, ProgrammeWeekSeed } from "./programme";

export type TrainingTrackKey =
  | "core_finisher"
  | "full_body_home"
  | "gym_strength"
  | "low_impact_zone2";

export interface TrackMetadata {
  key: TrainingTrackKey;
  title: string;
  subtitle: string;
  typicalDurationLabel: string;
  recommendedFor: string;
}

export const TRAINING_TRACKS: TrackMetadata[] = [
  {
    key: "core_finisher",
    title: "Core Finisher (Baseline)",
    subtitle: "Verified Week 1 core progression & trunk stability (5–8 min/day)",
    typicalDurationLabel: "5–8 min/day",
    recommendedFor: "Core endurance, posture & quick daily finishers",
  },
  {
    key: "full_body_home",
    title: "Full-Body Home",
    subtitle: "Bodyweight + bands/dumbbells full-body strength paired with core work",
    typicalDurationLabel: "12–18 min/day",
    recommendedFor: "Whole-body strength & body recomposition at home",
  },
  {
    key: "gym_strength",
    title: "Gym Strength",
    subtitle: "Compound squats, presses, pulls & loaded anti-rotation core work",
    typicalDurationLabel: "15–22 min/day",
    recommendedFor: "Gym access with dumbbells, cables & bars",
  },
  {
    key: "low_impact_zone2",
    title: "Low-Impact Zone-2",
    subtitle: "Zero-jump aerobic fat-loss conditioning & spine-friendly core control",
    typicalDurationLabel: "10–15 min/day",
    recommendedFor: "Joint-friendly conditioning & sustainable calorie burn",
  },
];

function mkEx(id: string, sec: number, ref: string, side?: string) {
  const spec = EXERCISE_MAP.get(id);
  if (!spec) throw new Error(`Missing exercise ${id}`);
  return {
    exerciseId: id,
    isRestInterval: false,
    exerciseName: spec.name,
    sets: 1,
    durationSeconds: sec,
    restSeconds: null,
    sideLabel: side,
    sourceReference: ref,
    verificationStatus: "generated_progression" as const,
  };
}

function mkRest(sec: number, ref: string) {
  return {
    exerciseId: null,
    isRestInterval: true,
    exerciseName: "Rest",
    sets: null,
    durationSeconds: null,
    restSeconds: sec,
    sourceReference: ref,
    verificationStatus: "generated_progression" as const,
  };
}

export function buildTrackProgramme(
  track: TrainingTrackKey,
  cycleNumber = 1
): ProgrammeWeekSeed[] {
  // Cycle 1 core_finisher uses exact verified Week 1-8 baseline
  if (track === "core_finisher" && cycleNumber === 1) {
    return EIGHT_WEEK_PROGRAMME;
  }

  // Cycle 2 (Weeks 9-16) or alternative tracks
  const weekOffset = cycleNumber > 1 ? 8 : 0;
  return EIGHT_WEEK_PROGRAMME.map((baseWeek) => {
    const displayWeekNum = baseWeek.weekNumber + weekOffset;
    const ref = `Track: ${track} (Cycle ${cycleNumber}, Week ${displayWeekNum})`;

    if (track === "core_finisher") {
      // Cycle 2 Core progression: modest +15s / intermediate variants while keeping Days 3 & 7 rest
      return {
        ...baseWeek,
        weekNumber: baseWeek.weekNumber,
        emphasis: `Cycle 2 — ${baseWeek.emphasis}`,
        designNotes: `Weeks 9–16 Cycle 2 progression building on your Week 8 Reassessment.`,
        days: baseWeek.days.map((d) =>
          d.isRestDay
            ? d
            : {
                ...d,
                exercises: d.exercises.map((ex) =>
                  ex.isRestInterval
                    ? ex
                    : {
                        ...ex,
                        durationSeconds: Math.min(60, (ex.durationSeconds ?? 30) + 15),
                        sourceReference: ref,
                        verificationStatus: "generated_progression",
                      }
                ),
              }
        ),
      };
    }

    const days: ProgrammeDaySeed[] = baseWeek.days.map((d) => {
      if (d.isRestDay) return d;

      const durBase = baseWeek.isDeloadWeek ? 30 : Math.min(60, 35 + baseWeek.weekNumber * 3);

      if (track === "full_body_home") {
        return {
          ...d,
          title: `Full-Body Home & Core (${d.dayName})`,
          exercises: [
            mkEx("bodyweight-squat", durBase, ref),
            mkEx("incline-pushups", durBase, ref),
            mkEx("band-bent-over-row", durBase, ref),
            mkRest(45, ref),
            mkEx("dumbbell-romanian-deadlift", durBase, ref),
            mkEx("dead-bug", durBase, ref),
            mkEx("side-plank-lifts", 30, ref, "Side 1"),
            mkEx("side-plank-lifts", 30, ref, "Side 2"),
            mkEx("childs-pose-breathing", 45, ref),
          ],
        };
      }

      if (track === "gym_strength") {
        return {
          ...d,
          title: `Gym Strength & Loaded Core (${d.dayName})`,
          exercises: [
            mkEx("barbell-back-squat", durBase, ref),
            mkEx("dumbbell-bench-press", durBase, ref),
            mkEx("lat-pulldown", durBase, ref),
            mkRest(60, ref),
            mkEx("dumbbell-romanian-deadlift", durBase, ref),
            mkEx("marching-planks", 45, ref),
            mkEx("dumbbell-russian-twist", 30, ref),
            mkEx("childs-pose-breathing", 45, ref),
          ],
        };
      }

      // low_impact_zone2
      return {
        ...d,
        title: `Low-Impact Zone-2 & Core (${d.dayName})`,
        exercises: [
          mkEx("cat-cow-thoracic-flow", 45, ref),
          mkEx("brisk-incline-march", 60, ref),
          mkEx("step-touch-cardio", 60, ref),
          mkRest(30, ref),
          mkEx("shadow-boxing-low-impact", 60, ref),
          mkEx("dead-bug", 45, ref),
          mkEx("bird-dog", 45, ref),
          mkEx("childs-pose-breathing", 45, ref),
        ],
      };
    });

    return {
      ...baseWeek,
      emphasis: `${TRAINING_TRACKS.find((t) => t.key === track)?.title}: ${baseWeek.emphasis}`,
      days,
    };
  });
}
