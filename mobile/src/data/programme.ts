import { EXERCISE_MAP } from "./exercises";

export interface ProgrammeExerciseSeed {
  exerciseId: string | null; // null when isRestInterval is true
  isRestInterval: boolean;
  exerciseName: string;
  sets: number | null;
  durationSeconds: number | null;
  restSeconds: number | null;
  sideLabel?: string;
  sourceReference: string;
  verificationStatus: "verified" | "generated_progression";
}

export interface ProgrammeDaySeed {
  dayNumber: number;
  dayName: string;
  isRestDay: boolean;
  sessionType: string;
  title: string;
  warmUpText: string;
  coolDownText: string;
  exercises: ProgrammeExerciseSeed[];
}

export interface ProgrammeWeekSeed {
  weekNumber: number;
  emphasis: string;
  designNotes: string;
  isDeloadWeek: boolean;
  days: ProgrammeDaySeed[];
}

function exItem(
  exerciseId: string,
  durationSeconds: number,
  sourceReference: string,
  verificationStatus: "verified" | "generated_progression",
  sideLabel?: string
): ProgrammeExerciseSeed {
  const spec = EXERCISE_MAP.get(exerciseId);
  if (!spec) {
    throw new Error(`Unknown exerciseId in programme seed: ${exerciseId}`);
  }
  return {
    exerciseId,
    isRestInterval: false,
    exerciseName: spec.name,
    sets: 1,
    durationSeconds,
    restSeconds: null,
    sideLabel,
    sourceReference,
    verificationStatus,
  };
}

function restItem(
  restSeconds: number,
  sourceReference: string,
  verificationStatus: "verified" | "generated_progression"
): ProgrammeExerciseSeed {
  return {
    exerciseId: null,
    isRestInterval: true,
    exerciseName: "Rest",
    sets: null,
    durationSeconds: null,
    restSeconds,
    sourceReference,
    verificationStatus,
  };
}

export function computeSessionTotalSeconds(exercises: ProgrammeExerciseSeed[]): number {
  return exercises.reduce(
    (sum, item) => sum + (item.durationSeconds ?? 0) + (item.restSeconds ?? 0),
    0
  );
}

const DEFAULT_WARMUP =
  "Optional 2-minute prep: 30s gentle Cat-Cow mobility, 30s torso rotations, and 30s Glute Bridge March to warm up spine and hips before core work.";
const DEFAULT_COOLDOWN =
  "1–2 minutes cool-down: Diaphragmatic Child's Pose breathing (4s inhale, 6s exhale) to relax lower back and hip flexors.";

