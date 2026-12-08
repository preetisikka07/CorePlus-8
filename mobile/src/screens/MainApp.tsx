import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { EXERCISE_LIBRARY, EXERCISE_MAP } from "../data/exercises";
import { FOOD_CATALOG, MealSlot } from "../data/nutrition";
import {
  ProgrammeDaySeed,
  ProgrammeExerciseSeed,
  computeSessionTotalSeconds,
} from "../data/programme";
import { TRAINING_TRACKS, buildTrackProgramme } from "../data/tracks";
import {
  apiRequest,
  cacheWeekOfflineManifest,
  registerExpoPushTokenWithBackend,
  saveBearerToken,
} from "../lib/api-client";
import { renderMotivationalNotification } from "../lib/notifications";
import {
  buildGroceryList,
  filterMealsSafely,
  suggestProteinBoosters,
} from "../lib/nutrition-engine";
import {
  ShuffleRecommendationResult,
  generateAdaptiveShuffleWorkout,
} from "../lib/recommender";
import { evaluateProgrammeEligibility } from "../lib/safety";
import {
  MAX_FREE_CHATS,
  MobileAppState,
  MobileCommunityPost,
  MobileNotification,
  MobilePhoto,
  createInitialState,
  loadMobileState,
  saveMobileState,
  toSafetyContext,
} from "../lib/storage";
import { AdSlot } from "../components/AdSlot";
import { MobilePaywallTrigger, PaywallModal } from "../components/PaywallModal";
import { ShuffleModal } from "../components/ShuffleModal";
import { WorkoutPlayerModal } from "../components/WorkoutPlayerModal";

type ScreenName =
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

const EMOJIS = ["🔥", "💪", "👏", "❤️"] as const;

function fmtSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function MainApp() {
  const [state, setState] = useState<MobileAppState>(createInitialState);
  const [hydrated, setHydrated] = useState(false);
  const [screen, setScreen] = useState<ScreenName>("home");
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [selectedDayNum, setSelectedDayNum] = useState(1);
  const [expandedExIdx, setExpandedExIdx] = useState<number | null>(null);

  // Shuffle modal & results
  const [showShuffleModal, setShowShuffleModal] = useState(false);
  const [lastShuffleEq, setLastShuffleEq] = useState<string[]>(["bodyweight"]);
  const [lastShuffleLevel, setLastShuffleLevel] = useState<1 | 2 | 3>(1);
  const [shuffleResult, setShuffleResult] = useState<ShuffleRecommendationResult | null>(null);

  // Paywall & post-workout celebration state
  const [paywallState, setPaywallState] = useState<{
    trigger: MobilePaywallTrigger;
    lockedWeekNumber?: number;
  } | null>(null);
  const [postWorkoutSummary, setPostWorkoutSummary] = useState<{
    title: string;
    rpe: number;
  } | null>(null);

  // Player modal
  const [playerExercises, setPlayerExercises] = useState<ProgrammeExerciseSeed[]>([]);
  const [playerTitle, setPlayerTitle] = useState("");
  const [playerDayKey, setPlayerDayKey] = useState<string | null>(null);
  const [playerVisible, setPlayerVisible] = useState(false);

  // Eat screen
  const [activeMealSlot, setActiveMealSlot] = useState<MealSlot>("Breakfast");
  const [showGrocery, setShowGrocery] = useState(false);

  // Selfies & Progress
  const [selfieWeek, setSelfieWeek] = useState(1);
  const [selfieBroadcastOptIn, setSelfieBroadcastOptIn] = useState(false);
  const [selfieCaption, setSelfieCaption] = useState("");
  const [metricValue, setMetricValue] = useState("");
  const [metricType, setMetricType] = useState<"plank_hold" | "weight" | "waist">("plank_hold");

  // Community, Member Profile, DMs, Notifications
  const [postDraft, setPostDraft] = useState("");
  const [postMediaUri, setPostMediaUri] = useState<string | null>(null);
  const [postMediaType, setPostMediaType] = useState<"none" | "image" | "video">("none");
  const [postIsBodyPic, setPostIsBodyPic] = useState(false);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [profilePeerId, setProfilePeerId] = useState<string | null>(null);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [dmDraft, setDmDraft] = useState("");
  const [dmMediaUri, setDmMediaUri] = useState<string | null>(null);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [highlightPostId, setHighlightPostId] = useState<string | null>(null);

  // Search & Settings
  const [searchQuery, setSearchQuery] = useState("");
  const [allergyInput, setAllergyInput] = useState("");
  const [backendStatus, setBackendStatus] = useState<string | null>(null);

  useEffect(() => {
    loadMobileState().then((loaded) => {
      setState(loaded);
      setAllergyInput(loaded.allergies.join(", "));
      setHydrated(true);
    });
  }, []);

  function updateState(updater: (prev: MobileAppState) => MobileAppState) {
    setState((prev) => {
      const next = updater(prev);
      saveMobileState(next);
      return next;
    });
  }

  function pushLocalNotification(
    prev: MobileAppState,
    type: MobileNotification["type"],
    vars: { user_name?: string; exercise_name?: string; pr_value?: string },
    referenceId: string | null
  ): MobileNotification[] {
    const rendered = renderMotivationalNotification(type, vars);
    const notif: MobileNotification = {
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      title: rendered.title,
      body: rendered.body,
      referenceId,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    return [notif, ...prev.notifications];
  }

  const safetyCtx = useMemo(() => toSafetyContext(state), [state]);
  const eligibility = useMemo(() => evaluateProgrammeEligibility(safetyCtx), [safetyCtx]);

  const activeProgramme = useMemo(
    () => buildTrackProgramme(state.selectedTrack, state.cycleNumber),
    [state.selectedTrack, state.cycleNumber]
  );

  const activeWeekObj = useMemo(
    () => activeProgramme.find((w) => w.weekNumber === selectedWeek) ?? activeProgramme[0],
    [activeProgramme, selectedWeek]
  );

  const activeDayObj = useMemo(
    () => activeWeekObj.days.find((d) => d.dayNumber === selectedDayNum) ?? activeWeekObj.days[0],
    [activeWeekObj, selectedDayNum]
  );

  const activeDayKey = `W${selectedWeek}D${selectedDayNum}`;

  useEffect(() => {
    if (!hydrated) return;
    const ids = activeWeekObj.days.flatMap((d) =>
      d.exercises.map((e) => e.exerciseId).filter((x): x is string => Boolean(x))
    );
    cacheWeekOfflineManifest(selectedWeek, ids);
  }, [hydrated, selectedWeek, activeWeekObj]);

  const resolvedExercises: ProgrammeExerciseSeed[] = useMemo(() => {
    return activeDayObj.exercises.map((item, idx) => {
      if (item.isRestInterval) return item;
      const subId = state.substitutions[`${activeDayKey}:${idx}`];
      if (!subId) return item;
      const subSpec = EXERCISE_MAP.get(subId);
      if (!subSpec) return item;
      return {
        ...item,
        exerciseId: subSpec.id,
        exerciseName: subSpec.name,
        verificationStatus: "generated_progression",
      };
    });
  }, [activeDayObj, activeDayKey, state.substitutions]);

  const todaysNext = useMemo(() => {
    for (const w of activeProgramme) {
      for (const d of w.days) {
        const key = `W${w.weekNumber}D${d.dayNumber}`;
        if (!d.isRestDay && !state.completedDayKeys.includes(key)) {
          return { week: w.weekNumber, day: d };
        }
      }
    }
    return { week: 1, day: activeProgramme[0].days[0] };
  }, [activeProgramme, state.completedDayKeys]);

  const totalTrainingDays = 40;
  const adherencePct = Math.round((state.completedDayKeys.length / totalTrainingDays) * 100);
  const unreadNotifCount = state.notifications.filter((n) => !n.isRead).length;

  function openDayDetail(weekNum: number, day: ProgrammeDaySeed) {
    setSelectedWeek(weekNum);
    setSelectedDayNum(day.dayNumber);
    setExpandedExIdx(null);
    setScreen("detail");
  }

  function handleRunShuffle(equipment: string[], level: 1 | 2 | 3) {
    setLastShuffleEq(equipment);
    setLastShuffleLevel(level);
    const res = generateAdaptiveShuffleWorkout({
      safetyContext: { ...safetyCtx, availableEquipment: equipment },
      goals: ["core_strength"],
      preferredDurationMin: 10,
      recentExerciseIds: [],
      targetLevelOverride: level,
    });
    setShuffleResult(res);
    setShowShuffleModal(false);
    setScreen("shuffle");
  }

  function startWorkout(exercises: ProgrammeExerciseSeed[], title: string, dayKey: string | null) {
    if (!eligibility.allowed) {
      Alert.alert(eligibility.headline, eligibility.guidance);
      setScreen("settings");
      return;
    }
    setPlayerExercises(exercises);
    setPlayerTitle(title);
    setPlayerDayKey(dayKey);
    setPlayerVisible(true);
  }

  function handleShuffleMeal() {
    const forceBalanced =
      state.balancedNoCalorieMode || eligibility.forceBalancedNutritionNoCalories;
    const candidates = filterMealsSafely(activeMealSlot, {
      dietaryPattern: state.dietaryPattern,
      allergies: state.allergies,
      dislikedFoods: [],
      forceBalancedNoCalorie: forceBalanced,
    });
    if (candidates.length === 0) {
      Alert.alert(
        "No matching template",
        "No preset meal matches all your dietary and allergen exclusions for this slot."
      );
      return;
    }
    const current = state.selectedMeals[activeMealSlot];
    const idx = candidates.findIndex((c) => c.id === current?.id);
    const next = candidates[(idx + 1) % candidates.length];
    updateState((prev) => ({
      ...prev,
      selectedMeals: { ...prev.selectedMeals, [activeMealSlot]: next },
    }));
  }

  async function pickCommunityMedia(kind: "image" | "video") {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", "Allow media library access to attach photos/videos.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: kind === "image" ? ["images"] : ["videos"],
      quality: 0.7,
      videoMaxDuration: 60,
    });
    if (res.canceled || !res.assets[0]) return;
    setPostMediaUri(res.assets[0].uri);
    setPostMediaType(kind);
  }

  function handlePublishCommunityPost() {
    if (!postDraft.trim() && !postMediaUri) {
      Alert.alert("Empty post", "Write a caption or attach a photo/video.");
      return;
    }
    const postId = `post_${Date.now()}`;
    const newPost: MobileCommunityPost = {
      id: postId,
      authorId: state.userId,
      authorName: state.displayName,
      avatarColor: "#E10600",
      contentText: postDraft.trim(),
      mediaUri: postMediaUri,
      mediaType: postMediaType,
      postSource: "direct",
      reactions: {},
      comments: [],
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      communityPosts: [newPost, ...prev.communityPosts],
      notifications:
        postMediaType === "image" && postIsBodyPic
          ? pushLocalNotification(
              prev,
              "body_pic",
              { user_name: prev.displayName },
              postId
            )
          : prev.notifications,
    }));
    setPostDraft("");
    setPostMediaUri(null);
    setPostMediaType("none");
    setPostIsBodyPic(false);
  }

  function handleToggleReaction(postId: string, emoji: string) {
    updateState((prev) => ({
      ...prev,
      communityPosts: prev.communityPosts.map((post) => {
        if (post.id !== postId) return post;
        const nextReactions: Record<string, string[]> = {};
        let hadSame = false;
        for (const [k, users] of Object.entries(post.reactions)) {
          const filtered = users.filter((u) => u !== prev.userId);
          if (k === emoji && users.includes(prev.userId)) {
            hadSame = true;
          }
          if (filtered.length > 0) nextReactions[k] = filtered;
        }
        if (!hadSame) {
          nextReactions[emoji] = [...(nextReactions[emoji] ?? []), prev.userId];
        }
        return { ...post, reactions: nextReactions };
      }),
    }));
  }

  function handleAddComment(postId: string) {
    const text = (commentDrafts[postId] ?? "").trim();
    if (!text) return;
    updateState((prev) => ({
      ...prev,
      communityPosts: prev.communityPosts.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                {
                  id: `c_${Date.now()}`,
                  authorId: prev.userId,
                  authorName: prev.displayName,
                  text,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : p
      ),
    }));
    setCommentDrafts((prev) => ({ ...prev, [postId]: "" }));
  }

  async function handleAddSelfiePhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", "Allow photo library access to save check-in selfies.");
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (res.canceled || !res.assets[0]) return;
    const uri = res.assets[0].uri;
    const selfieId = `selfie_${Date.now()}`;
    const caption = selfieCaption.trim() || `Week ${selfieWeek} check-in`;

    updateState((prev) => {
      const shouldBroadcast = selfieBroadcastOptIn && prev.isEnrolled;
      const postId = shouldBroadcast ? `post_selfie_${Date.now()}` : null;
      const newPhoto: MobilePhoto = {
        id: selfieId,
        weekNumber: selfieWeek,
        uri,
        caption,
        isBroadcasted: shouldBroadcast,
        communityPostId: postId,
        createdAt: new Date().toISOString(),
      };
      const addedPosts: MobileCommunityPost[] =
        shouldBroadcast && postId
          ? [
              {
                id: postId,
                authorId: prev.userId,
                authorName: prev.displayName,
                avatarColor: "#E10600",
                contentText: caption,
                mediaUri: uri,
                mediaType: "image",
                postSource: "selfie_broadcast",
                reactions: {},
                comments: [],
                createdAt: new Date().toISOString(),
              },
              ...prev.communityPosts,
            ]
          : prev.communityPosts;

      const nextNotifications = shouldBroadcast
        ? pushLocalNotification(prev, "selfie_broadcast", { user_name: prev.displayName }, postId)
        : pushLocalNotification(prev, "selfie_private", { user_name: prev.displayName }, selfieId);

      return {
        ...prev,
        photos: [newPhoto, ...prev.photos],
        communityPosts: addedPosts,
        notifications: nextNotifications,
      };
    });
    setSelfieCaption("");
    Alert.alert(
      selfieBroadcastOptIn ? "Broadcasted to Community" : "Saved Privately",
      selfieBroadcastOptIn
        ? "Your selfie was shared in Community and the squad was notified!"
        : "Selfie saved safely to your private vault only."
    );
  }

  function handleToggleSelfieBroadcast(photo: MobilePhoto) {
    const nextBroadcast = !photo.isBroadcasted;
    if (nextBroadcast && !state.isEnrolled) {
      Alert.alert("Enrolled Users Only", "Enable enrollment in Settings to broadcast to Community.");
      return;
    }
    updateState((prev) => {
      if (nextBroadcast) {
        const postId = `post_selfie_${Date.now()}`;
        const post: MobileCommunityPost = {
          id: postId,
          authorId: prev.userId,
          authorName: prev.displayName,
          avatarColor: "#E10600",
          contentText: photo.caption || `Week ${photo.weekNumber} check-in`,
          mediaUri: photo.uri,
          mediaType: "image",
          postSource: "selfie_broadcast",
          reactions: {},
          comments: [],
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          photos: prev.photos.map((p) =>
            p.id === photo.id ? { ...p, isBroadcasted: true, communityPostId: postId } : p
          ),
          communityPosts: [post, ...prev.communityPosts],
          notifications: pushLocalNotification(
            prev,
            "selfie_broadcast",
            { user_name: prev.displayName },
            postId
          ),
        };
      }
      return {
        ...prev,
        photos: prev.photos.map((p) =>
          p.id === photo.id ? { ...p, isBroadcasted: false, communityPostId: null } : p
        ),
        communityPosts: photo.communityPostId
          ? prev.communityPosts.filter((cp) => cp.id !== photo.communityPostId)
          : prev.communityPosts,
      };
    });
  }

  function handleStartOrOpenDm(peerId: string, peerName: string, peerColor: string) {
    const existing = state.directChats.find((c) => c.peerId === peerId);
    if (existing) {
      setProfilePeerId(null);
      setActiveChatId(existing.id);
      setScreen("messages");
      return;
    }
    const effectiveMaxChats = MAX_FREE_CHATS + (state.rewardedExtraChatSlots ?? 0);
    if (!state.isPro && state.directChats.length >= effectiveMaxChats) {
      setPaywallState({ trigger: "dm_limit" });
      return;
    }
    const newChatId = `chat_${Date.now()}`;
    updateState((prev) => ({
      ...prev,
      directChats: [
        {
          id: newChatId,
          peerId,
          peerName,
          peerColor,
          messages: [],
          createdAt: new Date().toISOString(),
        },
        ...prev.directChats,
      ],
    }));
    setProfilePeerId(null);
    setActiveChatId(newChatId);
    setScreen("messages");
  }

  function handleSendDm() {
    if (!activeChatId || (!dmDraft.trim() && !dmMediaUri)) return;
    updateState((prev) => ({
      ...prev,
      directChats: prev.directChats.map((c) =>
        c.id === activeChatId
          ? {
              ...c,
              messages: [
                ...c.messages,
                {
                  id: `msg_${Date.now()}`,
                  senderId: prev.userId,
                  content: dmDraft.trim(),
                  mediaUri: dmMediaUri,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : c
      ),
    }));
    setDmDraft("");
    setDmMediaUri(null);
  }

  async function testBackendPing() {
    setBackendStatus("Connecting & authenticating with backend...");
    const authRes = await apiRequest<{ token?: string; user?: { displayName: string } }>(
      state.apiBaseUrl,
      "/api/auth",
      { method: "POST", body: { action: "demo" } }
    );
    if (authRes.ok && authRes.data?.token) {
      await saveBearerToken(authRes.data.token);
      await registerExpoPushTokenWithBackend(state.apiBaseUrl);
      const feedRes = await apiRequest<{ posts?: { id: string }[] }>(
        state.apiBaseUrl,
        "/api/community"
      );
      setBackendStatus(
        `Synced live as ${authRes.data.user?.displayName ?? "Demo"} (${feedRes.data?.posts?.length ?? 0} community posts reachable).`
      );
      return;
    }
    setBackendStatus(
      `Offline standalone mode (Next.js API not reachable at ${state.apiBaseUrl}). All Expo Go features still work locally.`
    );
  }

  if (!hydrated) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#e4e4e7", fontWeight: "700" }}>Loading CorePulse 8...</Text>
        </View>
      </SafeAreaView>
    );
  }

  const forceBalanced =
    state.balancedNoCalorieMode || eligibility.forceBalancedNutritionNoCalories;
  const currentMeal = state.selectedMeals[activeMealSlot];
  const groceryList = buildGroceryList(Object.values(state.selectedMeals).filter(Boolean));
  const weekPhotos = state.photos.filter((p) => p.weekNumber === selfieWeek);

  const viewedPeer = profilePeerId
    ? state.peers.find((p) => p.id === profilePeerId) ??
      (profilePeerId === state.userId
        ? {
            id: state.userId,
            displayName: state.displayName,
            bio: state.bio,
            avatarColor: "#E10600",
            prText: "Active enrolled member",
          }
        : null)
    : null;
  const activeChat = activeChatId
    ? state.directChats.find((c) => c.id === activeChatId) ?? null
    : null;
  const isPro = Boolean(state.isPro);
  const hasWeek5Preview = Boolean(
    state.rewardedWeek5UnlockUntil &&
      new Date(state.rewardedWeek5UnlockUntil).getTime() > Date.now()
  );

  function isWeekLocked(weekNum: number): boolean {
    if (state.cycleNumber > 1) return !isPro;
    if (weekNum <= 4) return false;
    if (isPro) return false;
    if (weekNum === 5 && hasWeek5Preview) return false;
    return true;
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      {/* HOME SCREEN */}
      {screen === "home" && (
        <View style={{ flex: 1 }}>
          <View style={styles.topBar}>
            <TouchableOpacity onPress={() => setScreen("search")} style={styles.iconBtn}>
              <MaterialCommunityIcons name="magnify" size={26} color="#a1a1aa" />
            </TouchableOpacity>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text style={styles.logoText}>
                CP<Text style={{ color: "#E10600" }}>8</Text>
              </Text>
              {isPro ? (
                <View style={{ backgroundColor: "rgba(6,78,59,0.6)", borderColor: "#047857", borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text style={{ color: "#6ee7b7", fontSize: 10, fontWeight: "800" }}>PRO</Text>
                </View>
              ) : (
                <TouchableOpacity
                  onPress={() => setPaywallState({ trigger: "early_upgrade" })}
                  style={{ backgroundColor: "rgba(127,29,29,0.45)", borderColor: "rgba(225,6,0,0.6)", borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 }}
                >
                  <Text style={{ color: "#fecaca", fontSize: 10, fontWeight: "800" }}>
                    Ad-Free ₹99/mo
                  </Text>
                </TouchableOpacity>
              )}
            </View>
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <TouchableOpacity onPress={() => setShowNotifModal(true)} style={styles.iconBtn}>
                <MaterialCommunityIcons name="bell-outline" size={24} color="#a1a1aa" />
                {unreadNotifCount > 0 && (
                  <View style={styles.notifBadge}>
                    <Text style={styles.notifBadgeText}>{unreadNotifCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setScreen("settings")} style={styles.iconBtn}>
                <MaterialCommunityIcons name="cog" size={26} color="#a1a1aa" />
              </TouchableOpacity>
            </View>
          </View>

          {!eligibility.allowed && (
            <TouchableOpacity
              onPress={() => setScreen("settings")}
              style={styles.safetyBanner}
            >
              <Text style={styles.safetyBannerTitle}>{eligibility.headline}</Text>
              <Text style={styles.safetyBannerSub}>{eligibility.guidance}</Text>
            </TouchableOpacity>
          )}

          <View style={styles.heroCard}>
            <MaterialCommunityIcons name="arm-flex" size={54} color="#E10600" />
            <Text style={styles.heroTitle}>
              Week {todaysNext.week} • {todaysNext.day.dayName}
            </Text>
            <Text style={styles.heroSub}>
              {todaysNext.day.title} ({fmtSec(computeSessionTotalSeconds(todaysNext.day.exercises))})
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => openDayDetail(todaysNext.week, todaysNext.day)}
            style={styles.todaysCta}
          >
            <Text style={styles.todaysCtaText}>Today&apos;s Workout</Text>
          </TouchableOpacity>

          {/* Streak, Steps & Track Strip */}
          <View style={{ backgroundColor: "#09090b", paddingHorizontal: 12, paddingVertical: 8, gap: 6, borderBottomWidth: 1, borderBottomColor: "#18181b" }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: "#fcd34d", fontSize: 12, fontWeight: "800" }}>
                🔥 {state.currentStreak}-Day Streak (Rest Protected)
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ color: "#d4d4d8", fontSize: 11 }}>
                  Steps: {state.todaySteps}/{state.dailyStepGoal}
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    updateState((p) => ({ ...p, todaySteps: p.todaySteps + 1000 }))
                  }
                  style={{ backgroundColor: "#27272a", borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}
                >
                  <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>+1k</Text>
                </TouchableOpacity>
              </View>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              {TRAINING_TRACKS.map((tr) => {
                const active = state.selectedTrack === tr.key;
                return (
                  <TouchableOpacity
                    key={tr.key}
                    onPress={() => updateState((p) => ({ ...p, selectedTrack: tr.key }))}
                    style={[
                      styles.pillOutline,
                      { paddingVertical: 4, paddingHorizontal: 10, borderRadius: 999 },
                      active && { borderColor: "#E10600", backgroundColor: "rgba(225,6,0,0.2)" },
                    ]}
                  >
                    <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>
                      {tr.title.split(" (")[0]}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* 6-Tile Grid: Learn replaced with Community */}
          <View style={styles.grid}>
            {[
              { key: "eat", label: "Eat", icon: "silverware-fork-knife" as const, go: () => setScreen("eat") },
              { key: "train", label: "Train", icon: "pencil" as const, go: () => setScreen("train") },
              {
                key: "community",
                label: "Community",
                icon: "account-group" as const,
                go: () => {
                  setHighlightPostId(null);
                  setScreen("community");
                },
              },
              { key: "shuffle", label: "Shuffle", icon: "shuffle-variant" as const, go: () => setShowShuffleModal(true) },
              { key: "favorites", label: "Favorites", icon: "star" as const, go: () => setScreen("favorites") },
              { key: "selfies", label: "Selfies", icon: "account" as const, go: () => setScreen("selfies") },
            ].map((tile) => (
              <TouchableOpacity key={tile.key} onPress={tile.go} style={styles.gridTile}>
                <View style={styles.gridIconBox}>
                  <MaterialCommunityIcons name={tile.icon} size={26} color="#ffffff" />
                </View>
                <Text style={styles.gridLabel}>{tile.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity onPress={() => setScreen("safety")} style={styles.footerBar}>
            <Text style={styles.footerText}>Safety & Training Guide • Enrolled: {state.isEnrolled ? "Active" : "Paused"}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* COMMUNITY SCREEN (Enrolled Only) */}
      {screen === "community" && (
        <View style={{ flex: 1 }}>
          <View style={styles.navHeader}>
            <TouchableOpacity onPress={() => setScreen("home")} style={styles.backBtn}>
              <MaterialCommunityIcons name="chevron-left" size={20} color="#E10600" />
              <Text style={styles.backText}>Home</Text>
            </TouchableOpacity>
            <Text style={styles.navTitle}>Community</Text>
            <TouchableOpacity
              onPress={() => {
                setActiveChatId(null);
                setScreen("messages");
              }}
              style={styles.dmPill}
            >
              <MaterialCommunityIcons name="message-text" size={16} color="#E10600" />
              <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "700" }}>DMs</Text>
            </TouchableOpacity>
          </View>

          {!state.isEnrolled ? (
            <View style={styles.safetyBanner}>
              <Text style={styles.safetyBannerTitle}>Enrolled Members Only</Text>
              <Text style={styles.safetyBannerSub}>
                Only enrolled users can view Community posts, visit member profiles, or send DMs.
              </Text>
              <TouchableOpacity
                onPress={() => setScreen("settings")}
                style={[styles.redSmallBtn, { marginTop: 10, alignSelf: "flex-start" }]}
              >
                <Text style={{ color: "#fff", fontWeight: "700" }}>Open Enrollment Settings</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScrollView style={{ flex: 1, padding: 14 }} contentContainerStyle={{ gap: 14, paddingBottom: 40 }}>
              {/* Post Composer */}
              <View style={styles.infoCard}>
                <Text style={styles.infoCardTitle}>Unlimited Enrolled Feed</Text>
                <TextInput
                  value={postDraft}
                  onChangeText={setPostDraft}
                  multiline
                  placeholder="Share a workout win, question, or PR..."
                  placeholderTextColor="#71717a"
                  style={[styles.input, { marginTop: 8, minHeight: 60 }]}
                />
                {postMediaUri && (
                  <View style={{ marginTop: 8 }}>
                    {postMediaType === "image" ? (
                      <Image source={{ uri: postMediaUri }} style={{ width: "100%", height: 150, borderRadius: 8 }} />
                    ) : (
                      <Text style={styles.mutedSmall}>Video attached ({postMediaUri.slice(-24)})</Text>
                    )}
                    {postMediaType === "image" && (
                      <View style={styles.switchRow}>
                        <Text style={styles.mutedSmall}>Tag as Body/Progress Pic (notifies peers)</Text>
                        <Switch value={postIsBodyPic} onValueChange={setPostIsBodyPic} />
                      </View>
                    )}
                  </View>
                )}
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 10 }}>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <TouchableOpacity onPress={() => pickCommunityMedia("image")} style={styles.pillOutline}>
                      <Text style={styles.pillOutlineText}>Photo</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => pickCommunityMedia("video")} style={styles.pillOutline}>
                      <Text style={styles.pillOutlineText}>Video</Text>
                    </TouchableOpacity>
                  </View>
                  <TouchableOpacity onPress={handlePublishCommunityPost} style={styles.redSmallBtn}>
                    <Text style={{ color: "#fff", fontWeight: "800" }}>Post</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Quick Member Directory Strip */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {state.peers.map((peer) => (
                  <TouchableOpacity
                    key={peer.id}
                    onPress={() => setProfilePeerId(peer.id)}
                    style={styles.peerChip}
                  >
                    <View style={[styles.avatarCircle, { backgroundColor: peer.avatarColor }]}>
                      <Text style={styles.avatarInitial}>{peer.displayName[0]}</Text>
                    </View>
                    <Text style={{ color: "#e4e4e7", fontSize: 11, fontWeight: "700" }}>
                      {peer.displayName.split(" ")[0]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {/* Posts */}
              {state.communityPosts.map((post, idx) => (
                <React.Fragment key={post.id}>
                <View
                  style={[
                    styles.infoCard,
                    highlightPostId === post.id && { borderColor: "#E10600", borderWidth: 2 },
                  ]}
                >
                  <TouchableOpacity
                    onPress={() => setProfilePeerId(post.authorId)}
                    style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
                  >
                    <View style={[styles.avatarCircle, { backgroundColor: post.avatarColor }]}>
                      <Text style={styles.avatarInitial}>{post.authorName[0]}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: "#ffffff", fontWeight: "800", fontSize: 14 }}>
                        {post.authorName}
                      </Text>
                      <Text style={styles.mutedSmall}>
                        {new Date(post.createdAt).toLocaleString()}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  {!!post.contentText && (
                    <Text style={{ color: "#f4f4f5", fontSize: 14, marginTop: 10, lineHeight: 20 }}>
                      {post.contentText}
                    </Text>
                  )}

                  {post.mediaUri && post.mediaType === "image" && (
                    <Image
                      source={{ uri: post.mediaUri }}
                      style={{ width: "100%", height: 190, borderRadius: 10, marginTop: 10 }}
                    />
                  )}
                  {post.mediaUri && post.mediaType === "video" && (
                    <Text style={[styles.mutedSmall, { marginTop: 8 }]}>
                      🎬 Video clip attached
                    </Text>
                  )}

                  {/* Reactions */}
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
                    {EMOJIS.map((emoji) => {
                      const users = post.reactions[emoji] ?? [];
                      const active = users.includes(state.userId);
                      return (
                        <TouchableOpacity
                          key={emoji}
                          onPress={() => handleToggleReaction(post.id, emoji)}
                          style={[
                            styles.reactionPill,
                            active && { borderColor: "#E10600", backgroundColor: "rgba(225,6,0,0.2)" },
                          ]}
                        >
                          <Text style={{ color: "#ffffff", fontSize: 12 }}>
                            {emoji} {users.length > 0 ? users.length : ""}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Comments */}
                  <View style={{ marginTop: 10, borderTopWidth: 1, borderTopColor: "#27272a", paddingTop: 8, gap: 6 }}>
                    {post.comments.map((c) => (
                      <Text key={c.id} style={{ color: "#d4d4d8", fontSize: 12 }}>
                        <Text style={{ fontWeight: "800", color: "#fff" }}>{c.authorName}: </Text>
                        {c.text}
                      </Text>
                    ))}
                    <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
                      <TextInput
                        value={commentDrafts[post.id] ?? ""}
                        onChangeText={(txt) =>
                          setCommentDrafts((prev) => ({ ...prev, [post.id]: txt }))
                        }
                        placeholder="Write a reply..."
                        placeholderTextColor="#71717a"
                        style={[styles.input, { flex: 1, paddingVertical: 6 }]}
                      />
                      <TouchableOpacity onPress={() => handleAddComment(post.id)} style={styles.pillOutline}>
                        <Text style={styles.pillOutlineText}>Reply</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
                {!isPro && (idx + 1) % 6 === 0 && (
                  <AdSlot
                    placement="community_feed"
                    isPro={isPro}
                    onUpgradePro={() => setPaywallState({ trigger: "early_upgrade" })}
                  />
                )}
                </React.Fragment>
              ))}
            </ScrollView>
          )}
        </View>
      )}

      {/* DIRECT MESSAGES SCREEN */}
      {screen === "messages" && (
        <View style={{ flex: 1 }}>
          <View style={styles.navHeader}>
            <TouchableOpacity
              onPress={() => (activeChatId ? setActiveChatId(null) : setScreen("community"))}
              style={styles.backBtn}
            >
              <MaterialCommunityIcons name="chevron-left" size={20} color="#E10600" />
              <Text style={styles.backText}>{activeChatId ? "Inbox" : "Community"}</Text>
            </TouchableOpacity>
            <Text style={styles.navTitle}>{activeChat ? activeChat.peerName : "Direct Messages"}</Text>
            <Text style={{ color: "#a1a1aa", fontSize: 11, fontWeight: "700" }}>
              {state.directChats.length}/{MAX_FREE_CHATS} Free
            </Text>
          </View>

          {!activeChat ? (
            <ScrollView style={{ padding: 14 }} contentContainerStyle={{ gap: 10 }}>
              <View style={styles.infoCard}>
                <Text style={styles.infoCardTitle}>
                  Free 1-on-1 Chats: {state.directChats.length} / {MAX_FREE_CHATS} Used
                </Text>
                <Text style={styles.mutedSmall}>
                  Community posts and replies are always free and unlimited.
                </Text>
              </View>
              {state.directChats.length === 0 ? (
                <Text style={styles.mutedBody}>
                  Tap any member in Community to view their profile and start a chat.
                </Text>
              ) : (
                state.directChats.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => setActiveChatId(c.id)}
                    style={[styles.infoCard, { flexDirection: "row", alignItems: "center", gap: 12 }]}
                  >
                    <View style={[styles.avatarCircle, { backgroundColor: c.peerColor }]}>
                      <Text style={styles.avatarInitial}>{c.peerName[0]}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.infoCardTitle}>{c.peerName}</Text>
                      <Text style={styles.mutedSmall}>
                        {c.messages[c.messages.length - 1]?.content || "Tap to message"}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          ) : (
            <View style={{ flex: 1 }}>
              <ScrollView style={{ flex: 1, padding: 14 }} contentContainerStyle={{ gap: 8 }}>
                {activeChat.messages.map((m) => {
                  const mine = m.senderId === state.userId;
                  return (
                    <View
                      key={m.id}
                      style={[
                        styles.dmBubble,
                        mine ? styles.dmBubbleMine : styles.dmBubblePeer,
                      ]}
                    >
                      {m.mediaUri && (
                        <Image
                          source={{ uri: m.mediaUri }}
                          style={{ width: 180, height: 140, borderRadius: 8, marginBottom: 6 }}
                        />
                      )}
                      {!!m.content && <Text style={{ color: "#fff", fontSize: 14 }}>{m.content}</Text>}
                    </View>
                  );
                })}
              </ScrollView>

              <View style={styles.dmComposer}>
                <TouchableOpacity
                  onPress={async () => {
                    const res = await ImagePicker.launchImageLibraryAsync({
                      mediaTypes: ["images"],
                      quality: 0.7,
                    });
                    if (!res.canceled && res.assets[0]) {
                      setDmMediaUri(res.assets[0].uri);
                    }
                  }}
                  style={styles.pillOutline}
                >
                  <MaterialCommunityIcons name="image" size={18} color="#d4d4d8" />
                </TouchableOpacity>
                <TextInput
                  value={dmDraft}
                  onChangeText={setDmDraft}
                  placeholder={dmMediaUri ? "Image attached — add text..." : "Type a message..."}
                  placeholderTextColor="#71717a"
                  style={[styles.input, { flex: 1 }]}
                />
                <TouchableOpacity onPress={handleSendDm} style={styles.redSmallBtn}>
                  <Text style={{ color: "#fff", fontWeight: "800" }}>Send</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}

      {/* TRAIN (8-WEEK CALENDAR) */}
      {screen === "train" && (
        <View style={{ flex: 1 }}>
          <View style={styles.navHeader}>
            <TouchableOpacity onPress={() => setScreen("home")} style={styles.backBtn}>
              <MaterialCommunityIcons name="chevron-left" size={20} color="#E10600" />
              <Text style={styles.backText}>Home</Text>
            </TouchableOpacity>
            <Text style={styles.navTitle}>Train</Text>
            <View style={{ width: 60 }} />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
            {activeProgramme.map((w) => {
              const locked = isWeekLocked(w.weekNumber);
              return (
                <TouchableOpacity
                  key={w.weekNumber}
                  onPress={() => setSelectedWeek(w.weekNumber)}
                  style={[styles.tabItem, selectedWeek === w.weekNumber && styles.tabItemActive, { flexDirection: "row", alignItems: "center", gap: 4 }]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      selectedWeek === w.weekNumber && styles.tabTextActive,
                    ]}
                  >
                    Week {state.cycleNumber > 1 ? w.weekNumber + 8 : w.weekNumber}
                  </Text>
                  {locked && <MaterialCommunityIcons name="lock" size={12} color="#fbbf24" />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <ScrollView style={{ flex: 1 }}>
            <View style={styles.weekInfo}>
              <Text style={styles.weekEmphasis}>{activeWeekObj.emphasis}</Text>
              <Text style={styles.weekNotes}>{activeWeekObj.designNotes}</Text>
            </View>

            {activeWeekObj.days.map((day, idx) => {
              const key = `W${selectedWeek}D${day.dayNumber}`;
              const done = state.completedDayKeys.includes(key);
              const highlight = idx === 0 && !day.isRestDay;
              const totalSec = day.isRestDay ? 0 : computeSessionTotalSeconds(day.exercises);
              const weekLocked = isWeekLocked(selectedWeek) && !day.isRestDay;
              const dayLocked =
                weekLocked ||
                (!isPro &&
                  state.cycleNumber === 1 &&
                  selectedWeek === 5 &&
                  hasWeek5Preview &&
                  !day.isRestDay &&
                  day.dayNumber > 1);

              return (
                <TouchableOpacity
                  key={day.dayNumber}
                  onPress={() => {
                    if (dayLocked) {
                      setPaywallState({ trigger: "week5_gate", lockedWeekNumber: selectedWeek });
                      return;
                    }
                    openDayDetail(selectedWeek, day);
                  }}
                  style={[
                    styles.dayRow,
                    highlight ? { backgroundColor: "#E10600" } : { backgroundColor: "#09090b" },
                  ]}
                >
                  <View>
                    <Text style={styles.dayName}>{day.dayName}</Text>
                    <Text style={[styles.daySub, highlight && { color: "#fee2e2" }]}>
                      {day.title}
                      {!day.isRestDay ? ` • ${fmtSec(totalSec)}` : ""}
                    </Text>
                  </View>

                  {day.isRestDay ? (
                    <Text style={styles.restLabel}>REST</Text>
                  ) : dayLocked ? (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "rgba(24,24,27,0.9)", paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 }}>
                      <MaterialCommunityIcons name="lock" size={13} color="#fbbf24" />
                      <Text style={{ color: "#fbbf24", fontSize: 11, fontWeight: "800" }}>Pro</Text>
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.circleCheck,
                        done && { backgroundColor: "#34d399", borderColor: "#34d399" },
                        highlight && !done && { borderColor: "#ffffff" },
                      ]}
                    >
                      {done && <MaterialCommunityIcons name="check" size={16} color="#000000" />}
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}

            {selectedWeek === 8 && state.cycleNumber === 1 && (
              <View style={{ margin: 12, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: "rgba(16,185,129,0.4)", backgroundColor: "rgba(6,78,59,0.25)", gap: 8 }}>
                <Text style={{ color: "#34d399", fontSize: 13, fontWeight: "800" }}>
                  Week 8 Reassessment & Cycle 2 (Weeks 9–16)
                </Text>
                <Text style={{ color: "#d4d4d8", fontSize: 11, lineHeight: 16 }}>
                  Unlock progressive Cycle 2 tempo & anti-rotation blocks when finishing Week 8, or return to Cycle 1 anytime.
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    if (!isPro) {
                      setPaywallState({ trigger: "cycle2_gate" });
                      return;
                    }
                    updateState((prev) => ({
                      ...prev,
                      cycleNumber: 2,
                      completedDayKeys: [],
                    }));
                    setSelectedWeek(1);
                    Alert.alert("Cycle 2 Unlocked", "Now viewing Weeks 9–16 progressive progression.");
                  }}
                  style={{ backgroundColor: "#10b981", borderRadius: 8, paddingVertical: 10, alignItems: "center" }}
                >
                  <Text style={{ color: "#000000", fontSize: 12, fontWeight: "800" }}>
                    {isPro ? "Unlock Cycle 2 (Weeks 9–16)" : "Unlock Cycle 2 (₹99/mo)"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {state.cycleNumber > 1 && (
              <View style={{ margin: 12, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: "#27272a", backgroundColor: "#18181b", flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: "#34d399", fontSize: 12, fontWeight: "700" }}>
                  Cycle 2 Active (Weeks 9–16)
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    updateState((prev) => ({ ...prev, cycleNumber: 1 }));
                    setSelectedWeek(1);
                  }}
                  style={{ backgroundColor: "#27272a", borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6 }}
                >
                  <Text style={{ color: "#fff", fontSize: 11, fontWeight: "700" }}>Back to Cycle 1</Text>
                </TouchableOpacity>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {/* WORKOUT DETAIL */}
      {screen === "detail" && (
        <View style={{ flex: 1 }}>
          <View style={styles.navHeader}>
            <TouchableOpacity onPress={() => setScreen("train")} style={styles.backBtn}>
              <MaterialCommunityIcons name="chevron-left" size={20} color="#E10600" />
              <Text style={styles.backText}>Week {selectedWeek}</Text>
            </TouchableOpacity>
            <Text style={styles.navTitle}>{activeDayObj.dayName}</Text>
            <TouchableOpacity
              onPress={() =>
                updateState((prev) => ({
                  ...prev,
                  favoriteDayKeys: prev.favoriteDayKeys.includes(activeDayKey)
                    ? prev.favoriteDayKeys.filter((k) => k !== activeDayKey)
                    : [...prev.favoriteDayKeys, activeDayKey],
                }))
              }
            >
              <MaterialCommunityIcons
                name={state.favoriteDayKeys.includes(activeDayKey) ? "star" : "star-outline"}
                size={24}
                color={state.favoriteDayKeys.includes(activeDayKey) ? "#facc15" : "#a1a1aa"}
              />
            </TouchableOpacity>
          </View>

          {activeDayObj.isRestDay ? (
            <View style={{ padding: 24, alignItems: "center", gap: 12 }}>
              <MaterialCommunityIcons name="heart-pulse" size={54} color="#34d399" />
              <Text style={styles.exTitleWhite}>Intentional Rest & Recovery Day</Text>
              <Text style={styles.mutedBody}>{activeDayObj.warmUpText}</Text>
              <Text style={styles.mutedSmall}>{activeDayObj.coolDownText}</Text>
              <TouchableOpacity
                onPress={() => {
                  updateState((prev) => ({
                    ...prev,
                    currentStreak: prev.currentStreak + 1,
                    completedDayKeys: prev.completedDayKeys.includes(activeDayKey)
                      ? prev.completedDayKeys
                      : [...prev.completedDayKeys, activeDayKey],
                  }));
                  Alert.alert(
                    "Streak Protected!",
                    "Rest & Recover Check-In logged. Planned rest days preserve your streak!"
                  );
                }}
                style={[styles.redSmallBtn, { backgroundColor: "#059669" }]}
              >
                  <Text style={{ color: "#fff", fontWeight: "800" }}>
                  Rest & Recover Check-In (Protect Streak)
                </Text>
              </TouchableOpacity>
              <View style={{ width: "100%", marginTop: 8 }}>
                <AdSlot
                  placement="rest_day"
                  isPro={isPro}
                  onUpgradePro={() => setPaywallState({ trigger: "early_upgrade" })}
                />
              </View>
            </View>
          ) : (
            <>
              <View style={styles.totalBar}>
                <Text style={styles.totalBarText}>
                  Total Workout Time: {fmtSec(computeSessionTotalSeconds(resolvedExercises))}
                </Text>
              </View>

              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 90 }}>
                {resolvedExercises.map((ex, idx) => {
                  if (ex.isRestInterval) {
                    return (
                      <View key={`rest-${idx}`} style={styles.restRow}>
                        <Text style={styles.exName}>Rest</Text>
                        <Text style={styles.exDur}>{ex.restSeconds} seconds</Text>
                      </View>
                    );
                  }
                  const spec = ex.exerciseId ? EXERCISE_MAP.get(ex.exerciseId) : undefined;
                  const regSpec = spec?.regressionId ? EXERCISE_MAP.get(spec.regressionId) : undefined;
                  const expanded = expandedExIdx === idx;

                  return (
                    <View key={`${ex.exerciseId}-${idx}`} style={styles.exRowWrap}>
                      <TouchableOpacity
                        onPress={() => setExpandedExIdx(expanded ? null : idx)}
                        style={styles.exRow}
                      >
                        <View style={styles.exIconBox}>
                          <MaterialCommunityIcons
                            name={spec?.equipment === "bodyweight" ? "human" : "dumbbell"}
                            size={22}
                            color="#d4d4d8"
                          />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.exName}>
                            {ex.exerciseName}
                            {ex.sideLabel ? ` (${ex.sideLabel})` : ""}
                          </Text>
                          <Text style={styles.exDur}>{ex.durationSeconds} seconds</Text>
                        </View>
                        <MaterialCommunityIcons name="play-circle-outline" size={28} color="#a1a1aa" />
                      </TouchableOpacity>

                      {expanded && spec && (
                        <View style={styles.exDrawer}>
                          <Text style={styles.mutedBody}>{spec.instructions}</Text>
                          <Text style={styles.mutedSmall}>
                            Cues: {spec.formCues.join(" • ")}
                          </Text>
                          {regSpec && (
                            <TouchableOpacity
                              onPress={() =>
                                updateState((prev) => ({
                                  ...prev,
                                  substitutions: {
                                    ...prev.substitutions,
                                    [`${activeDayKey}:${idx}`]: regSpec.id,
                                  },
                                }))
                              }
                              style={styles.swapBtn}
                            >
                              <Text style={styles.swapBtnText}>
                                Swap to Easier: {regSpec.name}
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      )}
                    </View>
                  );
                })}
              </ScrollView>

              <TouchableOpacity
                onPress={() => {
                  if (isWeekLocked(selectedWeek)) {
                    setPaywallState({ trigger: "week5_gate", lockedWeekNumber: selectedWeek });
                    return;
                  }
                  startWorkout(
                    resolvedExercises,
                    `Week ${selectedWeek} • ${activeDayObj.dayName}`,
                    activeDayKey
                  );
                }}
                style={styles.stickyStartBtn}
              >
                <Text style={styles.stickyStartText}>
                  {isWeekLocked(selectedWeek)
                    ? `Unlock Week ${selectedWeek}–8 • ₹99/mo`
                    : "Start Workout"}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}

      {/* SHUFFLE RESULT SCREEN */}
      {screen === "shuffle" && (
        <View style={{ flex: 1 }}>
          <View style={styles.navHeader}>
            <TouchableOpacity onPress={() => setScreen("home")} style={styles.backBtn}>
              <MaterialCommunityIcons name="chevron-left" size={20} color="#E10600" />
              <Text style={styles.backText}>Home</Text>
            </TouchableOpacity>
            <Text style={styles.navTitle}>Shuffle Workout</Text>
            <View style={{ width: 60 }} />
          </View>

          <View style={styles.shuffleActionRow}>
            <TouchableOpacity
              onPress={() => handleRunShuffle(lastShuffleEq, lastShuffleLevel)}
              style={styles.shuffleActionBtn}
            >
              <MaterialCommunityIcons name="shuffle-variant" size={20} color="#ffffff" />
              <Text style={styles.shuffleActionText}>Re-Shuffle</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowShuffleModal(true)}
              style={[styles.shuffleActionBtn, { borderLeftWidth: 1, borderLeftColor: "#27272a" }]}
            >
              <MaterialCommunityIcons name="dumbbell" size={20} color="#ffffff" />
              <Text style={styles.shuffleActionText}>Equipment</Text>
            </TouchableOpacity>
          </View>

          {shuffleResult?.eligibilityBlocked ? (
            <View style={styles.safetyBanner}>
              <Text style={styles.safetyBannerTitle}>Safety Gate Active</Text>
              <Text style={styles.safetyBannerSub}>{shuffleResult.eligibilityMessage}</Text>
            </View>
          ) : shuffleResult ? (
            <>
              <View style={styles.totalBar}>
                <Text style={styles.totalBarText}>
                  Total Workout Time: {fmtSec(shuffleResult.totalDurationSeconds)}
                </Text>
              </View>
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 90 }}>
                {shuffleResult.exercises.map((item, i) => (
                  <View key={`${item.exercise.id}-${i}`} style={styles.exRow}>
                    <View style={styles.exIconBox}>
                      <MaterialCommunityIcons name="dumbbell" size={22} color="#d4d4d8" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.exName}>{item.exercise.name}</Text>
                      <Text style={styles.exDur}>{item.durationSeconds} seconds</Text>
                    </View>
                  </View>
                ))}

                <View style={styles.infoCard}>
                  <Text style={styles.infoCardTitle}>
                    Explainable Rules Engine ({shuffleResult.engineVersion})
                  </Text>
                  <Text style={styles.mutedSmall}>{shuffleResult.explanationSummary}</Text>
                </View>
              </ScrollView>

              <TouchableOpacity
                onPress={() => {
                  const seq: ProgrammeExerciseSeed[] = shuffleResult.exercises.map((item) => ({
                    exerciseId: item.exercise.id,
                    isRestInterval: false,
                    exerciseName: item.exercise.name,
                    sets: 1,
                    durationSeconds: item.durationSeconds,
                    restSeconds: null,
                    sourceReference: shuffleResult.engineVersion,
                    verificationStatus: "generated_progression",
                  }));
                  startWorkout(seq, `Shuffle (Level ${lastShuffleLevel})`, null);
                }}
                style={styles.stickyStartBtn}
              >
                <Text style={styles.stickyStartText}>Start Workout</Text>
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      )}

      {/* EAT SCREEN */}
      {screen === "eat" && (
        <View style={{ flex: 1 }}>
          <View style={styles.navHeader}>
            <TouchableOpacity onPress={() => setScreen("home")} style={styles.backBtn}>
              <MaterialCommunityIcons name="chevron-left" size={20} color="#E10600" />
              <Text style={styles.backText}>Home</Text>
            </TouchableOpacity>
            <Text style={styles.navTitle}>Eat</Text>
            <TouchableOpacity
              onPress={() =>
                Alert.alert(
                  "Flexible Meal Reminders",
                  "Meal timing is flexible and individual. Adjust reminders in Settings."
                )
              }
            >
              <MaterialCommunityIcons name="alarm" size={22} color="#a1a1aa" />
            </TouchableOpacity>
          </View>

          <View style={styles.mealTabs}>
            {(["Breakfast", "Snack", "Lunch", "Dinner"] as MealSlot[]).map((slot) => (
              <TouchableOpacity
                key={slot}
                onPress={() => setActiveMealSlot(slot)}
                style={[styles.mealTab, activeMealSlot === slot && styles.tabItemActive]}
              >
                <Text
                  style={[styles.tabText, activeMealSlot === slot && styles.tabTextActive]}
                >
                  {slot}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity onPress={handleShuffleMeal} style={styles.shuffleMealBar}>
            <MaterialCommunityIcons name="shuffle-variant" size={22} color="#ffffff" />
            <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "700" }}>Shuffle</Text>
          </TouchableOpacity>

          <ScrollView style={{ flex: 1, padding: 16 }}>
            <Text style={styles.exTitleWhite}>{activeMealSlot}</Text>
            {currentMeal && (
              <>
                <Text style={{ color: "#d4d4d8", fontSize: 14, marginTop: 4 }}>
                  {currentMeal.title} ({currentMeal.regionTag.toUpperCase()})
                </Text>
                <View style={{ marginTop: 14, gap: 8 }}>
                  {currentMeal.items.map((item, idx) => (
                    <Text key={idx} style={{ color: "#ffffff", fontSize: 15 }}>
                      • {item}
                    </Text>
                  ))}
                </View>

                {!forceBalanced && (
                  <View style={styles.macroBox}>
                    <Text style={styles.mutedSmall}>
                      Est. {currentMeal.caloriesEst} kcal • P {currentMeal.proteinGramsEst}g • C{" "}
                      {currentMeal.carbsGramsEst}g • F {currentMeal.fatGramsEst}g • Fibre{" "}
                      {currentMeal.fibreGramsEst}g
                    </Text>
                    <Text style={[styles.mutedSmall, { marginTop: 4 }]}>
                      {currentMeal.sourceNote}
                    </Text>
                  </View>
                )}
              </>
            )}

            {!forceBalanced && (
              <View style={styles.infoCard}>
                <Text style={styles.infoCardTitle}>
                  Protein Habit: {state.loggedProteinG}g / {state.dailyProteinTargetG}g
                </Text>
                <TouchableOpacity
                  onPress={() => {
                    const boosters = suggestProteinBoosters({
                      remainingProteinG: state.dailyProteinTargetG - state.loggedProteinG,
                      dietaryPattern: state.dietaryPattern,
                      allergies: state.allergies,
                    });
                    if (boosters.suggestions.length === 0) {
                      Alert.alert("No Safe Swaps", "No catalog items match all allergen/diet exclusions.");
                      return;
                    }
                    const top = boosters.suggestions[0];
                    updateState((p) => ({
                      ...p,
                      loggedProteinG: Math.round(p.loggedProteinG + top.proteinG),
                    }));
                    Alert.alert(
                      "Hit My Protein Today",
                      `Added ${top.name} (+${top.proteinG}g protein, allergen-checked!).`
                    );
                  }}
                  style={[styles.redSmallBtn, { marginTop: 8, alignSelf: "flex-start" }]}
                >
                  <Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>
                    +1-Tap Hit My Protein Today
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>Hydration: {state.waterMl} ml</Text>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 8 }}>
                <TouchableOpacity
                  onPress={() =>
                    updateState((p) => ({ ...p, waterMl: Math.max(0, p.waterMl - 250) }))
                  }
                  style={styles.pillOutline}
                >
                  <Text style={styles.pillOutlineText}>-250 ml</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    updateState((p) => ({ ...p, waterMl: Math.min(5000, p.waterMl + 250) }))
                  }
                  style={[styles.pillOutline, { backgroundColor: "#0284c7", borderColor: "#0284c7" }]}
                >
                  <Text style={styles.pillOutlineText}>+250 ml</Text>
                </TouchableOpacity>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => setShowGrocery((v) => !v)}
              style={[styles.pillOutline, { marginTop: 12, alignSelf: "flex-start" }]}
            >
              <Text style={styles.pillOutlineText}>
                {showGrocery ? "Hide Grocery List" : `View Grocery List (${groceryList.length})`}
              </Text>
            </TouchableOpacity>

            {showGrocery && (
              <View style={styles.infoCard}>
                {groceryList.map((g, i) => (
                  <Text key={i} style={styles.mutedBody}>
                    • {g}
                  </Text>
                ))}
              </View>
            )}
          </ScrollView>
          <AdSlot
            placement="nutrition_banner"
            isPro={isPro}
            onUpgradePro={() => setPaywallState({ trigger: "early_upgrade" })}
          />
        </View>
      )}

      {/* SELFIES VAULT & OPT-IN COMMUNITY BROADCAST */}
      {screen === "selfies" && (
        <View style={{ flex: 1 }}>
          <View style={styles.navHeader}>
            <TouchableOpacity onPress={() => setScreen("home")} style={styles.backBtn}>
              <MaterialCommunityIcons name="chevron-left" size={20} color="#E10600" />
              <Text style={styles.backText}>Home</Text>
            </TouchableOpacity>
            <Text style={styles.navTitle}>Selfie Vault</Text>
            <TouchableOpacity onPress={handleAddSelfiePhoto}>
              <MaterialCommunityIcons name="camera" size={24} color="#d4d4d8" />
            </TouchableOpacity>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabStrip}>
            {[1, 2, 3, 4, 5, 6, 7, 8].map((w) => (
              <TouchableOpacity
                key={w}
                onPress={() => setSelfieWeek(w)}
                style={[styles.tabItem, selfieWeek === w && styles.tabItemActive]}
              >
                <Text style={[styles.tabText, selfieWeek === w && styles.tabTextActive]}>
                  Week {w}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <ScrollView style={{ flex: 1, padding: 16 }} contentContainerStyle={{ paddingBottom: 40 }}>
            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>Private Vault + Opt-In Broadcast</Text>
              <Text style={styles.mutedSmall}>
                Selfies stay strictly private by default unless you toggle Share/Broadcast ON.
              </Text>
              <TextInput
                value={selfieCaption}
                onChangeText={setSelfieCaption}
                placeholder={`Optional Week ${selfieWeek} caption...`}
                placeholderTextColor="#71717a"
                style={[styles.input, { marginTop: 10 }]}
              />
              <View style={styles.switchRow}>
                <Text style={styles.mutedBody}>
                  Share/Broadcast to Community? ({selfieBroadcastOptIn ? "Yes" : "No"})
                </Text>
                <Switch
                  value={selfieBroadcastOptIn}
                  onValueChange={setSelfieBroadcastOptIn}
                />
              </View>
              <TouchableOpacity
                onPress={handleAddSelfiePhoto}
                style={[styles.redSmallBtn, { marginTop: 10, alignItems: "center" }]}
              >
                <Text style={{ color: "#fff", fontWeight: "800" }}>
                  Upload Week {selfieWeek} Selfie
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.selfieBox}>
              {weekPhotos.length === 0 ? (
                <Text style={styles.mutedBody}>No Selfies Found</Text>
              ) : (
                <View style={{ gap: 12 }}>
                  {weekPhotos.map((p) => (
                    <View key={p.id} style={styles.selfieCard}>
                      <Image
                        source={{ uri: p.uri }}
                        style={{ width: "100%", height: 180, borderRadius: 8 }}
                      />
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 }}>
                        <TouchableOpacity
                          onPress={() => handleToggleSelfieBroadcast(p)}
                          style={[
                            styles.pillOutline,
                            p.isBroadcasted && { borderColor: "#E10600" },
                          ]}
                        >
                          <Text style={styles.pillOutlineText}>
                            {p.isBroadcasted ? "Broadcasted (Make Private)" : "Private (Broadcast?)"}
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() =>
                            updateState((prev) => ({
                              ...prev,
                              photos: prev.photos.filter((x) => x.id !== p.id),
                              communityPosts: p.communityPostId
                                ? prev.communityPosts.filter((cp) => cp.id !== p.communityPostId)
                                : prev.communityPosts,
                            }))
                          }
                        >
                          <Text style={{ color: "#f87171", fontSize: 12, fontWeight: "700" }}>
                            Delete
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>8-Week Adherence: {adherencePct}%</Text>
              <Text style={styles.mutedSmall}>
                {state.completedDayKeys.length} of {totalTrainingDays} training days logged.
              </Text>
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>Log PR or Body Metric</Text>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
                {(["plank_hold", "weight", "waist"] as const).map((t) => (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setMetricType(t)}
                    style={[styles.pillOutline, metricType === t && { borderColor: "#E10600" }]}
                  >
                    <Text style={styles.pillOutlineText}>{t.replace("_", " ")}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                <TextInput
                  value={metricValue}
                  onChangeText={setMetricValue}
                  keyboardType="numeric"
                  placeholder="Value"
                  placeholderTextColor="#71717a"
                  style={[styles.input, { flex: 1 }]}
                />
                <TouchableOpacity
                  onPress={() => {
                    const num = Number(metricValue);
                    if (!Number.isFinite(num) || num <= 0) return;
                    const unit =
                      metricType === "plank_hold" ? "sec" : metricType === "weight" ? "kg" : "cm";
                    updateState((prev) => {
                      const prevBest = prev.metrics
                        .filter((m) => m.metricType === metricType)
                        .reduce((mx, m) => Math.max(mx, m.value), 0);
                      const isPr = metricType === "plank_hold" && num > prevBest;
                      const prPostId = isPr && prev.isEnrolled ? `post_pr_${Date.now()}` : null;
                      return {
                        ...prev,
                        metrics: [
                          {
                            id: `${Date.now()}`,
                            metricType,
                            value: num,
                            unit,
                            recordedAt: new Date().toISOString(),
                          },
                          ...prev.metrics,
                        ],
                        communityPosts:
                          isPr && prPostId
                            ? [
                                {
                                  id: prPostId,
                                  authorId: prev.userId,
                                  authorName: prev.displayName,
                                  avatarColor: "#E10600",
                                  contentText: `New PR! Forearm Plank Hold: ${num} ${unit}`,
                                  mediaUri: null,
                                  mediaType: "none",
                                  postSource: "pr_update",
                                  reactions: {},
                                  comments: [],
                                  createdAt: new Date().toISOString(),
                                },
                                ...prev.communityPosts,
                              ]
                            : prev.communityPosts,
                        notifications:
                          isPr && prev.isEnrolled
                            ? pushLocalNotification(
                                prev,
                                "pr_upgrade",
                                {
                                  user_name: prev.displayName,
                                  exercise_name: "Forearm Plank Hold",
                                  pr_value: `${num} ${unit}`,
                                },
                                prPostId
                              )
                            : prev.notifications,
                      };
                    });
                    setMetricValue("");
                  }}
                  style={styles.redSmallBtn}
                >
                  <Text style={{ color: "#fff", fontWeight: "700" }}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
          <AdSlot
            placement="nutrition_banner"
            isPro={isPro}
            onUpgradePro={() => setPaywallState({ trigger: "early_upgrade" })}
          />
        </View>
      )}

      {/* FAVORITES */}
      {screen === "favorites" && (
        <View style={{ flex: 1 }}>
          <View style={styles.navHeader}>
            <TouchableOpacity onPress={() => setScreen("home")} style={styles.backBtn}>
              <MaterialCommunityIcons name="chevron-left" size={20} color="#E10600" />
              <Text style={styles.backText}>Home</Text>
            </TouchableOpacity>
            <Text style={styles.navTitle}>Favorites</Text>
            <View style={{ width: 60 }} />
          </View>
          <ScrollView style={{ padding: 16 }}>
            {state.favoriteDayKeys.length === 0 ? (
              <Text style={styles.mutedBody}>
                No favorites saved yet. Tap the star icon on any workout day to save it here.
              </Text>
            ) : (
              state.favoriteDayKeys.map((key) => {
                const match = key.match(/W(\d+)D(\d+)/);
                const wNum = match ? Number(match[1]) : 1;
                const dNum = match ? Number(match[2]) : 1;
                const dayObj = activeProgramme[wNum - 1]?.days[dNum - 1];
                return (
                  <TouchableOpacity
                    key={key}
                    onPress={() => dayObj && openDayDetail(wNum, dayObj)}
                    style={styles.infoCard}
                  >
                    <Text style={styles.infoCardTitle}>
                      Week {wNum} • {dayObj?.dayName}: {dayObj?.title}
                    </Text>
                  </TouchableOpacity>
                );
              })
            )}
          </ScrollView>
        </View>
      )}

      {/* SAFETY & TRAINING GUIDE (accessible from footer) */}
      {screen === "safety" && (
        <View style={{ flex: 1 }}>
          <View style={styles.navHeader}>
            <TouchableOpacity onPress={() => setScreen("home")} style={styles.backBtn}>
              <MaterialCommunityIcons name="chevron-left" size={20} color="#E10600" />
              <Text style={styles.backText}>Home</Text>
            </TouchableOpacity>
            <Text style={styles.navTitle}>Safety & Training Guide</Text>
            <View style={{ width: 60 }} />
          </View>
          <ScrollView style={{ padding: 16 }} contentContainerStyle={{ gap: 12 }}>
            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>Realistic 8-Week Outcomes</Text>
              <Text style={styles.mutedBody}>
                Consistent training improves core endurance and stability. No programme can guarantee
                a six-pack or specific body-fat percentage in 8 weeks; visible definition varies
                with genetics, starting point, nutrition, sleep, and long-term adherence.
              </Text>
            </View>
            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>Rules-Based Engine v1</Text>
              <Text style={styles.mutedBody}>
                Personalization runs deterministic safety checks first, followed by transparent
                rules-based scoring (rules-v1.0.0)—never an opaque black-box ML safety gate.
              </Text>
            </View>
            <View style={styles.safetyBanner}>
              <Text style={styles.safetyBannerTitle}>Urgent Stop Symptoms</Text>
              <Text style={styles.safetyBannerSub}>
                Stop immediately and seek medical care if you experience chest pain, dizziness,
                faintness, unusual shortness of breath, or sharp joint/spinal pain.
              </Text>
            </View>
          </ScrollView>
        </View>
      )}

      {/* SEARCH */}
      {screen === "search" && (
        <View style={{ flex: 1 }}>
          <View style={styles.navHeader}>
            <TouchableOpacity onPress={() => setScreen("home")} style={styles.backBtn}>
              <MaterialCommunityIcons name="chevron-left" size={20} color="#E10600" />
              <Text style={styles.backText}>Home</Text>
            </TouchableOpacity>
            <Text style={styles.navTitle}>Search</Text>
            <View style={{ width: 60 }} />
          </View>
          <ScrollView style={{ padding: 16 }}>
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search exercises or foods..."
              placeholderTextColor="#71717a"
              style={styles.input}
            />
            {EXERCISE_LIBRARY.filter((e) =>
              e.name.toLowerCase().includes(searchQuery.toLowerCase())
            )
              .slice(0, 8)
              .map((ex) => (
                <View key={ex.id} style={styles.infoCard}>
                  <Text style={styles.infoCardTitle}>{ex.name}</Text>
                  <Text style={styles.mutedSmall}>
                    {ex.equipment.replace("_", " ")} • {ex.skillLevel}
                  </Text>
                </View>
              ))}
            {FOOD_CATALOG.filter((f) =>
              f.name.toLowerCase().includes(searchQuery.toLowerCase())
            )
              .slice(0, 4)
              .map((f) => (
                <View key={f.id} style={styles.infoCard}>
                  <Text style={styles.infoCardTitle}>{f.name}</Text>
                  <Text style={styles.mutedSmall}>
                    {f.servingSize} • ~{f.caloriesEst} kcal ({f.sourceLabel})
                  </Text>
                </View>
              ))}
          </ScrollView>
        </View>
      )}

      {/* SETTINGS & SAFETY SCREENING */}
      {screen === "settings" && (
        <View style={{ flex: 1 }}>
          <View style={styles.navHeader}>
            <TouchableOpacity onPress={() => setScreen("home")} style={styles.backBtn}>
              <MaterialCommunityIcons name="chevron-left" size={20} color="#E10600" />
              <Text style={styles.backText}>Home</Text>
            </TouchableOpacity>
            <Text style={styles.navTitle}>Settings & Safety</Text>
            <View style={{ width: 60 }} />
          </View>

          <ScrollView style={{ padding: 16 }} contentContainerStyle={{ gap: 12, paddingBottom: 40 }}>
            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>
                Membership: {isPro ? "CorePulse Pro — ₹99/mo" : "Free Tier (Weeks 1–4 + Ads)"}
              </Text>
              <Text style={[styles.mutedSmall, { marginTop: 4 }]}>
                1-on-1 DM Quota:{" "}
                {isPro
                  ? "Unlimited Pro DMs"
                  : `${state.directChats.length} / ${MAX_FREE_CHATS + (state.rewardedExtraChatSlots ?? 0)} Free DMs used`}
              </Text>
              {!isPro && (
                <TouchableOpacity
                  onPress={() => setPaywallState({ trigger: "early_upgrade" })}
                  style={[styles.redSmallBtn, { marginTop: 10, alignSelf: "flex-start" }]}
                >
                  <Text style={{ color: "#fff", fontWeight: "800", fontSize: 12 }}>
                    Go Ad-Free • ₹99/mo
                  </Text>
                </TouchableOpacity>
              )}
              <View style={styles.switchRow}>
                <Text style={styles.mutedBody}>Health Connect / Apple Health Sync</Text>
                <Switch
                  value={state.healthSyncEnabled}
                  onValueChange={(v) => updateState((p) => ({ ...p, healthSyncEnabled: v }))}
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.mutedBody}>Future ML Analytics Opt-In (Excludes selfies/minors)</Text>
                <Switch
                  value={state.ageBand !== "under_18" && state.futureMlConsent}
                  disabled={state.ageBand === "under_18"}
                  onValueChange={(v) => updateState((p) => ({ ...p, futureMlConsent: v }))}
                />
              </View>
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>Programme Enrollment Status</Text>
              <View style={styles.switchRow}>
                <Text style={styles.mutedBody}>Enrolled (gates Community & DMs)</Text>
                <Switch
                  value={state.isEnrolled}
                  onValueChange={(v) => updateState((p) => ({ ...p, isEnrolled: v }))}
                />
              </View>
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>Age Band (Safety Pathway)</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                {["under_18", "18-24", "25-34", "35-54", "55+"].map((band) => (
                  <TouchableOpacity
                    key={band}
                    onPress={() => updateState((p) => ({ ...p, ageBand: band }))}
                    style={[styles.pillOutline, state.ageBand === band && { borderColor: "#E10600" }]}
                  >
                    <Text style={styles.pillOutlineText}>{band.replace("_", " ")}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>Safety & Limitation Toggles</Text>
              <View style={styles.switchRow}>
                <Text style={styles.mutedBody}>Low-back pain / disc caution</Text>
                <Switch
                  value={state.hasPainOrInjury && state.painAreas.includes("low_back")}
                  onValueChange={(v) =>
                    updateState((p) => ({
                      ...p,
                      hasPainOrInjury: v,
                      painAreas: v ? ["low_back"] : [],
                    }))
                  }
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.mutedBody}>Low-impact movements only</Text>
                <Switch
                  value={state.lowImpactOnly}
                  onValueChange={(v) => updateState((p) => ({ ...p, lowImpactOnly: v }))}
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.mutedBody}>Medical / pregnancy flag</Text>
                <Switch
                  value={state.hasCardioOrMedFlags}
                  onValueChange={(v) =>
                    updateState((p) => ({
                      ...p,
                      hasCardioOrMedFlags: v,
                      clinicianCleared: v ? false : true,
                    }))
                  }
                />
              </View>
              <View style={styles.switchRow}>
                <Text style={styles.mutedBody}>Balanced Mode (Hide calories)</Text>
                <Switch
                  value={state.balancedNoCalorieMode}
                  onValueChange={(v) => updateState((p) => ({ ...p, balancedNoCalorieMode: v }))}
                />
              </View>
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>Dietary Pattern & Allergens</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                {["omnivore", "vegetarian", "vegan", "eggetarian"].map((pat) => (
                  <TouchableOpacity
                    key={pat}
                    onPress={() => updateState((p) => ({ ...p, dietaryPattern: pat }))}
                    style={[
                      styles.pillOutline,
                      state.dietaryPattern === pat && { borderColor: "#E10600" },
                    ]}
                  >
                    <Text style={styles.pillOutlineText}>{pat}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                value={allergyInput}
                onChangeText={(txt) => {
                  setAllergyInput(txt);
                  const list = txt
                    .split(",")
                    .map((s) => s.trim().toLowerCase())
                    .filter(Boolean);
                  updateState((p) => ({ ...p, allergies: list }));
                }}
                placeholder="Allergens (comma-separated: dairy, nuts, fish)"
                placeholderTextColor="#71717a"
                style={[styles.input, { marginTop: 10 }]}
              />
            </View>

            <View style={styles.infoCard}>
              <Text style={styles.infoCardTitle}>Next.js Backend URL (Optional Sync)</Text>
              <TextInput
                value={state.apiBaseUrl}
                onChangeText={(url) => updateState((p) => ({ ...p, apiBaseUrl: url }))}
                style={[styles.input, { marginTop: 8 }]}
                autoCapitalize="none"
              />
              <TouchableOpacity
                onPress={testBackendPing}
                style={[styles.redSmallBtn, { marginTop: 8, alignSelf: "flex-start" }]}
              >
                <Text style={{ color: "#fff", fontWeight: "700" }}>Test API Connection</Text>
              </TouchableOpacity>
              {backendStatus && <Text style={[styles.mutedSmall, { marginTop: 6 }]}>{backendStatus}</Text>}
            </View>
          </ScrollView>
        </View>
      )}

      {/* MEMBER PROFILE MODAL */}
      <Modal
        visible={Boolean(viewedPeer)}
        transparent
        animationType="slide"
        onRequestClose={() => setProfilePeerId(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={styles.infoCardTitle}>Member Profile</Text>
              <TouchableOpacity onPress={() => setProfilePeerId(null)}>
                <MaterialCommunityIcons name="close" size={22} color="#a1a1aa" />
              </TouchableOpacity>
            </View>
            {viewedPeer && (
              <ScrollView style={{ marginTop: 12 }} contentContainerStyle={{ gap: 12 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View style={[styles.avatarCircle, { backgroundColor: viewedPeer.avatarColor, width: 48, height: 48, borderRadius: 24 }]}>
                    <Text style={[styles.avatarInitial, { fontSize: 18 }]}>{viewedPeer.displayName[0]}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: "#fff", fontSize: 18, fontWeight: "800" }}>{viewedPeer.displayName}</Text>
                    <Text style={styles.mutedSmall}>{viewedPeer.bio}</Text>
                  </View>
                </View>

                <View style={styles.infoCard}>
                  <Text style={styles.infoCardTitle}>Public PR</Text>
                  <Text style={styles.mutedBody}>{viewedPeer.prText}</Text>
                </View>

                {viewedPeer.id !== state.userId && (
                  <View style={{ gap: 8 }}>
                    <TouchableOpacity
                      onPress={() =>
                        handleStartOrOpenDm(
                          viewedPeer.id,
                          viewedPeer.displayName,
                          viewedPeer.avatarColor
                        )
                      }
                      style={[styles.redSmallBtn, { alignItems: "center", paddingVertical: 12 }]}
                    >
                      <Text style={{ color: "#fff", fontWeight: "800" }}>
                        Message ({state.directChats.length}/{MAX_FREE_CHATS} Free Chats Used)
                      </Text>
                    </TouchableOpacity>
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      <TouchableOpacity
                        onPress={() =>
                          Alert.alert("Reported", "User reported for moderation review.")
                        }
                        style={[styles.pillOutline, { flex: 1, alignItems: "center" }]}
                      >
                        <Text style={styles.pillOutlineText}>Report User</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => {
                          updateState((p) => ({
                            ...p,
                            blockedPeerIds: [...p.blockedPeerIds, viewedPeer.id],
                            communityPosts: p.communityPosts.filter(
                              (cp) => cp.authorId !== viewedPeer.id
                            ),
                          }));
                          setProfilePeerId(null);
                        }}
                        style={[styles.pillOutline, { flex: 1, alignItems: "center", borderColor: "#ef4444" }]}
                      >
                        <Text style={{ color: "#f87171", fontSize: 12, fontWeight: "700" }}>
                          Block User
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* MOTIVATIONAL NOTIFICATIONS MODAL */}
      <Modal
        visible={showNotifModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowNotifModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { maxHeight: "82%" }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={styles.infoCardTitle}>Motivational Alerts</Text>
              <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                <TouchableOpacity
                  onPress={() =>
                    updateState((prev) => ({
                      ...prev,
                      notifications: prev.notifications.map((n) => ({ ...n, isRead: true })),
                    }))
                  }
                >
                  <Text style={{ color: "#E10600", fontSize: 12, fontWeight: "700" }}>Read all</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setShowNotifModal(false)}>
                  <MaterialCommunityIcons name="close" size={22} color="#a1a1aa" />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView style={{ marginTop: 12 }} contentContainerStyle={{ gap: 10 }}>
              {state.notifications.length === 0 ? (
                <Text style={styles.mutedBody}>
                  No notifications yet. Log a PR or upload a selfie to see Zomato/Zepto-style motivational alerts!
                </Text>
              ) : (
                state.notifications.map((n) => (
                  <TouchableOpacity
                    key={n.id}
                    onPress={() => {
                      updateState((prev) => ({
                        ...prev,
                        notifications: prev.notifications.map((x) =>
                          x.id === n.id ? { ...x, isRead: true } : x
                        ),
                      }));
                      setShowNotifModal(false);
                      if (n.type === "selfie_private") {
                        setScreen("selfies");
                      } else {
                        setHighlightPostId(n.referenceId);
                        setScreen("community");
                      }
                    }}
                    style={[
                      styles.infoCard,
                      !n.isRead && { borderColor: "#E10600" },
                    ]}
                  >
                    <Text style={styles.infoCardTitle}>{n.title}</Text>
                    <Text style={styles.mutedBody}>{n.body}</Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <ShuffleModal
        visible={showShuffleModal}
        initialEquipment={lastShuffleEq}
        initialLevel={lastShuffleLevel}
        onClose={() => setShowShuffleModal(false)}
        onGenerate={handleRunShuffle}
      />

      <WorkoutPlayerModal
        visible={playerVisible}
        title={playerTitle}
        exercises={playerExercises}
        readinessScore={state.readinessScore}
        fatigueLevel={state.fatigueLevel}
        sorenessLevel={state.sorenessLevel}
        onClose={() => setPlayerVisible(false)}
        onSaveLog={(entry) => {
          updateState((prev) => ({
            ...prev,
            currentStreak: prev.currentStreak + 1,
            completedDayKeys:
              playerDayKey && !prev.completedDayKeys.includes(playerDayKey)
                ? [...prev.completedDayKeys, playerDayKey]
                : prev.completedDayKeys,
            logs: [
              {
                id: `${Date.now()}`,
                dayKey: playerDayKey ?? "shuffle",
                title: playerTitle,
                status: entry.status,
                rpe: entry.rpe,
                painReported: entry.painReported,
                painLocation: entry.painLocation,
                notes: entry.notes,
                loggedAt: new Date().toISOString(),
              },
              ...prev.logs,
            ],
          }));
          setPostWorkoutSummary({ title: playerTitle, rpe: entry.rpe });
        }}
      />

      {/* POST-WORKOUT CELEBRATION MODAL (Slot 1 Ad, never mid-workout) */}
      <Modal
        visible={Boolean(postWorkoutSummary)}
        transparent
        animationType="slide"
        onRequestClose={() => setPostWorkoutSummary(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ color: "#34d399", fontSize: 12, fontWeight: "800" }}>
                WORKOUT COMPLETE!
              </Text>
              <TouchableOpacity onPress={() => setPostWorkoutSummary(null)}>
                <MaterialCommunityIcons name="close" size={22} color="#a1a1aa" />
              </TouchableOpacity>
            </View>
            {postWorkoutSummary && (
              <View style={{ marginTop: 10, gap: 12 }}>
                <Text style={{ color: "#fff", fontSize: 18, fontWeight: "900" }}>
                  {postWorkoutSummary.title}
                </Text>
                <Text style={styles.mutedBody}>
                  RPE {postWorkoutSummary.rpe}/10 • {state.currentStreak}-Day Rest-Protected Streak 🔥
                </Text>
                {!isPro && (
                  <AdSlot
                    placement="post_workout"
                    isPro={isPro}
                    onUpgradePro={() => {
                      setPostWorkoutSummary(null);
                      setPaywallState({ trigger: "early_upgrade" });
                    }}
                  />
                )}
                <TouchableOpacity
                  onPress={() => setPostWorkoutSummary(null)}
                  style={[styles.redSmallBtn, { alignItems: "center", paddingVertical: 12 }]}
                >
                  <Text style={{ color: "#fff", fontWeight: "800" }}>Done</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>

      <PaywallModal
        visible={Boolean(paywallState)}
        trigger={paywallState?.trigger ?? "week5_gate"}
        lockedWeekNumber={paywallState?.lockedWeekNumber}
        onClose={() => setPaywallState(null)}
        onUnlockPro={() => {
          updateState((p) => ({ ...p, isPro: true }));
          Alert.alert(
            "CorePulse Pro Active",
            "Weeks 5–8, Cycle 2 (Weeks 9–16), Unlimited DMs & Ad-Free experience unlocked!"
          );
        }}
        onClaimRewardedAd={(rewardType) => {
          if (rewardType === "extra_chat") {
            updateState((p) => ({
              ...p,
              rewardedExtraChatSlots: (p.rewardedExtraChatSlots ?? 0) + 1,
            }));
            Alert.alert("Reward Unlocked", "+1 extra 1-on-1 DM chat unlocked!");
          } else {
            const until = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
            updateState((p) => ({ ...p, rewardedWeek5UnlockUntil: until }));
            setSelectedWeek(5);
            Alert.alert("Reward Unlocked", "24-hour Week 5 Day 1 preview unlocked!");
          }
        }}
      />

      {/* PERSISTENT 5-TAB BOTTOM BAR */}
      {screen !== "detail" && screen !== "shuffle" && screen !== "messages" && (
        <View
          style={{
            flexDirection: "row",
            borderTopWidth: 1,
            borderTopColor: "#18181b",
            backgroundColor: "#09090b",
            paddingVertical: 8,
            paddingHorizontal: 4,
          }}
        >
          {[
            { key: "home" as ScreenName, label: "Today", icon: "home-variant" as const, active: screen === "home" || screen === "train" },
            { key: "community" as ScreenName, label: "Community", icon: "account-group" as const, active: screen === "community" },
            { key: "eat" as ScreenName, label: "Nutrition", icon: "silverware-fork-knife" as const, active: screen === "eat" },
            { key: "selfies" as ScreenName, label: "Progress", icon: "trending-up" as const, active: screen === "selfies" },
            { key: "settings" as ScreenName, label: "Profile", icon: "account-circle" as const, active: screen === "settings" },
          ].map((tab) => (
            <TouchableOpacity
              key={tab.key}
              onPress={() => setScreen(tab.key)}
              style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 2 }}
            >
              <MaterialCommunityIcons
                name={tab.icon}
                size={20}
                color={tab.active ? "#E10600" : "#71717a"}
              />
              <Text
                style={{
                  fontSize: 10,
                  fontWeight: "700",
                  color: tab.active ? "#E10600" : "#71717a",
                }}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050505" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  iconBtn: { padding: 8, position: "relative" },
  notifBadge: {
    position: "absolute",
    right: 4,
    top: 4,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#E10600",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  notifBadgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  logoText: { color: "#ffffff", fontSize: 26, fontWeight: "900", letterSpacing: -1 },
  heroCard: {
    backgroundColor: "#09090b",
    paddingVertical: 22,
    paddingHorizontal: 18,
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#18181b",
  },
  heroTitle: { color: "#ffffff", fontSize: 16, fontWeight: "800", marginTop: 8 },
  heroSub: { color: "#a1a1aa", fontSize: 12, marginTop: 2 },
  todaysCta: {
    backgroundColor: "#E10600",
    paddingVertical: 14,
    alignItems: "center",
  },
  todaysCtaText: { color: "#ffffff", fontSize: 18, fontWeight: "800" },
  grid: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
  },
  gridTile: {
    width: "33.3333%",
    height: "50%",
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#1f1f23",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#050505",
  },
  gridIconBox: {
    width: 50,
    height: 50,
    borderRadius: 10,
    backgroundColor: "#E10600",
    alignItems: "center",
    justifyContent: "center",
  },
  gridLabel: { color: "#ffffff", fontSize: 14, fontWeight: "600", marginTop: 10 },
  footerBar: {
    borderTopWidth: 1,
    borderTopColor: "#18181b",
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: "#09090b",
  },
  footerText: { color: "#a1a1aa", fontSize: 11 },
  navHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#18181b",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#27272a",
  },
  backBtn: { flexDirection: "row", alignItems: "center", minWidth: 60 },
  backText: { color: "#E10600", fontSize: 14, fontWeight: "700" },
  navTitle: { color: "#ffffff", fontSize: 16, fontWeight: "800" },
  dmPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#09090b",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#27272a",
  },
  peerChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#121214",
    borderColor: "#27272a",
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarInitial: { color: "#ffffff", fontWeight: "900", fontSize: 13 },
  reactionPill: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#27272a",
    backgroundColor: "#09090b",
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  dmBubble: {
    maxWidth: "80%",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  dmBubbleMine: {
    alignSelf: "flex-end",
    backgroundColor: "#E10600",
  },
  dmBubblePeer: {
    alignSelf: "flex-start",
    backgroundColor: "#27272a",
  },
  dmComposer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: "#27272a",
    backgroundColor: "#121214",
  },
  tabStrip: {
    maxHeight: 48,
    backgroundColor: "#09090b",
    borderBottomWidth: 1,
    borderBottomColor: "#18181b",
  },
  tabItem: { paddingHorizontal: 18, paddingVertical: 13 },
  tabItemActive: { borderBottomWidth: 2, borderBottomColor: "#E10600" },
  tabText: { color: "#d4d4d8", fontSize: 14, fontWeight: "700" },
  tabTextActive: { color: "#E10600" },
  weekInfo: {
    padding: 14,
    backgroundColor: "#09090b",
    borderBottomWidth: 1,
    borderBottomColor: "#18181b",
  },
  weekEmphasis: { color: "#E10600", fontSize: 12, fontWeight: "800", textTransform: "uppercase" },
  weekNotes: { color: "#a1a1aa", fontSize: 12, marginTop: 4 },
  dayRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#18181b",
  },
  dayName: { color: "#ffffff", fontSize: 16, fontWeight: "700" },
  daySub: { color: "#a1a1aa", fontSize: 12, marginTop: 2 },
  restLabel: { color: "#e4e4e7", fontSize: 14, fontWeight: "800" },
  circleCheck: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#a1a1aa",
    alignItems: "center",
    justifyContent: "center",
  },
  totalBar: {
    backgroundColor: "#52525b",
    paddingVertical: 12,
    alignItems: "center",
  },
  totalBarText: { color: "#ffffff", fontSize: 15, fontWeight: "800" },
  exRowWrap: { borderBottomWidth: 1, borderBottomColor: "#18181b" },
  exRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 14,
    backgroundColor: "#050505",
  },
  restRow: {
    paddingLeft: 66,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#18181b",
    backgroundColor: "#050505",
  },
  exIconBox: {
    width: 40,
    height: 40,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#3f3f46",
    alignItems: "center",
    justifyContent: "center",
  },
  exName: { color: "#ffffff", fontSize: 15, fontWeight: "800" },
  exDur: { color: "#E10600", fontSize: 13, fontWeight: "700", marginTop: 2 },
  exDrawer: { backgroundColor: "#121214", padding: 14, gap: 8 },
  swapBtn: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(6,78,59,0.5)",
    borderColor: "#10b981",
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  swapBtnText: { color: "#a7f3d0", fontSize: 12, fontWeight: "700" },
  stickyStartBtn: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    backgroundColor: "#E10600",
    borderRadius: 10,
    paddingVertical: 15,
    alignItems: "center",
  },
  stickyStartText: { color: "#ffffff", fontSize: 16, fontWeight: "800" },
  shuffleActionRow: {
    flexDirection: "row",
    backgroundColor: "#121214",
    borderBottomWidth: 1,
    borderBottomColor: "#27272a",
  },
  shuffleActionBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    gap: 4,
  },
  shuffleActionText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  mealTabs: { flexDirection: "row", backgroundColor: "#09090b" },
  mealTab: { flex: 1, paddingVertical: 12, alignItems: "center" },
  shuffleMealBar: {
    backgroundColor: "#52525b",
    paddingVertical: 10,
    alignItems: "center",
  },
  macroBox: {
    marginTop: 14,
    padding: 12,
    backgroundColor: "#121214",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#27272a",
  },
  infoCard: {
    backgroundColor: "#121214",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#27272a",
    padding: 14,
  },
  infoCardTitle: { color: "#ffffff", fontSize: 14, fontWeight: "800" },
  mutedBody: { color: "#d4d4d8", fontSize: 13, lineHeight: 19, marginTop: 4 },
  mutedSmall: { color: "#a1a1aa", fontSize: 12, lineHeight: 17 },
  exTitleWhite: { color: "#ffffff", fontSize: 20, fontWeight: "800" },
  pillOutline: {
    borderWidth: 1,
    borderColor: "#3f3f46",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  pillOutlineText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  selfieBox: {
    marginTop: 12,
    marginBottom: 12,
    minHeight: 140,
    backgroundColor: "#18181b",
    borderRadius: 12,
    padding: 14,
    justifyContent: "center",
  },
  selfieCard: {
    backgroundColor: "#09090b",
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: "#27272a",
  },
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
  redSmallBtn: {
    backgroundColor: "#E10600",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    justifyContent: "center",
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
  },
  safetyBanner: {
    margin: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#d97706",
    backgroundColor: "rgba(120,53,15,0.45)",
  },
  safetyBannerTitle: { color: "#fde68a", fontSize: 13, fontWeight: "800" },
  safetyBannerSub: { color: "#fef3c7", fontSize: 12, marginTop: 4, lineHeight: 17 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.85)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: "#121214",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: "#27272a",
    padding: 18,
  },
});
