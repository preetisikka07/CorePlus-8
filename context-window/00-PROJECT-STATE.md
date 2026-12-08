# Context Window 00 — Current Project State & Live Topology

**Last Updated:** 2026-12-07
**Primary Production/Test Directory:** `D:\corepulse-8week`
**Mirror / Scratch Directory:** `C:\Users\Kabir Singh\.gemini\antigravity\scratch\corepulse-8week`

---

## 1. Tech Stack & Runtime Topology

| Layer | Technology | Entry / Location | Notes |
|---|---|---|---|
| **Web Frontend + API** | Next.js 15.5.29 (App Router, React 19, TypeScript, Tailwind CSS) | `src/app/page.tsx`, `src/components/`, `src/app/api/` | Dark `#050505` + `#E10600` mobile-first UI |
| **Database & ORM** | Prisma 6 (`@prisma/client`) + SQLite (`prisma/dev.db`) | `prisma/schema.prisma`, `prisma/schema.postgresql.prisma`, `prisma/seed.ts` | Local SQLite active (PostgreSQL server not installed locally); Postgres schema staged |
| **Mobile App (Expo Go)** | Expo SDK 58 (`~58.1.1`), React Native `0.88.1`, TypeScript | `mobile/App.tsx`, `mobile/src/screens/MainApp.tsx`, `mobile/src/lib/api-client.ts` | `AsyncStorage` offline cache + Bearer token `SecureStore` & backend sync client |
| **Auth** | Custom HMAC-SHA256 signed HTTP-only cookies + `Authorization: Bearer <token>` + `bcryptjs` | `src/lib/auth.ts`, `src/app/api/auth/route.ts` | `SESSION_SECRET` in `.env` |
| **Test Runner** | Node.js `tsx --test tests/*.test.ts` | `tests/*.test.ts` | **21/21 tests passing** (Vitest native Rollup blocked by Windows App Control) |

---

## 2. Implemented Modules & Routes

### Core Fitness, Multi-Track, Safety & Audio-Visual Coaching
- **Multi-Track Training & Cycle 2 (`src/data/tracks.ts`, `src/data/exercises.ts`, `src/app/api/tracks/route.ts`):**
  - Preserves exact verified Week 1–8 `core_finisher` baseline (`Days 1, 2, 4, 5, 6` = `05:15`, `05:15`, `05:45`, `05:45`, `04:45` with `Days 3, 7` = `REST`).
  - Adds **Full-Body Home** (`full_body_home`), **Gym Strength** (`gym_strength`), and **Low-Impact Zone-2** (`low_impact_zone2`), plus **Cycle 2 (Weeks 9–16)** unlocked at Week 8 Reassessment across both Web and Expo Go.
- **Deterministic Safety Gate (`src/lib/safety.ts`):** Blocks `<18` users from automated adult plans (`blocked_minor`), pauses un-cleared medical/pregnancy flags (`paused_medical_clearance`), enforces equipment/low-impact/pain exclusions (`rules-v1.0.0`, `isRulesBasedOnly: true`).
- **Audio-Visual Guided Player (`src/components/WorkoutPlayerModal.tsx` & `mobile/src/components/WorkoutPlayerModal.tsx`):**
  - Web Speech API + Web Audio countdown beeps (Web) and `expo-speech` + `expo-haptics` (Mobile), Voice + Beeps / Beeps Only / Silent modes, Form Guide & Mistake Split View.
- **Try-Before-Signup Guest Flow (`src/app/api/onboarding/guest/route.ts`):**
  - 3-question guest onboarding generating a safety-filtered Day 1 workout immediately, migrating Day 1 completion and initial streak upon signup.

### Habits, Nutrition & Retention
- **Steps, Streaks & Rest Protection (`src/app/api/steps/route.ts`, `src/app/api/streaks/route.ts`, `src/lib/streaks.ts`):**
  - Daily step target + manual/health-connector log table (`DailyStepLog`), and streak tracking where **Rest & Recover Check-Ins** protect and extend the streak.