// Authoritative Week 1 Baseline from supplied WhatsApp screenshots (confirmed 2026-12-06)
const WEEK_1_DAYS: ProgrammeDaySeed[] = [
  {
    dayNumber: 1,
    dayName: "Day 1",
    isRestDay: false,
    sessionType: "core_baseline",
    title: "Core Foundation & Stability",
    warmUpText: DEFAULT_WARMUP,
    coolDownText: DEFAULT_COOLDOWN,
    exercises: [
      exItem("hands-back-tucks", 30, "WhatsApp Image 2026-12-06 at 21.18.06 (2).jpeg", "verified"),
      exItem("marching-planks", 60, "WhatsApp Image 2026-12-06 at 21.18.06 (2).jpeg", "verified"),
      exItem("side-plank-lifts", 30, "WhatsApp Image 2026-12-06 at 21.18.06 (2).jpeg", "verified", "Side 1"),
      exItem("side-plank-lifts", 30, "WhatsApp Image 2026-12-06 at 21.18.06 (2).jpeg", "verified", "Side 2"),
      restItem(45, "WhatsApp Image 2026-12-06 at 21.18.06 (2).jpeg", "verified"),
      exItem("seated-ab-circles", 30, "WhatsApp Image 2026-12-06 at 21.18.06 (2).jpeg", "verified", "Direction 1"),
      exItem("seated-ab-circles", 30, "WhatsApp Image 2026-12-06 at 21.18.06 (2).jpeg", "verified", "Direction 2"),
      exItem("90-90-crunch", 30, "WhatsApp Image 2026-12-06 at 21.18.06 (2).jpeg", "verified"),
      exItem("russian-v-tuck-twists", 30, "WhatsApp Image 2026-12-06 at 21.18.06 (2).jpeg [confirmed 30s]", "verified"),
    ],
  },
  {
    dayNumber: 2,
    dayName: "Day 2",
    isRestDay: false,
    sessionType: "core_conditioning",
    title: "Rotation & Conditioning Control",
    warmUpText: DEFAULT_WARMUP,
    coolDownText: DEFAULT_COOLDOWN,
    exercises: [
      exItem("iso-reverse-crunches", 30, "WhatsApp Image 2026-12-06 at 21.18.06 (3).jpeg", "verified"),
      exItem("mountain-climbers", 60, "WhatsApp Image 2026-12-06 at 21.18.06 (3).jpeg", "verified"),
      exItem("bent-knee-windshield-wipers", 60, "WhatsApp Image 2026-12-06 at 21.18.06 (3).jpeg", "verified"),
      restItem(45, "WhatsApp Image 2026-12-06 at 21.18.06 (3).jpeg", "verified"),
      exItem("side-crunches", 30, "WhatsApp Image 2026-12-06 at 21.18.06 (3).jpeg", "verified", "Side 1"),
      exItem("side-crunches", 30, "WhatsApp Image 2026-12-06 at 21.18.06 (3).jpeg", "verified", "Side 2"),
      exItem("jackknifes", 30, "WhatsApp Image 2026-12-06 at 21.18.06 (3).jpeg", "verified"),
      exItem("standing-ab-twists", 30, "WhatsApp Image 2026-12-06 at 21.18.06 (3).jpeg", "verified"),
    ],
  },
  {
    dayNumber: 3,
    dayName: "Day 3",
    isRestDay: true,
    sessionType: "rest",
    title: "Planned Recovery Day",
    warmUpText: "Optional gentle walking or light Cat-Cow mobility if comfortable.",
    coolDownText: "Prioritize hydration and restful sleep.",
    exercises: [],
  },
  {
    dayNumber: 4,
    dayName: "Day 4",
    isRestDay: false,
    sessionType: "core_endurance",
    title: "Lower-Ab Control & Anti-Extension",
    warmUpText: DEFAULT_WARMUP,
    coolDownText: DEFAULT_COOLDOWN,
    exercises: [
      exItem("flutter-kicks", 60, "WhatsApp Image 2026-12-06 at 21.18.07.jpeg", "verified"),
      exItem("v-ups", 30, "WhatsApp Image 2026-12-06 at 21.18.07.jpeg", "verified"),
      exItem("tuck-planks-opposite", 30, "WhatsApp Image 2026-12-06 at 21.18.07.jpeg", "verified"),
      restItem(45, "WhatsApp Image 2026-12-06 at 21.18.07.jpeg", "verified"),
      exItem("scissors", 60, "WhatsApp Image 2026-12-06 at 21.18.07.jpeg", "verified"),
      exItem("upper-circle-crunches", 30, "WhatsApp Image 2026-12-06 at 21.18.07.jpeg", "verified", "Direction 1"),
      exItem("upper-circle-crunches", 30, "WhatsApp Image 2026-12-06 at 21.18.07.jpeg", "verified", "Direction 2"),
      exItem("any-ball-btb-pass", 30, "WhatsApp Image 2026-12-06 at 21.18.07.jpeg", "verified", "Direction 1"),
      exItem("any-ball-btb-pass", 30, "WhatsApp Image 2026-12-06 at 21.18.07.jpeg [confirmed 30s]", "verified", "Direction 2"),
    ],
  },
  {
    dayNumber: 5,
    dayName: "Day 5",
    isRestDay: false,
    sessionType: "core_obliques",
    title: "Obliques & Lateral Stability",
    warmUpText: DEFAULT_WARMUP,
    coolDownText: DEFAULT_COOLDOWN,
    exercises: [
      exItem("heels-to-the-heavens", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (1).jpeg", "verified"),
      exItem("mountain-climbers", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (1).jpeg", "verified"),
      exItem("side-plank-lifts", 60, "WhatsApp Image 2026-12-06 at 21.18.07 (1).jpeg", "verified", "Side 1"),
      exItem("side-plank-lifts", 60, "WhatsApp Image 2026-12-06 at 21.18.07 (1).jpeg", "verified", "Side 2"),
      restItem(45, "WhatsApp Image 2026-12-06 at 21.18.07 (1).jpeg", "verified"),
      exItem("side-crunches", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (1).jpeg", "verified", "Side 1"),
      exItem("side-crunches", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (1).jpeg", "verified", "Side 2"),
      exItem("crunch-and-twists", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (1).jpeg", "verified"),
      exItem("standing-ab-twists", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (1).jpeg [confirmed 30s]", "verified"),
    ],
  },
  {
    dayNumber: 6,
    dayName: "Day 6",
    isRestDay: false,
    sessionType: "core_integration",
    title: "Integrated Core & Control",
    warmUpText: DEFAULT_WARMUP,
    coolDownText: DEFAULT_COOLDOWN,
    exercises: [
      exItem("iso-reverse-crunches", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (2).jpeg", "verified"),
      exItem("hands-free-tucks", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (2).jpeg", "verified"),
      exItem("seated-ab-circles", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (2).jpeg", "verified", "Direction 1"),
      exItem("seated-ab-circles", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (2).jpeg", "verified", "Direction 2"),
      restItem(45, "WhatsApp Image 2026-12-06 at 21.18.07 (2).jpeg", "verified"),
      exItem("scissors", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (2).jpeg", "verified"),
      exItem("90-90-crunch", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (2).jpeg", "verified"),
      exItem("upper-circle-crunches", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (2).jpeg", "verified", "Direction 1"),
      exItem("upper-circle-crunches", 30, "WhatsApp Image 2026-12-06 at 21.18.07 (2).jpeg [confirmed 30s]", "verified", "Direction 2"),
    ],
  },
  {
    dayNumber: 7,
    dayName: "Day 7",
    isRestDay: true,
    sessionType: "rest",
    title: "Planned Recovery Day",
    warmUpText: "Intentional full rest day or gentle stretching.",
    coolDownText: "Prepare for next week's training block.",
    exercises: [],
  },
];

function restDay(dayNumber: number, notes: string): ProgrammeDaySeed {
  return {
    dayNumber,
    dayName: `Day ${dayNumber}`,
    isRestDay: true,
    sessionType: "rest",
    title: "Planned Recovery Day",
    warmUpText: notes,
    coolDownText: "Light mobility or walking only; prioritize sleep and recovery.",
    exercises: [],
  };
}

function buildGeneratedWeekDays(weekNumber: number): ProgrammeDaySeed[] {
  const ref = `Generated progression from Week 1 baseline (Week ${weekNumber})`;
  const p = (id: string, sec: number, side?: string) => exItem(id, sec, ref, "generated_progression", side);
  const r = (sec: number) => restItem(sec, ref, "generated_progression");

  switch (weekNumber) {
    case 2:
      return [
        {
          dayNumber: 1,
          dayName: "Day 1",
          isRestDay: false,
          sessionType: "core_technique",
          title: "Technique & Anti-Extension Control",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("dead-bug", 45),
            p("marching-planks", 60),
            p("side-plank-lifts", 30, "Side 1"),
            p("side-plank-lifts", 30, "Side 2"),
            r(45),
            p("seated-ab-circles", 30, "Direction 1"),
            p("seated-ab-circles", 30, "Direction 2"),
            p("90-90-crunch", 45),
            p("russian-v-tuck-twists", 30),
          ],
        },
        {
          dayNumber: 2,
          dayName: "Day 2",
          isRestDay: false,
          sessionType: "core_conditioning",
          title: "Rotation & Posterior Balance",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("iso-reverse-crunches", 45),
            p("mountain-climbers", 60),
            p("bent-knee-windshield-wipers", 60),
            r(45),
            p("glute-bridge-march", 45),
            p("side-crunches", 30, "Side 1"),
            p("side-crunches", 30, "Side 2"),
            p("standing-ab-twists", 30),
          ],
        },
        restDay(3, "Mid-week recovery to consolidate technique without accumulating fatigue."),
        {
          dayNumber: 4,
          dayName: "Day 4",
          isRestDay: false,
          sessionType: "core_endurance",
          title: "Controlled Lower-Ab Endurance",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("flutter-kicks", 60),
            p("hands-back-tucks", 45),
            p("tuck-planks-opposite", 30),
            r(45),
            p("scissors", 60),
            p("upper-circle-crunches", 30, "Direction 1"),
            p("upper-circle-crunches", 30, "Direction 2"),
            p("any-ball-btb-pass", 30, "Direction 1"),
            p("any-ball-btb-pass", 30, "Direction 2"),
          ],
        },
        {
          dayNumber: 5,
          dayName: "Day 5",
          isRestDay: false,
          sessionType: "core_obliques",
          title: "Lateral & Anti-Rotation Stability",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("heels-to-the-heavens", 30),
            p("bird-dog", 45),
            p("side-plank-lifts", 60, "Side 1"),
            p("side-plank-lifts", 60, "Side 2"),
            r(45),
            p("side-crunches", 30, "Side 1"),
            p("side-crunches", 30, "Side 2"),
            p("crunch-and-twists", 30),
            p("standing-ab-twists", 30),
          ],
        },
        {
          dayNumber: 6,
          dayName: "Day 6",
          isRestDay: false,
          sessionType: "core_integration",
          title: "Integrated Core & Mobility Finish",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("iso-reverse-crunches", 30),
            p("hands-free-tucks", 30),
            p("seated-ab-circles", 30, "Direction 1"),
            p("seated-ab-circles", 30, "Direction 2"),
            r(45),
            p("scissors", 45),
            p("90-90-crunch", 30),
            p("upper-circle-crunches", 30, "Direction 1"),
            p("childs-pose-breathing", 45),
          ],
        },
        restDay(7, "End-of-week rest day before gradual progression in Week 3."),
      ];
    case 3:
      return [
        {
          dayNumber: 1,
          dayName: "Day 1",
          isRestDay: false,
          sessionType: "core_progression",
          title: "Gradual Time-Under-Tension Build",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("hands-back-tucks", 45),
            p("marching-planks", 60),
            p("side-plank-lifts", 45, "Side 1"),
            p("side-plank-lifts", 45, "Side 2"),
            r(45),
            p("seated-ab-circles", 30, "Direction 1"),
            p("seated-ab-circles", 30, "Direction 2"),
            p("90-90-crunch", 45),
            p("russian-v-tuck-twists", 45),
          ],
        },
        {
          dayNumber: 2,
          dayName: "Day 2",
          isRestDay: false,
          sessionType: "core_conditioning",
          title: "Dynamic Core & Hip Stability",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("iso-reverse-crunches", 45),
            p("mountain-climbers", 60),
            p("bent-knee-windshield-wipers", 60),
            r(45),
            p("side-crunches", 45, "Side 1"),
            p("side-crunches", 45, "Side 2"),
            p("jackknifes", 30),
            p("standing-ab-twists", 45),
          ],
        },
        restDay(3, "Scheduled recovery day — take recovery check-in if fatigued."),
        {
          dayNumber: 4,
          dayName: "Day 4",
          isRestDay: false,
          sessionType: "core_endurance",
          title: "Anti-Rotation & Trunk Control",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("flutter-kicks", 60),
            p("v-ups", 30),
            p("plank-shoulder-taps", 45),
            r(45),
            p("scissors", 60),
            p("upper-circle-crunches", 30, "Direction 1"),
            p("upper-circle-crunches", 30, "Direction 2"),
            p("any-ball-btb-pass", 45, "Direction 1"),
            p("any-ball-btb-pass", 45, "Direction 2"),
          ],
        },
        {
          dayNumber: 5,
          dayName: "Day 5",
          isRestDay: false,
          sessionType: "core_obliques",
          title: "Oblique Endurance & Spine Control",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("heels-to-the-heavens", 45),
            p("mountain-climbers", 45),
            p("side-plank-lifts", 60, "Side 1"),
            p("side-plank-lifts", 60, "Side 2"),
            r(45),
            p("glute-bridge-march", 45),
            p("side-crunches", 30, "Side 1"),
            p("side-crunches", 30, "Side 2"),
            p("crunch-and-twists", 45),
          ],
        },
        {
          dayNumber: 6,
          dayName: "Day 6",
          isRestDay: false,
          sessionType: "core_integration",
          title: "Balanced Full-Core Circuit",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("dead-bug", 45),
            p("hands-free-tucks", 45),
            p("seated-ab-circles", 30, "Direction 1"),
            p("seated-ab-circles", 30, "Direction 2"),
            r(45),
            p("scissors", 45),
            p("90-90-crunch", 45),
            p("bird-dog", 45),
          ],
        },
        restDay(7, "End-of-week rest day ahead of Week 4 consolidation & recovery check."),
      ];
    case 4:
      // Consolidation and recovery check (deload)
      return [
        {
          dayNumber: 1,
          dayName: "Day 1",
          isRestDay: false,
          sessionType: "deload_control",
          title: "Consolidation: Spine-Neutral Control",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("cat-cow-thoracic-flow", 45),
            p("dead-bug", 45),
            p("forearm-plank-hold", 45),
            r(45),
            p("kneeling-side-plank", 30, "Side 1"),
            p("kneeling-side-plank", 30, "Side 2"),
            p("glute-bridge-march", 45),
            p("childs-pose-breathing", 45),
          ],
        },
        {
          dayNumber: 2,
          dayName: "Day 2",
          isRestDay: false,
          sessionType: "deload_mobility",
          title: "Consolidation: Controlled Rotation",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("iso-reverse-crunches", 30),
            p("slow-standing-knee-march", 45),
            p("bent-knee-windshield-wipers", 45),
            r(45),
            p("bird-dog", 45),
            p("standing-ab-twists", 30),
            p("childs-pose-breathing", 45),
          ],
        },
        restDay(3, "Recovery check-in mid-deload week."),
        {
          dayNumber: 4,
          dayName: "Day 4",
          isRestDay: false,
          sessionType: "deload_control",
          title: "Consolidation: Quality Reps",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("hands-back-tucks", 30),
            p("marching-planks", 45),
            p("90-90-crunch", 30),
            r(45),
            p("any-ball-btb-pass", 30, "Direction 1"),
            p("any-ball-btb-pass", 30, "Direction 2"),
            p("childs-pose-breathing", 45),
          ],
        },
        {
          dayNumber: 5,
          dayName: "Day 5",
          isRestDay: false,
          sessionType: "deload_obliques",
          title: "Consolidation: Lateral Balance",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("cat-cow-thoracic-flow", 45),
            p("side-plank-lifts", 30, "Side 1"),
            p("side-plank-lifts", 30, "Side 2"),
            r(45),
            p("side-crunches", 30, "Side 1"),
            p("side-crunches", 30, "Side 2"),
            p("glute-bridge-march", 45),
          ],
        },
        {
          dayNumber: 6,
          dayName: "Day 6",
          isRestDay: false,
          sessionType: "deload_mobility",
          title: "Active Recovery & Core Reset",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("dead-bug", 45),
            p("bird-dog", 45),
            r(30),
            p("90-90-crunch", 30),
            p("standing-ab-twists", 30),
            p("childs-pose-breathing", 60),
          ],
        },
        restDay(7, "Complete Week 4 recovery check before progressing in Week 5."),
      ];
    case 5:
      return [
        {
          dayNumber: 1,
          dayName: "Day 1",
          isRestDay: false,
          sessionType: "progressive_strength",
          title: "Progressive Anti-Extension Strength",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("hands-free-tucks", 45),
            p("marching-planks", 60),
            p("plank-shoulder-taps", 45),
            r(45),
            p("side-plank-lifts", 45, "Side 1"),
            p("side-plank-lifts", 45, "Side 2"),
            p("90-90-crunch", 45),
            p("russian-v-tuck-twists", 45),
          ],
        },
        {
          dayNumber: 2,
          dayName: "Day 2",
          isRestDay: false,
          sessionType: "progressive_conditioning",
          title: "Conditioning & Rotational Control",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("heels-to-the-heavens", 45),
            p("mountain-climbers", 60),
            p("bent-knee-windshield-wipers", 60),
            r(45),
            p("side-crunches", 45, "Side 1"),
            p("side-crunches", 45, "Side 2"),
            p("jackknifes", 45),
            p("standing-ab-twists", 45),
          ],
        },
        restDay(3, "Planned mid-week recovery day."),
        {
          dayNumber: 4,
          dayName: "Day 4",
          isRestDay: false,
          sessionType: "progressive_endurance",
          title: "Lower-Ab & Posterior Integration",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("flutter-kicks", 60),
            p("v-ups", 45),
            p("tuck-planks-opposite", 45),
            r(45),
            p("scissors", 60),
            p("glute-bridge-march", 45),
            p("any-ball-btb-pass", 45, "Direction 1"),
            p("any-ball-btb-pass", 45, "Direction 2"),
          ],
        },
        {
          dayNumber: 5,
          dayName: "Day 5",
          isRestDay: false,
          sessionType: "progressive_obliques",
          title: "Lateral Power & Stability",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("iso-reverse-crunches", 45),
            p("mountain-climbers", 45),
            p("side-plank-lifts", 60, "Side 1"),
            p("side-plank-lifts", 60, "Side 2"),
            r(45),
            p("crunch-and-twists", 45),
            p("bird-dog", 45),
            p("standing-ab-twists", 45),
          ],
        },
        {
          dayNumber: 6,
          dayName: "Day 6",
          isRestDay: false,
          sessionType: "progressive_integration",
          title: "Whole-Trunk Endurance Circuit",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("dead-bug", 45),
            p("hands-free-tucks", 45),
            p("seated-ab-circles", 45, "Direction 1"),
            p("seated-ab-circles", 45, "Direction 2"),
            r(45),
            p("upper-circle-crunches", 45, "Direction 1"),
            p("upper-circle-crunches", 45, "Direction 2"),
            p("childs-pose-breathing", 45),
          ],
        },
        restDay(7, "Intentional recovery before Week 6."),
      ];
    case 6:
      return [
        {
          dayNumber: 1,
          dayName: "Day 1",
          isRestDay: false,
          sessionType: "capacity_core",
          title: "Core Capacity & Plank Complex",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("hands-free-tucks", 45),
            p("marching-planks", 60),
            p("tuck-planks-opposite", 45),
            r(45),
            p("side-plank-lifts", 45, "Side 1"),
            p("side-plank-lifts", 45, "Side 2"),
            p("seated-ab-circles", 45, "Direction 1"),
            p("seated-ab-circles", 45, "Direction 2"),
            p("russian-v-tuck-twists", 45),
          ],
        },
        {
          dayNumber: 2,
          dayName: "Day 2",
          isRestDay: false,
          sessionType: "capacity_conditioning",
          title: "Whole-Body Core Conditioning",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("heels-to-the-heavens", 45),
            p("mountain-climbers", 60),
            p("plank-shoulder-taps", 45),
            r(45),
            p("bent-knee-windshield-wipers", 60),
            p("jackknifes", 45),
            p("glute-bridge-march", 45),
            p("standing-ab-twists", 45),
          ],
        },
        restDay(3, "Scheduled recovery day."),
        {
          dayNumber: 4,
          dayName: "Day 4",
          isRestDay: false,
          sessionType: "capacity_endurance",
          title: "Sustained Anti-Extension & Rotation",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("flutter-kicks", 60),
            p("v-ups", 45),
            p("dead-bug", 45),
            r(45),
            p("scissors", 60),
            p("upper-circle-crunches", 45, "Direction 1"),
            p("upper-circle-crunches", 45, "Direction 2"),
            p("any-ball-btb-pass", 45, "Direction 1"),
            p("any-ball-btb-pass", 45, "Direction 2"),
          ],
        },
        {
          dayNumber: 5,
          dayName: "Day 5",
          isRestDay: false,
          sessionType: "capacity_obliques",
          title: "Oblique Strength & Stability",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("iso-reverse-crunches", 45),
            p("bird-dog", 45),
            p("side-plank-lifts", 60, "Side 1"),
            p("side-plank-lifts", 60, "Side 2"),
            r(45),
            p("side-crunches", 45, "Side 1"),
            p("side-crunches", 45, "Side 2"),
            p("crunch-and-twists", 45),
            p("standing-ab-twists", 45),
          ],
        },
        {
          dayNumber: 6,
          dayName: "Day 6",
          isRestDay: false,
          sessionType: "capacity_integration",
          title: "Balanced Core Integration",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("hands-back-tucks", 45),
            p("plank-shoulder-taps", 45),
            p("90-90-crunch", 45),
            r(45),
            p("scissors", 45),
            p("russian-v-tuck-twists", 45),
            p("childs-pose-breathing", 45),
          ],
        },
        restDay(7, "Recovery before Week 7 individualized challenge."),
      ];
    case 7:
      return [
        {
          dayNumber: 1,
          dayName: "Day 1",
          isRestDay: false,
          sessionType: "challenge_core",
          title: "Individualized Challenge: Anterior & Isometric",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("hollow-body-hold", 30),
            p("marching-planks", 60),
            p("hands-free-tucks", 45),
            r(45),
            p("side-plank-lifts", 60, "Side 1"),
            p("side-plank-lifts", 60, "Side 2"),
            p("90-90-crunch", 45),
            p("russian-v-tuck-twists", 45),
          ],
        },
        {
          dayNumber: 2,
          dayName: "Day 2",
          isRestDay: false,
          sessionType: "challenge_conditioning",
          title: "Challenge: Conditioning & Twist Control",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("heels-to-the-heavens", 45),
            p("mountain-climbers", 60),
            p("tuck-planks-opposite", 45),
            r(45),
            p("bent-knee-windshield-wipers", 60),
            p("jackknifes", 45),
            p("side-crunches", 45, "Side 1"),
            p("side-crunches", 45, "Side 2"),
          ],
        },
        restDay(3, "Scheduled recovery day — use regression if soreness is elevated."),
        {
          dayNumber: 4,
          dayName: "Day 4",
          isRestDay: false,
          sessionType: "challenge_endurance",
          title: "Challenge: Trunk Endurance & Ball Pass",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("flutter-kicks", 60),
            p("v-ups", 45),
            p("plank-shoulder-taps", 45),
            r(45),
            p("scissors", 60),
            p("upper-circle-crunches", 45, "Direction 1"),
            p("upper-circle-crunches", 45, "Direction 2"),
            p("any-ball-btb-pass", 45, "Direction 1"),
            p("any-ball-btb-pass", 45, "Direction 2"),
          ],
        },
        {
          dayNumber: 5,
          dayName: "Day 5",
          isRestDay: false,
          sessionType: "challenge_obliques",
          title: "Challenge: Lateral & Anti-Rotation",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("iso-reverse-crunches", 45),
            p("mountain-climbers", 45),
            p("side-plank-lifts", 60, "Side 1"),
            p("side-plank-lifts", 60, "Side 2"),
            r(45),
            p("crunch-and-twists", 45),
            p("glute-bridge-march", 45),
            p("standing-ab-twists", 45),
          ],
        },
        {
          dayNumber: 6,
          dayName: "Day 6",
          isRestDay: false,
          sessionType: "challenge_integration",
          title: "Challenge: Full-Core Control",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("hollow-body-hold", 30),
            p("hands-free-tucks", 45),
            p("seated-ab-circles", 45, "Direction 1"),
            p("seated-ab-circles", 45, "Direction 2"),
            r(45),
            p("bird-dog", 45),
            p("90-90-crunch", 45),
            p("childs-pose-breathing", 45),
          ],
        },
        restDay(7, "Rest and recover before Week 8 reassessment."),
      ];
    case 8:
    default:
      return [
        {
          dayNumber: 1,
          dayName: "Day 1",
          isRestDay: false,
          sessionType: "reassessment",
          title: "Week 8 Reassessment: Baseline Comparison",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("hands-back-tucks", 45),
            p("marching-planks", 60),
            p("side-plank-lifts", 45, "Side 1"),
            p("side-plank-lifts", 45, "Side 2"),
            r(45),
            p("seated-ab-circles", 30, "Direction 1"),
            p("seated-ab-circles", 30, "Direction 2"),
            p("90-90-crunch", 45),
            p("russian-v-tuck-twists", 45),
          ],
        },
        {
          dayNumber: 2,
          dayName: "Day 2",
          isRestDay: false,
          sessionType: "reassessment",
          title: "Consolidation: Conditioning & Rotation",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("iso-reverse-crunches", 45),
            p("mountain-climbers", 60),
            p("bent-knee-windshield-wipers", 60),
            r(45),
            p("side-crunches", 30, "Side 1"),
            p("side-crunches", 30, "Side 2"),
            p("jackknifes", 30),
            p("standing-ab-twists", 45),
          ],
        },
        restDay(3, "Mid-week recovery during Week 8 consolidation."),
        {
          dayNumber: 4,
          dayName: "Day 4",
          isRestDay: false,
          sessionType: "reassessment",
          title: "Consolidation: Lower-Ab & Anti-Rotation",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("flutter-kicks", 60),
            p("v-ups", 30),
            p("tuck-planks-opposite", 45),
            r(45),
            p("scissors", 60),
            p("glute-bridge-march", 45),
            p("any-ball-btb-pass", 30, "Direction 1"),
            p("any-ball-btb-pass", 30, "Direction 2"),
          ],
        },
        {
          dayNumber: 5,
          dayName: "Day 5",
          isRestDay: false,
          sessionType: "reassessment",
          title: "Consolidation: Lateral & Trunk Capacity",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("heels-to-the-heavens", 45),
            p("dead-bug", 45),
            p("side-plank-lifts", 60, "Side 1"),
            p("side-plank-lifts", 60, "Side 2"),
            r(45),
            p("crunch-and-twists", 45),
            p("standing-ab-twists", 45),
          ],
        },
        {
          dayNumber: 6,
          dayName: "Day 6",
          isRestDay: false,
          sessionType: "reassessment",
          title: "Cycle Wrap-Up & Mobility Check",
          warmUpText: DEFAULT_WARMUP,
          coolDownText: DEFAULT_COOLDOWN,
          exercises: [
            p("cat-cow-thoracic-flow", 45),
            p("plank-shoulder-taps", 45),
            p("hands-free-tucks", 45),
            r(45),
            p("90-90-crunch", 45),
            p("bird-dog", 45),
            p("childs-pose-breathing", 60),
          ],
        },
        restDay(7, "8-Week Cycle Complete! Review your consistency and performance trends to choose your next cycle."),
      ];
  }
}

