"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bell,
  Check,
  ChevronLeft,
  Crown,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  Home,
  Info,
  Lock,
  Pencil,
  Play,
  RefreshCw,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
  User,
  Users,
  Utensils,
} from "lucide-react";
import { EXERCISE_LIBRARY, EXERCISE_MAP } from "@/data/exercises";
import { FOOD_CATALOG } from "@/data/nutrition";
import { TRAINING_TRACKS, TrainingTrackKey } from "@/data/tracks";
import { AdSlot } from "./AdSlot";
import { CommunityView } from "./CommunityView";
import { DirectMessagesView } from "./DirectMessagesView";
import { EatView } from "./EatView";
import { ExerciseAnimation } from "./ExerciseAnimation";
import { MemberProfileModal } from "./MemberProfileModal";
import { NotificationDTO, NotificationsDrawer } from "./NotificationsDrawer";
import { OnboardingSettingsView } from "./OnboardingSettingsView";
import { PaywallModal, PaywallTrigger } from "./PaywallModal";
import { SelfiesAndProgressView } from "./SelfiesAndProgressView";
import { ShareCardModal } from "./ShareCardModal";
import { ShuffleModal } from "./ShuffleModal";
import {
  EligibilityResultDTO,
  ProgrammeDTO,
  ProgrammeDayDTO,
  WorkoutExerciseDTO,
  WorkoutSessionDTO,
  formatSecondsMMSS,
} from "./types";
import { WorkoutPlayerModal } from "./WorkoutPlayerModal";

type ViewName =
  | "home"
  | "train"
  | "detail"
  | "shuffle"
  | "eat"
  | "community"
  | "messages"
  | "safety"
  | "favorites"
  | "selfies"
  | "search"
  | "settings";

interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  isEnrolled?: boolean;
  isPro?: boolean;
  hasProDmUpgrade?: boolean;
  subscriptionExpiresAt?: string | null;
  rewardedWeek5UnlockUntil?: string | null;
  rewardedExtraChatSlots?: number;
  selectedTrack?: TrainingTrackKey;
  dailyStepGoal?: number;
  currentStreak?: number;
  longestStreak?: number;
}

interface ShuffleExplanationData {
  engineVersion: string;
  isRulesBasedOnly: boolean;
  explanationSummary: string;
  safetyRulesApplied: string[];
  excluded: { exerciseId: string; exerciseName: string; reasons: string[] }[];
  exercises: {
    exercise: { id: string; name: string };
    score: Record<string, number>;
    selectionReason: string;
  }[];
}

