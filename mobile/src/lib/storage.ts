import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { MealSlot, MealTemplate } from "../data/nutrition";
import { TrainingTrackKey } from "../data/tracks";
import { filterMealsSafely } from "./nutrition-engine";
import { NotificationTriggerType } from "./notifications";
import { SafetyContext } from "./safety";

const STORAGE_KEY = "corepulse8_mobile_state_v2";
export const MAX_FREE_CHATS = 10;

export interface MobilePhoto {
  id: string;
  weekNumber: number;
  uri: string;
  caption: string;
  isBroadcasted: boolean;
  communityPostId: string | null;
  createdAt: string;
}

export interface MobileMetric {
  id: string;
  metricType: "plank_hold" | "weight" | "waist";
  value: number;
  unit: string;
  recordedAt: string;
}

export interface MobileLog {
  id: string;
  dayKey: string;
  title: string;
  status: "completed" | "modified" | "skipped";
  rpe: number;
  painReported: boolean;
  painLocation?: string;
  notes?: string;
  loggedAt: string;
}

export interface MobilePeer {
  id: string;
  displayName: string;
  bio: string;
  avatarColor: string;
  prText: string;
}

export interface MobileComment {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface MobileCommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  avatarColor: string;
  contentText: string;
  mediaUri: string | null;
  mediaType: "image" | "video" | "none";
  postSource: "direct" | "selfie_broadcast" | "pr_update";
  reactions: Record<string, string[]>; // emoji -> array of userIds
  comments: MobileComment[];
  createdAt: string;
}

export interface MobileDirectMessage {
  id: string;
  senderId: string;
  content: string;
  mediaUri: string | null;
  createdAt: string;
}

export interface MobileDirectChat {
  id: string;
  peerId: string;
  peerName: string;
  peerColor: string;
  messages: MobileDirectMessage[];
  createdAt: string;
}

export interface MobileNotification {
  id: string;
  type: NotificationTriggerType;
  title: string;
  body: string;
  referenceId: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface MobileAppState {
  userId: string;
  displayName: string;
  bio: string;
  isEnrolled: boolean;
  isPro: boolean;
  rewardedWeek5UnlockUntil: string | null;
  rewardedExtraChatSlots: number;
  healthSyncEnabled: boolean;
  futureMlConsent: boolean;
  selectedTrack: TrainingTrackKey;
  cycleNumber: number;
  dailyStepGoal: number;
  todaySteps: number;
  currentStreak: number;
  loggedProteinG: number;
  dailyProteinTargetG: number;
  blockedPeerIds: string[];
  ageBand: string;
  trainingExperience: "beginner" | "intermediate" | "advanced";
  genderPronouns: string;
  somatotypeOptional: string;
  hasPainOrInjury: boolean;
  painAreas: string[];
  lowImpactOnly: boolean;
  hasCardioOrMedFlags: boolean;
  pregnancyOrPostpartum: boolean;
  eatingDisorderHistory: boolean;
  clinicianCleared: boolean;
  availableEquipment: string[];
  dietaryPattern: string;
  allergies: string[];
  balancedNoCalorieMode: boolean;
  completedDayKeys: string[];
  favoriteDayKeys: string[];
  substitutions: Record<string, string>;
  selectedMeals: Record<MealSlot, MealTemplate>;
  waterMl: number;
  sleepHours: number;
  sorenessLevel: number;
  fatigueLevel: number;
  readinessScore: number;
  photos: MobilePhoto[];
  metrics: MobileMetric[];
  logs: MobileLog[];
  peers: MobilePeer[];
  communityPosts: MobileCommunityPost[];
  directChats: MobileDirectChat[];
  notifications: MobileNotification[];
  apiBaseUrl: string;
}

export function detectDefaultApiUrl(): string {
  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri && hostUri.includes(":")) {
    const hostIp = hostUri.split(":")[0];
    return `http://${hostIp}:3000`;
  }
  return "http://localhost:3000";
}

function getDefaultMeals(): Record<MealSlot, MealTemplate> {
  return {
    Breakfast: filterMealsSafely("Breakfast", {
      dietaryPattern: "omnivore",
      allergies: [],
      dislikedFoods: [],
      forceBalancedNoCalorie: false,
    })[0],
    Snack: filterMealsSafely("Snack", {
      dietaryPattern: "omnivore",
      allergies: [],
      dislikedFoods: [],
      forceBalancedNoCalorie: false,
    })[0],
    Lunch: filterMealsSafely("Lunch", {
      dietaryPattern: "omnivore",
      allergies: [],
      dislikedFoods: [],
      forceBalancedNoCalorie: false,
    })[0],
    Dinner: filterMealsSafely("Dinner", {
      dietaryPattern: "omnivore",
      allergies: [],
      dislikedFoods: [],
      forceBalancedNoCalorie: false,
    })[0],
  };
}

