# CorePulse 8 — 8-Week Adaptive Fitness & Nutrition Application

An evidence-informed, mobile-first web application built with **Next.js (App Router), TypeScript, Tailwind CSS, and Prisma (SQLite)**. Designed around a deterministic safety gate, a transparent rules-based recommendation engine (`rules-v1.0.0`), an editable nutrition & hydration planner, and private-by-default progress tracking.

---

## Verified Week 1 Baseline & 8-Week Progression

Week 1 was transcribed from the supplied reference schedule (`Day 1`, `Day 2`, `Day 3 REST`, `Day 4`, `Day 5`, `Day 6`, `Day 7 REST`) and confirmed by the product owner (including the 30-second durations on the 9th exercise of Days 1, 4, 5, and 6 matching each day's `Total Workout Time`):

- **Day 1 (05:15):** Hands Back Tucks (30s), Marching Planks (60s), Side Plank Lifts x2 (30s/30s), Rest (45s), Seated Ab Circles x2 (30s/30s), 90/90 Crunch (30s), Russian "V" Tuck Twists (30s)
- **Day 2 (05:15):** ISO Reverse Crunches (30s), Mountain Climbers (60s), Bent Knee Windshield Wipers (60s), Rest (45s), Side Crunches x2 (30s/30s), Jackknifes (30s), Standing Ab Twists (30s)
- **Day 3:** Planned `REST`
- **Day 4 (05:45):** Flutter Kicks (60s), "V" Ups (30s), Tuck Planks (opposite side) (30s), Rest (45s), Scissors (60s), Upper Circle Crunches x2 (30s/30s), The "Any Ball" BTB Pass x2 (30s/30s)
- **Day 5 (05:45):** Heels to the Heavens (30s), Mountain Climbers (30s), Side Plank Lifts x2 (60s/60s), Rest (45s), Side Crunches x2 (30s/30s), Crunch and Twists (30s), Standing Ab Twists (30s)
- **Day 6 (04:45):** ISO Reverse Crunches (30s), Hands Free Tucks (30s), Seated Ab Circles x2 (30s/30s), Rest (45s), Scissors (30s), 90/90 Crunch (30s), Upper Circle Crunches x2 (30s/30s)
- **Day 7:** Planned `REST`

Weeks 2–8 progress gradually from this verified baseline, including a **Week 4 deload & recovery consolidation week**, intentional rest days on Days 3 and 7, warm-up/cool-down guidance, one-tap exercise regressions/progressions, and realistic outcome framing (**no six-pack or body-fat guarantee**).

---

## Core Architecture & Safety Features

1. **Deterministic Safety & Eligibility Gate (`src/lib/safety.ts`):**
   - **Under-18 Gate:** Blocks automated adult programme assignment for minors and forces calorie-free balanced meal guidance.
   - **Medical Clearance Gate:** Pauses automated assignment when cardiovascular/medical flags or pregnancy/postpartum are indicated without clinician clearance.
   - **Exercise Safety Filter:** Filters by available equipment, low-impact preference, pain/contraindications (`low_back`, `neck`, `shoulder`, `wrist`, `knee`), and skill prerequisites. Never bypasses the safety gate.
2. **Rules-Based Adaptive Engine (`src/lib/recommender.ts`, `rules-v1.0.0`):**
   - Transparent additive scoring (`goal_match + ability_match + equipment_match + preference_match + schedule_fit + progression_fit - repetition_penalty - fatigue_penalty`).
   - Logged `Recommendation` + `RecommendationExplanation` records for every Shuffle workout.
   - Post-session adaptation rules (`evaluatePostSessionAdaptation`) handle pain stops, high RPE/fatigue deload suggestions, and modest progressions.
3. **Nutrition & Hydration (`src/lib/nutrition-engine.ts`, `src/data/nutrition.ts`):**
   - Supports `Breakfast`, `Snack`, `Lunch`, `Dinner`, `Shuffle`, custom editing, Indian & global home-cooked meals, grocery list generation, water tracking, and Balanced Mode (hiding calorie figures).
   - **Allergens are enforced as hard exclusions**, never soft preferences.
4. **Multi-Track Training & Cycle 2 (`src/data/tracks.ts`, `src/app/api/tracks/route.ts`):**
   - Preserves Week 1–8 `core_finisher` baseline and adds **Full-Body Home**, **Gym Strength**, **Low-Impact Zone-2**, and **Cycle 2 (Weeks 9–16)**.
5. **Guided Coaching, Guest Onboarding, Micro-Squads & Safety (`src/components/`, `src/lib/`):**
   - Voice + beep countdown player (`WorkoutPlayerModal`), 3-question guest Day 1 preview & migration (`/api/onboarding/guest`), 15-member cohort Micro-Squads + Buddy Invites (`/invite/[code]`), Rest-Protected Streaks + Steps (`/api/steps`, `/api/streaks`), Moderation/Blocking (`/api/moderation`), local/S3 uploads (`/api/uploads`), Razorpay/RevenueCat/sandbox Pro DM (`/api/payments`), and privacy-safe 9:16 story share cards (`ShareCardModal`).
6. **Privacy & Data Isolation (`src/lib/auth.ts`, `src/app/api/privacy/route.ts`):**
   - Signed HTTP-only session cookies + Bearer tokens (`HMAC-SHA256`), per-user query isolation, private-by-default selfies (`isBroadcasted = false`), JSON data export, and full account deletion.

---

## Environment Variables (No Secrets Committed)

Copy `.env.example` to `.env`:

| Variable | Description | Example |
|---|---|---|
| `DATABASE_URL` | Prisma connection URL | `"file:./dev.db"` |
| `SESSION_SECRET` | Secret for HMAC session cookie signing (32+ chars in prod) | `"replace-with-secure-random-secret"` |
| `S3_BUCKET` / `S3_ENDPOINT` | Optional S3 or Cloudflare R2 upload storage (falls back to `uploads/`) | `""` |
| `RAZORPAY_KEY_SECRET` / `REVENUECAT_WEBHOOK_SECRET` | Optional billing verification keys (local sandbox unlock available) | `""` |
| `EXPO_ACCESS_TOKEN` | Optional Expo Push API token | `""` |

---

## Local Setup & Commands

```bash
# 1. Install dependencies
npm install

# 2. Generate Prisma client, push schema, and seed baseline data
npx prisma generate
npx prisma db push
npm run db:seed

# 3. Start local web development server
npm run dev
```

### Testing on Your Phone with Expo Go (`mobile/`)

An Expo SDK 58 React Native app is included in `mobile/` so you can test directly in **Expo Go** on Android or iOS:

```bash
cd mobile
npm install
npx expo start
```

Scan the QR code in the **Expo Go** app on your phone (make sure your phone and PC are on the same Wi-Fi network, or run `npx expo start --tunnel`). The mobile app runs all Week 1–8 programmes, the deterministic safety gate, the rules-based Shuffle engine, the meal planner, and private progress photos locally on-device, and optionally connects to the Next.js backend if you also start the web server (`npm run dev -- -H 0.0.0.0`).

### Verification & Testing

```bash
# TypeScript check
npx tsc --noEmit

# Production build
npm run build

# Automated unit & integration tests (Node/tsx test runner)
npm test
```

---

## Known Limitations & Assumptions

- **Media assets:** Exercise demonstrations use original vector posture diagrams (`ExerciseDiagram.tsx`) rather than licensed video files.
- **Rules-based v1:** Personalization currently uses deterministic rules (`rules-v1.0.0`); no ML model is trained or deployed yet (see `docs/PERSONALIZATION_AND_ML_ROADMAP.md`).
- **Nutrition estimates:** Calorie and macro numbers are general USDA/IFCT reference averages and should be reviewed by a qualified dietitian before commercial launch.
- **Deployment:** `prisma/schema.postgresql.prisma` stages the full PostgreSQL schema for cloud production alongside local SQLite (`prisma/schema.prisma`). Set a strong `SESSION_SECRET`, enable HTTPS (`secure: true` cookies), configure S3/R2 & Razorpay/RevenueCat secrets, and run `prisma migrate deploy`.