export function CorePulseApp() {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [ageBand, setAgeBand] = useState("25-34");
  const [authError, setAuthError] = useState<string | null>(null);

  const [view, setView] = useState<ViewName>("home");
  const [programme, setProgramme] = useState<ProgrammeDTO | null>(null);
  const [eligibility, setEligibility] = useState<EligibilityResultDTO | null>(null);
  const [favorites, setFavorites] = useState<{ id: string; dayId: string; title: string }[]>([]);
  const [selectedWeekNum, setSelectedWeekNum] = useState(1);
  const [selectedDay, setSelectedDay] = useState<ProgrammeDayDTO | null>(null);
  const [expandedExId, setExpandedExId] = useState<string | null>(null);

  // Shuffle state
  const [showShuffleModal, setShowShuffleModal] = useState(false);
  const [shuffleSession, setShuffleSession] = useState<WorkoutSessionDTO | null>(null);
  const [shuffleInfo, setShuffleInfo] = useState<ShuffleExplanationData | null>(null);
  const [shuffleBlockedMsg, setShuffleBlockedMsg] = useState<string | null>(null);
  const [lastShuffleEq, setLastShuffleEq] = useState<string[]>(["bodyweight"]);
  const [lastShuffleLevel, setLastShuffleLevel] = useState<1 | 2 | 3>(1);

  // Active player modal
  const [playerState, setPlayerState] = useState<{
    session: WorkoutSessionDTO;
    dayTitle: string;
    dayId: string | null;
  } | null>(null);

  // Search query
  const [searchQuery, setSearchQuery] = useState("");

  // Community, Member Profile, DMs & Notifications
  const [profileMemberId, setProfileMemberId] = useState<string | null>(null);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [highlightPostId, setHighlightPostId] = useState<string | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<NotificationDTO[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Multi-track, Steps, Streaks, Share Card & Try-Before-Signup Guest
  const [selectedTrack, setSelectedTrack] = useState<TrainingTrackKey>("core_finisher");
  const [cycleNumber, setCycleNumber] = useState(1);
  const [lowImpactSuggested, setLowImpactSuggested] = useState(false);
  const [todaySteps, setTodaySteps] = useState(0);
  const [stepGoal, setStepGoal] = useState(8000);
  const [streakCount, setStreakCount] = useState(0);
  const [shareCardData, setShareCardData] = useState<{
    milestoneLabel: string;
    prLabel?: string | null;
  } | null>(null);
  const [paywallState, setPaywallState] = useState<{
    trigger: PaywallTrigger;
    lockedWeekNumber?: number;
  } | null>(null);
  const [postWorkoutSummary, setPostWorkoutSummary] = useState<{
    milestoneLabel: string;
    rpe: number;
    weekNumber?: number;
    showInterstitial?: boolean;
  } | null>(null);
  const [showReassessmentModal, setShowReassessmentModal] = useState(false);
  const [reassessmentPlankSec, setReassessmentPlankSec] = useState("60");
  const [reassessmentPainFree, setReassessmentPainFree] = useState(true);

  const [showAuthCard, setShowAuthCard] = useState(false);
  const [guestGoal, setGuestGoal] = useState<"core_strength" | "fat_loss" | "full_body" | "low_impact">("core_strength");
  const [guestEq, setGuestEq] = useState<"no_equipment" | "dumbbells_bands" | "full_gym">("no_equipment");
  const [guestIsUnder18, setGuestIsUnder18] = useState(false);
  const [guestHasPain, setGuestHasPain] = useState(false);
  const [guestPainAreas, setGuestPainAreas] = useState<string[]>([]);
  const [guestPreviewSession, setGuestPreviewSession] = useState<WorkoutSessionDTO | null>(null);
  const [guestMeta, setGuestMeta] = useState<{
    recommendedTrack: TrainingTrackKey;
    availableEquipment: string[];
    eligibilityHeadline?: string;
    eligibilityAllowed: boolean;
  } | null>(null);
  const [guestPendingMigration, setGuestPendingMigration] = useState<{ completedDay1: boolean; rpe: number } | null>(null);

  const loadNotifications = useCallback(async () => {
    const res = await fetch("/api/notifications");
    if (!res.ok) return;
    const data = await res.json();
    setNotifications(data.notifications ?? []);
    setUnreadCount(data.unreadCount ?? 0);
  }, []);

  const loadProgrammeData = useCallback(async () => {
    const [progRes, trackRes, stepsRes, streakRes] = await Promise.all([
      fetch("/api/programme"),
      fetch("/api/tracks"),
      fetch("/api/steps"),
      fetch("/api/streaks"),
    ]);
    if (progRes.ok) {
      const data = await progRes.json();
      setProgramme(data.programme ?? null);
      setEligibility(data.eligibility ?? null);
      setFavorites(data.favorites ?? []);
    }
    if (trackRes.ok) {
      const td = await trackRes.json();
      setSelectedTrack(td.selectedTrack ?? "core_finisher");
      setCycleNumber(td.cycleNumber ?? 1);
      setLowImpactSuggested(Boolean(td.lowImpactSuggested));
    }
    if (stepsRes.ok) {
      const sd = await stepsRes.json();
      setTodaySteps(sd.today?.steps ?? 0);
      setStepGoal(sd.dailyStepGoal ?? 8000);
    }
    if (streakRes.ok) {
      const sk = await streakRes.json();
      setStreakCount(sk.streak?.currentStreak ?? 0);
    }
    await loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    async function init() {
      try {
        const res = await fetch("/api/auth");
        const data = await res.json();
        setUser(data.user ?? null);
        if (data.user) {
          await loadProgrammeData();
        }
      } finally {
        setAuthLoading(false);
      }
    }
    init();
  }, [loadProgrammeData]);

  // Keep selectedDay synced after refresh
  useEffect(() => {
    if (!programme || !selectedDay) return;
    for (const w of programme.weeks) {
      const found = w.days.find((d) => d.id === selectedDay.id);
      if (found) {
        setSelectedDay(found);
        break;
      }
    }
  }, [programme, selectedDay]);

  const todaysNextDay = useMemo(() => {
    if (!programme) return null;
    for (const w of programme.weeks) {
      for (const d of w.days) {
        if (!d.isRestDay && d.status === "planned") {
          return { weekNumber: w.weekNumber, day: d };
        }
      }
    }
    const w1d1 = programme.weeks[0]?.days[0];
    return w1d1 ? { weekNumber: 1, day: w1d1 } : null;
  }, [programme]);

  async function handleDemoLogin() {
    setAuthError(null);
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "demo" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error ?? "Demo login failed");
      return;
    }
    setUser(data.user);
    await loadProgrammeData();
  }

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: authMode,
        email,
        password,
        displayName,
        ageBand,
        isUnder18: ageBand === "under_18",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error ?? "Authentication failed");
      return;
    }
    setUser(data.user);
    await loadProgrammeData();
  }

  async function handleRunShuffle(equipment: string[], level: 1 | 2 | 3) {
    setLastShuffleEq(equipment);
    setLastShuffleLevel(level);
    setShuffleBlockedMsg(null);
    const res = await fetch("/api/shuffle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ equipment, level }),
    });
    const data = await res.json();
    if (data.result?.eligibilityBlocked) {
      setShuffleBlockedMsg(data.result.eligibilityMessage);
      setShuffleSession(null);
      setShuffleInfo(null);
    } else {
      setShuffleSession(data.session ?? null);
      setShuffleInfo(data.result ?? null);
    }
    setShowShuffleModal(false);
    setView("shuffle");
  }

  async function handleToggleFavorite(day: ProgrammeDayDTO, weekNumber: number) {
    const isFav = favorites.some((f) => f.dayId === day.id);
    if (isFav) {
      await fetch(`/api/favorites?dayId=${encodeURIComponent(day.id)}`, { method: "DELETE" });
    } else {
      await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dayId: day.id,
          title: `Week ${weekNumber} — ${day.dayName}: ${day.title}`,
        }),
      });
    }
    await loadProgrammeData();
  }

  async function handleSubstituteExercise(workoutExerciseId: string, replacementExerciseId: string) {
    await fetch("/api/programme", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "substitute_exercise",
        workoutExerciseId,
        replacementExerciseId,
      }),
    });
    await loadProgrammeData();
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#050505] text-zinc-300">
        Loading CorePulse 8...
      </div>
    );
  }

  async function handleStartGuestDay1() {
    setAuthError(null);
    const res = await fetch("/api/onboarding/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "preview",
        goal: guestGoal,
        equipment: guestEq,
        isUnder18: guestIsUnder18,
        hasPain: guestHasPain,
        painAreas: guestPainAreas,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error ?? "Could not start guest preview.");
      return;
    }
    setGuestMeta({
      recommendedTrack: data.recommendedTrack,
      availableEquipment: data.availableEquipment,
      eligibilityAllowed: Boolean(data.eligibility?.allowed),
      eligibilityHeadline: data.eligibility?.headline,
    });
    if (!data.eligibility?.allowed) {
      setAuthError(`${data.eligibility?.headline}: ${data.eligibility?.guidance}`);
      return;
    }
    const preview = data.day1Preview;
    setGuestPreviewSession({
      id: "guest-day1",
      dayId: null,
      isShuffled: false,
      warmUpText: preview.warmUpText,
      coolDownText: preview.coolDownText,
      totalDurationSec: preview.totalDurationSec,
      exercises: preview.exercises.map((ex: {
        exerciseId: string | null;
        isRestInterval: boolean;
        exerciseName: string;
        sets: number | null;
        durationSeconds: number | null;
        restSeconds: number | null;
        sideLabel?: string;
        sourceReference: string;
        verificationStatus: string;
      }, i: number) => ({
        id: `guest-ex-${i}`,
        exerciseId: ex.exerciseId,
        orderIndex: i + 1,
        isRestInterval: ex.isRestInterval,
        exerciseName: ex.exerciseName,
        sets: ex.sets,
        durationSeconds: ex.durationSeconds,
        restSeconds: ex.restSeconds,
        sideLabel: ex.sideLabel ?? null,
        equipment: "bodyweight",
        difficulty: "basic",
        regressionId: null,
        progressionId: null,
        instructions: null,
        formCuesJson: "[]",
        sourceReference: ex.sourceReference,
        verificationStatus: ex.verificationStatus,
      })),
    });
  }

  async function handleMigrateGuestSignup(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    const res = await fetch("/api/onboarding/guest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "migrate",
        email,
        password,
        displayName: displayName || "Athlete",
        completedDay1: Boolean(guestPendingMigration?.completedDay1),
        day1Rpe: guestPendingMigration?.rpe ?? 6,
        guestAnswers: {
          isUnder18: guestIsUnder18,
          hasPain: guestHasPain,
          painAreas: guestPainAreas,
          recommendedTrack: guestMeta?.recommendedTrack ?? "core_finisher",
          availableEquipment: guestMeta?.availableEquipment ?? ["bodyweight"],
        },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setAuthError(data.error ?? "Migration failed.");
      return;
    }
    setUser(data.user);
    setGuestPendingMigration(null);
    setGuestPreviewSession(null);
    await loadProgrammeData();
  }

  if (!user) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center bg-[#050505] px-5 py-8">
        <div className="mb-5 text-center">
          <div className="mx-auto inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-[#121214] px-4 py-2">
            <Activity className="h-6 w-6 text-[#E10600]" />
            <span className="text-xl font-black tracking-tight text-white">
              CORE<span className="text-[#E10600]">PULSE</span> 8
            </span>
          </div>
          <p className="mt-2 text-xs text-zinc-400">
            Start Day 1 in under 30 seconds — no cold login wall.
          </p>
        </div>

        {guestPendingMigration ? (
          <form
            onSubmit={handleMigrateGuestSignup}
            className="space-y-3 rounded-2xl border border-zinc-800 bg-[#121214] p-5 text-xs"
          >
            <h2 className="text-base font-bold text-white">Save Your Day 1 Progress</h2>
            <p className="text-zinc-400">
              Create your free account to lock in Day 1, join a Micro-Squad, and unlock Community &
              Selfie Vault.
            </p>
            <input
              type="text"
              required
              placeholder="Display name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-white"
            />
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-white"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Password (min 8 chars)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-white"
            />
            {authError && <p className="text-red-400">{authError}</p>}
            <button
              type="submit"
              className="w-full rounded-xl bg-[#E10600] py-3 text-xs font-bold text-white"
            >
              Save Progress & Enter App
            </button>
          </form>
        ) : !showAuthCard ? (
          <div className="space-y-4 rounded-2xl border border-zinc-800 bg-[#121214] p-5 text-xs">
            <h2 className="text-sm font-bold text-white">
              Quick 3-Question Setup (Try Before Signup)
            </h2>

            <div>
              <p className="mb-1.5 font-semibold text-zinc-300">1. Primary Goal</p>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { k: "core_strength", l: "Core & Posture" },
                  { k: "fat_loss", l: "Fat Loss" },
                  { k: "full_body", l: "Full-Body Strength" },
                  { k: "low_impact", l: "Low-Impact Fitness" },
                ].map((g) => (
                  <button
                    type="button"
                    key={g.k}
                    onClick={() => setGuestGoal(g.k as typeof guestGoal)}
                    className={`rounded-lg border py-2 font-semibold ${
                      guestGoal === g.k
                        ? "border-[#E10600] bg-[#E10600]/20 text-white"
                        : "border-zinc-800 bg-black text-zinc-400"
                    }`}
                  >
                    {g.l}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 font-semibold text-zinc-300">2. Available Equipment</p>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { k: "no_equipment", l: "No Equipment" },
                  { k: "dumbbells_bands", l: "DB / Bands" },
                  { k: "full_gym", l: "Full Gym" },
                ].map((eq) => (
                  <button
                    type="button"
                    key={eq.k}
                    onClick={() => setGuestEq(eq.k as typeof guestEq)}
                    className={`rounded-lg border py-2 font-semibold ${
                      guestEq === eq.k
                        ? "border-[#E10600] bg-[#E10600]/20 text-white"
                        : "border-zinc-800 bg-black text-zinc-400"
                    }`}
                  >
                    {eq.l}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-zinc-800 bg-black p-3">
              <p className="font-semibold text-zinc-300">3. Safety & Injury Check</p>
              <label className="flex items-center gap-2 text-zinc-200">
                <input
                  type="checkbox"
                  checked={!guestIsUnder18}
                  onChange={(e) => setGuestIsUnder18(!e.target.checked)}
                  className="accent-[#E10600]"
                />
                I confirm I am 18 years or older
              </label>
              <label className="flex items-center gap-2 text-zinc-200">
                <input
                  type="checkbox"
                  checked={guestHasPain}
                  onChange={(e) => setGuestHasPain(e.target.checked)}
                  className="accent-[#E10600]"
                />
                I have current back, neck, knee, or shoulder pain
              </label>
              {guestHasPain && (
                <div className="flex flex-wrap gap-1.5 pl-4">
                  {["low_back", "neck", "knee", "shoulder"].map((a) => (
                    <button
                      type="button"
                      key={a}
                      onClick={() =>
                        setGuestPainAreas((p) =>
                          p.includes(a) ? p.filter((x) => x !== a) : [...p, a]
                        )
                      }
                      className={`rounded-full px-2 py-0.5 text-[11px] capitalize ${
                        guestPainAreas.includes(a)
                          ? "bg-[#E10600] text-white"
                          : "bg-zinc-800 text-zinc-300"
                      }`}
                    >
                      {a.replace("_", " ")}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {authError && <p className="text-amber-300">{authError}</p>}

            <button
              onClick={handleStartGuestDay1}
              className="w-full rounded-xl bg-[#E10600] py-3.5 text-sm font-bold text-white hover:bg-[#ff1e17]"
            >
              Launch Day 1 Workout Now
            </button>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={handleDemoLogin}
                className="font-semibold text-emerald-300 underline"
              >
                Continue as Demo Athlete
              </button>
              <button
                type="button"
                onClick={() => setShowAuthCard(true)}
                className="font-semibold text-zinc-400 underline"
              >
                Sign In / Register
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl border border-zinc-800 bg-[#121214] p-5">
            <button
              onClick={handleDemoLogin}
              className="w-full rounded-xl bg-[#E10600] py-3.5 text-sm font-bold text-white hover:bg-[#ff1e17]"
            >
              Continue as Demo Adult Athlete
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAuthMode("login")}
                className={`rounded-lg py-2 text-xs font-bold ${
                  authMode === "login"
                    ? "bg-zinc-800 text-white"
                    : "bg-zinc-950 text-zinc-400"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("register")}
                className={`rounded-lg py-2 text-xs font-bold ${
                  authMode === "register"
                    ? "bg-zinc-800 text-white"
                    : "bg-zinc-950 text-zinc-400"
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-3 text-xs">
              {authMode === "register" && (
                <>
                  <input
                    type="text"
                    required
                    placeholder="Display name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-white"
                  />
                  <label className="block text-zinc-400">
                    Age Band (Safety Screening)
                    <select
                      value={ageBand}
                      onChange={(e) => setAgeBand(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-white"
                    >
                      <option value="under_18">Under 18</option>
                      <option value="18-24">18–24</option>
                      <option value="25-34">25–34</option>
                      <option value="35-44">35–44</option>
                      <option value="45-54">45–54</option>
                      <option value="55-64">55–64</option>
                      <option value="65+">65+</option>
                    </select>
                  </label>
                </>
              )}
              <input
                type="email"
                required
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-white"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Password (min 8 chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-black px-3 py-2.5 text-white"
              />
              {authError && <p className="text-red-400">{authError}</p>}
              <button
                type="submit"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-900 py-3 text-xs font-bold text-white hover:bg-zinc-800"
              >
                {authMode === "login" ? "Sign In" : "Create Account & Run Safety Check"}
              </button>
            </form>

            <button
              type="button"
              onClick={() => setShowAuthCard(false)}
              className="w-full text-center text-xs text-zinc-400 underline"
            >
              ← Back to 30-second Try-Before-Signup setup
            </button>
          </div>
        )}

        {guestPreviewSession && (
          <WorkoutPlayerModal
            session={guestPreviewSession}
            dayTitle="Week 1 • Day 1 (Guest Tryout)"
            dayId={null}
            isGuestPreview
            onGuestCompleted={(rpeVal) => {
              setGuestPreviewSession(null);
              setGuestPendingMigration({ completedDay1: true, rpe: rpeVal });
            }}
            onClose={() => setGuestPreviewSession(null)}
            onLogged={async () => {}}
          />
        )}
      </main>
    );
  }

  const currentWeek = programme?.weeks.find((w) => w.weekNumber === selectedWeekNum);
  const isPro = Boolean(user.isPro || user.hasProDmUpgrade);
  const hasWeek5Preview = Boolean(
    user.rewardedWeek5UnlockUntil &&
      new Date(user.rewardedWeek5UnlockUntil).getTime() > Date.now()
  );

  function isWeekLocked(weekNumber: number): boolean {
    if (cycleNumber > 1) return !isPro;
    if (weekNumber <= 4) return false;
    if (isPro) return false;
    if (weekNumber === 5 && hasWeek5Preview) return false;
    return true;
  }

  async function refreshUserAndData() {
    const res = await fetch("/api/auth");
    if (res.ok) {
      const data = await res.json();
      if (data.user) setUser(data.user);
    }
    await loadProgrammeData();
  }

  return (
    <div className="mx-auto min-h-screen max-w-md border-x border-zinc-900 bg-[#050505] pb-16 text-zinc-100 shadow-2xl">
      {/* HOME VIEW */}
      {view === "home" && (
        <div className="flex min-h-screen flex-col">
          {/* Top Nav Bar matching Home screenshot */}
          <header className="flex items-center justify-between px-4 py-3">
            <button
              onClick={() => setView("search")}
              className="flex h-11 w-11 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-900"
              aria-label="Search exercises and foods"
            >
              <Search className="h-6 w-6" />
            </button>

            <div className="flex items-center gap-2" aria-label="CorePulse 8">
              <span className="text-2xl font-black tracking-tighter text-white">
                CP<span className="text-[#E10600]">8</span>
              </span>
              {isPro ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-700 bg-emerald-950/60 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  <Crown className="h-3 w-3" /> PRO
                </span>
              ) : (
                <button
                  onClick={() => setPaywallState({ trigger: "early_upgrade" })}
                  className="rounded-full border border-red-800/70 bg-red-950/50 px-2 py-0.5 text-[10px] font-bold text-red-200 hover:bg-red-900/60"
                >
                  Go Ad-Free • ₹99/mo
                </button>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  loadNotifications();
                  setShowNotifications(true);
                }}
                className="relative flex h-11 w-11 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-900"
                aria-label="Notifications"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-2 top-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E10600] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setView("settings")}
                className="flex h-11 w-11 items-center justify-center rounded-full text-zinc-300 hover:bg-zinc-900"
                aria-label="Profile, Onboarding and Settings"
              >
                <Settings className="h-6 w-6" />
              </button>
            </div>
          </header>

          {/* Deterministic Safety Gate Alert Banner if paused/blocked */}
          {eligibility && !eligibility.allowed && (
            <div className="mx-4 mb-3 rounded-xl border border-amber-600/80 bg-amber-950/60 p-3.5 text-xs text-amber-100">
              <div className="flex items-center gap-2 font-bold text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{eligibility.headline}</span>
              </div>
              <p className="mt-1">{eligibility.guidance}</p>
              <button
                onClick={() => setView("settings")}
                className="mt-2 font-bold text-white underline"
              >
                Review Health Screening & Settings
              </button>
            </div>
          )}

          {/* Hero Workout Banner */}
          <div className="relative bg-zinc-950">
            <div className="flex flex-col items-center justify-center px-6 py-7 text-center">
              <div className="rounded-xl border border-zinc-800 bg-black/40 px-5 py-6">
                <p className="text-sm font-bold text-white">Today's training session</p>
                <p className="mt-1 text-xs text-zinc-400">Open an exercise to watch its athlete demonstration and follow the exact movement cues.</p>
              </div>
              {todaysNextDay && (
                <p className="mt-2 text-xs text-zinc-400">
                  Week {todaysNextDay.weekNumber} • {todaysNextDay.day.dayName}:{" "}
                  <span className="font-semibold text-zinc-200">{todaysNextDay.day.title}</span> (
                  {formatSecondsMMSS(todaysNextDay.day.totalDurationSec)})
                </p>
              )}
            </div>
            <button
              onClick={() => {
                if (todaysNextDay) {
                  setSelectedWeekNum(todaysNextDay.weekNumber);
                  setSelectedDay(todaysNextDay.day);
                  setView("detail");
                } else {
                  setView("train");
                }
              }}
              className="w-full bg-[#E10600] py-3.5 text-center text-lg font-bold text-white transition hover:bg-[#ff1e17]"
            >
              Today&apos;s Workout
            </button>
          </div>

          {/* Rest-Protected Streak, Step Goal & Multi-Track Strip */}
          <div className="space-y-2 border-t border-zinc-900 bg-[#09090b] px-3 py-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-amber-300">
                <Flame className="h-4 w-4 text-[#E10600]" />
                <span>{streakCount}-Day Streak (Rest Protected)</span>
              </div>
              <button
                onClick={() =>
                  setShareCardData({
                    milestoneLabel: `Cycle ${cycleNumber} • ${TRAINING_TRACKS.find((t) => t.key === selectedTrack)?.title ?? "CorePulse 8"}`,
                    prLabel: `${streakCount}-Day Streak`,
                  })
                }
                className="flex items-center gap-1 rounded bg-zinc-900 px-2 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-800"
              >
                <Share2 className="h-3 w-3 text-[#E10600]" /> 9:16 Card
              </button>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-black px-2.5 py-1.5">
              <div className="flex items-center gap-1.5 text-zinc-300">
                <Footprints className="h-4 w-4 text-sky-400" />
                <span>
                  Steps: <strong className="text-white">{todaySteps.toLocaleString()}</strong> /{" "}
                  {stepGoal.toLocaleString()}
                </span>
              </div>
              <button
                onClick={async () => {
                  const res = await fetch("/api/steps", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ steps: todaySteps + 1000, source: "manual" }),
                  });
                  if (res.ok) setTodaySteps((s) => s + 1000);
                }}
                className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-bold text-white"
              >
                +1,000
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {TRAINING_TRACKS.map((tr) => {
                const active = selectedTrack === tr.key;
                return (
                  <button
                    key={tr.key}
                    onClick={async () => {
                      await fetch("/api/tracks", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ track: tr.key, cycleNumber }),
                      });
                      await loadProgrammeData();
                    }}
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                      active
                        ? "border-[#E10600] bg-[#E10600]/20 text-white"
                        : "border-zinc-800 bg-black text-zinc-400"
                    }`}
                  >
                    {tr.title.split(" (")[0]}
                    {lowImpactSuggested && tr.key === "low_impact_zone2" ? " ★" : ""}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2x3 Navigation Grid matching screenshot (Learn replaced by Community) */}
          <div className="grid flex-1 grid-cols-3 border-t border-zinc-900">
            {[
              { key: "eat", label: "Eat", icon: Utensils, action: () => setView("eat") },
              { key: "train", label: "Train", icon: Pencil, action: () => setView("train") },
              {
                key: "community",
                label: "Community",
                icon: Users,
                action: () => {
                  setHighlightPostId(null);
                  setView("community");
                },
              },
              {
                key: "shuffle",
                label: "Shuffle",
                icon: Shuffle,
                action: () => setShowShuffleModal(true),
              },
              {
                key: "favorites",
                label: "Favorites",
                icon: Star,
                action: () => setView("favorites"),
              },
              { key: "selfies", label: "Selfies", icon: User, action: () => setView("selfies") },
            ].map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.key}
                  onClick={tile.action}
                  className="flex flex-col items-center justify-center border-b border-r border-zinc-800/80 bg-[#050505] py-9 transition hover:bg-zinc-950"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#E10600] text-white shadow">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="mt-2.5 text-sm font-medium text-white">{tile.label}</span>
                </button>
              );
            })}
          </div>

          <footer className="border-t border-zinc-900 bg-[#09090b] px-4 py-3 text-center text-[11px] text-zinc-400">
            <button onClick={() => setView("settings")} className="underline hover:text-white">
              Recovery Check-In & Onboarding
            </button>{" "}
            •{" "}
            <button onClick={() => setView("safety")} className="underline hover:text-white">
              Safety & Training Guide
            </button>
          </footer>
        </div>
      )}

      {/* TRAIN (8-WEEK CALENDAR) */}
      {view === "train" && (
        <div className="min-h-screen pb-16">
          <header className="flex items-center justify-between border-b border-zinc-900 bg-[#18181b] px-4 py-3">
            <button
              onClick={() => setView("home")}
              className="flex items-center gap-1 text-sm font-semibold text-[#E10600]"
            >
              <ChevronLeft className="h-4 w-4" /> Home
            </button>
            <h1 className="text-base font-bold text-white">Train</h1>
            <div className="w-12" />
          </header>

          {/* Week Selector Tabs */}
          <div className="flex overflow-x-auto border-b border-zinc-900 bg-[#0b0b0d]">
            {(programme?.weeks ?? []).map((w) => {
              const locked = isWeekLocked(w.weekNumber);
              return (
                <button
                  key={w.id}
                  onClick={() => setSelectedWeekNum(w.weekNumber)}
                  className={`flex shrink-0 items-center gap-1 px-4 py-3.5 text-sm font-semibold transition ${
                    selectedWeekNum === w.weekNumber
                      ? "border-b-2 border-[#E10600] text-[#E10600]"
                      : "text-zinc-200 hover:text-white"
                  }`}
                >
                  <span>Week {cycleNumber > 1 ? w.weekNumber + 8 : w.weekNumber}</span>
                  {locked && <Lock className="h-3 w-3 text-amber-400" />}
                </button>
              );
            })}
          </div>

          {currentWeek && (
            <div>
              <div className="border-b border-zinc-900 bg-zinc-950 px-4 py-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#E10600]">
                    {currentWeek.emphasis}
                  </p>
                  {currentWeek.isDeloadWeek && (
                    <span className="rounded bg-emerald-950 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      DELOAD / RECOVERY CHECK
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-zinc-400">{currentWeek.designNotes}</p>
              </div>

              <div className="divide-y divide-zinc-900">
                {currentWeek.days.map((day, idx) => {
                  const isCompleted = day.status === "completed" || day.status === "modified";
                  const isFirstActive = idx === 0 && !day.isRestDay;
                  const weekLocked = isWeekLocked(currentWeek.weekNumber) && !day.isRestDay;
                  const dayLocked =
                    weekLocked ||
                    (!isPro &&
                      cycleNumber === 1 &&
                      currentWeek.weekNumber === 5 &&
                      hasWeek5Preview &&
                      !day.isRestDay &&
                      day.dayNumber > 1);
                  return (
                    <button
                      key={day.id}
                      onClick={() => {
                        if (dayLocked) {
                          setPaywallState({
                            trigger: "week5_gate",
                            lockedWeekNumber: currentWeek.weekNumber,
                          });
                          return;
                        }
                        setSelectedDay(day);
                        setExpandedExId(null);
                        setView("detail");
                      }}
                      className={`flex w-full items-center justify-between px-4 py-5 text-left transition ${
                        isFirstActive
                          ? "bg-[#E10600] text-white"
                          : "bg-[#09090b] text-white hover:bg-zinc-900"
                      }`}
                    >
                      <div>
                        <p className="text-base font-semibold">{day.dayName}</p>
                        <p
                          className={`text-xs ${
                            isFirstActive ? "text-red-100" : "text-zinc-400"
                          }`}
                        >
                          {day.title}
                          {!day.isRestDay && ` • ${formatSecondsMMSS(day.totalDurationSec)}`}
                        </p>
                      </div>
                      {day.isRestDay ? (
                        <span className="text-sm font-bold tracking-wider text-zinc-200">
                          REST
                        </span>
                      ) : dayLocked ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-zinc-900/90 px-2.5 py-1 text-[11px] font-bold text-amber-300">
                          <Lock className="h-3.5 w-3.5" /> Pro
                        </span>
                      ) : (
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full border-2 ${
                            isCompleted
                              ? "border-emerald-400 bg-emerald-500 text-black"
                              : isFirstActive
                                ? "border-white"
                                : "border-zinc-400"
                          }`}
                          aria-label={isCompleted ? "Completed" : "Planned"}
                        >
                          {isCompleted && <Check className="h-4 w-4 stroke-[3]" />}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedWeekNum === 8 && (
                <div className="m-4 space-y-2 rounded-2xl border border-emerald-700/70 bg-emerald-950/30 p-4 text-xs">
                  <div className="flex items-center gap-2 font-bold text-emerald-300">
                    <Trophy className="h-4 w-4" />
                    <span>Week 8 Reassessment → Cycle 2 (Weeks 9–16)</span>
                  </div>
                  <p className="text-zinc-300">
                    Complete your Week 8 Reassessment to benchmark PRs, re-run pain checks, and
                    unlock Cycle 2 progressive training.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => setShowReassessmentModal(true)}
                      className="rounded-lg bg-emerald-600 px-3 py-2 font-bold text-white"
                    >
                      Week 8 Reassessment & Cycle 2
                    </button>
                    <button
                      onClick={() =>
                        setShareCardData({
                          milestoneLabel: "Week 8 Graduated!",
                          prLabel: `${streakCount}-Day Streak • Cycle ${cycleNumber}`,
                        })
                      }
                      className="rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 font-bold text-white"
                    >
                      Graduation Card
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* WORKOUT DETAIL */}
      {view === "detail" && selectedDay && (
        <div className="min-h-screen pb-24">
          <header className="flex items-center justify-between border-b border-zinc-900 bg-[#18181b] px-4 py-3">
            <button
              onClick={() => setView("train")}
              className="flex items-center gap-1 text-sm font-semibold text-[#E10600]"
            >
              <ChevronLeft className="h-4 w-4" /> Week {selectedWeekNum}
            </button>
            <h1 className="text-base font-bold text-white">{selectedDay.dayName}</h1>
            <button
              onClick={() => handleToggleFavorite(selectedDay, selectedWeekNum)}
              className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-zinc-800"
              aria-label="Toggle favorite workout"
            >
              <Star
                className={`h-5 w-5 ${
                  favorites.some((f) => f.dayId === selectedDay.id)
                    ? "fill-amber-400 text-amber-400"
                    : "text-zinc-400"
                }`}
              />
            </button>
          </header>

          {selectedDay.isRestDay ? (
            <div className="space-y-4 p-6 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-950 text-emerald-300">
                <Heart className="h-8 w-8" />
              </div>
              <h2 className="text-xl font-bold text-white">Intentional Rest & Recovery Day</h2>
              <p className="text-sm text-zinc-300">
                Rest days are intentionally programmed for tissue recovery and sustainable
                progression — not a missed workout.
              </p>
              <p className="text-xs text-zinc-400">
                Optional: light walking, gentle Cat-Cow mobility, hydration, and restful sleep.
              </p>
              <div className="flex flex-col gap-2">
                <button
                  onClick={async () => {
                    await fetch("/api/streaks", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ action: "rest_checkin", dayId: selectedDay.id }),
                    });
                    await loadProgrammeData();
                  }}
                  className="rounded-xl bg-emerald-600 px-5 py-3 text-xs font-bold text-white"
                >
                  Rest & Recover Check-In (Protect Streak)
                </button>
                <button
                  onClick={() => setView("settings")}
                  className="rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-3 text-xs font-bold text-white"
                >
                  Log Daily Recovery Check-In
                </button>
              </div>
              <div className="pt-2">
                <AdSlot
                  placement="rest_day"
                  isPro={isPro}
                  onUpgradePro={() => setPaywallState({ trigger: "early_upgrade" })}
                />
              </div>
            </div>
          ) : (
            (() => {
              const session = selectedDay.sessions[0];
              if (!session) return null;
              return (
                <>
                  <div className="bg-zinc-500/40 py-3 text-center">
                    <p className="text-base font-bold text-white">
                      Total Workout Time: {formatSecondsMMSS(session.totalDurationSec)}
                    </p>
                    <p className="text-xs text-zinc-200">{selectedDay.title}</p>
                  </div>

                  {/* Warm-up / Cool-down guidance */}
                  <div className="border-b border-zinc-900 bg-zinc-950 px-4 py-2.5 text-xs text-zinc-300">
                    <p>
                      <span className="font-semibold text-white">Warm-Up:</span>{" "}
                      {session.warmUpText}
                    </p>
                    <p className="mt-1">
                      <span className="font-semibold text-white">Cool-Down:</span>{" "}
                      {session.coolDownText}
                    </p>
                  </div>

                  <div className="divide-y divide-zinc-900">
                    {session.exercises.map((ex: WorkoutExerciseDTO) => {
                      const spec = ex.exerciseId ? EXERCISE_MAP.get(ex.exerciseId) : undefined;
                      const isExpanded = expandedExId === ex.id;

                      if (ex.isRestInterval) {
                        return (
                          <div key={ex.id} className="bg-[#050505] px-16 py-4">
                            <p className="text-base font-bold text-white">Rest</p>
                            <p className="text-sm font-medium text-[#E10600]">
                              {ex.restSeconds} seconds
                            </p>
                          </div>
                        );
                      }

                      const regSpec = spec?.regressionId
                        ? EXERCISE_MAP.get(spec.regressionId)
                        : undefined;
                      const progSpec = spec?.progressionId
                        ? EXERCISE_MAP.get(spec.progressionId)
                        : undefined;

                      return (
                        <div key={ex.id} className="bg-[#050505]">
                          <button
                            onClick={() => setExpandedExId(isExpanded ? null : ex.id)}
                            className="flex w-full items-center justify-between gap-3 px-3 py-3 text-left hover:bg-zinc-950"
                          >
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-zinc-700 bg-black text-zinc-300">
                                {ex.equipment === "bodyweight" ? (
                                  <User className="h-5 w-5" />
                                ) : (
                                  <Dumbbell className="h-5 w-5" />
                                )}
                              </div>
                              <div>
                                <p className="text-sm font-bold text-white">
                                  {ex.exerciseName}
                                  {ex.sideLabel ? ` (${ex.sideLabel})` : ""}
                                </p>
                                <p className="text-xs font-medium text-[#E10600]">
                                  {ex.durationSeconds} seconds
                                </p>
                              </div>
                            </div>

                            <div className="w-40 shrink-0">
                              <ExerciseAnimation exerciseId={ex.exerciseId} label={ex.exerciseName} instructions={spec?.instructions} />
                            </div>
                          </button>

                          {isExpanded && spec && (
                            <div className="space-y-2 border-t border-zinc-900 bg-[#121214] px-4 py-3 text-xs text-zinc-300">
                              <ExerciseAnimation exerciseId={ex.exerciseId} label={ex.exerciseName} instructions={spec.instructions} startPosition={spec.startPosition} steps={spec.movementSteps} breathing={spec.breathing} tips={spec.formCues} mistakes={spec.commonErrors} />
                              <p><span className="font-semibold text-white">Start position:</span> {spec.startPosition}</p>
                              <p>{spec.instructions}</p>
                              <p className="text-zinc-400">
                                <span className="font-semibold text-white">Form cues:</span>{" "}
                                {spec.formCues.join(" • ")}
                              </p>
                              <p className="text-zinc-400">
                                <span className="font-semibold text-white">Accessibility:</span>{" "}
                                {spec.accessibilityNotes}
                              </p>
                              <div className="flex flex-wrap gap-2 pt-1">
                                {regSpec && (
                                  <button
                                    onClick={() => handleSubstituteExercise(ex.id, regSpec.id)}
                                    className="rounded-lg border border-emerald-700/70 bg-emerald-950/50 px-2.5 py-1.5 font-semibold text-emerald-200 hover:bg-emerald-950"
                                  >
                                    Swap to Easier: {regSpec.name}
                                  </button>
                                )}
                                {progSpec && (
                                  <button
                                    onClick={() => handleSubstituteExercise(ex.id, progSpec.id)}
                                    className="rounded-lg border border-sky-700/70 bg-sky-950/50 px-2.5 py-1.5 font-semibold text-sky-200 hover:bg-sky-950"
                                  >
                                    Swap to Harder: {progSpec.name}
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Sticky Start Workout CTA */}
                  <div className="fixed bottom-0 left-0 right-0 mx-auto max-w-md bg-[#050505] p-3">
                    {eligibility && !eligibility.allowed ? (
                      <button
                        onClick={() => setView("settings")}
                        className="w-full rounded-xl bg-amber-700 py-3.5 text-sm font-bold text-white"
                      >
                        Paused by Safety Gate — Review Settings
                      </button>
                    ) : isWeekLocked(selectedWeekNum) ? (
                      <button
                        onClick={() =>
                          setPaywallState({
                            trigger: "week5_gate",
                            lockedWeekNumber: selectedWeekNum,
                          })
                        }
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E10600] py-3.5 text-sm font-bold text-white hover:bg-[#ff1e17]"
                      >
                        <Lock className="h-4 w-4" /> Unlock Week {selectedWeekNum}–8 • ₹99/mo
                      </button>
                    ) : (
                      <button
                        onClick={() =>
                          setPlayerState({
                            session,
                            dayTitle: `Week ${selectedWeekNum} • ${selectedDay.dayName}`,
                            dayId: selectedDay.id,
                          })
                        }
                        className="w-full rounded-lg bg-[#E10600] py-3.5 text-base font-bold text-white hover:bg-[#ff1e17]"
                      >
                        Start Workout
                      </button>
                    )}
                  </div>
                </>
              );
            })()
          )}
        </div>
      )}

      {/* SHUFFLE WORKOUT VIEW */}
      {view === "shuffle" && (
        <div className="min-h-screen pb-24">
          <header className="flex items-center justify-between border-b border-zinc-900 bg-[#18181b] px-4 py-3">
            <button
              onClick={() => setView("home")}
              className="flex items-center gap-1 text-sm font-semibold text-[#E10600]"
            >
              <ChevronLeft className="h-4 w-4" /> Home
            </button>
            <h1 className="text-base font-bold text-white">Shuffle Workout</h1>
            <div className="w-12" />
          </header>

          <div className="grid grid-cols-2 border-b border-zinc-900 bg-[#121214]">
            <button
              onClick={() => handleRunShuffle(lastShuffleEq, lastShuffleLevel)}
              className="flex flex-col items-center py-3 text-xs font-semibold text-white hover:bg-zinc-900"
            >
              <RefreshCw className="h-5 w-5" />
              <span className="mt-1">Re-Shuffle</span>
            </button>
            <button
              onClick={() => setShowShuffleModal(true)}
              className="flex flex-col items-center border-l border-zinc-800 py-3 text-xs font-semibold text-white hover:bg-zinc-900"
            >
              <Dumbbell className="h-5 w-5" />
              <span className="mt-1">Equipment & Level</span>
            </button>
          </div>

          {shuffleBlockedMsg ? (
            <div className="m-4 rounded-xl border border-amber-700 bg-amber-950/60 p-4 text-sm text-amber-100">
              {shuffleBlockedMsg}
            </div>
          ) : shuffleSession ? (
            <>
              <div className="bg-zinc-500/40 py-3 text-center">
                <p className="text-base font-bold text-white">
                  Total Workout Time: {formatSecondsMMSS(shuffleSession.totalDurationSec)}
                </p>
              </div>

              <div className="divide-y divide-zinc-900">
                {shuffleSession.exercises.map((ex) => {
                  const spec = ex.exerciseId ? EXERCISE_MAP.get(ex.exerciseId) : undefined;
                  if (ex.isRestInterval) {
                    return (
                      <div key={ex.id} className="px-16 py-4">
                        <p className="text-base font-bold text-white">Rest</p>
                        <p className="text-sm text-[#E10600]">{ex.restSeconds} seconds</p>
                      </div>
                    );
                  }
                  return (
                    <div key={ex.id} className="flex items-center justify-between gap-3 px-3 py-3">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded border border-zinc-700 bg-black">
                          <Dumbbell className="h-5 w-5 text-zinc-300" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white">{ex.exerciseName}</p>
                          <p className="text-xs text-[#E10600]">{ex.durationSeconds} seconds</p>
                        </div>
                      </div>
                      <div className="w-36 shrink-0">
                        <ExerciseAnimation exerciseId={ex.exerciseId} label={ex.exerciseName} instructions={spec?.instructions} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {shuffleInfo && (
                <div className="m-4 rounded-xl border border-zinc-800 bg-[#121214] p-4 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-300">
                    <Info className="h-4 w-4" />
                    <span>
                      Explainable Recommendation ({shuffleInfo.engineVersion} • Rules-Based)
                    </span>
                  </div>
                  <p className="mt-1 text-zinc-300">{shuffleInfo.explanationSummary}</p>
                  {shuffleInfo.excluded.length > 0 && (
                    <p className="mt-2 text-zinc-400">
                      Filtered out {shuffleInfo.excluded.length} exercises due to equipment,
                      impact, or safety rules.
                    </p>
                  )}
                </div>
              )}

              <div className="fixed bottom-0 left-0 right-0 mx-auto max-w-md bg-[#050505] p-3">
                <button
                  onClick={() =>
                    setPlayerState({
                      session: shuffleSession,
                      dayTitle: `Shuffle Workout (Level ${lastShuffleLevel})`,
                      dayId: null,
                    })
                  }
                  className="w-full rounded-lg bg-[#E10600] py-3.5 text-base font-bold text-white"
                >
                  Start Workout
                </button>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* EAT */}
      {view === "eat" && (
        <EatView
          isPro={isPro}
          onBackHome={() => setView("home")}
          onOpenPaywall={() => setPaywallState({ trigger: "early_upgrade" })}
        />
      )}

      {/* COMMUNITY */}
      {view === "community" && (
        <CommunityView
          currentUserId={user.id}
          isEnrolled={user.isEnrolled !== false}
          isPro={isPro}
          highlightPostId={highlightPostId}
          onBackHome={() => setView("home")}
          onOpenMemberProfile={(memberId) => setProfileMemberId(memberId)}
          onOpenMessages={() => {
            setActiveChatId(null);
            setView("messages");
          }}
          onEnrollPrompt={() => setView("settings")}
          onOpenPaywall={() => setPaywallState({ trigger: "early_upgrade" })}
          onNotificationsChanged={loadNotifications}
        />
      )}

      {/* DIRECT MESSAGES */}
      {view === "messages" && (
        <DirectMessagesView
          currentUserId={user.id}
          initialChatId={activeChatId}
          onBackCommunity={() => setView("community")}
        />
      )}

      {/* SELFIES & PROGRESS */}
      {view === "selfies" && (
        <SelfiesAndProgressView
          isPro={isPro}
          streakCount={streakCount}
          todaySteps={todaySteps}
          stepGoal={stepGoal}
          onBackHome={() => setView("home")}
          onNotificationsChanged={loadNotifications}
          onOpenPaywall={() => setPaywallState({ trigger: "early_upgrade" })}
          onOpenCommunityPost={(postId) => {
            setHighlightPostId(postId);
            setView("community");
          }}
        />
      )}

      {/* FAVORITES */}
      {view === "favorites" && (
        <div className="min-h-screen pb-16">
          <header className="flex items-center justify-between border-b border-zinc-900 bg-[#18181b] px-4 py-3">
            <button
              onClick={() => setView("home")}
              className="flex items-center gap-1 text-sm font-semibold text-[#E10600]"
            >
              <ChevronLeft className="h-4 w-4" /> Home
            </button>
            <h1 className="text-base font-bold text-white">Favorites</h1>
            <div className="w-12" />
          </header>
          <div className="space-y-3 p-4">
            {favorites.length === 0 ? (
              <p className="rounded-xl border border-zinc-800 bg-[#121214] p-6 text-center text-sm text-zinc-400">
                No favorite workouts yet. Tap the star icon inside any workout day to save it here.
              </p>
            ) : (
              favorites.map((fav) => (
                <div
                  key={fav.id}
                  className="flex items-center justify-between rounded-xl border border-zinc-800 bg-[#121214] p-4"
                >
                  <button
                    onClick={() => {
                      for (const w of programme?.weeks ?? []) {
                        const found = w.days.find((d) => d.id === fav.dayId);
                        if (found) {
                          setSelectedWeekNum(w.weekNumber);
                          setSelectedDay(found);
                          setView("detail");
                          break;
                        }
                      }
                    }}
                    className="text-left text-sm font-bold text-white hover:underline"
                  >
                    {fav.title}
                  </button>
                  <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* SAFETY & TRAINING GUIDE */}
      {view === "safety" && (
        <div className="min-h-screen pb-16">
          <header className="flex items-center justify-between border-b border-zinc-900 bg-[#18181b] px-4 py-3">
            <button
              onClick={() => setView("home")}
              className="flex items-center gap-1 text-sm font-semibold text-[#E10600]"
            >
              <ChevronLeft className="h-4 w-4" /> Home
            </button>
            <h1 className="text-base font-bold text-white">Safety & Training Guide</h1>
            <div className="w-12" />
          </header>
          <div className="space-y-4 p-4 text-sm text-zinc-300">
            <section className="rounded-xl border border-zinc-800 bg-[#121214] p-4">
              <div className="flex items-center gap-2 font-bold text-white">
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                <h2>Realistic 8-Week Outcomes</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                Consistent core and whole-body training improves trunk stability, endurance, and
                movement confidence. However, <strong>no programme can guarantee a six-pack or a
                specific body-fat percentage in eight weeks</strong> — visible abdominal definition
                depends on starting point, genetics, fat distribution, nutrition, sleep, health, and
                long-term consistency.
              </p>
            </section>

            <section className="rounded-xl border border-zinc-800 bg-[#121214] p-4">
              <h2 className="font-bold text-white">About Body Shapes (Somatotypes)</h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                Labels like ectomorph, mesomorph, or endomorph are optional self-descriptions only.
                They are not scientifically valid predictors of metabolism or fat loss and are never
                used to lock you into a fixed workout or diet.
              </p>
            </section>

            <section className="rounded-xl border border-zinc-800 bg-[#121214] p-4">
              <h2 className="font-bold text-white">How Personalization Works (Rules Engine v1)</h2>
              <p className="mt-1 text-xs leading-relaxed text-zinc-300">
                CorePulse 8 currently uses deterministic safety rules followed by a transparent,
                rules-based scoring engine — not an opaque black-box ML model. Safety constraints
                always run first and cannot be overridden.
              </p>
            </section>

            <section className="rounded-xl border border-red-800/70 bg-red-950/40 p-4">
              <div className="flex items-center gap-2 font-bold text-red-200">
                <AlertTriangle className="h-5 w-5" />
                <h2>Urgent Exercise Safety Warning</h2>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-red-100">
                Stop exercising immediately and seek medical care if you experience chest pain,
                dizziness, faintness, unusual shortness of breath, or sharp spinal/joint pain. Never
                exercise through pain.
              </p>
            </section>
          </div>
        </div>
      )}

      {/* SEARCH */}
      {view === "search" && (
        <div className="min-h-screen pb-16">
          <header className="flex items-center justify-between border-b border-zinc-900 bg-[#18181b] px-4 py-3">
            <button
              onClick={() => setView("home")}
              className="flex items-center gap-1 text-sm font-semibold text-[#E10600]"
            >
              <ChevronLeft className="h-4 w-4" /> Home
            </button>
            <h1 className="text-base font-bold text-white">Search Library</h1>
            <div className="w-12" />
          </header>
          <div className="space-y-4 p-4">
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search exercises, equipment, or foods..."
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm text-white"
            />
            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase text-zinc-400">Exercises</h2>
              {EXERCISE_LIBRARY.filter(
                (ex) =>
                  ex.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                  ex.equipment.toLowerCase().includes(searchQuery.toLowerCase())
              )
                .slice(0, 10)
                .map((ex) => (
                  <div
                    key={ex.id}
                    className="rounded-xl border border-zinc-800 bg-[#121214] p-3 text-xs"
                  >
                    <p className="font-bold text-white">{ex.name}</p>
                    <p className="text-zinc-400">
                      {ex.equipment.replace("_", " ")} • {ex.skillLevel} •{" "}
                      {ex.isLowImpact ? "Low impact" : "Moderate impact"}
                    </p>
                    <p className="mt-1 text-zinc-300">{ex.instructions}</p>
                  </div>
                ))}
            </div>
            <div className="space-y-2">
              <h2 className="text-xs font-bold uppercase text-zinc-400">Foods (Estimates)</h2>
              {FOOD_CATALOG.filter((f) =>
                f.name.toLowerCase().includes(searchQuery.toLowerCase())
              )
                .slice(0, 6)
                .map((food) => (
                  <div
                    key={food.id}
                    className="rounded-xl border border-zinc-800 bg-[#121214] p-3 text-xs"
                  >
                    <p className="font-bold text-white">{food.name}</p>
                    <p className="text-zinc-400">
                      {food.servingSize} • {food.regionTag.toUpperCase()} • ~{food.caloriesEst} kcal (
                      {food.sourceLabel})
                    </p>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS / ONBOARDING / RECOVERY */}
      {view === "settings" && (
        <OnboardingSettingsView
          isPro={isPro}
          onBackHome={() => setView("home")}
          onProfileUpdated={refreshUserAndData}
          onOpenPaywall={() => setPaywallState({ trigger: "early_upgrade" })}
          onLoggedOut={() => {
            setUser(null);
            setProgramme(null);
            setView("home");
          }}
        />
      )}

      {showShuffleModal && (
        <ShuffleModal
          initialEquipment={lastShuffleEq}
          initialLevel={lastShuffleLevel}
          onClose={() => setShowShuffleModal(false)}
          onGenerate={handleRunShuffle}
        />
      )}

      {playerState && (
        <WorkoutPlayerModal
          session={playerState.session}
          dayTitle={playerState.dayTitle}
          dayId={playerState.dayId}
          onClose={() => setPlayerState(null)}
          onLogged={async (summary) => {
            await loadProgrammeData();
            if (summary) {
              let showInterstitial = false;
              if (!isPro) {
                const adRes = await fetch("/api/payments", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action: "record_interstitial" }),
                }).catch(() => null);
                if (adRes?.ok) {
                  const adData = await adRes.json();
                  showInterstitial = Boolean(adData.shown);
                }
              }
              setPostWorkoutSummary({
                milestoneLabel: summary.milestoneLabel,
                rpe: summary.rpe,
                weekNumber: selectedWeekNum,
                showInterstitial,
              });
            }
          }}
        />
      )}

      {/* Post-Workout Celebration Modal (Slot 1 Ad, never mid-workout) */}
      {postWorkoutSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-800 bg-[#0d0d10] p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950/70 px-3 py-1 text-xs font-bold text-emerald-300">
                <Trophy className="h-3.5 w-3.5" /> Workout Complete!
              </span>
              <button
                onClick={() => setPostWorkoutSummary(null)}
                className="text-xs font-semibold text-zinc-400 hover:text-white"
              >
                Done
              </button>
            </div>
            <div>
              <h2 className="text-lg font-black">{postWorkoutSummary.milestoneLabel}</h2>
              <p className="text-xs text-zinc-400">
                Session logged • RPE {postWorkoutSummary.rpe}/10 • {streakCount}-Day Streak
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  const data = postWorkoutSummary;
                  setPostWorkoutSummary(null);
                  setShareCardData({
                    milestoneLabel: data.milestoneLabel,
                    prLabel: `RPE ${data.rpe}/10`,
                  });
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E10600] py-2.5 text-xs font-bold text-white"
              >
                <Share2 className="h-4 w-4" /> 9:16 Share Story Card
              </button>
              {postWorkoutSummary.weekNumber === 8 && (
                <button
                  onClick={() => {
                    setPostWorkoutSummary(null);
                    setShowReassessmentModal(true);
                  }}
                  className="rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white"
                >
                  Week 8 Reassessment
                </button>
              )}
            </div>
            {!isPro && (
              <div className="space-y-2">
                {postWorkoutSummary.showInterstitial && (
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Sponsored Post-Session Highlight (Max 1 / 24h)
                  </p>
                )}
                <AdSlot
                  placement="post_workout"
                  isPro={isPro}
                  onUpgradePro={() => {
                    setPostWorkoutSummary(null);
                    setPaywallState({ trigger: "early_upgrade" });
                  }}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Week 8 Reassessment -> Cycle 2 Modal */}
      {showReassessmentModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-zinc-800 bg-[#0d0d10] p-5 text-white">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-black text-emerald-300">
                <Trophy className="h-5 w-5" /> Week 8 Reassessment
              </h2>
              <button
                onClick={() => setShowReassessmentModal(false)}
                className="text-xs text-zinc-400"
              >
                Close
              </button>
            </div>
            <p className="text-xs text-zinc-300">
              Benchmark your plank hold PR and confirm you are pain-free before advancing to Cycle
              2 (Weeks 9–16).
            </p>
            <label className="block text-xs text-zinc-300">
              Week 8 Plank Hold PR (seconds)
              <input
                type="number"
                value={reassessmentPlankSec}
                onChange={(e) => setReassessmentPlankSec(e.target.value)}
                className="mt-1 w-full rounded-xl border border-zinc-700 bg-black px-3 py-2 text-sm text-white"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-zinc-200">
              <input
                type="checkbox"
                checked={reassessmentPainFree}
                onChange={(e) => setReassessmentPainFree(e.target.checked)}
                className="accent-emerald-500"
              />
              Confirm no sharp joint/spinal pain (Safety Gate `rules-v1.0.0`)
            </label>
            <button
              onClick={async () => {
                const sec = Number(reassessmentPlankSec) || 60;
                await fetch("/api/progress", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    type: "metric",
                    metricType: "plank_hold",
                    value: sec,
                    unit: "seconds",
                    exerciseName: "Week 8 Reassessment Plank PR",
                  }),
                });
                if (!reassessmentPainFree) {
                  setShowReassessmentModal(false);
                  setView("settings");
                  return;
                }
                if (!isPro) {
                  setShowReassessmentModal(false);
                  setPaywallState({ trigger: "cycle2_gate" });
                  return;
                }
                await fetch("/api/tracks", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ track: selectedTrack, cycleNumber: 2 }),
                });
                setSelectedWeekNum(1);
                setShowReassessmentModal(false);
                await refreshUserAndData();
                setShareCardData({
                  milestoneLabel: "Cycle 1 Graduated! Cycle 2 Unlocked",
                  prLabel: `${sec}s Plank PR`,
                });
              }}
              className="w-full rounded-xl bg-emerald-600 py-3 text-xs font-black text-white hover:bg-emerald-500"
            >
              {isPro ? "Save PR & Unlock Cycle 2 (Weeks 9–16)" : "Save PR & Unlock Cycle 2 (₹99/mo)"}
            </button>
          </div>
        </div>
      )}

      {paywallState && (
        <PaywallModal
          trigger={paywallState.trigger}
          lockedWeekNumber={paywallState.lockedWeekNumber}
          onClose={() => setPaywallState(null)}
          onUnlockedPro={refreshUserAndData}
          onRewardClaimed={async (rewardType) => {
            await refreshUserAndData();
            if (rewardType === "week5_preview") {
              setSelectedWeekNum(5);
            }
          }}
        />
      )}

      {/* Persistent 5-Tab Bottom Navigation Bar */}
      {view !== "detail" && view !== "shuffle" && (
        <nav
          aria-label="Primary Bottom Navigation"
          className="fixed bottom-0 left-0 right-0 z-30 mx-auto grid max-w-md grid-cols-5 border-t border-zinc-900 bg-[#09090b]/95 backdrop-blur"
        >
          {[
            { key: "home", label: "Today", icon: Home, active: view === "home" || view === "train" },
            { key: "community", label: "Community", icon: Users, active: view === "community" || view === "messages" },
            { key: "eat", label: "Nutrition", icon: Utensils, active: view === "eat" },
            { key: "selfies", label: "Progress", icon: TrendingUp, active: view === "selfies" },
            { key: "settings", label: "Profile", icon: User, active: view === "settings" },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.key}
                onClick={() => setView(tab.key as ViewName)}
                className={`flex flex-col items-center justify-center py-2 text-[10px] font-bold transition ${
                  tab.active ? "text-[#E10600]" : "text-zinc-400 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="mt-0.5">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {shareCardData && (
        <ShareCardModal
          displayName={user.displayName}
          streakCount={streakCount}
          milestoneLabel={shareCardData.milestoneLabel}
          prLabel={shareCardData.prLabel}
          onClose={() => setShareCardData(null)}
        />
      )}

      {profileMemberId && (
        <MemberProfileModal
          memberId={profileMemberId}
          onClose={() => setProfileMemberId(null)}
          onBlockedUser={loadProgrammeData}
          onOpenChat={(chatId) => {
            setProfileMemberId(null);
            setActiveChatId(chatId);
            setView("messages");
          }}
        />
      )}

      {showNotifications && (
        <NotificationsDrawer
          notifications={notifications}
          onClose={() => setShowNotifications(false)}
          onMarkAllRead={async () => {
            await fetch("/api/notifications", { method: "PATCH" });
            await loadNotifications();
          }}
          onTapNotification={async (notif) => {
            await fetch("/api/notifications", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: notif.id }),
            });
            await loadNotifications();
            setShowNotifications(false);
            if (notif.type === "selfie_private") {
              setView("selfies");
            } else {
              setHighlightPostId(notif.referenceId);
              setView("community");
            }
          }}
        />
      )}
    </div>
  );
}
