# Context Window 02 — Competitor Gap Status & Growth Roadmap

**Last Updated:** 2026-12-07
**Objective:** Track which competitive gaps identified against Fitbod, Hevy, Centr, Freeletics, Peloton, HealthifyMe, MyFitnessPal, and Strava have been shipped vs. what remains for public launch.

---

## Part A: Closed P0 / P1 Competitor Gaps (Shipped in CorePulse 8 v2)

| Previous Gap | Implemented Solution | Verification |
|---|---|---|
| **5-Min Core Only -> Churn** | Added **Full-Body Home**, **Gym Strength**, and **Low-Impact Zone-2** tracks + **Cycle 2 (Weeks 9–16)** Week 8 Reassessment progression. | `src/data/tracks.ts`, `tests/production-and-retention.test.ts` |
| **No Audio/Form Guidance** | Built **Audio-Visual Coaching Player** (Web Speech + Web Audio beeps on Web; `expo-speech` + `expo-haptics` on Expo Go) with Voice/Beeps/Silent modes & Mistake Split View. | Web & Mobile `WorkoutPlayerModal.tsx` |
| **Cold Auth Wall Before Value** | Added **3-Question Try-Before-Signup Flow** delivering an instant safety-filtered Day 1 workout and migrating Day 1 progress upon signup. | `/api/onboarding/guest` (`preview` + `migrate`) |
| **Noisy Feed vs. Intimate Accountability** | Added **15-Member Weekly Cohort Micro-Squads** (`SQUAD_MAX_CAPACITY = 15`), `My Squad` vs. `All Enrolled` feed filter, & `CP8-*` Buddy Invite flow. | `src/lib/squads.ts`, `/api/squads`, `/invite/[code]` |
| **Toxic Streak Breaks on Rest Days** | Added **Rest-Protected Streaks** (`Rest & Recover Check-In` extends streak on scheduled `REST` days) + **Daily Step Goal & Log**. | `/api/streaks`, `/api/steps`, `src/lib/streaks.ts` |
| **No Voice/Media Safety or Abuse Tools** | Added **Report Post/User**, **Block User**, rate limiting, & spam regex moderation (`ModerationReport`, `BlockedUser`). | `src/lib/moderation.ts`, `/api/moderation` |
| **Base64 Bloat & Missing Lock-Screen Push** | Added **disk `/api/uploads/` storage + S3/R2 env abstraction**, PostgreSQL migration schema (`schema.postgresql.prisma`), `expo-notifications` registration, quiet hours (`22:00–07:30`), & `MAX_PEER_PUSH_PER_DAY = 2`. | `src/lib/storage-provider.ts`, `src/lib/push-notifications.ts`, `/api/devices` |
| **Small Nutrition Catalog** | Added **Indian + Global household portion logging** (`1 katori dal`, `2 phulkas`, `100g paneer`, etc.), barcode lookup, and allergen-safe **"Hit My Protein Today"** swapper. | `src/data/nutrition.ts`, `src/lib/nutrition-engine.ts` |
| **No Organic Share Loop or Payment Path** | Added **9:16 HTML5 Canvas Story Share Card** (privacy-safe: never exposes private selfies) + Razorpay HMAC & RevenueCat webhook handlers for ₹199 Pro DM upgrade. | `src/components/ShareCardModal.tsx`, `src/lib/payments.ts`, `/api/payments` |

---

## Part B: Remaining Gaps to Win Public Production Scale (P1-Next / P2)

1. **Real Looping MP4/Lottie Exercise Demonstrations:** Current `demoMediaUrl` / `mistakeMediaUrl` hooks render inline visual diagrams and form/mistake cards; recording/hosting 5–8s compressed WebM/MP4 exercise loops per movement is needed for studio polish.
2. **Full Mobile Bi-Directional Feed & Selfie Upload UI:** `mobile/src/lib/api-client.ts` handles Bearer token auth, SecureStore, offline week manifest caching, and push token registration, while mobile UI still primarily writes local `AsyncStorage` until multi-user API URL sync is enabled by default.
3. **HealthKit / Google Health Connect Native Dev-Client Bridge:** Daily steps log accepts `apple_health` and `health_connect` sources; automated background sync requires an **EAS Dev Build** (not supported inside stock Expo Go sandbox).
4. **Managed PostgreSQL & S3/R2 Live Credentials:** Activate `prisma/schema.postgresql.prisma` + `S3_*` / `RAZORPAY_*` / `REVENUECAT_*` env vars before multi-user deployment.
5. **Phase 2 ML Progression Model:** Follow `docs/PERSONALIZATION_AND_ML_ROADMAP.md` only after consented dataset collection; keep `src/lib/safety.ts` permanently deterministic outside any model.
