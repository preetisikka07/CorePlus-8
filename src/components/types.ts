export interface WorkoutExerciseDTO {
  id: string;
  exerciseId: string | null;
  orderIndex: number;
  isRestInterval: boolean;
  exerciseName: string;
  sets: number | null;
  durationSeconds: number | null;
  restSeconds: number | null;
  sideLabel?: string | null;
  equipment: string;
  difficulty: string;
  regressionId: string | null;
  progressionId: string | null;
  instructions: string | null;
  formCuesJson: string;
  sourceReference: string | null;
  verificationStatus: string;
}

export interface WorkoutSessionDTO {
  id: string;
  dayId: string | null;
  isShuffled: boolean;
  warmUpText: string;
  coolDownText: string;
  totalDurationSec: number;
  exercises: WorkoutExerciseDTO[];
}

export interface ProgrammeDayDTO {
  id: string;
  dayNumber: number;
  dayName: string;
  isRestDay: boolean;
  sessionType: string;
  title: string;
  totalDurationSec: number;
  status: string;
  sessions: WorkoutSessionDTO[];
}

export interface ProgrammeWeekDTO {
  id: string;
  weekNumber: number;
  emphasis: string;
  designNotes: string;
  isDeloadWeek: boolean;
  days: ProgrammeDayDTO[];
}

export interface EligibilityResultDTO {
  allowed: boolean;
  status: "eligible" | "blocked_minor" | "paused_medical_clearance";
  headline: string;
  guidance: string;
  urgentCareWarning: string;
  forceBalancedNutritionNoCalories: boolean;
  appliedRules: string[];
}

export interface ProgrammeDTO {
  id: string;
  title: string;
  description: string;
  totalWeeks: number;
  status: string;
  weeks: ProgrammeWeekDTO[];
}

export function formatSecondsMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