function createSeededPeers(): MobilePeer[] {
  const names = [
    ["Aarav Sharma", "#2563eb", "Forearm Plank Hold: 75s"],
    ["Priya Nair", "#059669", "Forearm Plank Hold: 90s"],
    ["Rohan Verma", "#d97706", "Side Plank Lifts: 60s"],
    ["Ananya Gupta", "#7c3aed", "Marching Planks: 60s"],
    ["Kabir Mehta", "#0891b2", "Hands Free Tucks: 45s"],
    ["Neha Kapoor", "#db2777", "90/90 Crunch: 45s"],
    ["Vikram Joshi", "#65a30d", "Flutter Kicks: 60s"],
    ["Sanya Rao", "#ea580c", "Standing Ab Twists: 45s"],
    ["Dev Patel", "#4f46e5", "Scissors: 60s"],
    ["Meera Iyer", "#0d9488", "Dead Bug: 45s"],
    ["Arjun Malhotra", "#be123c", "Hollow Body Hold: 30s"],
  ];
  return names.map(([name, color, pr], i) => ({
    id: `peer_${i + 1}`,
    displayName: name,
    bio: `Enrolled Week ${((i % 8) + 1)} athlete • consistent core & mobility routine.`,
    avatarColor: color,
    prText: pr,
  }));
}

export function createInitialState(): MobileAppState {
  const peers = createSeededPeers();
  const initialPosts: MobileCommunityPost[] = [
    {
      id: "post_seed_1",
      authorId: peers[0].id,
      authorName: peers[0].displayName,
      avatarColor: peers[0].avatarColor,
      contentText:
        "Wrapped Week 1 Day 2! Bent Knee Windshield Wipers felt controlled today.",
      mediaUri: null,
      mediaType: "none",
      postSource: "direct",
      reactions: { "🔥": [peers[1].id], "💪": [peers[2].id] },
      comments: [
        {
          id: "c_seed_1",
          authorId: peers[1].id,
          authorName: peers[1].displayName,
          text: "Way to keep control on the eccentric!",
          createdAt: new Date(Date.now() - 3600_000).toISOString(),
        },
      ],
      createdAt: new Date(Date.now() - 7200_000).toISOString(),
    },
    {
      id: "post_seed_2",
      authorId: peers[1].id,
      authorName: peers[1].displayName,
      avatarColor: peers[1].avatarColor,
      contentText:
        "Reminder: Days 3 and 7 are intentional rest days. Let your core recover!",
      mediaUri: null,
      mediaType: "none",
      postSource: "direct",
      reactions: { "👏": [peers[0].id] },
      comments: [],
      createdAt: new Date(Date.now() - 10800_000).toISOString(),
    },
  ];

  return {
    userId: "me_local",
    displayName: "Athlete",
    bio: "Building core consistency week by week.",
    isEnrolled: true,
    isPro: false,
    rewardedWeek5UnlockUntil: null,
    rewardedExtraChatSlots: 0,
    healthSyncEnabled: false,
    futureMlConsent: false,
    selectedTrack: "core_finisher",
    cycleNumber: 1,
    dailyStepGoal: 8000,
    todaySteps: 0,
    currentStreak: 0,
    loggedProteinG: 0,
    dailyProteinTargetG: 90,
    blockedPeerIds: [],
    ageBand: "25-34",
    trainingExperience: "beginner",
    genderPronouns: "prefer_not_to_say",
    somatotypeOptional: "",
    hasPainOrInjury: false,
    painAreas: [],
    lowImpactOnly: false,
    hasCardioOrMedFlags: false,
    pregnancyOrPostpartum: false,
    eatingDisorderHistory: false,
    clinicianCleared: true,
    availableEquipment: ["bodyweight", "tennis_ball"],
    dietaryPattern: "omnivore",
    allergies: [],
    balancedNoCalorieMode: false,
    completedDayKeys: [],
    favoriteDayKeys: [],
    substitutions: {},
    selectedMeals: getDefaultMeals(),
    waterMl: 0,
    sleepHours: 7.5,
    sorenessLevel: 2,
    fatigueLevel: 2,
    readinessScore: 4,
    photos: [],
    metrics: [],
    logs: [],
    peers,
    communityPosts: initialPosts,
    directChats: [],
    notifications: [],
    apiBaseUrl: detectDefaultApiUrl(),
  };
}

export function toSafetyContext(state: MobileAppState): SafetyContext {
  return {
    ageBand: state.ageBand,
    isUnder18: state.ageBand === "under_18",
    hasPainOrInjury: state.hasPainOrInjury,
    painAreas: state.painAreas,
    movementsToAvoid: state.lowImpactOnly ? ["high_impact"] : [],
    hasCardioOrMedFlags: state.hasCardioOrMedFlags,
    pregnancyOrPostpartum: state.pregnancyOrPostpartum,
    eatingDisorderHistory: state.eatingDisorderHistory,
    clinicianCleared: state.clinicianCleared,
    lowImpactOnly: state.lowImpactOnly,
    availableEquipment: state.availableEquipment,
    trainingExperience: state.trainingExperience,
    readinessScore: state.readinessScore,
    fatigueLevel: state.fatigueLevel,
    sorenessLevel: state.sorenessLevel,
  };
}

export async function loadMobileState(): Promise<MobileAppState> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    return { ...createInitialState(), ...parsed };
  } catch {
    return createInitialState();
  }
}

export async function saveMobileState(state: MobileAppState): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write error gracefully
  }
}
