# CorePulse 8 — Schema Registry (`context_window/02_schema_registry.md`)

**Active ORM:** Prisma 6 (`prisma/schema.prisma` SQLite dev + `prisma/schema.postgresql.prisma` Postgres staging)

## Key Models & Critical Fields
- **`UserProfile`:**
  - Identity & Safety: `id`, `email`, `ageBand`, `trainingExperience`, `isEnrolled`, `bio`, `avatarColor`
  - Monetization & Ads: `isPro` (Boolean), `hasProDmUpgrade` (Boolean mirror), `subscriptionExpiresAt` (DateTime?), `rewardedWeek5UnlockUntil` (DateTime?), `rewardedExtraChatSlots` (Int), `lastInterstitialAdAt` (DateTime?)
  - Multi-Track & Habits: `selectedTrack`, `dailyStepGoal`, `dailyProteinTargetG`, `currentStreak`, `longestStreak`, `lastStreakDate`, `referralCode`, `referredByCode`, `healthSyncEnabled`, `quietHoursStart`, `quietHoursEnd`
- **`Exercise`:** `trackTagsJson`, `demoMediaUrl`, `mistakeMediaUrl`, `commonMistakesJson`, `contraindicationsJson`, `regressionId`, `progressionId`
- **`WorkoutProgramme` / `ProgrammeWeek` / `ProgrammeDay` / `WorkoutSession` / `WorkoutLog`:**
  - Stores track + `cycleNumber`, 8 weeks x 7 days (`Day 3` & `Day 7` rest), RPE, and pain reports.
- **`DailyStepLog` & `FoodLogEntry`:** Daily step counts (`manual` | `apple_health` | `health_connect`) and household portion nutrition logs.
- **`Squad` & `SquadMember`:** Cohort accountability pods (`maxCapacity = 15`).
- **`CommunityPost` (`squadId`), `PostReaction`, `PostComment`, `UserSelfie` (`isBroadcasted = false`), `DirectChat`, `DirectMessage`**
- **`Notification`, `UserDeviceToken`, `ModerationReport`, `BlockedUser`, `PaymentTransaction`, `ConsentRecord` (`future_ml_analytics`), `SafetyEvent`**
