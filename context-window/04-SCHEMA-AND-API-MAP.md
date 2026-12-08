# Context Window 04 — Prisma Schema, API Routes & Mobile/Web File Map

**Last Updated:** 2026-12-07

---

## 1. Prisma Database Models (`prisma/schema.prisma`)

- **Core User & Preferences:** `UserProfile` (`selectedTrack`, `dailyStepGoal`, `dailyProteinTargetG`, `currentStreak`, `longestStreak`, `lastStreakDate`, `referralCode`, `referredByCode`, `quietHoursStart`, `quietHoursEnd`, `isEnrolled`, `hasProDmUpgrade`), `UserGoal`, `HealthScreening`, `TrainingAvailability`, `EquipmentInventory`, `DietaryPreference`, `ConsentRecord`, `NotificationPreference`, `SafetyEvent`
- **Training Library & Programme:** `Exercise` (`trackTagsJson`, `demoMediaUrl`, `mistakeMediaUrl`, `commonMistakesJson`), `WorkoutProgramme` (`track`, `cycleNumber`), `ProgrammeWeek`, `ProgrammeDay`, `WorkoutSession`, `SessionExercise`, `WorkoutLog`, `RecoveryCheckIn`, `FavoriteWorkout`
- **Daily Habits & Nutrition:** `DailyStepLog` (`userId`, `logDate`, `steps`, `source`), `MealPlan`, `Meal`, `WaterLog`, `FoodLogEntry` (`foodName`, `portionLabel`, `quantity`, `caloriesEst`, `proteinG`, `carbsG`, `fatG`, `fibreG`), `ProgressMetric`, `ProgressPhoto`
- **Recommendations:** `Recommendation`, `RecommendationItem`
- **Community, Squads, Safety & Billing:** `Squad`, `SquadMember`, `CommunityPost` (`squadId`), `PostReaction`, `PostComment`, `UserSelfie` (`isBroadcasted` default `false`), `DirectChat`, `DirectMessage`, `Notification`, `UserDeviceToken`, `ModerationReport`, `BlockedUser`, `PaymentTransaction`

---

## 2. Next.js App Router Pages & API Routes (`src/app/`)

| Route | Methods | Purpose |
|---|---|---|
| `/` | Page | `CorePulseApp` main interactive client + Guest onboarding |
| `/invite/[code]` | Page | Buddy Invite landing page redirecting with referral code |
| `/api/auth` | GET, POST, PATCH, DELETE | Cookie + Bearer auth, signup (with buddy code), login, profile |
| `/api/onboarding` | GET, POST | Enrolled user onboarding & safety screening update |
| `/api/onboarding/guest` | POST | 3-question guest Week 1 Day 1 preview & signup migration |
| `/api/programme` | GET | Active track/cycle programme fetch & seeding |
| `/api/tracks` | GET, POST | Track discovery & switching (`core_finisher`, `full_body_home`, `gym_strength`, `low_impact_zone2`, Cycle 1/2) |
| `/api/shuffle` | POST | Rules-based (`rules-v1.0.0`) adaptive workout generator |
| `/api/workouts/log` | POST | Workout log completion, pain/RPE adaptation & streak update |
| `/api/steps` | GET, POST | Daily step counter & goal update |
| `/api/streaks` | GET, POST | Streak lookup & Rest & Recover Check-In protection |
| `/api/recovery` | POST | Sleep, soreness, fatigue readiness log |
| `/api/favorites` | GET, POST | Saved workouts toggle |
| `/api/nutrition` | GET, POST | Meal shuffle/update, water, barcode lookup, `log_food`/`delete_food`, `"Hit My Protein Today"` boosters |
| `/api/progress` | GET, POST | Body weight, waist, PR & progress entries |
| `/api/selfies` | GET, POST, PATCH | Private Selfie Vault + opt-in Community broadcast toggle |
| `/api/community` | GET, POST | `scope=squad\|all` feed, media upload/broadcast, rate limit & spam filter |
| `/api/community/[postId]/react` | POST | Emoji reaction toggle + notification |
| `/api/community/[postId]/comments` | POST | Post comment creation |
| `/api/squads` | GET, POST | Cohort Micro-Squad (`<= 15`) assignment & Buddy Invite redemption |
| `/api/members/[userId]` | GET | Public member profile, PRs & broadcasted selfies |
| `/api/chats` | GET, POST | 10-free-chat enforced 1-on-1 DM threads + blocked filter |
| `/api/chats/[chatId]/messages` | GET, POST | 1-on-1 messages with rate limit & block enforcement |
| `/api/moderation` | GET, POST | Report Post/User, Block/Unblock user |
| `/api/notifications` | GET, PATCH | In-app notifications drawer + mark read |
| `/api/devices` | GET, POST | Register Expo push token & quiet-hours preferences |
| `/api/payments` | POST | Razorpay order/verify, RevenueCat webhook, sandbox Pro DM upgrade |
| `/api/uploads` | POST | Save image/video data URL to local `uploads/` (or S3/R2) |
| `/api/uploads/[filename]` | GET | Serve uploaded media files securely |
| `/api/stream` | GET | Server-Sent Events (SSE) stream for live notifications & community pulses |
| `/api/privacy` | GET, DELETE | Export personal data JSON or delete account |

---

## 3. Key Web & Expo Go Components

- **Web (`src/components/`):** `CorePulseApp.tsx`, `AuthCard.tsx`, `OnboardingWizard.tsx`, `WorkoutPlayerModal.tsx`, `AdaptiveShuffleModal.tsx`, `ShareCardModal.tsx`, `PaywallModal.tsx`, `AdSlot.tsx`, `EatView.tsx`, `CommunityView.tsx`, `MemberProfileModal.tsx`, `DirectMessagesView.tsx`, `SelfiesAndProgressView.tsx`, `NotificationsDrawer.tsx`, `SettingsView.tsx`, `ExerciseDiagram.tsx`
- **Expo Go (`mobile/`):** `App.tsx`, `src/screens/MainApp.tsx`, `src/components/WorkoutPlayerModal.tsx`, `src/components/PaywallModal.tsx`, `src/components/AdSlot.tsx`, `src/lib/api-client.ts`, `src/lib/storage.ts`, `src/data/exercises.ts`, `src/data/programme.ts`, `src/data/tracks.ts`, `src/data/nutrition.ts`, `src/lib/nutrition-engine.ts`
