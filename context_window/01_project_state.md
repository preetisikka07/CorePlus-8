# CorePulse 8 — Project State (`context_window/01_project_state.md`)

**Last Updated:** 2026-12-07
**Primary Production Directory:** `D:\corepulse-8week`
**Scratch Mirror Directory:** `C:\Users\Kabir Singh\.gemini\antigravity\scratch\corepulse-8week`

## 1. Non-Negotiable Architecture (`rules-v1.0.0`)
- Deterministic Safety Gate (`src/lib/safety.ts`): `evaluateProgrammeEligibility` & `filterExercisesBySafety` run before every programme, shuffle, exercise swap, and nutrition view.
- Explainable Recommender (`src/lib/recommender.ts`): additive rules-only scoring (`rules-v1.0.0`); `gender` & optional `somatotype` excluded from safety/ranking.
- Private-by-default Selfie Vault (`user_selfies.isBroadcasted = false`); never leaked onto share cards.

## 2. Shipped Production Capabilities
- **Monetization (`₹99/mo` + Non-Intrusive Ads):**
  - Free Tier (`isPro = false`): Weeks 1–4 across all 4 tracks, Community feed, Micro-Squads (`<= 15`), up to `10` free unique 1-on-1 DMs, non-intrusive ads strictly outside active sets.
  - CorePulse Pro (`isPro = true`, `₹99/mo` via Razorpay/RevenueCat/sandbox): Zero ads everywhere, Weeks 5–8 + Cycle 2 (Weeks 9–16), unlimited DMs.
  - Rewarded Video fallback (`claim_rewarded_ad`): Unlock `+1 Extra DM Chat` or `24-hour Week 5 Day 1 preview`.
  - Interstitial Frequency Cap: Max 1 post-workout interstitial per 24h (`canShowInterstitialAd`).
- **5-Tab Navigation & UI Alignment (Web + Expo Go):**
  - Consistent 5-tab bar: `Today`, `Community`, `Nutrition`, `Progress`, `Profile` inside `SafeAreaView` (`react-native-safe-area-context`) / responsive `max-w-md` mobile shell.
  - Inline native feed ads every 6th Community post, Nutrition/Progress bottom banner, Rest-Day recovery ad, and Post-Workout celebration ad.
- **Multi-Track, Audio-Visual Coaching, Guest Onboarding & Retention:**
  - `core_finisher`, `full_body_home`, `gym_strength`, `low_impact_zone2`, Cycle 2 + Week 8 Reassessment Modal, Voice + Beeps + Haptics player, 3-question guest onboarding (`/api/onboarding/guest`), Household Nutrition Logger + `"Hit My Protein Today"`, Steps & Rest-Protected Streaks, Report/Block moderation, Disk `/api/uploads` + S3/R2 ready, SSE `/api/stream`.
