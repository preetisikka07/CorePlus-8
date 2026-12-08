# CorePulse 8 — Migration Log (`context_window/03_migration_log.md`)

| Date | Change / Migration | Status |
|---|---|---|
| 2026-12-06 | Initial `corepulse-8week` schema (`UserProfile`, `WorkoutProgramme`, `MealPlan`, `CommunityPost`, `UserSelfie`, `DirectChat`, `Notification`, `SafetyEvent`, `Recommendation`) | Applied (`db push`) |
| 2026-12-07 | Added Multi-Track (`Exercise.trackTagsJson`, `WorkoutProgramme.track/cycleNumber`), `DailyStepLog`, `FoodLogEntry`, `Squad`, `SquadMember`, `UserDeviceToken`, `ModerationReport`, `BlockedUser`, `PaymentTransaction`, `prisma/schema.postgresql.prisma` | Applied (`db push`) |
| 2026-12-07 | Added `₹99/mo` Pro subscription & Non-Intrusive Ad fields on `UserProfile` (`isPro`, `subscriptionExpiresAt`, `rewardedWeek5UnlockUntil`, `rewardedExtraChatSlots`, `lastInterstitialAdAt`, `healthSyncEnabled`; dropped unused `extraDmCredits`) | Applied (`db push --accept-data-loss`) |