export const EIGHT_WEEK_PROGRAMME: ProgrammeWeekSeed[] = [
  {
    weekNumber: 1,
    emphasis: "Baseline & movement familiarization",
    designNotes:
      "Authoritative Week 1 baseline transcribed from the supplied schedule. Focus on learning smooth tempo, breathing, and core bracing.",
    isDeloadWeek: false,
    days: WEEK_1_DAYS,
  },
  {
    weekNumber: 2,
    emphasis: "Technique & consistency",
    designNotes:
      "Retains Week 1 rhythm with small, justified adjustments and added spine-neutral posterior balance (Dead Bug, Bird Dog, Glute Bridge March).",
    isDeloadWeek: false,
    days: buildGeneratedWeekDays(2),
  },
  {
    weekNumber: 3,
    emphasis: "Gradual progression",
    designNotes:
      "Modestly extends selected holds (30s to 45s) and introduces Plank Shoulder Taps while maintaining 45s mid-session rest.",
    isDeloadWeek: false,
    days: buildGeneratedWeekDays(3),
  },
  {
    weekNumber: 4,
    emphasis: "Consolidation & recovery check",
    designNotes:
      "Deload and recovery review week: reduced total strain, emphasis on bracing mechanics, soreness check-in, and mobility.",
    isDeloadWeek: true,
    days: buildGeneratedWeekDays(4),
  },
  {
    weekNumber: 5,
    emphasis: "Progressive strength & conditioning",
    designNotes:
      "Builds back up from Week 4 with balanced anterior, oblique, anti-rotation, and conditioning intervals.",
    isDeloadWeek: false,
    days: buildGeneratedWeekDays(5),
  },
  {
    weekNumber: 6,
    emphasis: "Core strength & whole-body capacity",
    designNotes:
      "Pairs longer anti-extension and lateral stability intervals with posterior-chain balance.",
    isDeloadWeek: false,
    days: buildGeneratedWeekDays(6),
  },
  {
    weekNumber: 7,
    emphasis: "Individualized challenge",
    designNotes:
      "Introduces optional higher-demand intervals such as Hollow Body Hold while keeping one-tap regressions available.",
    isDeloadWeek: false,
    days: buildGeneratedWeekDays(7),
  },
  {
    weekNumber: 8,
    emphasis: "Consolidation & reassessment",
    designNotes:
      "Reassesses movement quality and consistency against Week 1 and guides next-cycle planning without promising visual outcomes.",
    isDeloadWeek: false,
    days: buildGeneratedWeekDays(8),
  },
];