- **Household Nutrition Logger & Smart Protein Swapper (`src/data/nutrition.ts`, `src/lib/nutrition-engine.ts`, `src/app/api/nutrition/route.ts`, `src/components/EatView.tsx`):**
  - Indian & global household portions (`1 katori dal`, `2 phulkas`, `100g paneer`, `50g soya chunks`, `1 scoop whey`, `2 whole eggs`, etc.), daily `FoodLogEntry`, barcode lookup (with OpenFoodFacts fallback), and `"Hit My Protein Today"` allergen-safe recommendations (`suggestProteinBoosters`).

### Community, Micro-Squads, Trust & Safety, Payments & Live Sync
- **Navigation:** `Community` (gated to `isEnrolled = true` users; `Safety & Training Guide` in Home footer).
- **Micro-Squads & Buddy Invite (`src/lib/squads.ts`, `src/app/api/squads/route.ts`, `src/app/invite/[code]/page.tsx`):**
  - Enrolls users into cohort pods (`SQUAD_MAX_CAPACITY = 15`), generates `CP8-*` referral codes, and pairs buddies with an automatic Day-1 mutual DM.
- **Viral 9:16 Share Cards (`src/components/ShareCardModal.tsx`):**
  - HTML5 Canvas 9:16 PNG card export for workouts/streaks/PRs; never auto-embeds private unbroadcasted `user_selfies`.
- **Selfie Vault & Media Storage (`src/app/api/selfies/route.ts`, `src/app/api/uploads/**`, `src/lib/storage-provider.ts`):**
  - Saves base64 uploads to disk (`/api/uploads/<file>`, local `uploads/` folder) with S3/R2 env hook ready (`S3_BUCKET`); `user_selfies.is_broadcasted` defaults to `false`.
- **Trust & Safety (`src/lib/moderation.ts`, `src/app/api/moderation/route.ts`):**
  - Sliding-window rate limiting, spam pattern filter, Report Post/User (`ModerationReport`), and mutual Block User (`BlockedUser`) filtering posts and DMs.
- **Push Notifications, Quiet Hours & SSE (`src/lib/notifications.ts`, `src/lib/push-notifications.ts`, `src/app/api/devices/route.ts`, `src/app/api/stream/route.ts`):**
  - Zomato/Zepto triggers + Streak Rescue copy, overnight quiet hours (`22:00`–`07:30`), max 2 peer pushes/day (`MAX_PEER_PUSH_PER_DAY = 2`), Expo push token registration (`UserDeviceToken`), and `/api/stream` SSE live updates.
- **Payments, ₹99/mo Subscription & Non-Intrusive Ads (`src/lib/payments.ts`, `src/app/api/payments/route.ts`, `PaywallModal.tsx`, `AdSlot.tsx`):**
  - Free Tier (`isPro = false`): Full Weeks 1–4 across all 4 tracks, unlimited Community & Micro-Squads, up to `10` free unique DMs, non-intrusive ads strictly outside active sets.
  - CorePulse Pro (`isPro = true`, `₹99/mo` / `9900` INR): Zero ads everywhere, Weeks 5–8 + Cycle 2 (`Weeks 9–16`), Unlimited DMs, Rewarded Video preview fallback (`+1 Extra DM` / `24h Week 5 preview`), 24h interstitial frequency cap.

---

## 3. Verification Status

- **Unit & Integration Tests (`npm.cmd test`):** `22/22` tests passing across `tests/*.test.ts`.
- **TypeScript (`tsc.cmd --noEmit`):** `0` errors in both Web and `mobile/`.
- **Production Build (`npm.cmd run build`):** All `32` Next.js App Router pages and API routes compiled cleanly.
- **Expo Go Export (`expo.cmd export --platform android`):** Bundled cleanly (`0` errors).
- **Live HTTP Smoke Tests:** Verified `/api/onboarding/guest`, `/api/tracks`, `/api/steps`, `/api/streaks`, `/api/squads`, `/api/moderation`, `/api/nutrition`, `/api/payments` (`9900` + `claim_rewarded_ad` + `record_interstitial`), `/api/workouts/log` Week 5 gate, and `/api/uploads`.
